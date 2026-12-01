import Image from "next/image";
import Link from "next/link";
import CourseSearch from "@/components/layout/CourseSearch";

const POPULAR = ["Yoga", "Weight management", "Financial literacy", "Stress management", "Digital marketing"];

/** Landing hero: what Wellthyfy teaches, a search box, and the learners cut-out on brand shapes. */
export default function HomeHero() {
  return (
    <section id="home" className="overflow-hidden border-b border-border bg-canvas">
      <div className="container-page grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
        <div className="self-center pt-12 md:pt-16 lg:py-20">
          <p className="text-sm font-semibold text-well-700">Wellthyfy Lifestyle Ventures</p>
          <h1 className="mt-3 text-4xl leading-[1.1] sm:text-5xl lg:text-[3.25rem]">
            Learn the skills for a healthier, wealthier and happier life
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            Practical courses in wellness, money and personal growth, taught by experienced faculty.
            Join a live batch, study at your own pace, and earn a certificate when you finish.
          </p>

          <CourseSearch size="lg" className="mt-8 max-w-xl" />

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Popular:</span>
            {POPULAR.map((term) => (
              <Link
                key={term}
                href={`/courses?q=${encodeURIComponent(term)}#results`}
                className="rounded-full border border-border bg-white px-3 py-1 text-ink transition-colors hover:border-ink"
              >
                {term}
              </Link>
            ))}
          </div>
        </div>

        {/* Learners cut-out, standing on the section's bottom edge */}
        <div className="relative mx-auto h-[26rem] w-full max-w-md self-end sm:h-[30rem] lg:h-[36rem] lg:max-w-none">
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 mx-auto aspect-square w-[88%] max-w-[30rem] translate-y-[12%] rounded-full bg-well-100" />
          <div aria-hidden="true" className="absolute bottom-[38%] left-[6%] size-16 rotate-12 rounded-lg bg-gold-400 sm:size-20" />
          <div aria-hidden="true" className="absolute right-[4%] top-[22%] size-10 -rotate-12 rounded-md bg-navy-500 sm:size-12" />
          <Image
            src="/home/hero-learners.webp"
            alt="Three smiling learners holding laptops and books."
            width={753}
            height={1336}
            priority
            sizes="(max-width: 1024px) 60vw, 340px"
            className="absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2"
          />
        </div>
      </div>
    </section>
  );
}
