import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import CertificateCard, { formatIssued } from "@/components/platform/CertificateCard";
import PrintButton from "@/components/platform/PrintButton";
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
    <div className="relative px-4 pb-20 pt-8 sm:px-6 md:pt-10">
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
        <CertificateCard
          studentName={cert.student_name}
          courseTitle={cert.course_title}
          facultyName={cert.faculty_name}
          issuedAt={cert.issued_at}
          code={cert.code}
          qr={qr}
        />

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
