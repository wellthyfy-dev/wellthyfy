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

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const { supabase } = await requireAdmin();

  const [{ data: people }, { data: orders }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, whatsapp, address, profile_completed, created_at")
      .eq("role", "student")
      .eq("is_admin", false)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase.from("orders").select("student_id, course_title, amount_inr, status"),
  ]);

  const byStudent = new Map<string, { courses: string[]; pending: number; paid: number }>();
  for (const o of orders ?? []) {
    const s = byStudent.get(o.student_id) ?? { courses: [], pending: 0, paid: 0 };
    if (o.status === "verified") {
      s.courses.push(o.course_title);
      s.paid += o.amount_inr ?? 0;
    } else if (o.status === "pending") {
      s.pending += 1;
    }
    byStudent.set(o.student_id, s);
  }

  const students = (people ?? []).filter((p) => matches(q, p.full_name, p.email, p.phone, p.whatsapp));
  const enrolled = (people ?? []).filter((p) => (byStudent.get(p.id)?.courses.length ?? 0) > 0).length;

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Students</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {people?.length ?? 0} registered · {enrolled} enrolled in at least one course
          </p>
        </div>
        <PeopleSearch defaultValue={q} placeholder="Search name, email or phone" />
      </div>

      {students.length === 0 ? (
        <EmptyState
          title={q ? "No students match your search" : "No students yet"}
          body={q ? "Try a different name, email or phone number." : "Students appear here once they sign up."}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-900/7 bg-white shadow-soft">
          <table className="w-full min-w-[62rem] text-left text-sm">
            <thead className="border-b border-navy-900/7 text-[11px] uppercase tracking-[0.14em] text-navy-700/60">
              <tr>
                <th className={th}>Student</th>
                <th className={th}>Contact</th>
                <th className={th}>Address</th>
                <th className={th}>Enrolled courses</th>
                <th className={th}>Paid</th>
                <th className={th}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {students.map((p) => {
                const s = byStudent.get(p.id) ?? { courses: [], pending: 0, paid: 0 };
                return (
                  <tr key={p.id} className="border-b border-navy-900/5 last:border-0">
                    <td className={td}>
                      <p className="font-medium text-ink">{p.full_name ?? "—"}</p>
                      <p className="mt-0.5 break-all text-xs text-ink-soft">{p.email}</p>
                      {!p.profile_completed && (
                        <p className="mt-1 text-xs font-semibold text-gold-700">Profile not completed</p>
                      )}
                    </td>
                    <td className={td}>
                      <p className="text-ink">{p.phone ?? "—"}</p>
                      {p.whatsapp && p.whatsapp !== p.phone && (
                        <p className="mt-0.5 text-xs text-ink-soft">WhatsApp {p.whatsapp}</p>
                      )}
                    </td>
                    <td className={`${td} max-w-60 text-xs text-ink-soft`}>{p.address ?? "—"}</td>
                    <td className={td}>
                      {s.courses.length === 0 ? (
                        <span className="text-ink-soft">—</span>
                      ) : (
                        <ul className="grid gap-0.5 text-ink">
                          {s.courses.map((c, i) => (
                            <li key={`${c}-${i}`}>{c}</li>
                          ))}
                        </ul>
                      )}
                      {s.pending > 0 && (
                        <p className="mt-1 text-xs font-semibold text-gold-700">
                          {s.pending} payment{s.pending === 1 ? "" : "s"} awaiting verification
                        </p>
                      )}
                    </td>
                    <td className={`${td} font-semibold text-navy-800`}>{s.paid ? formatINR(s.paid) : "—"}</td>
                    <td className={`${td} text-xs text-ink-soft`}>{fmtDate(p.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
