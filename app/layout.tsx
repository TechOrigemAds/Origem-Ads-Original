import "./globals.css";
import "./landing-theme.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { landingCopy } from "@/lib/copy/landingCopy";

const GOOGLE_ADS_TAG_ID = "AW-18117551621";

export const metadata: Metadata = {
  title: "Origem Ads",
  description: landingCopy.hero.titleLines.join(" "),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0e0e0e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="scroll-smooth">
      <body className="landing-theme min-h-screen bg-[var(--oa-bg)] text-[var(--oa-text-primary)] antialiased">
        <Script
          id="google-ads-gtag-src"
          src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_TAG_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-ads-gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = window.gtag || gtag;
            gtag('js', new Date());
            gtag('config', '${GOOGLE_ADS_TAG_ID}');
          `}
        </Script>
        {children}
      </body>
    </html>
  );
}
