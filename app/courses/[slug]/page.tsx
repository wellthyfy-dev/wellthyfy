import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND, ORGANIZATION_ID, SITE_URL, breadcrumbJsonLd, pageMetadata, serializeJsonLd } from "@/lib/seo";
import QRCode from "qrcode";
import {
  Award,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  MapPin,
  MessageCircle,
  PlayCircle,
  User,
  Users,
  Video,
} from "lucide-react";
import EnrollPanel, { type BatchChoice } from "@/components/platform/EnrollPanel";
import { razorpayConfigured } from "@/lib/razorpay";
import { cn } from "@/lib/utils";
import {
  CATEGORY_META,
  COURSE_STATUS_LABELS,
  MODE_LABELS,
  STATUS_LABELS,
  formatINR,
  modulesPdfUrl,
  upiLink,
  type Course,
  type Order,
} from "@/lib/platform";
import {
  BATCH_MODE_LABELS,
  formatStartDate,
  isOnline,
  mapsLink,
  scheduleSummary,
  type Batch,
} from "@/lib/batches";
import { whatsappUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/supabase/auth";
import CourseOutline from "@/components/platform/CourseOutline";
import VideoPlayer from "@/components/platform/VideoPlayer";
import type { OutlineItem } from "@/lib/lessons";

export const dynamic = "force-dynamic";

async function loadCourse(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("*").eq("slug", slug).maybeSingle();
  return (data as Course | null) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await loadCourse(slug);
  if (!course) return { title: "Course not found", robots: { index: false, follow: false } };

  const description = (course.summary ?? course.description).replace(/\s+/g, " ").slice(0, 160);
  return pageMetadata({
    title: course.title,
    description,
    path: `/courses/${course.slug}`,
    image: course.cover_url
      ? { url: course.cover_url, width: 1200, height: 600, alt: course.title }
      : undefined,
    // Only the owner or an admin can open an unpublished course; never index it.
    noindex: course.status !== "published",
  });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await loadCourse(slug);
  if (!course) notFound();

  const { profile } = await getSessionProfile();
  const meta = CATEGORY_META[course.category];
  const modulesUrl = modulesPdfUrl(course.modules_pdf_path);

  // Does this signed-in student already have an order?
  let existing: Order | null = null;
  if (profile) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("course_id", course.id)
      .eq("student_id", profile.id)
      .maybeSingle();
    existing = (data as Order | null) ?? null;
  }

  // Open batches students can pick, with live seat counts.
  const db = await createClient();

  // Recorded modules (titles only; content needs enrolment).
  const { data: outlineRows } = await db.rpc("course_outline", { p_course: course.id });
  const outline = (outlineRows ?? []) as OutlineItem[];

  // Udemy-style "preview this course": the first free-preview module with a
  // video plays right here, for everyone (RLS allows preview rows publicly).
  const previewItem = outline.find((l) => l.is_preview && l.has_video);
  const { data: previewRow } = previewItem
    ? await db.from("course_lessons").select("video_url").eq("id", previewItem.id).maybeSingle()
    : { data: null };
  const previewVideo = (previewRow as { video_url: string | null } | null)?.video_url ?? null;
  const canLearn =
    existing?.status === "verified" || profile?.id === course.faculty_id || Boolean(profile?.is_admin);
  const { data: batchRows } = await db
    .from("batches")
    .select("*")
    .eq("course_id", course.id)
    .eq("status", "open")
    .order("start_date");
  const batches = (batchRows ?? []) as Batch[];
  const { data: takenRows } = batches.length
    ? await db.rpc("batch_seats_taken", { p_batches: batches.map((b) => b.id) })
    : { data: [] };
  const taken = new Map(
    ((takenRows ?? []) as { batch_id: string; taken: number }[]).map((r) => [r.batch_id, r.taken]),
  );
  const choices: BatchChoice[] = batches.map((b) => ({
    id: b.id,
    name: b.name,
    schedule: scheduleSummary(b),
    starts: formatStartDate(b.start_date),
    mode: BATCH_MODE_LABELS[b.mode],
    online: isOnline(b.mode),
    seatsLeft: Math.max(0, b.seats - (taken.get(b.id) ?? 0)),
  }));
  const allFull = choices.length > 0 && choices.every((c) => c.seatsLeft === 0);
  const notifyUrl = `${whatsappUrl}?text=${encodeURIComponent(
    `Hi Wellthyfy, please tell me when the next batch of "${course.title}" opens.`,
  )}`;

  const upiId = process.env.NEXT_PUBLIC_UPI_ID ?? "";
  const qrSvg = await QRCode.toString(
    upiLink({ amount: course.price_inr, note: course.title }),
    { type: "svg", margin: 1, color: { dark: "#16202B", light: "#FFFFFF" } },
  );

  const lessonCount = outline.length;
  const videoCount = outline.filter((l) => l.has_video).length;
  const pdfCount = outline.filter((l) => l.has_pdf).length;

  // "This course includes", Udemy-style.
  const includes = [
    { icon: Layers, text: MODE_LABELS[course.mode] },
    course.duration && { icon: Clock, text: course.duration },
    lessonCount > 0 && { icon: BookOpen, text: `${lessonCount} module${lessonCount === 1 ? "" : "s"}` },
    videoCount > 0 && { icon: PlayCircle, text: `${videoCount} video lesson${videoCount === 1 ? "" : "s"}` },
    pdfCount > 0 && { icon: FileText, text: `${pdfCount} downloadable PDF${pdfCount === 1 ? "" : "s"}` },
    batches.length > 0 && { icon: Video, text: "Live classes with recordings" },
    course.level && { icon: GraduationCap, text: `${course.level} level` },
    course.language && { icon: Globe, text: `Taught in ${course.language}` },
    lessonCount > 0 && { icon: Award, text: "Certificate of completion" },
  ].filter(Boolean) as { icon: typeof Layers; text: string }[];

  const isOwner = profile?.id === course.faculty_id;
  const priceLabel = course.price_inr === 0 ? "Free" : formatINR(course.price_inr);
  const primaryBtn =
    "inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-well-800";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            breadcrumbJsonLd([
              { name: "Courses", path: "/courses" },
              { name: course.title, path: `/courses/${course.slug}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "Course",
              name: course.title,
              description: (course.summary ?? course.description).slice(0, 300),
              url: `${SITE_URL}/courses/${course.slug}`,
              ...(course.cover_url ? { image: course.cover_url } : {}),
              inLanguage: course.language ?? "en",
              provider: { "@type": "Organization", "@id": ORGANIZATION_ID, name: BRAND, url: SITE_URL },
              offers: {
                "@type": "Offer",
                category: course.price_inr === 0 ? "Free" : "Paid",
                price: course.price_inr,
                priceCurrency: "INR",
                availability: "https://schema.org/InStock",
                url: `${SITE_URL}/courses/${course.slug}`,
              },
            },
          ]),
        }}
      />

      {/* Title band */}
      <section className="bg-ink text-white">
        <div className="container-page py-8 lg:min-h-80 lg:py-12">
          <div className="lg:max-w-[calc(100%-25rem)]">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-white/70">
              <Link href="/courses" className="hover:text-white hover:underline">
                Courses
              </Link>
              <ChevronRight className="size-3.5" aria-hidden="true" />
              <Link href={`/courses#${course.category}`} className="hover:text-white hover:underline">
                {meta.label}
              </Link>
              {course.subcategory && (
                <>
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                  <span className="text-white/90">{course.subcategory}</span>
                </>
              )}
            </nav>

            {course.status !== "published" && (
              <p className="mt-4 inline-block rounded-sm bg-gold-400 px-2 py-1 text-xs font-bold text-ink">
                {COURSE_STATUS_LABELS[course.status]} · not visible to the public
              </p>
            )}

            <h1 className="mt-4 text-3xl leading-tight text-white sm:text-4xl">{course.title}</h1>
            {course.summary && (
              <p className="mt-4 text-lg leading-relaxed text-white/85">{course.summary}</p>
            )}

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
              {course.faculty_name && (
                <li className="inline-flex items-center gap-1.5">
                  <User className="size-4" />
                  Created by <span className="font-semibold text-white">{course.faculty_name}</span>
                </li>
              )}
              <li className="inline-flex items-center gap-1.5">
                <Layers className="size-4" />
                {MODE_LABELS[course.mode]}
              </li>
              {course.language && (
                <li className="inline-flex items-center gap-1.5">
                  <Globe className="size-4" />
                  {course.language}
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-10 pb-16 pt-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12">
        {/* Buy card: first on mobile, floating over the title band on desktop */}
        <aside className="lg:col-start-2 lg:row-start-1 lg:-mt-72 lg:self-start">
          <div className="overflow-hidden rounded-lg border border-border bg-white shadow-lift lg:sticky lg:top-24">
            {previewVideo ? (
              <div>
                <VideoPlayer url={previewVideo} title={`${course.title} preview`} />
                <p className="flex items-center gap-1.5 px-5 pt-3 text-xs font-semibold text-ink-soft">
                  <PlayCircle className="size-3.5 text-well-700" />
                  Free preview · {previewItem?.title}
                </p>
              </div>
            ) : course.cover_url ? (
              <div className="relative aspect-video bg-canvas">
                <Image
                  src={course.cover_url}
                  alt={`${course.title} banner`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 368px"
                  className="object-cover"
                />
              </div>
            ) : null}

            <div className="p-5">
              <p className="text-3xl font-bold text-ink">{priceLabel}</p>

              {isOwner ? (
                <p className="mt-4 rounded-md bg-canvas px-4 py-3 text-sm text-ink-soft">
                  This is your course. Manage it from your{" "}
                  <Link href="/dashboard/faculty" className="font-semibold text-ink underline">
                    faculty dashboard
                  </Link>
                  .
                </p>
              ) : existing ? (
                <div className="mt-4">
                  <p className="flex items-center gap-2 text-sm font-bold text-ink">
                    <BadgeCheck className="size-5 text-well-700" />
                    {STATUS_LABELS[existing.status]}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    Payment ref <span className="font-mono">{existing.utr}</span>
                  </p>
                  {existing.status === "verified" && outline.length > 0 && (
                    <Link href={`/learn/${course.slug}`} className={cn(primaryBtn, "mt-4")}>
                      Go to course
                    </Link>
                  )}
                  <Link
                    href="/dashboard/student"
                    className="mt-3 block text-center text-sm font-semibold text-ink underline-offset-4 hover:underline"
                  >
                    View in my dashboard
                  </Link>
                </div>
              ) : !profile ? (
                <div className="mt-4">
                  <Link
                    href={`/signup?role=student&next=${encodeURIComponent(`/courses/${course.slug}`)}`}
                    className={primaryBtn}
                  >
                    Sign up to enrol
                  </Link>
                  <Link
                    href={`/student?next=${encodeURIComponent(`/courses/${course.slug}`)}`}
                    className="mt-2 inline-flex w-full items-center justify-center rounded-md border border-ink px-5 py-3 text-sm font-bold text-ink transition-colors hover:bg-canvas"
                  >
                    Log in
                  </Link>
                  <p className="mt-3 text-center text-xs text-ink-soft">
                    A free student account takes a minute.
                  </p>
                </div>
              ) : !profile.profile_completed ? (
                <div className="mt-4">
                  <p className="text-sm text-ink-soft">Finish your profile before enrolling.</p>
                  <Link href="/onboarding" className={cn(primaryBtn, "mt-3")}>
                    Complete profile
                  </Link>
                </div>
              ) : allFull ? (
                <div className="mt-4 rounded-md bg-gold-50 px-4 py-4">
                  <p className="text-sm font-bold text-ink">All current batches are full</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                    Message us and we&apos;ll tell you as soon as the next batch opens.
                  </p>
                  <a
                    href={notifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <MessageCircle className="size-3.5" />
                    Notify me on WhatsApp
                  </a>
                </div>
              ) : (
                <div className="mt-4">
                  <EnrollPanel
                    courseId={course.id}
                    slug={course.slug}
                    amount={course.price_inr}
                    upiId={upiId}
                    qrSvg={qrSvg}
                    batches={choices}
                    online={razorpayConfigured()}
                  />
                </div>
              )}

              {includes.length > 0 && (
                <div className="mt-6 border-t border-border pt-5">
                  <p className="text-sm font-bold text-ink">This course includes</p>
                  <ul className="mt-3 space-y-2">
                    {includes.map((f) => (
                      <li key={f.text} className="flex items-center gap-2.5 text-sm text-ink">
                        <f.icon className="size-4 shrink-0 text-ink-soft" />
                        {f.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main column */}
        <div className="min-w-0 space-y-10 lg:col-start-1 lg:row-start-1">
          {batches.length > 0 && (
            <section>
              <h2 className="text-xl sm:text-2xl">Upcoming batches</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Learn live with a small group. Every class is recorded and shared with your batch.
              </p>
              <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
                {batches.map((b, i) => {
                  const left = choices[i].seatsLeft;
                  return (
                    <li key={b.id} className="p-4 sm:flex sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{b.name}</p>
                        <p className="mt-1.5 flex items-center gap-2 text-sm text-ink-soft">
                          <CalendarDays className="size-4 shrink-0" />
                          {scheduleSummary(b)}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
                          <Users className="size-4 shrink-0" />
                          {b.session_count} classes · starts {formatStartDate(b.start_date)}
                        </p>
                        <p className="mt-1 flex items-start gap-2 text-sm text-ink-soft">
                          {isOnline(b.mode) ? (
                            <Video className="mt-0.5 size-4 shrink-0" />
                          ) : (
                            <MapPin className="mt-0.5 size-4 shrink-0" />
                          )}
                          <span>
                            {BATCH_MODE_LABELS[b.mode]}
                            {b.venue && (
                              <>
                                {" · "}
                                <a
                                  href={mapsLink(b.venue)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-ink underline-offset-2 hover:underline"
                                >
                                  {b.venue}
                                </a>
                              </>
                            )}
                          </span>
                        </p>
                      </div>
                      <span
                        className={cn(
                          "mt-3 inline-block shrink-0 rounded-sm px-2 py-1 text-xs font-bold sm:mt-0",
                          left === 0
                            ? "bg-red-50 text-red-700"
                            : left <= 5
                              ? "bg-gold-50 text-gold-900"
                              : "bg-well-50 text-well-800",
                        )}
                      >
                        {left === 0 ? "Full" : `${left} of ${b.seats} seats left`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {outline.length > 0 && (
            <CourseOutline slug={course.slug} items={outline} unlocked={canLearn} />
          )}

          {outline.length === 0 && modulesUrl && (
            <section>
              <h2 className="text-xl sm:text-2xl">Course content</h2>
              <a
                href={modulesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center gap-4 rounded-lg border border-border px-5 py-4 transition-colors hover:bg-canvas"
              >
                <FileText className="size-6 shrink-0 text-ink-soft" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">Course modules (PDF)</span>
                  <span className="block text-sm text-ink-soft">See every module and what it covers</span>
                </span>
                <Download className="size-5 shrink-0 text-ink" />
              </a>
            </section>
          )}

          {outline.length === 0 && !modulesUrl && course.modules && (
            <section>
              <h2 className="text-xl sm:text-2xl">Course content</h2>
              <ol className="mt-4 divide-y divide-border rounded-lg border border-border">
                {course.modules
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, i) => (
                    <li key={`${i}-${line}`} className="flex items-start gap-3.5 px-4 py-3">
                      <span className="w-5 shrink-0 text-sm font-bold text-ink-soft">{i + 1}</span>
                      <span className="text-[0.95rem] leading-relaxed text-ink">{line}</span>
                    </li>
                  ))}
              </ol>
            </section>
          )}

          <section>
            <h2 className="text-xl sm:text-2xl">Description</h2>
            <div className="mt-4 whitespace-pre-wrap leading-relaxed text-ink">{course.description}</div>
          </section>

          {course.faculty_name && (
            <section>
              <h2 className="text-xl sm:text-2xl">Instructor</h2>
              <div className="mt-4 flex items-center gap-4">
                <span
                  className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-lg font-bold text-white"
                  aria-hidden="true"
                >
                  {initials(course.faculty_name)}
                </span>
                <div>
                  <p className="font-bold text-ink">{course.faculty_name}</p>
                  <p className="text-sm text-ink-soft">Wellthyfy faculty · {meta.label}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
