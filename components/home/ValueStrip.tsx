import { Award, MonitorPlay, UserCheck, Users } from "lucide-react";

const VALUES = [
  { icon: UserCheck, title: "Experienced faculty", text: "Every teacher is reviewed and approved by Wellthyfy." },
  { icon: Users, title: "Live, small batches", text: "Learn with a small group, so your questions get answered." },
  { icon: MonitorPlay, title: "Recorded lessons", text: "Rewatch class recordings and study modules any time." },
  { icon: Award, title: "Certificate", text: "Finish the course and get a verifiable certificate." },
];

/** Four plain reasons to learn here, directly under the hero. */
export default function ValueStrip() {
  return (
    <section aria-label="Why learn with Wellthyfy" className="border-b border-border bg-white">
      <ul className="container-page grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:py-10">
        {VALUES.map((v) => (
          <li key={v.title} className="flex items-start gap-3.5">
            <v.icon className="mt-0.5 size-6 shrink-0 text-well-700" strokeWidth={1.75} />
            <div>
              <p className="text-sm font-bold text-ink">{v.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{v.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
