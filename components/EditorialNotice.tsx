import { tr, type Lang } from "@/lib/i18n";

const msgs: Record<string, [string, string]> = {
  saved: ["Saved.", "تم الحفظ."],
  created: ["Article created. Write the translation below.", "تم إنشاء المقال. اكتب الترجمة أدناه."],
  deleted: ["Deleted.", "تم الحذف."],
  restored: ["Older version restored. The version before it is kept in the history.", "تمت استعادة النسخة السابقة، والنسخة التي قبلها محفوظة في السجل."],
  submit: ["Sent for review.", "أُرسل للمراجعة."],
  approve: ["Approved.", "تم الاعتماد."],
  schedule: ["Scheduled. It goes live at the chosen time.", "تمت الجدولة، وسيُنشر في الوقت المحدد."],
  publish: ["Published. It is live on the site now.", "تم النشر، وهو ظاهر على الموقع الآن."],
  unpublish: ["Taken off the site (archived).", "أُزيل من الموقع (مؤرشف)."],
  archive: ["Archived.", "تمت الأرشفة."],
  restore: ["Back to draft.", "عاد إلى مسودة."],
  request_changes: ["Sent back to the writer as a draft.", "أُعيد للكاتب كمسودة."],
  forbidden: ["Your article role does not allow this.", "دورك في المقالات لا يسمح بهذا."],
  name: ["Enter a name.", "أدخل الاسم."],
  slugTaken: ["That URL slug is already used. Choose another.", "هذا الرابط مستخدم. اختر غيره."],
  slug: ["The URL slug may only contain lowercase letters, numbers and hyphens.", "الرابط يجب أن يحتوي على حروف وأرقام وشرطات فقط."],
  save: ["Could not save. Check the fields and try again.", "تعذر الحفظ. راجع الحقول وحاول مجدداً."],
  title: ["Enter a title.", "أدخل العنوان."],
  canonical: ["The canonical URL must be a full https address.", "الرابط الأساسي يجب أن يبدأ بـ https."],
  locked: ["This article was approved or published. Only a reviewer can change it now.", "هذا المقال معتمد أو منشور، ولا يعدله الآن إلا مراجع."],
  keyword: ["Enter a keyword.", "أدخل الكلمة المفتاحية."],
  metricSource: ["Search volume and difficulty need a data source (for example the tool's name). Never enter guessed numbers.", "حجم البحث والصعوبة يحتاجان مصدراً للبيانات. لا تدخل أرقاماً تقديرية."],
  primaryTaken: ["Another article already targets this primary keyword. Pick a different keyword to avoid cannibalization.", "يوجد مقال آخر يستهدف هذه الكلمة الرئيسية. اختر كلمة أخرى لتجنب التنافس بين المقالات."],
  clusterHasArticles: ["Move or delete this topic's articles first.", "انقل مقالات هذا الموضوع أو احذفها أولاً."],
  needMigration008: ["Run supabase/008_admin_delete_articles.sql in the Supabase SQL Editor first, then try again.", "شغّل الملف supabase/008_admin_delete_articles.sql في محرر SQL في Supabase أولاً، ثم حاول مرة أخرى."],
  deleteFailed: ["The article could not be deleted. Try again.", "تعذّر حذف المقال. حاول مرة أخرى."],
  deleteDraftOnly: ["Only drafts that were never published can be deleted. Archive it instead.", "يمكن حذف المسودات غير المنشورة فقط. قم بأرشفته بدلاً من ذلك."],
  source: ["A source needs a title and a full http(s) link.", "المصدر يحتاج عنواناً ورابطاً كاملاً."],
  homepage: ["A company homepage cannot prove a model's specifications. Link the exact product page or PDF (or set the type to “Official company page”).", "الصفحة الرئيسية للشركة لا تثبت مواصفات موديل. ضع رابط صفحة المنتج أو ملف PDF تحديداً."],
  refTaken: ["That source number is already used in this article.", "رقم المصدر مستخدم في هذا المقال."],
  faq: ["Enter both the question and the answer.", "أدخل السؤال والجواب."],
  link: ["Choose a link type and enter the link text.", "اختر نوع الرابط وأدخل نصه."],
  linkMissing: ["That page does not exist or is not public. Only real Tawreedy pages can be linked.", "هذه الصفحة غير موجودة أو غير منشورة. يمكن الربط بصفحات توريدي الحقيقية فقط."],
  badState: ["That step is not available for the article's current status.", "هذه الخطوة غير متاحة لحالة المقال الحالية."],
  notReady: ["Not ready yet: fix the red items in the publishing checklist first.", "غير جاهز بعد: أصلح البنود الحمراء في قائمة النشر أولاً."],
  scheduleTime: ["Pick a future date and time.", "اختر تاريخاً ووقتاً في المستقبل."],
  badFile: ["Upload a JPG, PNG or WebP image (or a PDF for documents).", "ارفع صورة JPG أو PNG أو WebP (أو PDF للمستندات)."],
  fileTooBig: ["The file is larger than 8 MB.", "حجم الملف أكبر من 8 ميغابايت."],
  noUser: ["No account with that email. Ask them to join the site first.", "لا يوجد حساب بهذا البريد. اطلب منه التسجيل في الموقع أولاً."],
};

export default function EditorialNotice({ lang, ok, err }: { lang: Lang; ok?: string; err?: string }) {
  const m = (k?: string) => (k && msgs[k] ? tr(lang, msgs[k][0], msgs[k][1]) : null);
  if (err) return <p className="err" role="alert">{m(err) ?? err}</p>;
  if (ok) return <p className="ok" role="status">{m(ok) ?? ok}</p>;
  return null;
}
