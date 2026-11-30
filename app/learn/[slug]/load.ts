import { cache } from "react";
import type { Lesson } from "@/lib/lessons";
import type { Course } from "@/lib/platform";
import { getSessionProfile } from "@/lib/supabase/auth";

/**
 * Everything the course player needs, loaded once per request.
 * `lessons` only contains rows the viewer may read (RLS): all of them for
 * enrolled students, the faculty and admins; free previews for everyone else.
 */
export const loadLearning = cache(async (slug: string) => {
  const { supabase, user, profile } = await getSessionProfile();

  const { data: courseRow } = await supabase.from("courses").select("*").eq("slug", slug).maybeSingle();
  const course = (courseRow as Course | null) ?? null;
  if (!course) return null;

  const [{ data: access }, { data: outlineRows }, { data: lessonRows }] = await Promise.all([
    supabase.rpc("can_access_course", { p_course: course.id }),
    supabase.rpc("course_outline", { p_course: course.id }),
    supabase.from("course_lessons").select("*").eq("course_id", course.id).order("position").order("created_at"),
  ]);

  const outline = (outlineRows ?? []) as {
    id: string;
    title: string;
    has_video: boolean;
    has_pdf: boolean;
    is_preview: boolean;
  }[];
  const lessons = (lessonRows ?? []) as Lesson[];

  let completed = new Set<string>();
  let certificateCode: string | null = null;
  if (user) {
    const [{ data: prog }, { data: cert }] = await Promise.all([
      supabase.from("lesson_progress").select("lesson_id").eq("student_id", user.id).eq("course_id", course.id),
      supabase.from("certificates").select("code").eq("student_id", user.id).eq("course_id", course.id).maybeSingle(),
    ]);
    completed = new Set(((prog ?? []) as { lesson_id: string }[]).map((p) => p.lesson_id));
    certificateCode = (cert as { code: string } | null)?.code ?? null;
  }

  const hasAccess = access === true;
  const isStaff = Boolean(profile?.is_admin) || (profile != null && course.faculty_id === profile.id);

  return {
    supabase,
    user,
    profile,
    course,
    outline,
    lessons,
    completed,
    certificateCode,
    hasAccess,
    /** Faculty/admin previewing: progress and certificates are for students only. */
    isStaff,
  };
});
