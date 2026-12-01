import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fira_Code } from "next/font/google";
import Link from "next/link";
import Script from "next/script";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const firaCode = Fira_Code({
  variable: "--font-fira-code",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://blog.adhi.is-a.dev"),
  title: {
    default: "Adarsh B A | Engineering Journal",
    template: "%s | Adarsh B A",
  },
  description:
    "The official engineering journal of Adarsh B A. Deep dives into System Architecture, Scalability, Distributed Systems, and Modern Frontend Engineering.",
  keywords: [
    "Adarsh B A",
    "Engineering Journal",
    "Software Engineer",
    "System Architecture",
    "Full Stack Development",
    "Scalability",
    "Next.js",
    "PostgreSQL",
    "Distributed Systems",
    "Tech Blog",
    "adhi.is-a.dev",
  ],
  authors: [{ name: "Adarsh B A", url: "https://adhi.is-a.dev" }],
  creator: "Adarsh B A",
  publisher: "Adarsh B A",
  alternates: {
    canonical: "https://blog.adhi.is-a.dev",
  },
  openGraph: {
    title: "Adarsh B A | Engineering Journal",
    description:
      "Deep dives into System Architecture, Scalability, and modern engineering practices by Adarsh B A.",
    url: "https://blog.adhi.is-a.dev",
    siteName: "Adarsh B A | Engineering Journal",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "https://adhi.is-a.dev/assets/preview.png",
        width: 1200,
        height: 630,
        alt: "Adarsh B A Engineering Journal Preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Adarsh B A | Engineering Journal",
    description:
      "Deep dives into System Architecture, Scalability, and modern engineering practices.",
    site: "@itzz__adhi",
    creator: "@itzz__adhi",
    images: ["https://adhi.is-a.dev/assets/preview.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "",
  },
};

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || "G-4CX5D140CK";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://blog.adhi.is-a.dev/#website",
      "url": "https://blog.adhi.is-a.dev",
      "name": "Adarsh B A | Engineering Journal",
      "description":
        "Deep dives into System Architecture, Scalability, and modern engineering practices.",
      "publisher": {
        "@id": "https://adhi.is-a.dev/#person",
      },
      "inLanguage": "en-US",
    },
    {
      "@type": "Person",
      "@id": "https://adhi.is-a.dev/#person",
      "name": "Adarsh B A",
      "url": "https://adhi.is-a.dev",
      "jobTitle": "Full-Stack Software Engineer",
      "sameAs": [
        "https://github.com/developeradhi",
        "https://linkedin.com/in/developeradhi",
        "https://twitter.com/itzz__adhi",
      ],
    },
  ],
};

import MaintenanceOverlay from "@/components/MaintenanceOverlay";
import CookieConsent from "@/components/CookieConsent";
import SiteShell from "@/components/SiteShell";
import BlogVisitorTracker from "@/components/BlogVisitorTracker";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${firaCode.variable} dark`}>
      <head>
        <style id="maintenance-anti-flicker" dangerouslySetInnerHTML={{ __html: 'body > *:not(#blog-maintenance-overlay) { opacity: 0 !important; pointer-events: none; }' }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
            />
            <Script
              id="google-analytics-init"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${GA_MEASUREMENT_ID}', {
                    page_path: window.location.pathname,
                  });
                `,
              }}
            />
          </>
        )}
      </head>
      <body className="antialiased min-h-screen flex flex-col bg-zinc-950 text-zinc-300 selection:bg-zinc-100 selection:text-zinc-950">
        <MaintenanceOverlay />
        <BlogVisitorTracker />
        <SiteShell>
          {children}
        </SiteShell>
        <CookieConsent />
      </body>
    </html>
  );
}
