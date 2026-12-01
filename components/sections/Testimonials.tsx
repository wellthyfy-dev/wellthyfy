import { Star } from "lucide-react";
import { testimonials } from "@/lib/site";

/** What learners say: plain quote cards, no decoration beyond the stars. */
export default function Testimonials() {
  return (
    <section className="border-t border-border bg-canvas py-14 lg:py-20">
      <div className="container-page">
        <h2 className="text-2xl sm:text-3xl">What our learners say</h2>

        <ul className="mt-8 grid gap-5 lg:grid-cols-3">
          {testimonials.map((t) => (
            <li key={t.name}>
              <figure className="flex h-full flex-col rounded-lg border border-border bg-white p-6">
                <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, s) => (
                    <Star key={s} className="size-4 fill-gold-500 text-gold-500" aria-hidden="true" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 leading-relaxed text-ink">“{t.quote}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white"
                    aria-hidden="true"
                  >
                    {t.initials}
                  </span>
                  <span className="leading-tight">
                    <span className="block text-sm font-bold text-ink">{t.name}</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
