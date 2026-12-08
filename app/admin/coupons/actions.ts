"use server";

import { revalidatePath } from "next/cache";
import { COUPON_CODE, normalizeCouponCode } from "@/lib/platform";
import { requireAdmin } from "@/lib/supabase/auth";

export type CouponFormState = { error: string | null; ok?: boolean };

const field = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

/** "2026-12-31" from a date input → end of that day in India, as ISO. */
const endOfDayIst = (d: string) => (d ? new Date(`${d}T23:59:59+05:30`).toISOString() : null);
const startOfDayIst = (d: string) => (d ? new Date(`${d}T00:00:00+05:30`).toISOString() : null);

export async function createCoupon(_prev: CouponFormState, form: FormData): Promise<CouponFormState> {
  const { supabase } = await requireAdmin();

  const code = normalizeCouponCode(form.get("code"));
  const kind = field(form, "kind") === "flat" ? "flat" : "percent";
  const value = Number.parseInt(field(form, "value"), 10);
  const courseId = field(form, "course_id") || null;
  const maxUsesRaw = field(form, "max_uses");
  const maxUses = maxUsesRaw ? Number.parseInt(maxUsesRaw, 10) : null;
  const startsAt = startOfDayIst(field(form, "starts_on"));
  const expiresAt = endOfDayIst(field(form, "expires_on"));
  const description = field(form, "description") || null;

  if (!COUPON_CODE.test(code)) {
    return { error: "Use 3–30 letters, numbers, “-” or “_” for the code (no spaces)." };
  }
  if (!Number.isInteger(value) || value < 1) return { error: "Enter the discount as a whole number." };
  if (kind === "percent" && value > 100) return { error: "A percentage discount can't be more than 100." };
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return { error: "Usage limit must be 1 or more, or left empty for unlimited." };
  }
  if (startsAt && expiresAt && startsAt >= expiresAt) {
    return { error: "The expiry date must be after the start date." };
  }

  const { error } = await supabase.from("coupons").insert({
    code,
    kind,
    value,
    course_id: courseId,
    max_uses: maxUses,
    starts_at: startsAt,
    expires_at: expiresAt,
    description,
  });
  if (error) {
    if (error.code === "23505") return { error: `The code ${code} already exists.` };
    console.error("[coupons] create failed:", error.code, error.message);
    return { error: "We couldn't save the coupon. Please try again." };
  }

  revalidatePath("/admin/coupons");
  return { error: null, ok: true };
}

export async function setCouponActive(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 64);
  const active = field(form, "active") === "true";
  if (id) await supabase.from("coupons").update({ active }).eq("id", id);
  revalidatePath("/admin/coupons");
}

/** Only unused coupons can be deleted; used ones are paused to keep the order history. */
export async function deleteCoupon(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 64);
  if (!id) return;
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("coupon_id", id);
  if ((count ?? 0) > 0) {
    await supabase.from("coupons").update({ active: false }).eq("id", id);
  } else {
    await supabase.from("coupons").delete().eq("id", id);
  }
  revalidatePath("/admin/coupons");
}
