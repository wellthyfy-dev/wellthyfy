import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  FileText,
  Pencil,
  PlayCircle,
  Plus,
  Type,
} from "lucide-react";
import { fieldClass } from "@/components/platform/AuthForm";
import { EmptyState } from "@/components/platform/DashboardShell";
import { cn } from "@/lib/accents";
import type { Lesson } from "@/lib/lessons";
import { COURSE_STATUS_LABELS, type Course } from "@/lib/platform";
import { requireFaculty } from "@/lib/supabase/auth";
import { addLesson, moveLesson } from "./actions";

export const metadata: Metadata = {
  title: "Course modules",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const iconBtn =
  "grid size-8 place-items-center rounded-full border border-navy-200 bg-white text-navy-800 transition-colors hover:bg-navy-50 disabled:opacity-30";

export default async function CourseModulesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { id } = await params;
  const { notice, error } = await searchParams;
  const { supabase, profile } = await requireFaculty();

  const { data } = await supabase
    .from("courses")
    .select("*")
    .eq("id", id)
    .eq("faculty_id", profile.id)
    .maybeSingle();
  const course = (data as Course | null) ?? null;
  if (!course) notFound();

  const { data: rows } = await supabase
    .from("course_lessons")
    .select("*")
    .eq("course_id", course.id)
    .order("position")
    .order("created_at");
  const lessons = (rows ?? []) as Lesson[];

  return (
    <div className="relative pb-24 pt-28 md:pt-36">
      <div className="container-page">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/dashboard/faculty"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-well-700"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to dashboard
          </Link>

          <h1 className="mt-7 text-3xl font-semibold leading-[1.12] sm:text-4xl">
            Modules · <span className="text-gradient-brand">{course.title}</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base text-ink-soft">
            Build your recorded course one module at a time. Each module can have written content
            with images, a video and a PDF. Students who complete every module can claim a
            certificate.
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            Course status: <strong className="text-ink">{COURSE_STATUS_LABELS[course.status]}</strong>
            {course.status !== "published" && (
              <> — when your modules are ready, submit the course for review from your dashboard.</>
            )}
          </p>

          {notice === "deleted" && (
            <p
              role="status"
              className="mt-6 flex items-center gap-2.5 rounded-xl border border-well-200 bg-well-50 px-4 py-3 text-sm font-medium text-well-900"
            >
              <CheckCircle2 className="size-4.5 shrink-0 text-well-600" />
              Module deleted.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-6 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              <AlertCircle className="size-4.5 shrink-0 text-red-600" />
              {error === "title" ? "Give the module a title (at least 2 characters)." : "Could not add the module. Please try again."}
            </p>
          )}

          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-xl font-semibold sm:text-2xl">
                {lessons.length} module{lessons.length === 1 ? "" : "s"}
              </h2>
              {lessons.length > 0 && (
                <Link
                  href={`/learn/${course.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-navy-200 bg-white px-4 py-2 text-xs font-semibold text-navy-800 transition-colors hover:bg-navy-50"
                >
                  <Eye className="size-3.5" />
                  Preview as student
                </Link>
              )}
            </div>

            {lessons.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="No modules yet"
                  body="Add your first module below — for example “Introduction”. You can write the content, attach a video and a PDF on the next screen."
                />
              </div>
            ) : (
              <ol className="mt-5 grid gap-3">
                {lessons.map((l, i) => (
                  <li
                    key={l.id}
                    className="flex flex-wrap items-center gap-4 rounded-2xl border border-navy-900/7 bg-white/85 p-4 shadow-soft backdrop-blur-sm sm:p-5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-50 text-sm font-semibold text-navy-800">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{l.title}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                        <Part on={Boolean(l.body_md)} icon={Type} label="Text" />
                        <Part on={Boolean(l.video_url)} icon={PlayCircle} label="Video" />
                        <Part on={Boolean(l.pdf_path)} icon={FileText} label="PDF" />
                        {l.is_preview && (
                          <span className="rounded-full border border-gold-200 bg-gold-50 px-2 py-0.5 font-semibold text-gold-800">
                            Free preview
                          </span>
                        )}
                        {!l.body_md && !l.video_url && !l.pdf_path && (
                          <span className="font-semibold text-red-700">Empty — add content</span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <form action={moveLesson}>
                        <input type="hidden" name="course_id" value={course.id} />
                        <input type="hidden" name="lesson_id" value={l.id} />
                        <input type="hidden" name="dir" value="up" />
                        <button type="submit" disabled={i === 0} aria-label="Move up" className={iconBtn}>
                          <ArrowUp className="size-4" />
                        </button>
                      </form>
                      <form action={moveLesson}>
                        <input type="hidden" name="course_id" value={course.id} />
                        <input type="hidden" name="lesson_id" value={l.id} />
                        <input type="hidden" name="dir" value="down" />
                        <button
                          type="submit"
                          disabled={i === lessons.length - 1}
                          aria-label="Move down"
                          className={iconBtn}
                        >
                          <ArrowDown className="size-4" />
                        </button>
                      </form>
                      <Link
                        href={`/dashboard/faculty/courses/${course.id}/modules/${l.id}`}
                        className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-4 py-2 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5"
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="mt-10 rounded-3xl border border-navy-900/7 bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
            <h2 className="text-xl font-semibold">Add a module</h2>
            <form action={addLesson} className="mt-4 flex flex-wrap gap-3">
              <input type="hidden" name="course_id" value={course.id} />
              <input
                name="title"
                required
                minLength={2}
                maxLength={160}
                placeholder={`e.g. ${lessons.length === 0 ? "Introduction" : `Part ${lessons.length + 1}`}`}
                className={cn(fieldClass, "min-w-0 flex-1 basis-64")}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-5 py-3 text-sm font-semibold text-white shadow-glow-green transition-transform hover:-translate-y-0.5"
              >
                <Plus className="size-4" />
                Add module
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function Part({ on, icon: Icon, label }: { on: boolean; icon: typeof Type; label: string }) {
  if (!on) return null;
  return (
    <span className="inline-flex items-center gap-1 font-medium text-well-800">
      <Icon className="size-3.5" />
      {label}
    </span>
  );
}
