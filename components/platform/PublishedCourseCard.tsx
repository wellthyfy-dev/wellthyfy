import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { CATEGORY_META, MODE_LABELS, formatINR, type Course } from "@/lib/platform";
import { cn } from "@/lib/utils";

/** Plain brand tint for courses without a cover image. */
const FALLBACK: Record<string, string> = {
  green: "bg-well-50 text-well-700",
  navy: "bg-navy-50 text-navy-700",
  gold: "bg-gold-50 text-gold-700",
};

/** Catalogue card: image, title, teacher, format and price. The whole card is the link. */
export function PublishedCourseCard({ course }: { course: Course }) {
  const meta = CATEGORY_META[course.category];

  return (
    <Link href={`/courses/${course.slug}`} className="group flex h-full flex-col">
      <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-canvas">
        {course.cover_url ? (
          <Image
            src={course.cover_url}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-opacity group-hover:opacity-90"
          />
        ) : (
          <div
            className={cn(
              "flex size-full flex-col items-center justify-center gap-2 p-4 text-center",
              FALLBACK[meta.accent],
            )}
          >
            <Icon name={meta.icon} className="size-8" />
            <span className="text-xs font-semibold uppercase tracking-wide">{meta.label}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-ink group-hover:text-well-700">
          {course.title}
        </h3>
        {course.faculty_name && (
          <p className="mt-1 truncate text-xs text-ink-soft">{course.faculty_name}</p>
        )}
        <p className="mt-1 text-xs text-ink-soft">
          {MODE_LABELS[course.mode]}
          {course.duration && <> · {course.duration}</>}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-base font-bold text-ink">
            {course.price_inr === 0 ? "Free" : formatINR(course.price_inr)}
          </span>
          <span className="rounded-sm bg-well-50 px-1.5 py-0.5 text-[11px] font-semibold text-well-800">
            {course.subcategory || meta.label}
          </span>
        </div>
      </div>
    </Link>
  );
}
