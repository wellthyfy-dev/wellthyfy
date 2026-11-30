"use client";

import { Download } from "lucide-react";

/** Opens the print dialog — "Save as PDF" downloads the certificate. */
export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-6 py-3 text-sm font-semibold text-white shadow-glow-green transition-transform hover:-translate-y-0.5"
    >
      <Download className="size-4" />
      Download PDF
    </button>
  );
}
