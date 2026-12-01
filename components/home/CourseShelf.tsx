"use client";

import Link from "next/link";
import { useState } from "react";
import { PublishedCourseCard } from "@/components/platform/PublishedCourseCard";
import { CATEGORY_META, CATEGORY_ORDER, type Course, type CourseCategory } from "@/lib/platform";
import { cn } from "@/lib/utils";

/** Published courses with Udemy-style category tabs. */
export default function CourseShelf({ courses }: { courses: Course[] }) {
  const present = CATEGORY_ORDER.filter((c) => courses.some((x) => x.category === c));
  const [tab, setTab] = useState<CourseCategory | "all">("all");
  const shown = tab === "all" ? courses : courses.filter((c) => c.category === tab);

  return (
    <section className="py-14 lg:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl">Courses open for enrolment</h2>
            <p className="mt-2 text-ink-soft">
              Pick a course, choose a batch that suits you, and start learning.
            </p>
          </div>
          <Link href="/courses" className="text-sm font-semibold text-well-700 hover:underline">
            Browse all courses
          </Link>
        </div>

        {present.length > 1 && (
          <div role="tablist" aria-label="Course categories" className="mt-6 flex gap-1 overflow-x-auto border-b border-border">
            {(["all", ...present] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                  tab === key
                    ? "border-ink text-ink"
                    : "border-transparent text-ink-soft hover:text-ink",
                )}
              >
                {key === "all" ? "All" : CATEGORY_META[key].label}
              </button>
            ))}
          </div>
        )}

        <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((course) => (
            <li key={course.id}>
              <PublishedCourseCard course={course} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
