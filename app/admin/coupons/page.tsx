import { Pause, Play, Trash2 } from "lucide-react";
import CouponForm from "@/components/platform/CouponForm";
import { EmptyState } from "@/components/platform/DashboardShell";
import { cn } from "@/lib/accents";
import { couponLabel, formatINR, type Coupon } from "@/lib/platform";
import { requireAdmin } from "@/lib/supabase/auth";
import { deleteCoupon, setCouponActive } from "./actions";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

function statusOf(c: Coupon, used: number): { label: string; tone: string } {
  const now = Date.now();
  if (!c.active) return { label: "Paused", tone: "bg-navy-50 text-ink-soft border-navy-900/10" };
  if (c.expires_at && new Date(c.expires_at).getTime() <= now)
    return { label: "Expired", tone: "bg-red-50 text-red-800 border-red-200" };
  if (c.starts_at && new Date(c.starts_at).getTime() > now)
    return { label: "Scheduled", tone: "bg-navy-50 text-navy-800 border-navy-200" };
  if (c.max_uses !== null && used >= c.max_uses)
    return { label: "Used up", tone: "bg-gold-50 text-gold-800 border-gold-200" };
  return { label: "Active", tone: "bg-well-50 text-well-800 border-well-200" };
}

export default async function AdminCouponsPage() {
  const { supabase } = await requireAdmin();

  const [{ data: coupons }, { data: courses }, { data: used }] = await Promise.all([
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("courses").select("id, title, price_inr").neq("status", "archived").order("title"),
    supabase
      .from("orders")
      .select("coupon_id, discount_inr, status")
      .not("coupon_id", "is", null)
      .in("status", ["pending", "verified"]),
  ]);

  const titles = new Map((courses ?? []).map((c) => [c.id, c.title as string]));
  const usage = new Map<string, { count: number; saved: number }>();
  for (const o of used ?? []) {
    const u = usage.get(o.coupon_id) ?? { count: 0, saved: 0 };
    u.count += 1;
    if (o.status === "verified") u.saved += o.discount_inr ?? 0;
    usage.set(o.coupon_id, u);
  }
  const list = (coupons ?? []) as Coupon[];

  return (
    <div className="grid gap-10">
      <section>
        <h2 className="text-xl font-semibold">Create a coupon</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Students enter the code on a course page before paying. Prices are always checked on the
          server.
        </p>
        <div className="mt-5">
          <CouponForm courses={(courses ?? []).map((c) => ({ id: c.id, title: c.title }))} />
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Coupons</h2>
        {list.length === 0 ? (
          <div className="mt-5">
            <EmptyState title="No coupons yet" body="Create one above to offer a discount." />
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-2xl border border-navy-900/7 bg-white shadow-soft">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-navy-900/7 text-[11px] uppercase tracking-[0.14em] text-navy-700/60">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Code</th>
                  <th className="px-5 py-3.5 font-semibold">Discount</th>
                  <th className="px-5 py-3.5 font-semibold">Applies to</th>
                  <th className="px-5 py-3.5 font-semibold">Used</th>
                  <th className="px-5 py-3.5 font-semibold">Valid</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => {
                  const u = usage.get(c.id) ?? { count: 0, saved: 0 };
                  const status = statusOf(c, u.count);
                  return (
                    <tr key={c.id} className="border-b border-navy-900/5 last:border-0 align-top">
                      <td className="px-5 py-4">
                        <p className="font-mono font-semibold text-ink">{c.code}</p>
                        {c.description && <p className="mt-0.5 text-xs text-ink-soft">{c.description}</p>}
                      </td>
                      <td className="px-5 py-4 font-semibold text-navy-800">{couponLabel(c)}</td>
                      <td className="px-5 py-4 text-ink">
                        {c.course_id ? (titles.get(c.course_id) ?? "One course") : "All courses"}
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-ink">
                          {u.count}
                          {c.max_uses !== null && ` / ${c.max_uses}`}
                        </p>
                        {u.saved > 0 && (
                          <p className="mt-0.5 text-xs text-ink-soft">{formatINR(u.saved)} given</p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-ink-soft">
                        {c.starts_at ? `From ${fmtDate(c.starts_at)}` : "From now"}
                        <br />
                        {c.expires_at ? `Until ${fmtDate(c.expires_at)}` : "No expiry"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                            status.tone,
                          )}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <form action={setCouponActive}>
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="active" value={String(!c.active)} />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-navy-50"
                            >
                              {c.active ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                              {c.active ? "Pause" : "Resume"}
                            </button>
                          </form>
                          {u.count === 0 && (
                            <form action={deleteCoupon}>
                              <input type="hidden" name="id" value={c.id} />
                              <button
                                type="submit"
                                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="size-3.5" />
                                Delete
                              </button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">
          “Used” counts paid and awaiting-verification orders; a rejected payment frees its use.
          Coupons that have been used can be paused but not deleted, so payment records stay intact.
        </p>
      </section>
    </div>
  );
}
