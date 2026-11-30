"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/auth";

const UUID = /^[0-9a-f-]{36}$/i;
const SLUG = /^[a-z0-9-]{1,120}$/;

function read(form: FormData) {
  const courseId = String(form.get("course_id") ?? "");
  const lessonId = String(form.get("lesson_id") ?? "");
  const slug = String(form.get("slug") ?? "");
  const nextId = String(form.get("next_id") ?? "");
  if (!UUID.test(courseId) || !UUID.test(lessonId) || !SLUG.test(slug)) redirect("/dashboard/student");
  return { courseId, lessonId, slug, nextId: UUID.test(nextId) ? nextId : null };
}

/** Mark a module complete and move on to the next one. */
export async function completeLesson(form: FormData) {
  const { courseId, lessonId, slug, nextId } = read(form);
  const { supabase, profile } = await requireProfile();

  const { error } = await supabase
    .from("lesson_progress")
    .upsert(
      { student_id: profile.id, lesson_id: lessonId, course_id: courseId },
      { onConflict: "student_id,lesson_id", ignoreDuplicates: true },
    );

  revalidatePath(`/learn/${slug}`, "layout");
  revalidatePath("/dashboard/student");
  if (error) redirect(`/learn/${slug}/${lessonId}?error=progress`);
  redirect(nextId ? `/learn/${slug}/${nextId}` : `/learn/${slug}/${lessonId}?done=1`);
}

/** Undo "complete" on a module. */
export async function uncompleteLesson(form: FormData) {
  const { lessonId, slug } = read(form);
  const { supabase, profile } = await requireProfile();
  await supabase.from("lesson_progress").delete().eq("student_id", profile.id).eq("lesson_id", lessonId);
  revalidatePath(`/learn/${slug}`, "layout");
  revalidatePath("/dashboard/student");
  redirect(`/learn/${slug}/${lessonId}`);
}

/** Issue the certificate (the database checks every module is complete). */
export async function claimCertificate(form: FormData) {
  const { courseId, lessonId, slug } = read(form);
  const { supabase } = await requireProfile();

  const { data, error } = await supabase.rpc("claim_certificate", { p_course: courseId });
  if (error || typeof data !== "string") redirect(`/learn/${slug}/${lessonId}?error=certificate`);

  revalidatePath("/dashboard/student");
  redirect(`/certificates/${data}?new=1`);
}
