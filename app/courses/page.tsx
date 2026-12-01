import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CourseSearch from "@/components/layout/CourseSearch";
import CatalogueSearch, { CatalogueListing } from "@/components/platform/CourseCatalogue";
import { CATALOGUE_COUNT, coursePillars } from "@/lib/courses";
import type { Course } from "@/lib/platform";
import { breadcrumbJsonLd, pageMetadata, serializeJsonLd } from "@/lib/seo";
import { listPublishedCourses } from "@/lib/supabase/public";

/** Re-check published courses every 5 min, so changes made directly in the DB still appear. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Wellness, Wealth & Skill Courses in Puducherry",
  description:
    `Browse all ${CATALOGUE_COUNT} Wellthyfy courses in wellness, wealth and happiness, plus yoga instructor, beautician and digital marketing training — online and offline.`,
  path: "/courses",
});

const JUMP = [
  ...coursePillars.map((p) => ({ id: p.id, label: p.title })),
  { id: "professional", label: "Career skills" },
];

export default async function CoursesPage() {
  const published = (await listPublishedCourses(48)) as Course[];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd([{ name: "Courses", path: "/courses" }])),
        }}
      />

      <header className="border-b border-border bg-canvas">
        <div className="container-page py-10 md:py-12">
          <h1 className="text-3xl sm:text-4xl">All courses</h1>
          <p className="mt-2 max-w-2xl text-ink-soft sm:text-lg">
            Courses in wellness, wealth and happiness, plus hands-on career training. Learn live,
            in person in Puducherry, or at your own pace.
          </p>
          <CourseSearch className="mt-6 max-w-xl md:hidden" />
          <nav aria-label="Course topics" className="mt-6 flex flex-wrap gap-2">
            {JUMP.map((j) => (
              <a
                key={j.id}
                href={`#${j.id}`}
                className="rounded-full border border-border bg-white px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink"
              >
                {j.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <div className="container-page pb-16">
        {/* The full listing is in the server HTML either way; a ?q= search swaps it for results in the browser. */}
        <Suspense fallback={<CatalogueListing published={published} />}>
          <CatalogueSearch published={published}>
            <CatalogueListing published={published} />
          </CatalogueSearch>
        </Suspense>

        <div className="mt-6 rounded-lg border border-border bg-canvas p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="font-bold text-ink">Can’t find what you’re looking for?</p>
            <p className="mt-1 text-sm text-ink-soft">
              Tell us what you want to learn and we’ll suggest the right course or batch.
            </p>
          </div>
          <Link
            href="/contact"
            className="mt-4 inline-flex h-10 shrink-0 items-center rounded-md bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/85 sm:mt-0"
          >
            Talk to our team
          </Link>
        </div>
      </div>
    </>
  );
}
