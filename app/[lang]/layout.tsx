import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import Analytics from "@/components/Analytics";
import SiteFooter from "@/components/SiteFooter";
import { getAccount } from "@/lib/account";
import SiteHeader from "@/components/SiteHeader";
import { getDict, isLang, locales } from "@/lib/i18n";
import { defaultImage, siteUrl } from "@/lib/site";
import "../globals.css";

// Pages show the signed-in user and live listings, so render on each request.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const ar = lang === "ar";
  const description = ar
    ? "منصة B2B مجانية تربط المصانع والموردين بالمشترين من الشركات."
    : "A free B2B marketplace connecting factories and manufacturers with business buyers.";
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: ar ? "سوق المصانع | Factories Market" : "Factories Market | B2B Marketplace for Manufacturers",
      template: ar ? "%s | سوق المصانع" : "%s | Factories Market",
    },
    description,
    applicationName: "Factories Market",
    icons: { icon: "/icon.svg" },
    openGraph: {
      type: "website",
      siteName: ar ? "سوق المصانع" : "Factories Market",
      locale: ar ? "ar_JO" : "en_US",
      alternateLocale: ar ? ["en_US"] : ["ar_JO"],
      description,
      images: [{ url: defaultImage, width: 1200, height: 630, alt: "Factories Market" }],
    },
    twitter: { card: "summary_large_image", images: [defaultImage] },
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
    },
  };
}

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = getDict(lang);
  const acc = await getAccount();
  const who = acc ? { userId: acc.userId, role: acc.role, companyId: acc.company?.id ?? null } : null;
  return (
    <html lang={lang} dir={d.dir}>
      <body>
        <SiteHeader lang={lang} d={d} />
        <main className="wrap main">{children}</main>
        <SiteFooter lang={lang} d={d} />
        <Analytics lang={lang} who={who} />
      </body>
    </html>
  );
}
