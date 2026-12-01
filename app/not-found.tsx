import Link from "next/link";
import CourseSearch from "@/components/layout/CourseSearch";

export default function NotFound() {
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="text-sm font-semibold text-well-700">Error 404</p>
      <h1 className="mt-2 text-3xl sm:text-4xl">We couldn’t find that page</h1>
      <p className="mt-3 max-w-lg text-ink-soft">
        The link may be old, or the course may no longer be available. Try searching for what you
        need instead.
      </p>
      <CourseSearch className="mt-6 w-full max-w-md" />
      <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold">
        <Link href="/courses" className="text-well-700 hover:underline">
          Browse all courses
        </Link>
        <Link href="/" className="text-ink hover:underline">
          Go to the home page
        </Link>
      </div>
    </section>
  );
}
