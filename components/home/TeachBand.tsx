import { Award, LayoutTemplate, Users, Video, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const FEATURES: { icon: LucideIcon; tint: string; lead: string; rest: string }[] = [
  {
    icon: LayoutTemplate,
    tint: "bg-well-100 text-well-800",
    lead: "Your own course page",
    rest: "with modules, PDFs and a free preview",
  },
  {
    icon: Users,
    tint: "bg-gold-100 text-gold-800",
    lead: "Small live batches",
    rest: "on the days and timings you choose",
  },
  {
    icon: Video,
    tint: "bg-navy-100 text-navy-800",
    lead: "Recorded lessons",
    rest: "your students can rewatch any time",
  },
  {
    icon: Award,
    tint: "bg-well-100 text-well-800",
    lead: "Certificates",
    rest: "issued automatically when students finish",
  },
];

/** "Teach on Wellthyfy": dark panel with benefits on the left and a faculty portrait on the right. */
export default function TeachBand() {
  return (
    <section className="py-14 lg:py-20">
      <div className="container-page">
        <div className="grid items-center gap-10 overflow-hidden rounded-2xl bg-ink px-6 py-10 sm:px-10 lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:px-14 lg:py-14">
          {/* Copy */}
          <div className="text-white">
            <h2 className="text-3xl leading-tight text-white sm:text-[2.5rem]">
              Teach what you know on Wellthyfy
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-white/75 sm:text-lg">
              Turn your experience in health, money or personal growth into a course. We handle
              enrolment, payments and class scheduling, so you can focus on teaching.
            </p>

            <ul className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {FEATURES.map((f) => (
                <li key={f.lead} className="flex items-start gap-3">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${f.tint}`}>
                    <f.icon className="size-4.5" strokeWidth={2} />
                  </span>
                  <p className="leading-relaxed text-white/80">
                    <span className="font-semibold text-white">{f.lead}</span> {f.rest}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
              <Link
                href="/become-a-faculty"
                className="inline-flex h-12 min-w-56 items-center justify-center rounded-md bg-white px-6 text-sm font-bold text-ink transition-colors hover:bg-white/90"
              >
                Become a faculty
              </Link>
              <Link
                href="/faculty"
                className="text-sm font-bold text-white underline underline-offset-4 hover:text-white/80"
              >
                Faculty log in
              </Link>
            </div>
          </div>

          {/* Visual: portrait card with angular brand shapes, plus a slim accent card */}
          <div className="flex h-80 gap-4 sm:h-96 lg:h-[27rem]" aria-hidden="true">
            <div className="relative flex-1 overflow-hidden rounded-xl bg-[#eef1ee]">
              <svg
                className="absolute inset-0 size-full"
                viewBox="0 0 400 400"
                preserveAspectRatio="xMidYMid slice"
              >
                <polygon points="0,70 120,25 215,190 0,250" className="fill-well-600" />
                <polygon points="400,40 400,250 250,400 170,400" className="fill-well-600" />
                <polygon points="40,400 150,215 245,300 165,400" className="fill-gold-400" />
              </svg>
              <Image
                src="/home/teach-faculty.webp"
                alt=""
                width={484}
                height={747}
                sizes="(max-width: 1024px) 60vw, 300px"
                className="absolute -bottom-px left-1/2 h-[96%] w-auto max-w-none -translate-x-1/2"
              />
            </div>
            <div className="relative w-1/4 max-w-32 overflow-hidden rounded-xl bg-navy-500">
              <svg
                className="absolute inset-0 size-full"
                viewBox="0 0 100 400"
                preserveAspectRatio="none"
              >
                <polygon points="0,60 55,25 100,120 0,400" className="fill-well-600" />
                <polygon points="100,170 100,400 45,400" className="fill-gold-400" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
