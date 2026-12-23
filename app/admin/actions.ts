"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FacultyApplication } from "@/lib/faculty";
import {
  applicationApprovedEmail,
  applicationRejectedEmail,
  courseApprovedEmail,
  courseRejectedEmail,
} from "@/lib/faculty-emails";
import { adminRecipients, sendMail } from "@/lib/mailer";
import {
  newStudentFacultyEmail,
  paymentRejectedEmail,
  paymentVerifiedEmail,
} from "@/lib/order-emails";
import type { CourseStatus, OrderStatus } from "@/lib/platform";
import { siteOrigin } from "@/lib/site-origin";
import { requireAdmin } from "@/lib/supabase/auth";

export type ReviewState = { error: string | null };

const field = (form: FormData, key: string, max = 1000) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

function revalidatePublic() {
  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard/faculty");
}

// ── Faculty applications ─────────────────────────────────────────────────────

/**
 * Approve an applicant.
 *
 * The database function stores the account email (the applicant's own address;
 * blank means the contact email they applied with) and the private invite
 * token in one transaction. Only after that succeeds do we email the applicant.
 * No course is created here — faculty create courses after signing up, and
 * each one is reviewed separately.
 */
export async function approveApplication(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const { supabase } = await requireAdmin();

  const id = field(form, "id", 60);
  const email = field(form, "assigned_email", 200).toLowerCase();
  const note = field(form, "note");

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: "Enter a valid email address for the faculty account." };
  }

  const { data, error } = await supabase.rpc("approve_faculty_application", {
    p_id: id,
    p_email: email || null,
    p_note: note || null,
  });
  if (error) return { error: error.message };

  const { token, email: accountEmail } = data as { token: string; email: string };

  const { data: app } = await supabase
    .from("faculty_applications")
    .select("full_name, contact_email")
    .eq("id", id)
    .single();

  let mailed = false;
  if (app) {
    const origin = await siteOrigin();
    const result = await sendMail({
      to: app.contact_email,
      replyTo: adminRecipients(),
      ...applicationApprovedEmail({
        fullName: app.full_name,
        facultyEmail: accountEmail,
        joinUrl: `${origin}/faculty/join?token=${token}`,
        loginUrl: `${origin}/faculty`,
        note: note || null,
      }),
    });
    mailed = result.ok;
    if (!result.ok) console.warn("[admin] approval email failed:", result.error);
  }

  revalidatePath("/admin", "layout");
  redirect(`/admin/applications/${id}?notice=${mailed ? "approved" : "approved-nomail"}`);
}

export async function rejectApplication(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const { supabase } = await requireAdmin();

  const id = field(form, "id", 60);
  const note = field(form, "note");

  const { data: app } = await supabase
    .from("faculty_applications")
    .select("full_name, contact_email")
    .eq("id", id)
    .single();

  const { error } = await supabase.rpc("reject_faculty_application", {
    p_id: id,
    p_note: note || null,
  });
  if (error) return { error: error.message };

  let mailed = false;
  if (app) {
    const result = await sendMail({
      to: app.contact_email,
      replyTo: adminRecipients(),
      ...applicationRejectedEmail({ fullName: app.full_name, note: note || null }),
    });
    mailed = result.ok;
    if (!result.ok) console.warn("[admin] rejection email failed:", result.error);
  }

  revalidatePath("/admin", "layout");
  redirect(`/admin/applications/${id}?notice=${mailed ? "rejected" : "rejected-nomail"}`);
}

/** Re-send the approval email (new inbox, lost message, etc.). */
export async function resendInvite(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);

  const { data } = await supabase
    .from("faculty_applications")
    .select("*")
    .eq("id", id)
    .eq("status", "approved")
    .maybeSingle();
  const app = data as FacultyApplication | null;
  if (!app?.invite_token || !app.assigned_email || app.faculty_user_id) {
    redirect(`/admin/applications/${id}?notice=resend-unavailable`);
  }

  const origin = await siteOrigin();
  const result = await sendMail({
    to: app.contact_email,
    replyTo: adminRecipients(),
    ...applicationApprovedEmail({
      fullName: app.full_name,
      facultyEmail: app.assigned_email,
      joinUrl: `${origin}/faculty/join?token=${app.invite_token}`,
      loginUrl: `${origin}/faculty`,
      note: app.admin_note,
    }),
  });

  redirect(`/admin/applications/${id}?notice=${result.ok ? "resent" : "resend-failed"}`);
}

/**
 * Edit an application's details. For an approved application with no account
 * yet, the account email can change too, and the invitation can be
 * (re)sent to the contact email in the same step.
 */
export async function updateFacultyApplication(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);
  const assigned = field(form, "assigned_email", 200).toLowerCase();
  const back = (notice: string) => `/admin/applications/${id}?notice=${notice}`;

  if (assigned && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(assigned)) redirect(back("edit-domain"));

  const { data: before } = await supabase
    .from("faculty_applications")
    .select("assigned_email")
    .eq("id", id)
    .maybeSingle();

  const { data: token, error } = await supabase.rpc("admin_update_faculty_application", {
    p_id: id,
    p_full_name: field(form, "full_name", 120),
    p_contact_email: field(form, "contact_email", 200),
    p_phone: field(form, "phone", 30),
    p_whatsapp: field(form, "whatsapp", 30),
    p_address: field(form, "address", 500),
    p_qualification: field(form, "qualification", 1000),
    p_experience: field(form, "experience", 3000),
    p_assigned_email: assigned,
  });
  if (error) {
    console.warn("[admin] edit application failed:", error.message);
    const m = error.message;
    redirect(
      back(
        /already/i.test(m)
          ? "edit-taken"
          : /check constraint|violates/i.test(m)
            ? "edit-invalid"
            : "edit-failed",
      ),
    );
  }
  revalidatePath("/admin", "layout");

  const mailChanged = Boolean(assigned) && assigned !== (before?.assigned_email ?? "").toLowerCase();
  const wantsInvite = form.get("send_invite") === "on" || mailChanged;
  if (typeof token !== "string" || !wantsInvite) redirect(back("edited"));

  const { data } = await supabase.from("faculty_applications").select("*").eq("id", id).maybeSingle();
  const app = data as FacultyApplication;
  const origin = await siteOrigin();
  const result = await sendMail({
    to: app.contact_email,
    replyTo: adminRecipients(),
    ...applicationApprovedEmail({
      fullName: app.full_name,
      facultyEmail: app.assigned_email ?? assigned,
      joinUrl: `${origin}/faculty/join?token=${token}`,
      loginUrl: `${origin}/faculty`,
      note: app.admin_note,
    }),
  });

  redirect(back(result.ok ? (mailChanged ? "edited-new-link" : "edited-sent") : "edited-nomail"));
}

// ── Course review ────────────────────────────────────────────────────────────

/** Loads what the decision emails need: the course and its faculty's contact. */
async function courseForDecision(
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  id: string,
) {
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, slug, status, faculty_id, faculty_name")
    .eq("id", id)
    .maybeSingle();
  if (!course) return null;
  const { data: faculty } = course.faculty_id
    ? await supabase
        .from("profiles")
        .select("email, full_name")
        .eq("id", course.faculty_id)
        .maybeSingle()
    : { data: null };
  return { course, faculty };
}

export async function approveCourse(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);

  const found = await courseForDecision(supabase, id);
  if (!found) return { error: "That course was not found." };
  if (found.course.status !== "pending_review") {
    return { error: "This course is not waiting for review." };
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("courses")
    .update({ status: "published", published_at: now, reviewed_at: now, review_note: null })
    .eq("id", id)
    .eq("status", "pending_review");
  if (error) return { error: error.message };

  let mailed = !found.faculty;
  if (found.faculty) {
    const origin = await siteOrigin();
    const result = await sendMail({
      to: found.faculty.email,
      replyTo: adminRecipients(),
      ...courseApprovedEmail({
        fullName: found.faculty.full_name || found.course.faculty_name || "there",
        title: found.course.title,
        courseUrl: `${origin}/courses/${found.course.slug}`,
      }),
    });
    mailed = result.ok;
    if (!result.ok) console.warn("[admin] course approval email failed:", result.error);
  }

  revalidatePublic();
  revalidatePath(`/courses/${found.course.slug}`);
  redirect(`/admin/courses/${id}?notice=${mailed ? "approved" : "approved-nomail"}`);
}

export async function rejectCourse(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);
  const note = field(form, "note");

  if (note.length < 5) {
    return { error: "Tell the faculty what to change — it is shown to them." };
  }

  const found = await courseForDecision(supabase, id);
  if (!found) return { error: "That course was not found." };
  if (found.course.status !== "pending_review") {
    return { error: "This course is not waiting for review." };
  }

  const { error } = await supabase
    .from("courses")
    .update({
      status: "rejected",
      published_at: null,
      reviewed_at: new Date().toISOString(),
      review_note: note,
    })
    .eq("id", id)
    .eq("status", "pending_review");
  if (error) return { error: error.message };

  let mailed = !found.faculty;
  if (found.faculty) {
    const origin = await siteOrigin();
    const result = await sendMail({
      to: found.faculty.email,
      replyTo: adminRecipients(),
      ...courseRejectedEmail({
        fullName: found.faculty.full_name || found.course.faculty_name || "there",
        title: found.course.title,
        note,
        dashboardUrl: `${origin}/dashboard/faculty`,
      }),
    });
    mailed = result.ok;
    if (!result.ok) console.warn("[admin] course rejection email failed:", result.error);
  }

  revalidatePublic();
  redirect(`/admin/courses/${id}?notice=${mailed ? "rejected" : "rejected-nomail"}`);
}

// ── Payments and live courses ────────────────────────────────────────────────

export async function setOrderStatusAdmin(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);
  const status = field(form, "status", 20) as OrderStatus;
  if (!id || !["pending", "verified", "rejected"].includes(status)) return;

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, status, course_id, faculty_id, batch_id, course_title, amount_inr, utr, payer_note, student_name, student_email, student_whatsapp",
    )
    .eq("id", id)
    .maybeSingle();
  if (!order || order.status === status) return;

  await supabase
    .from("orders")
    .update({ status, reviewed_at: new Date().toISOString() })
    .eq("id", id);

  // Tell the student (and, once verified, the course's faculty). Email is a
  // courtesy: the status change has already been saved.
  if (status !== "pending" && order.student_email) {
    const origin = await siteOrigin();
    const [{ data: course }, { data: faculty }, { data: batch }] = await Promise.all([
      supabase.from("courses").select("slug").eq("id", order.course_id).maybeSingle(),
      order.faculty_id
        ? supabase
            .from("profiles")
            .select("email, full_name")
            .eq("id", order.faculty_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      order.batch_id
        ? supabase
            .from("batches")
            .select("name, mode, start_date, days, start_time, duration_min, venue")
            .eq("id", order.batch_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const mail = { ...order, batch };
    const courseUrl = course?.slug ? `${origin}/courses/${course.slug}` : null;

    const mails = [
      sendMail({
        to: order.student_email,
        replyTo: adminRecipients(),
        ...(status === "verified"
          ? paymentVerifiedEmail(mail, origin, courseUrl)
          : paymentRejectedEmail(mail, origin)),
      }),
    ];
    if (status === "verified" && faculty?.email) {
      mails.push(
        sendMail({
          to: faculty.email,
          replyTo: adminRecipients(),
          ...newStudentFacultyEmail(mail, faculty.full_name, origin),
        }),
      );
    }
    for (const result of await Promise.all(mails)) {
      if (!result.ok) console.warn("[admin] payment email failed:", result.error);
    }
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard/student");
  revalidatePath("/dashboard/faculty");
  // Seats left on the public course page change with every decision.
  if (order.batch_id) revalidatePath("/courses/[slug]", "page");
}

/** Take a live course off the site, or put a previously approved one back. */
export async function setCourseStatusAdmin(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = field(form, "id", 60);
  const status = field(form, "status", 20) as CourseStatus;
  if (!id || !["draft", "published", "archived"].includes(status)) return;

  await supabase
    .from("courses")
    .update({
      status,
      published_at: status === "published" ? new Date().toISOString() : null,
      ...(status === "published"
        ? { reviewed_at: new Date().toISOString(), review_note: null }
        : {}),
    })
    .eq("id", id);

  revalidatePublic();
}
