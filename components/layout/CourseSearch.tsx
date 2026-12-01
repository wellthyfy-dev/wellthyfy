"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";

/** Course search: sends the query to /courses, which filters the catalogue. */
export default function CourseSearch({
  className,
  size = "md",
  onDone,
}: {
  className?: string;
  size?: "md" | "lg";
  onDone?: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/courses?q=${encodeURIComponent(term)}#results` : "/courses");
    onDone?.();
  }

  return (
    <form role="search" onSubmit={submit} className={cn("relative", className)}>
      <Search
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-soft",
          size === "lg" ? "left-4 size-5" : "left-3.5 size-4",
        )}
        aria-hidden="true"
      />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={size === "lg" ? "What do you want to learn?" : "Search for courses"}
        aria-label="Search courses"
        className={cn(
          "w-full rounded-full border border-input text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-ink",
          size === "lg"
            ? "h-14 bg-white pl-12 pr-32 text-base shadow-soft"
            : "h-11 bg-canvas pl-10 pr-4 text-sm focus:bg-white",
        )}
      />
      {size === "lg" && (
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 h-11 -translate-y-1/2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-well-800"
        >
          Search
        </button>
      )}
    </form>
  );
}
