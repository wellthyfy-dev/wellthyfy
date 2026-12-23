import { Search } from "lucide-react";

/** Plain GET search box: works without JavaScript and keeps the query in the URL. */
export default function PeopleSearch({
  defaultValue,
  placeholder,
}: {
  defaultValue: string;
  placeholder: string;
}) {
  return (
    <form role="search" className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-full border border-input bg-white pl-9 pr-4 text-sm text-ink outline-none focus:border-well-500 focus:ring-2 focus:ring-well-200"
      />
    </form>
  );
}

/** Case-insensitive "contains" across the given fields; an empty query matches all. */
export function matches(q: string, ...fields: (string | null | undefined)[]) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((f) => f?.toLowerCase().includes(needle));
}
