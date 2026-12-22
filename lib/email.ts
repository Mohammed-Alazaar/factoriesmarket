import "server-only";
import { after } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import { siteUrl } from "./site";
import { createAdminClient } from "./supabase/server";

// Transactional email, sent from our own mailbox over SMTP or through Mailjet. Set in Vercel, with EMAIL_FROM:
// - SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER and SMTP_PASSWORD, used when they are set; or
// - MAILJET_API_KEY and MAILJET_SECRET_KEY.
// Without either nothing is sent and the site keeps working with in-app notifications only.
const smtp = { host: process.env.SMTP_HOST?.trim(), port: Number(process.env.SMTP_PORT) || 465, user: process.env.SMTP_USER?.trim(), pass: process.env.SMTP_PASSWORD };
const smtpConfigured = Boolean(smtp.host && smtp.user && smtp.pass);
const apiKey = process.env.MAILJET_API_KEY;
const secretKey = process.env.MAILJET_SECRET_KEY;
// Mail servers usually only accept the mailbox's own address as the sender.
const from = process.env.EMAIL_FROM || (smtpConfigured && smtp.user?.includes("@") ? `Tawreedy <${smtp.user}>` : "Tawreedy <notifications@tawreedy.com>");
const sender = (() => {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { Email: m[2].trim(), Name: m[1] || "Tawreedy" } : { Email: from.trim(), Name: "Tawreedy" };
})();
export const emailConfigured = smtpConfigured || Boolean(apiKey && secretKey);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Mail = { subject: string; heading: string; body: string; cta?: { label: string; path: string }; rtl?: boolean };

function render(m: Mail) {
  const dir = m.rtl ? "rtl" : "ltr";
  const button = m.cta
    ? `<p style="margin:24px 0"><a href="${siteUrl}${m.cta.path}" style="background:#E07B1F;color:#fff;padding:10px 18px;text-decoration:none;font-weight:bold;display:inline-block">${esc(m.cta.label)}</a></p>`
    : "";
  return `<!doctype html><html dir="${dir}"><body style="margin:0;background:#F4F5F7;font-family:Arial,Helvetica,sans-serif;color:#222">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F5F7;padding:24px 0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #DDE1E6" dir="${dir}">
<tr><td style="background:#123A63;color:#fff;padding:14px 20px;font-size:18px;font-weight:bold">Tawreedy</td></tr>
<tr><td style="padding:20px;font-size:15px;line-height:1.5">
<h2 style="margin:0 0 12px;font-size:18px;color:#123A63">${esc(m.heading)}</h2>
<p style="margin:0;white-space:pre-line">${esc(m.body)}</p>${button}
</td></tr>
<tr><td style="padding:12px 20px;border-top:1px solid #DDE1E6;font-size:12px;color:#777">${m.rtl ? "وصلك هذا البريد لأن لديك حساباً في توريدي." : "You received this email because you have an account on Tawreedy."} <a href="${siteUrl}${m.rtl ? "/ar" : ""}/dashboard/settings" style="color:#777">${m.rtl ? "الإعدادات" : "Settings"}</a></td></tr>
</table></td></tr></table></body></html>`;
}

let transport: Transporter | null = null;
function smtpTransport() {
  transport ??= nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.port !== 465, // never send the password unencrypted
    auth: { user: smtp.user, pass: smtp.pass },
    pool: true,
    maxConnections: 3, // shared mail hosts refuse many connections at once
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export async function sendEmail(to: string | string[], m: Mail): Promise<boolean> {
  const list = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!emailConfigured || !list.length) return false;
  const text = `${m.heading}\n\n${m.body}${m.cta ? `\n\n${siteUrl}${m.cta.path}` : ""}`;
  if (smtpConfigured) {
    try {
      await smtpTransport().sendMail({ from: { name: sender.Name, address: sender.Email }, to: list, subject: m.subject, html: render(m), text });
      return true;
    } catch (e) {
      // The code only (EAUTH, ETIMEDOUT...): the full message can contain addresses.
      console.error(`The mail server refused an email: ${(e as { code?: string }).code ?? "unknown error"}`);
      return false;
    }
  }
  try {
    const res = await fetch("https://api.mailjet.com/v3.1/send", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${secretKey}`).toString("base64")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        Messages: [
          {
            From: sender,
            To: list.map((Email) => ({ Email })),
            Subject: m.subject,
            HTMLPart: render(m),
            TextPart: text,
            // Links go straight to the site instead of through a Mailjet redirect.
            TrackClicks: "disabled",
            TrackOpens: "disabled",
          },
        ],
      }),
    });
    if (!res.ok) console.error(`Mailjet refused an email: HTTP ${res.status}`);
    return res.ok;
  } catch {
    return false;
  }
}

/** Email address and language of each user, read with the secret key. */
export async function recipients(userIds: string[]): Promise<{ email: string; lang: "en" | "ar" }[]> {
  if (!emailConfigured || !userIds.length) return [];
  const admin = createAdminClient();
  const { data: profiles } = await admin.from("profiles").select("id,locale").in("id", userIds);
  const out: { email: string; lang: "en" | "ar" }[] = [];
  for (const id of [...new Set(userIds)].slice(0, 50)) {
    const { data } = await admin.auth.admin.getUserById(id);
    const email = data.user?.email;
    if (!email) continue;
    const loc = profiles?.find((p) => p.id === id)?.locale;
    out.push({ email, lang: loc === "ar" ? "ar" : "en" });
  }
  return out;
}

const T = (lang: "en" | "ar", en: string, ar: string) => (lang === "ar" ? ar : en);
const P = (lang: "en" | "ar", path: string) => (lang === "ar" ? `/ar${path}` : path);

/** Email that goes with an in-app notification, for the types worth an email. */
export function mailFor(type: string, p: Record<string, unknown>, lang: "en" | "ar"): Mail | null {
  const s = (k: string) => String(p[k] ?? "");
  const from = s("from");
  switch (type) {
    case "new_inquiry":
      return {
        subject: T(lang, `New inquiry from ${from}`, `استفسار جديد من ${from}`),
        heading: T(lang, `${from} sent you an inquiry`, `أرسل لك ${from} استفساراً`),
        body: T(lang, `${s("product") ? `Product: ${s("product")}\n` : ""}Reply quickly: buyers usually choose the first supplier who answers.`, `${s("product") ? `المنتج: ${s("product")}\n` : ""}رُدّ بسرعة: يختار المشترون عادةً أول مورد يرد عليهم.`),
        cta: { label: T(lang, "Read and reply", "اقرأ ورُدّ"), path: P(lang, `/dashboard/messages/${s("conversation_id")}`) },
        rtl: lang === "ar",
      };
    case "new_message":
      return {
        subject: T(lang, `New message from ${from}`, `رسالة جديدة من ${from}`),
        heading: T(lang, `${from} sent you a message`, `أرسل لك ${from} رسالة`),
        body: T(lang, "Open the conversation on Tawreedy to read it and reply.", "افتح المحادثة في توريدي لقراءتها والرد عليها."),
        cta: { label: T(lang, "Open conversation", "افتح المحادثة"), path: P(lang, `/dashboard/messages/${s("conversation_id")}`) },
        rtl: lang === "ar",
      };
    case "quote_received":
      return {
        subject: T(lang, `New quote for "${s("title")}"`, `عرض سعر جديد لـ "${s("title")}"`),
        heading: T(lang, `${from} sent you a quote`, `أرسل لك ${from} عرض سعر`),
        body: T(lang, `Buying request: ${s("title")}`, `طلب الشراء: ${s("title")}`),
        cta: { label: T(lang, "Compare quotes", "قارن العروض"), path: P(lang, `/dashboard/requests/${s("rfq_id")}`) },
        rtl: lang === "ar",
      };
    case "new_rfq":
      return {
        subject: T(lang, `New buying request: ${s("title")}`, `طلب شراء جديد: ${s("title")}`),
        heading: T(lang, "A buyer is looking for a product in your category", "مشترٍ يبحث عن منتج في فئتك"),
        body: T(lang, `${s("title")}${s("quantity") ? `\nQuantity: ${s("quantity")}` : ""}\nSend a quote to reach the buyer.`, `${s("title")}${s("quantity") ? `\nالكمية: ${s("quantity")}` : ""}\nأرسل عرض سعر للوصول إلى المشتري.`),
        cta: { label: T(lang, "Send a quote", "أرسل عرض سعر"), path: P(lang, `/buying-requests/${s("rfq_id")}#quote`) },
        rtl: lang === "ar",
      };
    case "quote_accepted":
      return {
        subject: T(lang, `${from} accepted your quote`, `قبل ${from} عرضك`),
        heading: T(lang, `${from} accepted your quote for "${s("title")}"`, `قبل ${from} عرضك لـ "${s("title")}"`),
        body: T(lang, "Follow up with the buyer in Messages to agree the order.", "تابع مع المشتري في الرسائل للاتفاق على الطلب."),
        cta: { label: T(lang, "Open leads", "افتح العملاء"), path: P(lang, "/dashboard/leads") },
        rtl: lang === "ar",
      };
    case "deal_ordered":
      return {
        subject: T(lang, `${from} placed an order`, `سجّل ${from} طلباً`),
        heading: T(lang, `${from} marked your quote for "${s("title")}" as ordered`, `سجّل ${from} عرضك لـ "${s("title")}" كطلب مؤكد`),
        body: T(lang, "Please confirm the deal in your dashboard.", "يرجى تأكيد الصفقة من لوحة التحكم."),
        cta: { label: T(lang, "Confirm deal", "تأكيد الصفقة"), path: P(lang, "/dashboard/deals") },
        rtl: lang === "ar",
      };
    case "verification_approved":
    case "verification_rejected":
      return {
        subject: type === "verification_approved" ? T(lang, "Your company is now verified", "تم توثيق شركتك") : T(lang, "Your verification request", "طلب التوثيق الخاص بك"),
        heading: type === "verification_approved" ? T(lang, "Your company is now verified", "تم توثيق شركتك") : T(lang, "Your verification request was not approved", "لم تتم الموافقة على طلب التوثيق"),
        body: type === "verification_approved" ? T(lang, "Buyers now see the verified badge on your profile and products.", "يرى المشترون الآن شارة التوثيق على ملفك ومنتجاتك.") : T(lang, "Open your company profile to see the details and try again.", "افتح ملف شركتك لرؤية التفاصيل والمحاولة مرة أخرى."),
        cta: { label: T(lang, "Company profile", "ملف الشركة"), path: P(lang, "/dashboard/company") },
        rtl: lang === "ar",
      };
    default:
      return null;
  }
}

/** Alert the admin team (ADMIN_EMAILS, comma separated, or every admin account). */
export async function emailAdmins(subject: string, body: string, path: string) {
  if (!emailConfigured) return;
  // After the reply, so nobody waits for the mail server.
  after(async () => {
    let to = (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!to.length) {
      const { data } = await createAdminClient().from("profiles").select("id").eq("is_admin", true).limit(10);
      to = (await recipients((data ?? []).map((r) => r.id as string))).map((r) => r.email);
    }
    if (to.length) await sendEmail(to, { subject: `[Tawreedy admin] ${subject}`, heading: subject, body, cta: { label: "Open admin", path } });
  });
}
