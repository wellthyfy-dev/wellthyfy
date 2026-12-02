import { Logo } from "@/components/ui/Logo";

export const formatIssued = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

type Props = {
  studentName: string;
  courseTitle: string;
  facultyName: string | null;
  issuedAt: string;
  code: string;
  /** QR code image (data URL) pointing at the verify page. */
  qr: string;
  /** Overlays a "SAMPLE" watermark (preview page only). */
  sample?: boolean;
};

/** The printable A4-landscape certificate itself. */
export default function CertificateCard({
  studentName,
  courseTitle,
  facultyName,
  issuedAt,
  code,
  qr,
  sample,
}: Props) {
  return (
    <div
      id="certificate"
      className="relative aspect-[1.414/1] w-full overflow-hidden rounded-3xl bg-white shadow-lift"
    >
      <div className="absolute inset-3 rounded-2xl border-2 border-gold-400 sm:inset-5" />
      <div className="absolute inset-5 rounded-xl border border-gold-200 sm:inset-8" />
      <div className="absolute inset-x-0 top-0 h-2 bg-well-700" />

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
            {studentName}
          </p>
          <div className="mx-auto mt-[2%] h-px w-2/3 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
          <p className="mt-[2%] text-[clamp(0.6rem,1.4vw,0.95rem)] text-ink-soft">
            has successfully completed the course
          </p>
          <p className="mt-[1.5%] font-display text-[clamp(1rem,2.8vw,2rem)] font-semibold text-well-800">
            {courseTitle}
          </p>
        </div>

        <div className="grid w-full grid-cols-3 items-end gap-4 text-[clamp(0.5rem,1.1vw,0.8rem)]">
          <div className="text-left">
            <p className="font-semibold text-ink">{facultyName ?? "Wellthyfy Faculty"}</p>
            <div className="my-1 h-px w-full max-w-40 bg-navy-900/20" />
            <p className="text-ink-soft">Faculty</p>
          </div>
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
            <img src={qr} alt="QR code to verify this certificate" className="size-[clamp(2.75rem,8vw,5.5rem)]" />
            <p className="mt-1 font-mono text-ink-soft">{code}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-ink">{formatIssued(issuedAt)}</p>
            <div className="my-1 ml-auto h-px w-full max-w-40 bg-navy-900/20" />
            <p className="text-ink-soft">Date of issue</p>
          </div>
        </div>
      </div>

      {sample && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span className="-rotate-[20deg] select-none text-[clamp(3rem,14vw,10rem)] font-black tracking-widest text-red-600/15">
            SAMPLE
          </span>
        </div>
      )}
    </div>
  );
}
