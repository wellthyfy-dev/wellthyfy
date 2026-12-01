const STEPS = [
  {
    title: "Choose a course",
    text: "Browse by topic, watch the free preview, and read exactly what each module covers.",
  },
  {
    title: "Enrol and pick a batch",
    text: "Pay securely online or by UPI, then choose the live batch whose timings suit you.",
  },
  {
    title: "Learn and get certified",
    text: "Join live classes, rewatch recordings, finish every module and download your certificate.",
  },
];

/** Three-step explainer of how enrolment works. */
export default function HowItWorks() {
  return (
    <section className="py-14 lg:py-20">
      <div className="container-page">
        <h2 className="text-2xl sm:text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t-2 border-ink pt-5">
              <p className="text-sm font-semibold text-ink-soft">Step {i + 1}</p>
              <h3 className="mt-1 text-lg">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
