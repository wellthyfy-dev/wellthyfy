import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small label above a heading: plain coloured text, no pill or dot. */
export function Eyebrow({
  children,
  tone = "light",
  className,
}: {
  children: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block text-sm font-semibold",
        tone === "light" ? "text-well-700" : "text-well-200",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  highlight,
  description,
  tone = "light",
  align = "left",
  className,
}: {
  eyebrow?: string;
  title: string;
  /** Trailing words of the title (kept for existing call sites; rendered in the same style). */
  highlight?: string;
  description?: ReactNode;
  tone?: "light" | "dark";
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" ? "mx-auto max-w-3xl items-center text-center" : "max-w-3xl items-start text-left",
        className,
      )}
    >
      {eyebrow && <Eyebrow tone={tone}>{eyebrow}</Eyebrow>}
      <h2
        className={cn(
          "text-balance text-2xl leading-tight sm:text-3xl lg:text-[2.25rem]",
          tone === "dark" && "text-white",
        )}
      >
        {title}
        {highlight && <> {highlight}</>}
      </h2>
      {description && (
        <p
          className={cn(
            "max-w-2xl text-base leading-relaxed sm:text-lg",
            tone === "dark" ? "text-white/75" : "text-ink-soft",
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}
