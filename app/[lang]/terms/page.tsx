import { contactEmail, LegalPage } from "@/lib/legal";
import { getDict, tr, type Lang } from "@/lib/i18n";
import { pageMeta } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/terms", getDict(lang).terms, tr(lang, "The rules for using Tawreedy.", "قواعد استخدام توريدي."));
}

export default async function TermsPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const T = (en: string, ar: string) => tr(lang, en, ar);
  return (
    <LegalPage
      lang={lang}
      title={getDict(lang).terms}
      updated={T("Last updated: December 2026", "آخر تحديث: ديسمبر 2026")}
      sections={[
        [T("Using Tawreedy", "استخدام توريدي"), [T("Tawreedy is a free marketplace where suppliers list products and business buyers find them. By creating an account you agree to these terms. Accounts are for businesses and their staff.", "توريدي منصة مجانية يعرض فيها الموردون منتجاتهم ويجدها المشترون من الشركات. بإنشاء حساب فإنك توافق على هذه الشروط. الحسابات مخصصة للشركات وموظفيها.")]],
        [T("Your account", "حسابك"), [T("Give true information about yourself and your company and keep your password safe. You are responsible for what is done with your account.", "قدّم معلومات صحيحة عنك وعن شركتك وحافظ على سرية كلمة المرور. أنت مسؤول عما يتم من خلال حسابك.")]],
        [T("Listings and messages", "القوائم والرسائل"), [
          T("Only list products you can supply, with accurate descriptions, prices and certificates. Do not post illegal, counterfeit, dangerous or misleading items, or content you do not have the right to use.", "اعرض فقط المنتجات التي تستطيع توريدها، مع وصف وأسعار وشهادات دقيقة. لا تنشر منتجات غير قانونية أو مقلدة أو خطرة أو مضللة، أو محتوى لا تملك حق استخدامه."),
          T("Do not send spam or use the site to collect other members' contact details. We may remove content or suspend accounts that break these rules.", "لا ترسل رسائل مزعجة ولا تستخدم الموقع لجمع بيانات تواصل الأعضاء الآخرين. يحق لنا حذف المحتوى أو إيقاف الحسابات المخالفة."),
        ]],
        [T("Deals between members", "الصفقات بين الأعضاء"), [T("Tawreedy is not a party to any deal. Prices, quality, payment, shipping and delivery are agreed directly between buyer and supplier. A verified badge means we checked documents a company sent us; it is not a guarantee. Check your trading partners before you pay.", "توريدي ليست طرفاً في أي صفقة. يتم الاتفاق على الأسعار والجودة والدفع والشحن والتسليم مباشرةً بين المشتري والمورد. شارة التوثيق تعني أننا راجعنا مستندات أرسلتها الشركة، وليست ضماناً. تحقّق من شركائك التجاريين قبل الدفع.")]],
        [T("Liability", "المسؤولية"), [T("The site is provided as it is. To the extent the law allows, Tawreedy is not liable for losses from deals, listings or messages between members.", "يُقدَّم الموقع كما هو. وبالقدر الذي يسمح به القانون، لا تتحمل توريدي مسؤولية الخسائر الناتجة عن الصفقات أو القوائم أو الرسائل بين الأعضاء.")]],
        [T("Changes and contact", "التعديلات والتواصل"), [
          T("We may update these terms and will show the date of the latest version on this page.", "قد نحدّث هذه الشروط وسنعرض تاريخ آخر نسخة في هذه الصفحة."),
          contactEmail ? T(`Questions: ${contactEmail}.`, `للاستفسارات: ${contactEmail}.`) : T("Questions: contact us through the About page.", "للاستفسارات: تواصل معنا من صفحة من نحن."),
        ]],
      ]}
    />
  );
}
