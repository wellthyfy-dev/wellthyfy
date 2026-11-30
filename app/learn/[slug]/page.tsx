import { notFound, redirect } from "next/navigation";
import { loadLearning } from "./load";

export const dynamic = "force-dynamic";

/** /learn/<slug> → resume at the first module not yet completed. */
export default async function LearnIndex({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadLearning(slug);
  if (!data) notFound();

  const { outline, completed, hasAccess } = data;
  if (outline.length === 0) redirect(`/courses/${slug}`);

  if (!hasAccess) {
    const preview = outline.find((l) => l.is_preview);
    redirect(preview ? `/learn/${slug}/${preview.id}` : `/courses/${slug}`);
  }

  const next = outline.find((l) => !completed.has(l.id)) ?? outline[0];
  redirect(`/learn/${slug}/${next.id}`);
}
