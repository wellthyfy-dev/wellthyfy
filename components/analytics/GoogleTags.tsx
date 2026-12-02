import Script from "next/script";
import { GA_MEASUREMENT_ID, GOOGLE_ADS_ID, GTM_ID } from "@/lib/gtag";

/**
 * Google tags: GA4 analytics + the Google Ads account tag.
 *
 * Both run on the same gtag.js library, so it is loaded once and each property
 * gets its own `config` call — pasting Google's two snippets verbatim would
 * pull the script down twice.
 *
 * Loaded with `afterInteractive` so it never blocks first paint, and skipped
 * outside production so local development does not pollute reports or count
 * fake conversions. Drop the NODE_ENV guard to test with GA4 DebugView or the
 * Google Tag Assistant.
 *
 * The Ads *conversion* event is not fired here — see `trackLeadConversion()`
 * in `lib/gtag.ts`, which runs after a successful enquiry.
 */
export default function GoogleTags() {
  if (process.env.NODE_ENV !== "production") return null;

  return (
    <>
      {/* Google Tag Manager container. Shares window.dataLayer with gtag below. */}
      <Script id="gtm-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
        `}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
        strategy="afterInteractive"
      />
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
          title="Google Tag Manager"
        />
      </noscript>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-tags-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}');
          gtag('config', '${GOOGLE_ADS_ID}');
        `}
      </Script>
    </>
  );
}
