import Link from "next/link";
import { startConversationAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import { getAccount } from "@/lib/account";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

/** Inquiry form on product and supplier pages. Opens a conversation in Messages. */
export default async function ContactForm({ lang, sellerId, productId, back, productName }: { lang: Lang; sellerId: string; productId?: string; back: string; productName?: string }) {
  const d = getDict(lang);
  const acc = await getAccount();
  if (!acc) {
    return (
      <div className="box-body">
        <p style={{ marginTop: 0 }}>{tr(lang, "Sign in or join free to contact this supplier. Your messages and their replies stay in your dashboard.", "سجّل الدخول أو انضم مجاناً للتواصل مع هذا المورد. تبقى رسائلك وردودهم في لوحة التحكم.")}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="btn btn-navy" href={`${href(lang, "/sign-in")}?next=${encodeURIComponent(back)}`}>{d.signIn}</Link>
          <Link className="btn btn-outline" href={href(lang, "/join")}>{d.joinFree}</Link>
        </div>
      </div>
    );
  }
  if (acc.company?.id === sellerId) {
    return <p className="empty">{tr(lang, "This is your company.", "هذه شركتك.")} <Link href={href(lang, "/dashboard")}>{tr(lang, "Go to dashboard", "الذهاب إلى لوحة التحكم")}</Link></p>;
  }
  const placeholder = productName
    ? tr(lang, `Hello, I am interested in "${productName}". Please send me your best price, minimum order and delivery time.`, `مرحباً، أنا مهتم بـ "${productName}". أرجو إرسال أفضل سعر والحد الأدنى للطلب ومدة التسليم.`)
    : tr(lang, "Hello, I would like to know more about your products.", "مرحباً، أود معرفة المزيد عن منتجاتكم.");
  return (
    <div className="box-body">
      <ActionForm action={startConversationAction} messages={formMessages(d)} lang={lang}>
        <input type="hidden" name="sellerId" value={sellerId} />
        {productId && <input type="hidden" name="productId" value={productId} />}
        <input type="hidden" name="back" value={back} />
        <label>{tr(lang, "Your message", "رسالتك")}<textarea name="body" required defaultValue={placeholder} /></label>
        <label>{tr(lang, "Quantity needed (optional)", "الكمية المطلوبة (اختياري)")}<input name="quantity" placeholder={tr(lang, "e.g. 5,000 pcs", "مثال: 5000 قطعة")} /></label>
        <div><Submit label={d.sendInquiry} busy={d.working} className="btn btn-orange" /></div>
      </ActionForm>
    </div>
  );
}
