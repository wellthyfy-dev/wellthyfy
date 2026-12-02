"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LESSON_PDF, videoEmbed, type Lesson } from "@/lib/lessons";
import { requireFaculty } from "@/lib/supabase/auth";

export type LessonFormState = { error: string | null; saved: boolean };

const text = (form: FormData, key: string, max: number) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

const UUID = /^[0-9a-f-]{36}$/i;

const listPath = (courseId: string) => `/dashboard/faculty/courses/${courseId}/modules`;

/** The faculty's own course, or back to the dashboard. */
async function ownCourse(courseId: string) {
  const ctx = await requireFaculty();
  if (!UUID.test(courseId)) redirect("/dashboard/faculty");
  const { data } = await ctx.supabase
    .from("courses")
    .select("id, slug")
    .eq("id", courseId)
    .eq("faculty_id", ctx.profile.id)
    .maybeSingle();
  if (!data) redirect("/dashboard/faculty");
  return { ...ctx, course: data as { id: string; slug: string } };
}

function refresh(courseId: string, slug: string) {
  revalidatePath(listPath(courseId));
  revalidatePath(`/courses/${slug}`);
  revalidatePath(`/learn/${slug}`, "layout");
}

// ── Add ──────────────────────────────────────────────────────────────────────

export async function addLesson(form: FormData) {
  const courseId = text(form, "course_id", 64);
  const { supabase, course } = await ownCourse(courseId);
  const title = text(form, "title", 160);
  if (title.length < 2) redirect(`${listPath(courseId)}?error=title`);

  const { data: last } = await supabase
    .from("course_lessons")
    .select("position")
    .eq("course_id", courseId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("course_lessons")
    .insert({ course_id: courseId, title, position: ((last?.position as number) ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !data) redirect(`${listPath(courseId)}?error=save`);

  refresh(courseId, course.slug);
  redirect(`${listPath(courseId)}/${data.id}`);
}

// ── Save ─────────────────────────────────────────────────────────────────────

export async function saveLesson(_prev: LessonFormState, form: FormData): Promise<LessonFormState> {
  const courseId = text(form, "course_id", 64);
  const lessonId = text(form, "lesson_id", 64);
  const { supabase, course } = await ownCourse(courseId);

  const title = text(form, "title", 160);
  const body = String(form.get("body_md") ?? "").slice(0, 100_000).trim();
  const videoUrl = text(form, "video_url", 500);
  const pdfPath = text(form, "pdf_path", 260);
  const pdfName = text(form, "pdf_name", 200);
  const isPreview = form.get("is_preview") === "on";

  if (title.length < 2) return { error: "Give the module a title.", saved: false };
  if (videoUrl && !videoEmbed(videoUrl)) {
    return {
      error:
        "That video link isn't supported. Use a YouTube (Unlisted), Vimeo, VideoPress, Bunny Stream or Google Drive link, or a direct .mp4 link.",
      saved: false,
    };
  }
  if (pdfPath && !pdfPath.startsWith(`${courseId}/`)) {
    return { error: "That PDF upload didn't belong to this course. Please upload it again.", saved: false };
  }
  if (!body && !videoUrl && !pdfPath) {
    return { error: "Add some text, a video or a PDF so students have something to learn.", saved: false };
  }

  const { data: before } = await supabase
    .from("course_lessons")
    .select("pdf_path")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (!before) return { error: "That module no longer exists.", saved: false };

  const { error } = await supabase
    .from("course_lessons")
    .update({
      title,
      body_md: body || null,
      video_url: videoUrl || null,
      pdf_path: pdfPath || null,
      pdf_name: pdfPath ? pdfName || "Module notes.pdf" : null,
      is_preview: isPreview,
    })
    .eq("id", lessonId)
    .eq("course_id", courseId);
  if (error) return { error: "Could not save the module. Please try again.", saved: false };

  // The previous PDF is no longer referenced.
  const oldPdf = (before as Pick<Lesson, "pdf_path">).pdf_path;
  if (oldPdf && oldPdf !== pdfPath) {
    await supabase.storage.from(LESSON_PDF.bucket).remove([oldPdf]);
  }

  refresh(courseId, course.slug);
  return { error: null, saved: true };
}

// ── Delete ───────────────────────────────────────────────────────────────────

export async function deleteLesson(form: FormData) {
  const courseId = text(form, "course_id", 64);
  const lessonId = text(form, "lesson_id", 64);
  const { supabase, course } = await ownCourse(courseId);

  const { data } = await supabase
    .from("course_lessons")
    .delete()
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .select("pdf_path")
    .maybeSingle();
  const pdf = (data as Pick<Lesson, "pdf_path"> | null)?.pdf_path;
  if (pdf) await supabase.storage.from(LESSON_PDF.bucket).remove([pdf]);

  refresh(courseId, course.slug);
  redirect(`${listPath(courseId)}?notice=deleted`);
}

// ── Reorder ──────────────────────────────────────────────────────────────────

export async function moveLesson(form: FormData) {
  const courseId = text(form, "course_id", 64);
  const lessonId = text(form, "lesson_id", 64);
  const dir = form.get("dir") === "up" ? -1 : 1;
  const { supabase, course } = await ownCourse(courseId);

  const { data } = await supabase
    .from("course_lessons")
    .select("id, position")
    .eq("course_id", courseId)
    .order("position")
    .order("created_at");
  const ids = ((data ?? []) as { id: string }[]).map((l) => l.id);
  const i = ids.indexOf(lessonId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) redirect(listPath(courseId));

  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(
    ids.map((id, idx) =>
      supabase.from("course_lessons").update({ position: idx + 1 }).eq("id", id).eq("course_id", courseId),
    ),
  );

  refresh(courseId, course.slug);
  redirect(listPath(courseId));
}
