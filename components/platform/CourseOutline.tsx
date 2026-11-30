import Link from "next/link";
import { Award, Eye, FileText, Lock, PlayCircle, Type } from "lucide-react";
import type { OutlineItem } from "@/lib/lessons";

/** "What's inside" list of a recorded course's modules on the course page. */
export default function CourseOutline({
  slug,
  items,
  unlocked,
}: {
  slug: string;
  items: OutlineItem[];
  /** Enrolled (or staff): every module is a link. */
  unlocked: boolean;
}) {
  const videos = items.filter((i) => i.has_video).length;
  const pdfs = items.filter((i) => i.has_pdf).length;

  return (
    <div className="mt-10">
      <h2 className="text-xl font-semibold sm:text-2xl">Course content</h2>
      <p className="mt-1.5 text-sm text-ink-soft">
        {items.length} module{items.length === 1 ? "" : "s"}
        {videos > 0 && ` · ${videos} video${videos === 1 ? "" : "s"}`}
        {pdfs > 0 && ` · ${pdfs} PDF${pdfs === 1 ? "" : "s"}`} · Certificate on completion
      </p>

      <ol className="mt-4 overflow-hidden rounded-2xl border border-navy-900/7 bg-white/85 shadow-soft backdrop-blur-sm">
        {items.map((item, i) => {
          const open = unlocked || item.is_preview;
          const inner = (
            <>
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-bold text-navy-800">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{item.title}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-soft">
                  {item.has_text && (
                    <span className="inline-flex items-center gap-1">
                      <Type className="size-3" /> Reading
                    </span>
                  )}
                  {item.has_video && (
                    <span className="inline-flex items-center gap-1">
                      <PlayCircle className="size-3" /> Video
                    </span>
                  )}
                  {item.has_pdf && (
                    <span className="inline-flex items-center gap-1">
                      <FileText className="size-3" /> PDF
                    </span>
                  )}
                </span>
              </span>
              {unlocked ? null : item.is_preview ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-200 bg-gold-50 px-2.5 py-1 text-[11px] font-semibold text-gold-800">
                  <Eye className="size-3" /> Free preview
                </span>
              ) : (
                <Lock className="size-4 shrink-0 text-navy-900/30" />
              )}
            </>
          );
          const cls =
            "flex items-center gap-3.5 border-b border-navy-900/6 px-4 py-3.5 last:border-0 sm:px-5";
          return (
            <li key={item.id}>
              {open ? (
                <Link href={`/learn/${slug}/${item.id}`} className={`${cls} transition-colors hover:bg-well-50/60`}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
        <li className="flex items-center gap-3.5 bg-gold-50/60 px-4 py-3.5 sm:px-5">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-white">
            <Award className="size-3.5" />
          </span>
          <span className="text-sm font-medium text-ink">Certificate of completion</span>
        </li>
      </ol>
    </div>
  );
}
