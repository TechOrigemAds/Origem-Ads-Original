import "./globals.css";
import { landingCopy } from "@/lib/copy/landingCopy";

export const metadata = {
  title: "Origem Ads",
  description: landingCopy.hero.titleLines.join(" "),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-br">
      <body>{children}</body>
    </html>
  );
}
