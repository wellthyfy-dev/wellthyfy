"use server";

import { revalidatePath } from "next/cache";
import { adminRecipients, sendMail } from "@/lib/mailer";
import {
  enrollmentReceivedEmail,
  newEnrollmentAdminEmail,
  newStudentFacultyEmail,
  paymentVerifiedEmail,
} from "@/lib/order-emails";
import QRCode from "qrcode";
import { COUPON_CODE, normalizeCouponCode, upiLink, type CouponQuote } from "@/lib/platform";
import { siteOrigin } from "@/lib/site-origin";
import { getSessionProfile, requireProfile } from "@/lib/supabase/auth";

export type EnrollState = { error: string | null; ok?: boolean };

export type CouponResult =
  | {
      ok: true;
      code: string;
      listInr: number;
      discountInr: number;
      finalInr: number;
      /** UPI QR for the discounted amount (empty when the course becomes free). */
      qrSvg: string;
    }
  | { ok: false; error: string };

/**
 * Previews a coupon for the signed-in student. Only a preview: every order
 * path asks the database again, so a stale or edited result changes nothing.
 */
export async function quoteCoupon(courseId: string, rawCode: string): Promise<CouponResult> {
  const code = normalizeCouponCode(rawCode);
  if (!COUPON_CODE.test(code)) return { ok: false, error: "That coupon code isn't valid." };

  const { supabase, user } = await getSessionProfile();
  if (!user) return { ok: false, error: "Please sign in to use a coupon." };

  const { data, error } = await supabase.rpc("coupon_quote", { p_course: courseId, p_code: code });
  const q = ((data ?? []) as CouponQuote[])[0];
  if (error || !q) return { ok: false, error: "We couldn't check that code. Please try again." };
  if (q.error || !q.code || q.final_inr == null || q.list_inr == null) {
    return { ok: false, error: q.error ?? "That coupon code isn't valid." };
  }

  let qrSvg = "";
  if (q.final_inr > 0) {
    const { data: course } = await supabase.from("courses").select("title").eq("id", courseId).maybeSingle();
    qrSvg = await QRCode.toString(upiLink({ amount: q.final_inr, note: course?.title ?? "Wellthyfy course" }), {
      type: "svg",
      margin: 1,
      color: { dark: "#16202B", light: "#FFFFFF" },
    });
  }

  return {
    ok: true,
    code: q.code,
    listInr: q.list_inr,
    discountInr: q.discount_inr,
    finalInr: q.final_inr,
    qrSvg,
  };
}

/** Enrols at once when a 100% coupon makes the course free. */
export async function enrolFreeWithCoupon(input: {
  courseId: string;
  slug: string;
  batchId: string | null;
  code: string;
}): Promise<EnrollState> {
  const { supabase } = await requireProfile();
  const code = normalizeCouponCode(input.code);
  if (!COUPON_CODE.test(code)) return { error: "That coupon code isn't valid." };

  const { data: orderId, error } = await supabase.rpc("enrol_free_with_coupon", {
    p_course: input.courseId,
    p_code: code,
    p_batch: input.batchId || null,
  });
  if (error || typeof orderId !== "string") {
    // 23514 / 23505 / 42501 carry a message written for the student.
    if (error && ["23514", "23505", "42501", "22023"].includes(error.code ?? "")) {
      return { error: error.message };
    }
    return { error: "We couldn't complete your enrolment. Please try again." };
  }

  // Enrolled; emails are a courtesy and never undo it.
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, course_title, amount_inr, utr, student_name, student_email, student_whatsapp, faculty_id, batch_id",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (order) {
    const [{ data: batch }, { data: faculty }] = await Promise.all([
      order.batch_id
        ? supabase
            .from("batches")
            .select("name, mode, start_date, days, start_time, duration_min, venue")
            .eq("id", order.batch_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      // RLS hides other profiles from students; the faculty email is best-effort.
      order.faculty_id
        ? supabase.from("profiles").select("email, full_name").eq("id", order.faculty_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const origin = await siteOrigin();
    const mail = { ...order, batch };
    const admins = adminRecipients();
    const sends = [];
    if (order.student_email) {
      sends.push(
        sendMail({
          to: order.student_email,
          replyTo: admins,
          ...paymentVerifiedEmail(mail, origin, `${origin}/courses/${input.slug}`),
        }),
      );
    }
    if (admins.length) {
      sends.push(
        sendMail({
          to: admins,
          replyTo: order.student_email ?? undefined,
          ...newEnrollmentAdminEmail({ ...mail, payer_note: `Free with coupon ${code}` }, origin),
        }),
      );
    }
    if (faculty?.email) {
      sends.push(
        sendMail({
          to: faculty.email,
          replyTo: admins,
          ...newStudentFacultyEmail(mail, faculty.full_name, origin),
        }),
      );
    }
    for (const r of await Promise.all(sends)) {
      if (!r.ok) console.warn("[coupon] enrolment email failed:", r.error);
    }
  }

  revalidatePath(`/courses/${input.slug}`);
  revalidatePath("/dashboard/student");
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard/faculty");
  return { error: null, ok: true };
}

/**
 * Records a manual-UPI enrolment. The student pays out of band and submits the
 * UTR; a Wellthyfy admin verifies it (Admin → Payments). The team is alerted by
 * email and the student gets a receipt. Amount and faculty are
 * read from the course row server-side so neither can be forged by the client.
 */
export async function submitEnrollment(_prev: EnrollState, form: FormData): Promise<EnrollState> {
  const { supabase, profile } = await requireProfile();

  const courseId = String(form.get("course_id") ?? "");
  const slug = String(form.get("slug") ?? "");
  const batchId = String(form.get("batch_id") ?? "").trim() || null;
  const utr = String(form.get("utr") ?? "").trim();
  const note = String(form.get("payer_note") ?? "")
    .trim()
    .slice(0, 300);

  if (!courseId) return { error: "Missing course." };
  if (!/^[A-Za-z0-9]{8,30}$/.test(utr)) {
    return { error: "Enter the UTR / reference number exactly as your bank shows it." };
  }

  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id, title, price_inr, faculty_id, status")
    .eq("id", courseId)
    .maybeSingle();

  if (courseError || !course) return { error: "That course is no longer available." };
  if (course.status !== "published") return { error: "That course is not open for enrolment." };
  if (course.faculty_id === profile.id) {
    return { error: "You cannot enrol in your own course." };
  }

  // Courses that run in batches need one picked; the database enforces seats.
  const { data: openBatches } = await supabase
    .from("batches")
    .select("id, name, mode, start_date, days, start_time, duration_min, venue")
    .eq("course_id", course.id)
    .eq("status", "open");
  const batch = batchId ? (openBatches ?? []).find((b) => b.id === batchId) : null;
  if ((openBatches ?? []).length > 0 && !batch) {
    return { error: "Choose the batch you want to join." };
  }

  // Coupon: priced by the database; the orders guard re-checks it on insert.
  let amount = course.price_inr as number;
  let discount = 0;
  let couponId: string | null = null;
  const code = normalizeCouponCode(form.get("coupon_code"));
  if (code) {
    const { data: quoted } = await supabase.rpc("coupon_quote", { p_course: course.id, p_code: code });
    const q = ((quoted ?? []) as CouponQuote[])[0];
    if (!q || q.error || !q.coupon_id || q.final_inr == null) {
      return { error: q?.error ?? "That coupon code isn't valid." };
    }
    if (q.final_inr === 0) {
      return { error: "This coupon makes the course free. Use the “Enrol for free” button instead." };
    }
    amount = q.final_inr;
    discount = q.discount_inr;
    couponId = q.coupon_id;
  }

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      course_id: course.id,
      student_id: profile.id,
      faculty_id: course.faculty_id,
      course_title: course.title,
      amount_inr: amount,
      discount_inr: discount,
      coupon_id: couponId,
      student_name: profile.full_name,
      student_email: profile.email,
      student_whatsapp: profile.whatsapp,
      utr,
      payer_note: note || null,
      batch_id: batch?.id ?? null,
    })
    .select(
      "id, course_title, amount_inr, utr, payer_note, student_name, student_email, student_whatsapp",
    )
    .single();

  if (error) {
    if (error.code === "23505") return { error: "You have already enrolled in this course." };
    // Raised by the seat-limit check (e.g. the last seat just went).
    if (error.code === "23514") return { error: error.message };
    return { error: "We couldn't save your enrolment. Please try again." };
  }

  // The enrolment is saved; email is a courtesy and must never fail it.
  if (order) {
    const mail = {
      ...order,
      batch,
      payer_note: [order.payer_note, code ? `Coupon ${code}: ₹${discount} off` : null]
        .filter(Boolean)
        .join(" · ") || null,
    };
    const origin = await siteOrigin();
    const admins = adminRecipients();
    const [adminMail, studentMail] = await Promise.all([
      admins.length
        ? sendMail({
            to: admins,
            replyTo: order.student_email ?? undefined,
            ...newEnrollmentAdminEmail(mail, origin),
          })
        : Promise.resolve({ ok: false as const, error: "no admin recipients configured" }),
      order.student_email
        ? sendMail({
            to: order.student_email,
            replyTo: admins,
            ...enrollmentReceivedEmail(mail, origin),
          })
        : Promise.resolve({ ok: false as const, error: "student has no email" }),
    ]);
    if (!adminMail.ok) console.warn("[enrol] admin alert not sent:", adminMail.error);
    if (!studentMail.ok) console.warn("[enrol] receipt not sent:", studentMail.error);
  }

  revalidatePath(`/courses/${slug}`);
  revalidatePath("/dashboard/student");
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard/faculty");
  return { error: null, ok: true };
}
