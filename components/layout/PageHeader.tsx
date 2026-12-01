import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { breadcrumbJsonLd, serializeJsonLd } from "@/lib/seo";

/**
 * Top of an inner page: breadcrumb, eyebrow, H1 and intro on a light band,
 * with an optional photo alongside. Children render under the intro
 * (e.g. jump links).
 */
export default function PageHeader({
  crumb,
  path,
  eyebrow,
  title,
  highlight,
  intro,
  image,
  children,
}: {
  crumb: string;
  /** This page's path, e.g. "/about" — used for the breadcrumb structured data. */
  path: string;
  eyebrow: string;
  title: string;
  highlight?: string;
  intro: string;
  /** Photo beside the copy. `cutout` images (transparent PNG/WebP) are shown uncropped. */
  image?: {
    src: string;
    alt: string;
    position?: string;
    cutout?: { width: number; height: number };
  };
  children?: React.ReactNode;
}) {
  return (
    <header className="border-b border-border bg-canvas">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd([{ name: crumb, path }])),
        }}
      />
      <div className="container-page py-10 md:py-14">
        <div className={image ? "grid items-center gap-10 lg:grid-cols-2 lg:gap-14" : "max-w-3xl"}>
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-1.5 text-sm text-ink-soft">
                <li>
                  <Link href="/" className="hover:text-ink hover:underline">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">
                  <ChevronRight className="size-3.5" />
                </li>
                <li aria-current="page" className="font-medium text-ink">
                  {crumb}
                </li>
              </ol>
            </nav>

            <p className="mt-6 text-sm font-semibold text-well-700">{eyebrow}</p>
            <h1 className="mt-2 text-3xl leading-tight sm:text-4xl lg:text-[2.75rem]">
              {title}
              {highlight && <> {highlight}</>}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">{intro}</p>
            {children && <div className="mt-6">{children}</div>}
          </div>

          {image?.cutout && (
            <div className="mx-auto w-full max-w-lg">
              <Image
                src={image.src}
                alt={image.alt}
                width={image.cutout.width}
                height={image.cutout.height}
                priority
                sizes="(max-width: 1024px) 90vw, 520px"
                className="h-auto w-full"
              />
            </div>
          )}

          {image && !image.cutout && (
            <div className="relative aspect-video overflow-hidden rounded-lg border border-border">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 600px"
                className={`object-cover ${image.position ?? "object-center"}`}
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
