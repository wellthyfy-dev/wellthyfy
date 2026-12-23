import Link from "next/link";
import { EmptyState } from "@/components/platform/DashboardShell";
import PeopleSearch, { matches } from "@/components/platform/PeopleSearch";
import { formatINR } from "@/lib/platform";
import { requireAdmin } from "@/lib/supabase/auth";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

const th = "px-5 py-3.5 font-semibold";
const td = "px-5 py-4 align-top";

export default async function AdminFacultyPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const { supabase } = await requireAdmin();

  const [{ data: people }, { data: courses }, { data: orders }, { data: apps }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, whatsapp, address, created_at")
      .eq("role", "faculty")
      .eq("is_admin", false)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("courses").select("faculty_id, status"),
    supabase.from("orders").select("faculty_id, amount_inr").eq("status", "verified"),
    supabase
      .from("faculty_applications")
      .select("id, full_name, contact_email, assigned_email, phone, reviewed_at, faculty_user_id")
      .eq("status", "approved")
      .order("reviewed_at", { ascending: false }),
  ]);

  const courseStats = new Map<string, { total: number; live: number }>();
  for (const c of courses ?? []) {
    if (!c.faculty_id) continue;
    const s = courseStats.get(c.faculty_id) ?? { total: 0, live: 0 };
    s.total += 1;
    if (c.status === "published") s.live += 1;
    courseStats.set(c.faculty_id, s);
  }
  const sales = new Map<string, { students: number; earned: number }>();
  for (const o of orders ?? []) {
    if (!o.faculty_id) continue;
    const s = sales.get(o.faculty_id) ?? { students: 0, earned: 0 };
    s.students += 1;
    s.earned += o.amount_inr ?? 0;
    sales.set(o.faculty_id, s);
  }
  const appOf = new Map((apps ?? []).filter((a) => a.faculty_user_id).map((a) => [a.faculty_user_id, a.id]));

  const faculty = (people ?? []).filter((p) => matches(q, p.full_name, p.email, p.phone, p.whatsapp));
  const invited = (apps ?? [])
    .filter((a) => !a.faculty_user_id)
    .filter((a) => matches(q, a.full_name, a.assigned_email, a.contact_email, a.phone));

  return (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Faculty</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {people?.length ?? 0} faculty account{people?.length === 1 ? "" : "s"}
            {invited.length > 0 && ` · ${invited.length} approved, not joined yet`}
          </p>
        </div>
        <PeopleSearch defaultValue={q} placeholder="Search name, email or phone" />
      </div>

      {faculty.length === 0 ? (
        <EmptyState
          title={q ? "No faculty match your search" : "No faculty accounts yet"}
          body={q ? "Try a different name, email or phone number." : "Approved applicants appear here once they create their account."}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-900/7 bg-white shadow-soft">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead className="border-b border-navy-900/7 text-[11px] uppercase tracking-[0.14em] text-navy-700/60">
              <tr>
                <th className={th}>Faculty</th>
                <th className={th}>Contact</th>
                <th className={th}>Courses</th>
                <th className={th}>Students</th>
                <th className={th}>Earned</th>
                <th className={th}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {faculty.map((p) => {
                const c = courseStats.get(p.id) ?? { total: 0, live: 0 };
                const s = sales.get(p.id) ?? { students: 0, earned: 0 };
                const appId = appOf.get(p.id);
                return (
                  <tr key={p.id} className="border-b border-navy-900/5 last:border-0">
                    <td className={td}>
                      <p className="font-medium text-ink">{p.full_name ?? "—"}</p>
                      <p className="mt-0.5 break-all text-xs text-ink-soft">{p.email}</p>
                      {appId && (
                        <Link
                          href={`/admin/applications/${appId}`}
                          className="mt-1 inline-block text-xs font-semibold text-navy-800 underline underline-offset-2"
                        >
                          Application &amp; ID
                        </Link>
                      )}
                    </td>
                    <td className={td}>
                      <p className="text-ink">{p.phone ?? "—"}</p>
                      {p.whatsapp && p.whatsapp !== p.phone && (
                        <p className="mt-0.5 text-xs text-ink-soft">WhatsApp {p.whatsapp}</p>
                      )}
                      {p.address && <p className="mt-0.5 max-w-56 text-xs text-ink-soft">{p.address}</p>}
                    </td>
                    <td className={td}>
                      <p className="text-ink">{c.total}</p>
                      {c.total > 0 && <p className="mt-0.5 text-xs text-ink-soft">{c.live} live</p>}
                    </td>
                    <td className={`${td} text-ink`}>{s.students}</td>
                    <td className={`${td} font-semibold text-navy-800`}>{formatINR(s.earned)}</td>
                    <td className={`${td} text-xs text-ink-soft`}>{fmtDate(p.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {invited.length > 0 && (
        <section>
          <h3 className="text-lg font-semibold">Approved, waiting to join</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Invitation sent; they haven&apos;t created or accepted their faculty account yet.
          </p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-navy-900/7 bg-white shadow-soft">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-navy-900/7 text-[11px] uppercase tracking-[0.14em] text-navy-700/60">
                <tr>
                  <th className={th}>Name</th>
                  <th className={th}>Account email</th>
                  <th className={th}>Phone</th>
                  <th className={th}>Approved</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {invited.map((a) => (
                  <tr key={a.id} className="border-b border-navy-900/5 last:border-0">
                    <td className={`${td} font-medium text-ink`}>{a.full_name}</td>
                    <td className={`${td} break-all text-ink-soft`}>{a.assigned_email ?? a.contact_email}</td>
                    <td className={`${td} text-ink`}>{a.phone}</td>
                    <td className={`${td} text-xs text-ink-soft`}>{a.reviewed_at ? fmtDate(a.reviewed_at) : "—"}</td>
                    <td className={td}>
                      <Link
                        href={`/admin/applications/${a.id}`}
                        className="text-xs font-semibold text-navy-800 underline underline-offset-2"
                      >
                        Resend invite
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
