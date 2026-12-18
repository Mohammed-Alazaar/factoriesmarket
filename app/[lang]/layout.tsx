import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import Analytics from "@/components/Analytics";
import { GoogleTagHead, GoogleTagNoScript } from "@/components/GoogleTag";
import NavProgress from "@/components/NavProgress";
import SiteFooter from "@/components/SiteFooter";
import { getAccount } from "@/lib/account";
import SiteHeader from "@/components/SiteHeader";
import { getDict, isLang, locales } from "@/lib/i18n";
import { defaultImage, defaultImageMeta, siteUrl } from "@/lib/site";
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
    ? "توريدي منصة B2B عالمية مجانية تربط المصانع والموردين من كل دول العالم بالمشترين في الشرق الأوسط والخليج. اعرض منتجاتك واستقبل طلبات الشراء."
    : "Tawreedy is a free global B2B marketplace connecting manufacturers and suppliers worldwide with business buyers in the Middle East and the Gulf. List products and receive buying requests.";
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: ar ? "توريدي | منصة الموردين العالمية للتوريد إلى الشرق الأوسط" : "Tawreedy | Global B2B Marketplace for Suppliers to the Middle East",
      template: ar ? "%s | توريدي" : "%s | Tawreedy",
    },
    description,
    applicationName: "Tawreedy",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      siteName: ar ? "توريدي" : "Tawreedy",
      locale: ar ? "ar_JO" : "en_US",
      alternateLocale: ar ? ["en_US"] : ["ar_JO"],
      description,
      images: [defaultImageMeta],
    },
    twitter: { card: "summary_large_image", images: [defaultImage] },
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
        <GoogleTagNoScript />
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <SiteHeader lang={lang} d={d} />
        <main className="wrap main">{children}</main>
        <SiteFooter lang={lang} d={d} />
        <Analytics lang={lang} who={who} />
        <GoogleTagHead />
      </body>
    </html>
  );
}
