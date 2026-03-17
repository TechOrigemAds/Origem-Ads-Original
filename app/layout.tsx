import "./globals.css";
import { cookies } from "next/headers";
import { landingCopy } from "@/lib/copy/landingCopy";
import { resolveLocaleFromCookies } from "@/lib/locale";

export const metadata = {
  title: "Origem Ads",
  description: landingCopy.hero.titleLines.join(" "),
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const locale = resolveLocaleFromCookies(cookieStore);

  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
