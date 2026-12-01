"use client";

import { Check, Info, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublishedCourseCard } from "@/components/platform/PublishedCourseCard";
import { coursePillars, courseCatalogue, type CatalogueCourse } from "@/lib/courses";
import type { Course } from "@/lib/platform";
import { courses as skillCourses } from "@/lib/site";

type SkillCourse = (typeof skillCourses)[number];

function matches(q: string, ...fields: (string | null | undefined | string[])[]) {
  const hay = fields
    .flat()
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

function CatalogueCard({ course }: { course: CatalogueCourse }) {
  const shown = course.modules.slice(0, 3);
  const more = course.modules.length - shown.length;
  return (
    <article className="flex h-full flex-col rounded-lg border border-border bg-white p-5">
      <h3 className="text-base leading-snug">{course.title}</h3>
      <p className="mt-1 text-xs text-ink-soft">{course.modules.length} modules</p>
      <ul className="mt-4 space-y-2">
        {shown.map((m) => (
          <li key={m} className="flex items-start gap-2 text-sm text-ink-soft">
            <Check className="mt-0.5 size-4 shrink-0 text-well-700" />
            {m}
          </li>
        ))}
        {more > 0 && <li className="pl-6 text-sm text-ink-soft">+ {more} more</li>}
      </ul>
      {course.note && (
        <p className="mt-4 flex items-start gap-2 rounded-md bg-gold-50 px-3 py-2 text-xs leading-relaxed text-gold-900">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          {course.note}
        </p>
      )}
      <Link
        href="/contact"
        className="mt-auto pt-5 text-sm font-semibold text-well-700 hover:underline"
      >
        Enquire about this course
      </Link>
    </article>
  );
}

function SkillCard({ course }: { course: SkillCourse }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-white">
      <div className="relative aspect-video bg-canvas">
        <Image
          src={`/courses/${course.id}.webp`}
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 33vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <span className="self-start rounded-sm bg-gold-100 px-1.5 py-0.5 text-[11px] font-semibold text-gold-900">
          {course.badge}
        </span>
        <h3 className="mt-2 text-lg leading-snug">{course.title}</h3>
        <p className="mt-1 text-xs text-ink-soft">{course.duration}</p>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{course.description}</p>
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {course.highlights.map((h) => (
            <li key={h} className="flex items-start gap-1.5 text-sm text-ink">
              <Check className="mt-0.5 size-3.5 shrink-0 text-well-700" />
              {h}
            </li>
          ))}
        </ul>
        <Link
          href="/contact"
          className="mt-auto pt-5 text-sm font-semibold text-well-700 hover:underline"
        >
          {course.cta === "Enroll Now" ? "Enrol now" : "Enquire about this course"}
        </Link>
      </div>
    </article>
  );
}

/**
 * Search results for `?q=`. With no query it renders `children` (the full
 * listing), so the page's server HTML always carries the whole catalogue.
 */
export default function CatalogueSearch({
  published,
  children,
}: {
  published: Course[];
  children: React.ReactNode;
}) {
  const q = (useSearchParams().get("q") ?? "").trim();
  if (!q) return <>{children}</>;

  const live = published.filter((c) =>
    matches(q, c.title, c.summary, c.subcategory, c.category, c.faculty_name),
  );
  const catalogue = courseCatalogue.filter((c) => matches(q, c.title, c.modules, c.pillar));
  const skills = skillCourses.filter((c) => matches(q, c.title, c.description, c.highlights));
  const total = live.length + catalogue.length + skills.length;

  return (
    <section id="results" className="scroll-mt-24 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl">
          {total} result{total === 1 ? "" : "s"} for “{q}”
        </h2>
        <Link
          href="/courses"
          className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <X className="size-4" /> Clear search
        </Link>
      </div>

      {total === 0 && (
        <p className="mt-6 max-w-xl text-ink-soft">
          No courses match that yet. Try a broader word such as “yoga”, “money” or “stress”, or{" "}
          <Link href="/contact" className="font-semibold text-well-700 hover:underline">
            tell us what you want to learn
          </Link>
          .
        </p>
      )}

      {live.length > 0 && (
        <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {live.map((c) => (
            <li key={c.id}>
              <PublishedCourseCard course={c} />
            </li>
          ))}
        </ul>
      )}
      {(catalogue.length > 0 || skills.length > 0) && (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((c) => (
            <li key={c.id}>
              <SkillCard course={c} />
            </li>
          ))}
          {catalogue.map((c) => (
            <li key={c.title}>
              <CatalogueCard course={c} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The full /courses listing: open courses, the three pillars, then career skills. */
export function CatalogueListing({ published }: { published: Course[] }) {
  return (
    <>
      {published.length > 0 && (
        <section id="results" className="scroll-mt-24 py-10">
          <h2 className="text-xl sm:text-2xl">Open for enrolment</h2>
          <p className="mt-1 text-ink-soft">Live and recorded courses you can join today.</p>
          <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {published.map((c) => (
              <li key={c.id}>
                <PublishedCourseCard course={c} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {coursePillars.map((pillar) => {
        const list = courseCatalogue.filter((c) => c.pillar === pillar.id);
        return (
          <section key={pillar.id} id={pillar.id} className="scroll-mt-24 border-t border-border py-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl sm:text-2xl">{pillar.title}</h2>
              <span className="text-sm text-ink-soft">{list.length} courses</span>
            </div>
            <p className="mt-1 text-ink-soft">{pillar.tagline}</p>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => (
                <li key={c.title}>
                  <CatalogueCard course={c} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section id="professional" className="scroll-mt-24 border-t border-border py-10">
        <h2 className="text-xl sm:text-2xl">Career skills</h2>
        <p className="mt-1 text-ink-soft">Hands-on training that turns a skill into an income.</p>
        <ul className="mt-6 grid gap-5 lg:grid-cols-3">
          {skillCourses.map((c) => (
            <li key={c.id}>
              <SkillCard course={c} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
