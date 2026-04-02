import "./globals.css";
import "./landing-theme.css";
import type { Metadata, Viewport } from "next";
import { landingCopy } from "@/lib/copy/landingCopy";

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
        {children}
      </body>
    </html>
  );
}