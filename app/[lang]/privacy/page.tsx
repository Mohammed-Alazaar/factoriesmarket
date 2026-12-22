import { contactEmail, LegalPage } from "@/lib/legal";
import { getDict, tr, type Lang } from "@/lib/i18n";
import { pageMeta } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/privacy", getDict(lang).privacy, tr(lang, "How Tawreedy collects, uses and protects your data.", "كيف تجمع توريدي بياناتك وتستخدمها وتحميها."));
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const T = (en: string, ar: string) => tr(lang, en, ar);
  const contact = contactEmail
    ? T(`For any privacy request, write to ${contactEmail}.`, `لأي طلب يخص الخصوصية، راسلنا على ${contactEmail}.`)
    : T("For any privacy request, contact us from your account or through the About page.", "لأي طلب يخص الخصوصية، تواصل معنا من حسابك أو من صفحة من نحن.");
  return (
    <LegalPage
      lang={lang}
      title={getDict(lang).privacy}
      updated={T("Last updated: December 2026", "آخر تحديث: ديسمبر 2026")}
      sections={[
        [T("Who we are", "من نحن"), [T("Tawreedy (tawreedy.com) is a B2B marketplace that connects suppliers and manufacturers with business buyers. This policy explains what data we collect and how we use it.", "توريدي (tawreedy.com) منصة B2B تربط الموردين والمصانع بالمشترين من الشركات. توضح هذه السياسة البيانات التي نجمعها وكيف نستخدمها.")]],
        [T("What we collect", "ما الذي نجمعه"), [
          T("Account data: your name, email, password (stored encrypted), phone and job title.", "بيانات الحساب: الاسم والبريد الإلكتروني وكلمة المرور (مخزنة بشكل مشفر) والهاتف والمسمى الوظيفي."),
          T("Company data: company name, country, address, website, products, certificates and other details you add to your profile.", "بيانات الشركة: اسم الشركة والدولة والعنوان والموقع والمنتجات والشهادات وأي تفاصيل تضيفها إلى ملفك."),
          T("Activity: buying requests, quotes, messages and deals you create on the site, and the searches you run.", "النشاط: طلبات الشراء والعروض والرسائل والصفقات التي تنشئها على الموقع، وعمليات البحث التي تجريها."),
          T("Usage data: if you accept analytics cookies, pages viewed and clicks, through PostHog, Google Tag Manager and Microsoft Clarity. If you reject them, these tools are not loaded.", "بيانات الاستخدام: إذا قبلت ملفات تعريف الارتباط التحليلية، الصفحات التي تزورها والنقرات، عبر PostHog وGoogle Tag Manager وMicrosoft Clarity. إذا رفضتها، لا يتم تحميل هذه الأدوات."),
        ]],
        [T("How we use it", "كيف نستخدمها"), [
          T("To run the marketplace: show your company and products, deliver inquiries, quotes and messages, and send you notifications by email and in your dashboard.", "لتشغيل المنصة: عرض شركتك ومنتجاتك، وإيصال الاستفسارات والعروض والرسائل، وإرسال الإشعارات بالبريد وفي لوحة التحكم."),
          T("To keep the site safe: verify companies, review reports and stop abuse.", "للحفاظ على أمان الموقع: توثيق الشركات ومراجعة البلاغات ومنع إساءة الاستخدام."),
          T("To improve the service, using statistics about how the site is used. We do not sell your personal data.", "لتحسين الخدمة باستخدام إحصاءات عن طريقة استخدام الموقع. نحن لا نبيع بياناتك الشخصية."),
        ]],
        [T("Who can see your data", "من يرى بياناتك"), [
          T("Company profiles, products and public buying requests are visible to everyone. A supplier's website and phone number are shown only to signed-in members. When you contact a supplier or send a quote, the other company sees your company profile and your messages.", "ملفات الشركات والمنتجات وطلبات الشراء العامة ظاهرة للجميع. يظهر موقع المورد ورقم هاتفه للأعضاء المسجلين فقط. عند تواصلك مع مورد أو إرسال عرض، ترى الشركة الأخرى ملف شركتك ورسائلك."),
          T("Our service providers process data for us: Supabase (database and sign-in), Vercel (hosting), Cloudinary (website images), our email provider, and the analytics tools above. They may store data outside your country.", "يعالج مزودو الخدمة البيانات نيابةً عنا: Supabase (قاعدة البيانات وتسجيل الدخول)، Vercel (الاستضافة)، Cloudinary (صور الموقع)، مزود خدمة البريد الإلكتروني، وأدوات التحليل المذكورة. قد يخزنون البيانات خارج بلدك."),
        ]],
        [T("Your choices and rights", "خياراتك وحقوقك"), [
          T("You can edit your profile and company data at any time from your dashboard, change your cookie choice from the banner, and ask us to export or delete your account and data.", "يمكنك تعديل ملفك وبيانات شركتك في أي وقت من لوحة التحكم، وتغيير اختيارك لملفات تعريف الارتباط من الشريط، وطلب تصدير حسابك وبياناتك أو حذفها."),
          contact,
        ]],
        [T("Keeping data", "مدة الاحتفاظ بالبيانات"), [T("We keep your data while your account is active. When an account is deleted we remove its personal data, except records we must keep by law.", "نحتفظ ببياناتك ما دام حسابك نشطاً. عند حذف الحساب نزيل بياناته الشخصية، باستثناء السجلات التي يلزمنا القانون بالاحتفاظ بها.")]],
      ]}
    />
  );
}
