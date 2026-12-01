import Image from "next/image";
import Link from "next/link";
import { coursePillars, coursesForPillar } from "@/lib/courses";
import { courses as skillCourses } from "@/lib/site";

const IMAGES: Record<string, string> = {
  wellness: "/core-services/health-wellness.webp",
  wealth: "/core-services/financial-education.webp",
  happiness: "/core-services/lifestyle-coaching.webp",
  professional: "/core-services/skill-development.webp",
};

/** "Explore by topic": the three pillars plus career skills, each linking into /courses. */
export default function TopicGrid() {
  const topics = [
    ...coursePillars.map((p) => ({
      id: p.id,
      title: p.title,
      tagline: p.tagline,
      count: coursesForPillar(p.id).length,
      tags: p.topics.slice(0, 4),
    })),
    {
      id: "professional",
      title: "Career skills",
      tagline: "Hands-on training that turns a skill into an income",
      count: skillCourses.length,
      tags: skillCourses.map((c) => c.title.replace(/ Course$/, "")),
    },
  ];

  return (
    <section className="border-y border-border bg-canvas py-14 lg:py-20">
      <div className="container-page">
        <h2 className="text-2xl sm:text-3xl">Explore by topic</h2>
        <p className="mt-2 text-ink-soft">Three areas of life, one place to learn them.</p>

        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {topics.map((t) => (
            <li key={t.id}>
              <Link
                href={`/courses#${t.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-white transition-shadow hover:shadow-lift"
              >
                <div className="relative aspect-[16/10] bg-canvas">
                  <Image
                    src={IMAGES[t.id]}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg group-hover:text-well-700">{t.title}</h3>
                    <span className="shrink-0 text-xs text-ink-soft">{t.count} courses</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{t.tagline}</p>
                  <ul className="mt-4 flex flex-wrap gap-1.5">
                    {t.tags.map((tag) => (
                      <li key={tag} className="rounded-sm bg-canvas px-2 py-1 text-xs text-ink">
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
