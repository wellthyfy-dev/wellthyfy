"use client";

import { usePathname } from "next/navigation";
import { whatsappIconPath } from "@/components/layout/SocialLinks";
import { siteConfig, whatsappUrl } from "@/lib/site";

const MESSAGE = "Hi Wellthyfy, I'd like to book a consultation appointment.";

/** Hidden where it would get in the way of work and study screens. */
const HIDDEN_ON = ["/admin", "/classes", "/dashboard", "/learn", "/onboarding"];

/** Small floating WhatsApp button on public pages, with a ready-to-send message. */
export default function ConsultationButton() {
  const pathname = usePathname();
  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  return (
    <a
      href={`${whatsappUrl}?text=${encodeURIComponent(MESSAGE)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with us on WhatsApp, ${siteConfig.phone}`}
      title="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 grid size-13 place-items-center rounded-full bg-[#25D366] text-white shadow-lift transition-transform hover:scale-105 sm:bottom-6 sm:right-6"
    >
      <svg viewBox="0 0 30 30" className="size-7 fill-current" aria-hidden="true">
        <path d={whatsappIconPath} />
      </svg>
    </a>
  );
}
