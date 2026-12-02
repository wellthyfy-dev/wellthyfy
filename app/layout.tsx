import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import GoogleTags from "@/components/analytics/GoogleTags";
import MetaPixel from "@/components/analytics/MetaPixel";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import ConsultationButton from "@/components/ui/ConsultationButton";
import ScrollToTop from "@/components/ui/ScrollToTop";
import { BRAND, COMPANY_DESCRIPTION, DEFAULT_OG_IMAGE, LEGAL_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

// Defaults for every page. Public pages override title/description/canonical
// (and their full Open Graph + X card) through `pageMetadata` in lib/seo.ts.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Wellthyfy | Official Website",
    template: `%s | ${BRAND}`,
  },
  description: COMPANY_DESCRIPTION,
  applicationName: BRAND,
  authors: [{ name: LEGAL_NAME }],
  creator: LEGAL_NAME,
  publisher: LEGAL_NAME,
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: BRAND,
    url: SITE_URL,
    title: "Wellthyfy | Official Website",
    description: COMPANY_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Wellthyfy | Official Website",
    description: COMPANY_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  // Google Search Console ownership check; renders <meta name="google-site-verification">.
  verification: {
    google: "ujC7cDzBj-nkb54muVnTHn4t_ENVaVZ5AVeFXYcxgiA",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        <a
          href="#home"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-md focus:bg-ink focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <Navbar />
        <main>{children}</main>
        <Footer />
        <ConsultationButton />
        <ScrollToTop />
        <GoogleTags />
        <MetaPixel />
      </body>
    </html>
  );
}
