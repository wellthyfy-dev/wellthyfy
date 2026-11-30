import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import PrintButton from "@/components/platform/PrintButton";
import { Logo } from "@/components/ui/Logo";
import type { Certificate } from "@/lib/lessons";
import { siteOrigin } from "@/lib/site-origin";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

const CODE = /^WF-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/i;

async function load(code: string) {
  if (!CODE.test(code)) return null;
  const { data } = await createPublicClient().rpc("get_certificate", { p_code: code });
  return ((data as Certificate[] | null) ?? [])[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cert = await load(code);
  return {
    title: cert ? `Certificate · ${cert.course_title}` : "Certificate",
    description: cert
      ? `${cert.student_name} completed “${cert.course_title}” at Wellthyfy.`
      : undefined,
    robots: { index: false, follow: false },
  };
}

const formatIssued = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

/** Public certificate + verification page. */
export default async function CertificatePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { code } = await params;
  const { new: isNew } = await searchParams;
  const cert = await load(code);
  if (!cert) notFound();

  const verifyUrl = `${await siteOrigin()}/certificates/${cert.code}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 0, width: 220, color: { dark: "#0A4D9D" } });
  const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(verifyUrl)}`;

  return (
    <div className="relative px-4 pb-24 pt-28 sm:px-6 md:pt-36">
      {/* Print only the certificate, on one landscape page. */}
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          body * { visibility: hidden !important; }
          #certificate, #certificate * { visibility: visible !important; }
          #certificate { position: fixed; inset: 0; margin: 0; border-radius: 0; box-shadow: none; }
        }
      `}</style>

      <div className="mx-auto max-w-5xl">
        {cert.revoked ? (
          <p className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            <ShieldAlert className="size-4.5 shrink-0" />
            This certificate has been revoked by Wellthyfy and is no longer valid.
          </p>
        ) : (
          <p className="mb-6 flex items-center gap-2.5 rounded-xl border border-well-200 bg-well-50 px-4 py-3 text-sm font-medium text-well-900">
            <BadgeCheck className="size-4.5 shrink-0 text-well-600" />
            {isNew
              ? "Congratulations! Your certificate is ready. Download it or share the link."
              : `Verified: issued by Wellthyfy Lifestyle Ventures on ${formatIssued(cert.issued_at)}.`}
          </p>
        )}

        {/* The certificate */}
        <div
          id="certificate"
          className="relative aspect-[1.414/1] w-full overflow-hidden rounded-3xl bg-white shadow-lift"
        >
          <div className="absolute inset-3 rounded-2xl border-2 border-gold-400 sm:inset-5" />
          <div className="absolute inset-5 rounded-xl border border-gold-200 sm:inset-8" />
          <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-well-600 via-navy-700 to-gold-500" />

          <div className="relative flex h-full flex-col items-center justify-between px-[8%] py-[6%] text-center">
            <div className="flex flex-col items-center">
              <Logo variant="header" />
              <p className="mt-[3%] text-[clamp(0.55rem,1.2vw,0.8rem)] font-semibold uppercase tracking-[0.35em] text-gold-700">
                Certificate of completion
              </p>
            </div>

            <div>
              <p className="text-[clamp(0.6rem,1.4vw,0.95rem)] text-ink-soft">This is to certify that</p>
              <p className="mt-[2%] font-display text-[clamp(1.4rem,4.6vw,3.4rem)] font-semibold leading-tight text-navy-900">
                {cert.student_name}
              </p>
              <div className="mx-auto mt-[2%] h-px w-2/3 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
              <p className="mt-[2%] text-[clamp(0.6rem,1.4vw,0.95rem)] text-ink-soft">
                has successfully completed the course
              </p>
              <p className="mt-[1.5%] font-display text-[clamp(1rem,2.8vw,2rem)] font-semibold text-well-800">
                {cert.course_title}
              </p>
            </div>

            <div className="grid w-full grid-cols-3 items-end gap-4 text-[clamp(0.5rem,1.1vw,0.8rem)]">
              <div className="text-left">
                <p className="font-semibold text-ink">{cert.faculty_name ?? "Wellthyfy Faculty"}</p>
                <div className="my-1 h-px w-full max-w-40 bg-navy-900/20" />
                <p className="text-ink-soft">Faculty</p>
              </div>
              <div className="flex flex-col items-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
                <img src={qr} alt="QR code to verify this certificate" className="size-[clamp(2.75rem,8vw,5.5rem)]" />
                <p className="mt-1 font-mono text-ink-soft">{cert.code}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-ink">{formatIssued(cert.issued_at)}</p>
                <div className="my-1 ml-auto h-px w-full max-w-40 bg-navy-900/20" />
                <p className="text-ink-soft">Date of issue</p>
              </div>
            </div>
          </div>
        </div>

        {!cert.revoked && (
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PrintButton />
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-5 py-3 text-sm font-semibold text-navy-800 transition-colors hover:bg-navy-50"
            >
              Share on LinkedIn
            </a>
            {cert.course_slug && (
              <Link
                href={`/courses/${cert.course_slug}`}
                className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-navy-800"
              >
                About this course
              </Link>
            )}
          </div>
        )}
        <p className="mt-4 text-xs text-ink-soft">
          Verify at <span className="font-mono">{verifyUrl}</span>
        </p>
      </div>
    </div>
  );
}
