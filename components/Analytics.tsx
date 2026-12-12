"use client";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { Suspense, useEffect, useState } from "react";
import { recordConsentAction } from "@/app/actions";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const CONSENT = "fm_consent";

function readConsent(): "granted" | "denied" | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|; )fm_consent=(granted|denied)/);
  return (m?.[1] as "granted" | "denied") ?? null;
}

let started = false;
function start() {
  if (started || !KEY) return;
  started = true;
  posthog.init(KEY, {
    api_host: "/ingest",
    ui_host: "https://eu.posthog.com",
    person_profiles: "identified_only",
    capture_pageview: false, // sent below with page_type
    capture_pageleave: true,
    opt_out_capturing_by_default: true, // nothing is sent until the visitor accepts
  });
  if (readConsent() === "granted") posthog.opt_in_capturing();
}

export function pageType(path: string): string {
  const p = path.replace(/^\/ar(?=\/|$)/, "") || "/";
  if (p === "/") return "home";
  if (p.startsWith("/products/")) return "product";
  if (p.startsWith("/products")) return "search";
  if (p.startsWith("/suppliers/")) return "company";
  if (p.startsWith("/suppliers")) return "company_list";
  if (p.startsWith("/buying-requests") || p.startsWith("/post-request")) return "rfq";
  if (p.startsWith("/account")) return "dashboard";
  if (p.startsWith("/join") || p.startsWith("/sign-in")) return "auth";
  return "other";
}

/** Capture an event only if analytics was accepted. */
export function capture(event: string, props: Record<string, unknown> = {}) {
  if (!KEY || readConsent() !== "granted") return;
  start();
  posthog.capture(event, props);
}

function PageViews({ lang }: { lang: string }) {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    capture("$pageview", { page_type: pageType(path), locale: lang, $current_url: window.location.href });
  }, [path, search, lang]);
  return null;
}

type Who = { userId: string; role: string; companyId: string | null; country?: string | null } | null;

function Identify({ who }: { who: Who }) {
  useEffect(() => {
    if (!KEY || readConsent() !== "granted") return;
    start();
    if (who) {
      posthog.identify(who.userId, { role: who.role, company_id: who.companyId });
      if (who.companyId) posthog.group("company", who.companyId);
    } else if (posthog.get_property("$user_state") === "identified") {
      posthog.reset(); // signed out
    }
  }, [who]);
  return null;
}

const texts = {
  en: {
    msg: "We use cookies to understand how the site is used and to improve it. You can accept or reject analytics cookies.",
    accept: "Accept",
    reject: "Reject",
  },
  ar: {
    msg: "نستخدم ملفات تعريف الارتباط لفهم طريقة استخدام الموقع وتحسينه. يمكنك قبول ملفات التحليلات أو رفضها.",
    accept: "قبول",
    reject: "رفض",
  },
};

function ConsentBanner({ lang }: { lang: "en" | "ar" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(readConsent() === null), []);
  if (!open) return null;
  const t = texts[lang];
  const choose = (granted: boolean) => {
    document.cookie = `${CONSENT}=${granted ? "granted" : "denied"}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setOpen(false);
    // Google Consent Mode v2 (Google Tag Manager, see GoogleTag.tsx)
    const w = window as unknown as { gtag?: (...a: unknown[]) => void; loadClarity?: () => void };
    const v = granted ? "granted" : "denied";
    w.gtag?.("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    if (granted) w.loadClarity?.(); // Microsoft Clarity
    start();
    if (!KEY) {
      // PostHog not configured
    } else if (granted) {
      posthog.opt_in_capturing();
      posthog.capture("$pageview", { page_type: pageType(window.location.pathname), locale: lang });
    } else {
      posthog.opt_out_capturing();
    }
    recordConsentAction(granted, lang).catch(() => null);
  };
  return (
    <div className="consent" role="region" aria-label="Cookies">
      <div className="wrap">
        <p>{t.msg}</p>
        <div className="consent-actions">
          <button type="button" className="btn btn-navy" onClick={() => choose(true)}>{t.accept}</button>
          <button type="button" className="btn btn-outline" onClick={() => choose(false)}>{t.reject}</button>
        </div>
      </div>
    </div>
  );
}

export default function Analytics({ lang, who }: { lang: "en" | "ar"; who: Who }) {
  useEffect(() => {
    if (readConsent() === "granted") start();
  }, []);
  return (
    <>
      <Suspense fallback={null}>
        <PageViews lang={lang} />
      </Suspense>
      <Identify who={who} />
      <ConsentBanner lang={lang} />
    </>
  );
}
