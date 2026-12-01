import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import SocialLinks from "./SocialLinks";
import { siteConfig } from "@/lib/site";

const COLUMNS: { title: string; links: { label: string; href: string; nofollow?: boolean }[] }[] = [
  {
    title: "Learn",
    links: [
      { label: "All courses", href: "/courses" },
      { label: "Wellness", href: "/courses#wellness" },
      { label: "Wealth", href: "/courses#wealth" },
      { label: "Happiness", href: "/courses#happiness" },
      { label: "Career skills", href: "/courses#professional" },
    ],
  },
  {
    title: "Wellthyfy",
    links: [
      { label: "About us", href: "/about" },
      { label: "Services", href: "/services" },
      { label: "Contact", href: "/contact" },
      { label: "Teach on Wellthyfy", href: "/become-a-faculty" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Student log in", href: "/student" },
      { label: "Create an account", href: "/signup?role=student" },
      { label: "Faculty log in", href: "/faculty" },
      { label: "Admin", href: "/admin", nofollow: true },
    ],
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-white">
      <div className="container-page py-14 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.4fr]">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-block leading-tight">
              <span className="block text-xl font-bold tracking-tight">Wellthyfy</span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">
                Lifestyle Ventures
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">
              Practical courses in health, money and personal growth, taught by people who do the
              work. Online, recorded and in person in Puducherry.
            </p>
            <div className="mt-5">
              <SocialLinks />
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-sm font-semibold">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      rel={link.nofollow ? "nofollow" : undefined}
                      className="text-sm text-white/65 transition-colors hover:text-white hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Contact */}
          <div>
            <p className="text-sm font-semibold">Contact</p>
            <ul className="mt-4 space-y-3 text-sm text-white/65">
              <li>
                <a href={siteConfig.phoneHref} className="flex items-start gap-2.5 hover:text-white">
                  <Phone className="mt-0.5 size-4 shrink-0" />
                  {siteConfig.phone}
                </a>
              </li>
              <li>
                <a href={siteConfig.emailHref} className="flex items-start gap-2.5 hover:text-white">
                  <Mail className="mt-0.5 size-4 shrink-0" />
                  {siteConfig.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <address className="not-italic leading-relaxed">{siteConfig.address.full}</address>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.legalName} All rights reserved.
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/privacy-policy" className="hover:text-white hover:underline">
              Privacy Policy
            </Link>
            <span>
              Made by{" "}
              <a
                href="https://rooban.info"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white hover:underline"
              >
                RVN
              </a>{" "}
              in Puducherry, India
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
