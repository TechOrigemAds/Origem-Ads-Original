import "./globals.css";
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
  themeColor: "#050b18",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="scroll-smooth">
      <body className="min-h-screen bg-[#050b18] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}