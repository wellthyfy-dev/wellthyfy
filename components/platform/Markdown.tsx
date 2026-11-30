import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// Raw HTML in the Markdown is NOT rendered (react-markdown's default), so
// module text can never inject scripts.
const components: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-2xl font-semibold leading-tight sm:text-3xl">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-10 text-2xl font-semibold leading-tight">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-8 text-xl font-semibold leading-snug">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-6 text-lg font-semibold">{children}</h4>,
  p: ({ children }) => <p className="mt-5 leading-[1.85] text-ink/90">{children}</p>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="font-medium text-navy-800 underline decoration-well-400 decoration-2 underline-offset-4 hover:text-well-700"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="mt-5 list-disc space-y-2 pl-6 leading-[1.8] marker:text-well-600">{children}</ul>,
  ol: ({ children }) => <ol className="mt-5 list-decimal space-y-2 pl-6 leading-[1.8] marker:font-semibold marker:text-navy-700">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="mt-6 rounded-r-2xl border-l-4 border-well-400 bg-well-50/70 px-5 py-3 italic text-ink-soft">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-10 border-navy-900/10" />,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  code: ({ children }) => (
    <code className="rounded-md bg-navy-900/[0.06] px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
  ),
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      // eslint-disable-next-line @next/next/no-img-element -- arbitrary faculty images
      <img
        src={src}
        alt={alt ?? ""}
        loading="lazy"
        className="mt-6 block h-auto max-w-full rounded-2xl border border-navy-900/7 shadow-soft"
      />
    ) : null,
  table: ({ children }) => (
    <div className="mt-6 overflow-x-auto rounded-2xl border border-navy-900/10">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-navy-900/10 bg-navy-50/60 px-4 py-2.5 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b border-navy-900/5 px-4 py-2.5">{children}</td>,
};

/** Renders module text written by faculty. */
export default function Markdown({ children }: { children: string }) {
  return (
    <div className="text-[1.02rem] [&>*:first-child]:mt-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
