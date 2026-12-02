import type { Metadata } from "next";
import QRCode from "qrcode";
import { Info } from "lucide-react";
import CertificateCard from "@/components/platform/CertificateCard";
import PrintButton from "@/components/platform/PrintButton";
import { siteOrigin } from "@/lib/site-origin";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sample certificate",
  robots: { index: false, follow: false },
};

/**
 * Preview of the completion certificate, watermarked "SAMPLE".
 * Add ?course=<slug> to show a published course's title and faculty.
 */
export default async function SampleCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string }>;
}) {
  const { course: slug } = await searchParams;

  let courseTitle = "Core Pillars of Personal Change";
  let facultyName: string | null = "Dr Kumar";
  if (slug && /^[a-z0-9-]{1,120}$/.test(slug)) {
    const { data } = await createPublicClient()
      .from("courses")
      .select("title, faculty_name")
      .eq("slug", slug)
      .maybeSingle();
    if (data) {
      courseTitle = data.title;
      facultyName = data.faculty_name;
    }
  }

  const code = "WF-0000-0000-0000";
  const qr = await QRCode.toDataURL(`${await siteOrigin()}/certificates/sample`, {
    margin: 0,
    width: 220,
    color: { dark: "#0A4D9D" },
  });

  return (
    <div className="relative px-4 pb-20 pt-8 sm:px-6 md:pt-10">
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          body * { visibility: hidden !important; }
          #certificate, #certificate * { visibility: visible !important; }
          #certificate { position: fixed; inset: 0; margin: 0; border-radius: 0; box-shadow: none; }
        }
      `}</style>

      <div className="mx-auto max-w-5xl">
        <p className="mb-6 flex items-start gap-2.5 rounded-xl border border-navy-200 bg-navy-50 px-4 py-3 text-sm font-medium text-navy-900">
          <Info className="mt-0.5 size-4.5 shrink-0" />
          This is a sample. Students get this certificate with their own name, a unique code and a QR
          link to a verification page once they complete every module of a recorded course.
        </p>

        <CertificateCard
          studentName="Student Name"
          courseTitle={courseTitle}
          facultyName={facultyName}
          issuedAt={new Date().toISOString()}
          code={code}
          qr={qr}
          sample
        />

        <div className="mt-8">
          <PrintButton />
        </div>
      </div>
    </div>
  );
}
