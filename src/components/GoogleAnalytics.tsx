"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || "G-TQZYY948RZ";
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-TJWSPBCM";

declare global {
  interface Window {
    dataLayer: any[];
    gtag: (...args: any[]) => void;
  }
}

export default function GoogleAnalytics() {
  const pathname = usePathname();
  const isNexus = pathname === "/nexus" || pathname?.startsWith("/nexus/");

  useEffect(() => {
    if (isNexus || typeof window === "undefined") return;

    const sendPageAndReferrer = () => {
      if (typeof window.gtag !== "function") return;

      const rawReferrer = document.referrer || "";
      window.gtag("config", GA_MEASUREMENT_ID, {
        page_path: pathname || "/",
        page_referrer: rawReferrer || undefined,
      });

      // Capture redirect / referral source once per session
      try {
        if (!sessionStorage.getItem("_ga_blog_ref_sent")) {
          const params = new URLSearchParams(window.location.search);
          let referrerHost = "direct";
          if (rawReferrer) {
            try {
              referrerHost = new URL(rawReferrer).hostname || "unknown";
            } catch {
              referrerHost = "unknown";
            }
          }
          const refParam = params.get("ref") || "";
          const utmSource = params.get("utm_source") || "";
          const utmMedium = params.get("utm_medium") || "";
          const utmCampaign = params.get("utm_campaign") || "";
          const detectedSource = utmSource || refParam || referrerHost || "direct";

          window.gtag("set", "user_properties", {
            initial_referrer: detectedSource,
          });
          window.gtag("event", "referral_source", {
            referrer_host: referrerHost,
            page_referrer: rawReferrer || "direct",
            detected_source: detectedSource,
            ref_param: refParam || "(none)",
            utm_source: utmSource || "(none)",
            utm_medium: utmMedium || "(none)",
            utm_campaign: utmCampaign || "(none)",
            landing_page: pathname || "/",
          });
          sessionStorage.setItem("_ga_blog_ref_sent", "1");
        }
      } catch {
        // Ignore storage errors
      }
    };

    sendPageAndReferrer();
    const retry = setTimeout(sendPageAndReferrer, 1500);
    return () => clearTimeout(retry);
  }, [pathname, isNexus]);

  if (isNexus) return null;

  return (
    <>
      <Script
        id="gtag-js"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      />
      <Script
        id="gtm-js"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
            function gtag(){window.dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', {
              page_path: window.location.pathname,
              page_referrer: document.referrer || undefined,
            });
          `,
        }}
      />
    </>
  );
}
