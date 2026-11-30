import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import DeleteLessonButton from "@/components/platform/DeleteLessonButton";
import LessonEditor from "@/components/platform/LessonEditor";
import type { Lesson } from "@/lib/lessons";
import { requireFaculty } from "@/lib/supabase/auth";
import { deleteLesson } from "../actions";

export const metadata: Metadata = {
  title: "Edit module",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function EditModulePage({
  params,
}: {
  params: Promise<{ id: string; lessonId: string }>;
}) {
  const { id, lessonId } = await params;
  const { supabase, profile } = await requireFaculty();

  const { data: course } = await supabase
    .from("courses")
    .select("id, title, slug")
    .eq("id", id)
    .eq("faculty_id", profile.id)
    .maybeSingle();
  if (!course) notFound();

  const { data } = await supabase
    .from("course_lessons")
    .select("*")
    .eq("id", lessonId)
    .eq("course_id", id)
    .maybeSingle();
  const lesson = (data as Lesson | null) ?? null;
  if (!lesson) notFound();

  return (
    <div className="relative pb-24 pt-28 md:pt-36">
      <div className="container-page">
        <div className="mx-auto max-w-4xl">
          <Link
            href={`/dashboard/faculty/courses/${id}/modules`}
            className="group inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-well-700"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-1" />
            All modules of {course.title}
          </Link>

          <h1 className="mt-7 text-3xl font-semibold leading-[1.12] sm:text-4xl">Edit module</h1>

          <LessonEditor lesson={lesson} courseSlug={course.slug} />

          <section className="mt-10 rounded-3xl border border-red-200/70 bg-white/85 p-6 shadow-soft sm:p-8">
            <h2 className="text-lg font-semibold">Delete module</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Removes this module, its PDF and students&apos; progress on it. This cannot be undone.
            </p>
            <form action={deleteLesson} className="mt-4">
              <input type="hidden" name="course_id" value={id} />
              <input type="hidden" name="lesson_id" value={lesson.id} />
              <DeleteLessonButton title={lesson.title} />
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
