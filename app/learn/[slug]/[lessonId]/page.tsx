import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Lock,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import Markdown from "@/components/platform/Markdown";
import VideoPlayer from "@/components/platform/VideoPlayer";
import { cn } from "@/lib/accents";
import { LESSON_PDF, percent } from "@/lib/lessons";
import { formatINR } from "@/lib/platform";
import { claimCertificate, completeLesson, uncompleteLesson } from "../../actions";
import { loadLearning } from "../load";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}): Promise<Metadata> {
  const { slug, lessonId } = await params;
  const data = await loadLearning(slug);
  const title = data?.outline.find((l) => l.id === lessonId)?.title;
  return {
    title: title ? `${title} · ${data?.course.title}` : "Course",
    robots: { index: false, follow: false },
  };
}

const ERRORS: Record<string, string> = {
  progress: "We couldn't save your progress. Please try again.",
  certificate: "Complete every module to unlock your certificate.",
};

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const { slug, lessonId } = await params;
  const { error } = await searchParams;
  const data = await loadLearning(slug);
  if (!data) notFound();

  const { supabase, user, course, outline, lessons, completed, certificateCode, hasAccess, isStaff } = data;
  const index = outline.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();

  const lesson = lessons.find((l) => l.id === lessonId);
  // Not enrolled and not a free preview: back to the course page to enrol.
  if (!lesson) redirect(user ? `/courses/${slug}` : `/student?next=${encodeURIComponent(`/learn/${slug}/${lessonId}`)}`);

  const prev = outline[index - 1];
  const next = outline[index + 1];
  const isStudent = hasAccess && !isStaff;
  const doneCount = outline.filter((l) => completed.has(l.id)).length;
  const pct = percent(doneCount, outline.length);
  const allDone = outline.length > 0 && doneCount === outline.length;
  const isDone = completed.has(lesson.id);

  const pdfUrl =
    lesson.pdf_path && hasAccess
      ? (
          await supabase.storage
            .from(LESSON_PDF.bucket)
            .createSignedUrl(lesson.pdf_path, 60 * 60, { download: lesson.pdf_name ?? "notes.pdf" })
        ).data?.signedUrl
      : null;

  const hidden = (
    <>
      <input type="hidden" name="course_id" value={course.id} />
      <input type="hidden" name="lesson_id" value={lesson.id} />
      <input type="hidden" name="slug" value={slug} />
    </>
  );

  return (
    <div className="relative pb-24 pt-24 md:pt-28">
      <div className="mx-auto grid w-full max-w-[90rem] gap-8 px-4 sm:px-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-0 lg:px-0">
        {/* ── Outline ── */}
        <aside className="lg:sticky lg:top-24 lg:h-[calc(100svh-6rem)] lg:overflow-y-auto lg:border-r lg:border-navy-900/8 lg:px-6 lg:py-8">
          <Link
            href={hasAccess && !isStaff ? "/dashboard/student" : `/courses/${slug}`}
            className="group inline-flex items-center gap-2 text-xs font-semibold text-ink-soft hover:text-well-700"
          >
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
            {hasAccess && !isStaff ? "My learning" : "Course page"}
          </Link>
          <p className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{course.title}</p>

          {isStudent && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
                <span>
                  {doneCount}/{outline.length} complete
                </span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-900/8">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-well-500 to-navy-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
          {isStaff && (
            <p className="mt-4 rounded-xl border border-gold-200 bg-gold-50 px-3 py-2 text-xs text-gold-900">
              Preview mode — this is what enrolled students see.
            </p>
          )}

          <nav aria-label="Modules" className="mt-5">
            <ol className="grid gap-1">
              {outline.map((l) => {
                const active = l.id === lesson.id;
                const locked = !hasAccess && !l.is_preview;
                const done = completed.has(l.id);
                const Icon = locked ? Lock : done ? CheckCircle2 : Circle;
                const row = (
                  <span
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
                      active ? "bg-well-50 font-semibold text-ink ring-1 ring-well-200" : "text-ink-soft",
                      !active && !locked && "hover:bg-white/80 hover:text-navy-800",
                      locked && "opacity-60",
                    )}
                  >
                    <Icon
                      className={cn("mt-0.5 size-4 shrink-0", done ? "text-well-600" : "text-navy-900/35")}
                      strokeWidth={2.2}
                    />
                    <span className="min-w-0">
                      {l.title}
                      {l.is_preview && !hasAccess && (
                        <span className="ml-1.5 text-[10px] font-semibold uppercase text-gold-700">Preview</span>
                      )}
                    </span>
                  </span>
                );
                return (
                  <li key={l.id}>
                    {locked ? row : <Link href={`/learn/${slug}/${l.id}`}>{row}</Link>}
                  </li>
                );
              })}
            </ol>
          </nav>

          {isStudent && (
            <div className="mt-6 rounded-2xl border border-gold-200 bg-gradient-to-br from-gold-50 to-white p-4">
              <Award className="size-5 text-gold-700" />
              {certificateCode ? (
                <>
                  <p className="mt-2 text-sm font-semibold text-ink">Certificate earned</p>
                  <Link
                    href={`/certificates/${certificateCode}`}
                    className="mt-1 inline-block text-xs font-semibold text-navy-800 underline underline-offset-4"
                  >
                    View certificate
                  </Link>
                </>
              ) : allDone ? (
                <form action={claimCertificate} className="mt-2">
                  {hidden}
                  <p className="text-sm font-semibold text-ink">All modules complete!</p>
                  <button
                    type="submit"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-gold-500 to-gold-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Award className="size-3.5" />
                    Claim certificate
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                  Complete all {outline.length} modules to unlock your certificate.
                </p>
              )}
            </div>
          )}
        </aside>

        {/* ── Content ── */}
        <main className="min-w-0 lg:px-12 lg:py-8 xl:px-20">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-well-700">
              Module {index + 1} of {outline.length}
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-[1.15] sm:text-4xl lg:text-[2.75rem]">
              {lesson.title}
            </h1>

            {error && ERRORS[error] && (
              <p
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-red-600" />
                {ERRORS[error]}
              </p>
            )}

            {lesson.video_url && (
              <div className="mt-8">
                <VideoPlayer url={lesson.video_url} title={lesson.title} />
              </div>
            )}

            {lesson.body_md && (
              <article className="mt-8">
                <Markdown>{lesson.body_md}</Markdown>
              </article>
            )}

            {lesson.pdf_path && (
              <div className="mt-10 flex flex-wrap items-center gap-4 rounded-2xl border border-navy-900/8 bg-white/85 p-5 shadow-soft">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <FileText className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {lesson.pdf_name ?? "Module notes.pdf"}
                  </span>
                  <span className="block text-xs text-ink-soft">PDF notes for this module</span>
                </span>
                {pdfUrl ? (
                  <a
                    href={pdfUrl}
                    className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50"
                  >
                    <Download className="size-4" />
                    Download
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                    <Lock className="size-3.5" /> Enrol to download
                  </span>
                )}
              </div>
            )}

            {!lesson.video_url && !lesson.body_md && !lesson.pdf_path && (
              <p className="mt-8 rounded-2xl border border-dashed border-navy-900/15 p-6 text-sm text-ink-soft">
                This module has no content yet.
              </p>
            )}

            {/* Progress + navigation */}
            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/8 pt-8">
              {prev ? (
                <Link
                  href={`/learn/${slug}/${prev.id}`}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-navy-800"
                >
                  <ArrowLeft className="size-4" />
                  Previous
                </Link>
              ) : (
                <span />
              )}

              {isStudent ? (
                isDone ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <form action={uncompleteLesson}>
                      {hidden}
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft underline underline-offset-4 hover:text-navy-800"
                      >
                        <RotateCcw className="size-3.5" />
                        Mark as not done
                      </button>
                    </form>
                    {next && (
                      <Link
                        href={`/learn/${slug}/${next.id}`}
                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-6 py-3 text-sm font-semibold text-white shadow-glow-green transition-transform hover:-translate-y-0.5"
                      >
                        Next module
                        <ArrowRight className="size-4" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <form action={completeLesson}>
                    {hidden}
                    <input type="hidden" name="next_id" value={next?.id ?? ""} />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-6 py-3 text-sm font-semibold text-white shadow-glow-green transition-transform hover:-translate-y-0.5"
                    >
                      <CheckCircle2 className="size-4" />
                      {next ? "Mark complete & continue" : "Mark complete"}
                    </button>
                  </form>
                )
              ) : hasAccess ? (
                next && (
                  <Link
                    href={`/learn/${slug}/${next.id}`}
                    className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-5 py-2.5 text-sm font-semibold text-navy-800 hover:bg-navy-50"
                  >
                    Next module <ArrowRight className="size-4" />
                  </Link>
                )
              ) : (
                <Link
                  href={`/courses/${slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-6 py-3 text-sm font-semibold text-white shadow-glow-green"
                >
                  <PlayCircle className="size-4" />
                  Enrol for {course.price_inr === 0 ? "free" : formatINR(course.price_inr)} to unlock all modules
                </Link>
              )}
            </div>

            {isStudent && allDone && !certificateCode && (
              <form
                action={claimCertificate}
                className="mt-10 flex flex-wrap items-center gap-5 rounded-3xl border border-gold-200 bg-gradient-to-br from-gold-50 via-white to-well-50 p-6 shadow-soft sm:p-8"
              >
                {hidden}
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-gold-400 to-gold-600 text-white shadow-lift">
                  <Award className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold text-ink">You completed the course!</span>
                  <span className="block text-sm text-ink-soft">
                    Claim your certificate — it comes with a link anyone can use to verify it.
                  </span>
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-500 to-gold-700 px-6 py-3 text-sm font-semibold text-white shadow-lift transition-transform hover:-translate-y-0.5"
                >
                  <Award className="size-4" />
                  Claim certificate
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
