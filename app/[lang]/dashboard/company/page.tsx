import Link from "next/link";
import { smallImage } from "@/lib/images";
import { addCertificationAction, changeCompanyKindAction, deleteCertificationAction, requestVerificationAction, saveCompanyAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import ImageInput from "@/components/ImageInput";
import { Verified } from "@/components/Status";
import { isBuyerKind, isSellerKind } from "@/lib/account";
import { fmtDate } from "@/lib/dashdata";
import { getCategories, t } from "@/lib/db";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { buyerTypes, businessTypes, employees, incoterms, label, moneyRanges, verification } from "@/lib/labels";
import { db, requireCompany } from "@/lib/session";
import { buyerGate, buyerScoreItems, sellerScoreItems } from "@/lib/score";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Company profile" };

const Opt = ({ map, lang }: { map: Record<string, [string, string]>; lang: Lang }) => (
  <>
    <option value="">—</option>
    {Object.keys(map).map((k) => <option key={k} value={k}>{label(map, k, lang)}</option>)}
  </>
);

export default async function CompanyPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ next?: string }> }) {
  const lang = (await params).lang as Lang;
  const { next: nextRaw = "" } = await searchParams;
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";
  const d = getDict(lang);
  const acc = await requireCompany(lang, "/dashboard/company");
  const id = acc.company.id;
  const sb = db();
  const [{ data: c }, { data: cap }, { data: markets }, { data: certs }, { data: bp }, { data: interests }, { data: vreq }, categories, { data: mainCats }, { data: prof }] = await Promise.all([
    sb.from("companies").select("*").eq("id", id).single(),
    sb.from("seller_capabilities").select("*").eq("company_id", id).maybeSingle(),
    sb.from("company_markets").select("country_code").eq("company_id", id).eq("kind", "current_export"),
    sb.from("company_certifications").select("*").eq("company_id", id).order("created_at"),
    sb.from("buyer_profiles").select("*").eq("company_id", id).maybeSingle(),
    sb.from("buyer_interests").select("category_id").eq("company_id", id),
    sb.from("verification_requests").select("status,created_at,reviewer_note").eq("company_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    getCategories(),
    sb.from("seller_categories").select("category_id").eq("company_id", id).then((r) => r, () => ({ data: null })),
    sb.from("profiles").select("phone").eq("id", acc.userId).maybeSingle(),
  ]);
  const myMainCats = ((mainCats ?? []) as { category_id: string }[]).map((x) => x.category_id);
  const seller = isSellerKind(acc.company.kind);
  const buyer = isBuyerKind(acc.company.kind);
  const langs: string[] = c?.languages ?? [];
  const pay: string[] = cap?.payment_terms ?? [];
  const inco: string[] = cap?.incoterms ?? [];
  const myInterests = (interests ?? []).map((i) => i.category_id);
  // Same items the completeness score counts (see lib/score.ts). Buyer-only companies get the buyer score.
  const row = (c ?? {}) as Record<string, unknown>;
  const items = acc.company.kind === "buyer" ? buyerScoreItems(row, bp, myInterests.length, prof?.phone) : sellerScoreItems(row);
  const missing = items.filter((i) => !i.ok).map((i) => tr(lang, i.en, i.ar));
  const verified = ["documents", "video_call", "onsite_audit"].includes(c?.verification_level ?? "");
  const gate = await buyerGate(id, acc.company.kind, acc.userId);

  return (
    <>
      <Box
        as="h1"
        title={<>{tr(lang, "Company profile", "ملف الشركة")} <Verified level={c?.verification_level} lang={lang} /></>}
        more={seller ? <Link href={href(lang, `/suppliers/${id}`)}>{tr(lang, "View public profile", "عرض الملف العام")}</Link> : undefined}
      >
        <div className="box-body">
          {!gate.ok && (
            <div className="notebox" role="alert" style={{ borderColor: "#E07B1F" }}>
              <strong>{tr(lang, "Required before you can use Tawreedy", "مطلوب قبل أن تتمكن من استخدام توريدي")}</strong>
              <p style={{ margin: "6px 0" }}>{tr(lang, "Complete these items to see suppliers' contact details, send inquiries and post buying requests:", "أكمل هذه البنود لرؤية بيانات تواصل الموردين وإرسال الاستفسارات ونشر طلبات الشراء:")}</p>
              <ol style={{ margin: 0, paddingInlineStart: 22 }}>
                {gate.missing.map((m) => <li key={m.en}>{tr(lang, m.en, m.ar)}</li>)}
              </ol>
              {!gate.emailConfirmed && <p className="muted" style={{ margin: "6px 0 0" }}>{tr(lang, "We sent a confirmation link to your email when you joined. Check your inbox and spam folder.", "أرسلنا رابط تأكيد إلى بريدك عند التسجيل. تحقق من البريد الوارد ومجلد الرسائل غير المرغوب فيها.")}</p>}
            </div>
          )}
          <p className="muted" style={{ marginTop: 0 }}>
            {tr(lang, "Profile complete:", "اكتمال الملف:")} <strong>{c?.completeness_score ?? 0}%</strong>.{" "}
            {tr(lang, "Complete profiles rank higher and get more replies.", "الملفات المكتملة تظهر أعلى وتحصل على ردود أكثر.")}
          </p>
          {missing.length > 0 && (
            <p className="notebox">
              <strong>{tr(lang, "Still missing:", "ما زال ناقصاً:")}</strong> {missing.join(lang === "ar" ? "، " : ", ")}
            </p>
          )}
          {next && (
            <p className="notebox">{tr(lang, "Save your profile to go back to where you were.", "احفظ ملفك للعودة إلى حيث كنت.")}</p>
          )}
          <ActionForm action={saveCompanyAction} messages={formMessages(d)} lang={lang}>
            <input type="hidden" name="next" value={next} />
            <fieldset>
              <legend>{tr(lang, "Company", "الشركة")}</legend>
              <div className="cols2">
                <label>{tr(lang, "Company name (English)", "اسم الشركة (بالإنجليزية)")}<input name="name" required defaultValue={c?.trade_name_en ?? c?.legal_name ?? ""} /></label>
                <label>{tr(lang, "Company name (Arabic)", "اسم الشركة (بالعربية)")}<input name="nameAr" dir="rtl" defaultValue={c?.trade_name_ar ?? ""} /></label>
                <label>{tr(lang, "Legal name", "الاسم القانوني")}<input name="legalName" defaultValue={c?.legal_name ?? ""} /></label>
                <label>{tr(lang, "Registration number", "رقم السجل التجاري")}<input name="registrationNo" defaultValue={c?.registration_no ?? ""} /></label>
                {seller && <label>{d.businessType}<select name="businessType" defaultValue={c?.business_type ?? ""}><Opt map={businessTypes} lang={lang} /></select></label>}
                <label>{tr(lang, "Year founded", "سنة التأسيس")}<input type="number" name="year" min="1800" max="2100" defaultValue={c?.year_founded ?? ""} /></label>
                <label>{tr(lang, "Employees", "عدد الموظفين")}<select name="employees" defaultValue={c?.employees ?? ""}><Opt map={employees} lang={lang} /></select></label>
                <label>{tr(lang, "Annual revenue", "الإيرادات السنوية")}<select name="revenue" defaultValue={c?.revenue_range ?? ""}><Opt map={moneyRanges} lang={lang} /></select></label>
                {seller && <label>{tr(lang, "Export share (%)", "نسبة التصدير (%)")}<input type="number" min="0" max="100" name="exportShare" defaultValue={c?.export_share_pct ?? ""} /></label>}
              </div>
            </fieldset>
            <fieldset>
              <legend>{tr(lang, "Location and contact", "الموقع والتواصل")}</legend>
              <div className="cols2">
                <label>{d.country}<CountrySelect lang={lang} d={d} defaultValue={c?.country_code} /></label>
                <label>{tr(lang, "City", "المدينة")}<input name="city" defaultValue={c?.city ?? ""} /></label>
                <label>{tr(lang, "Address", "العنوان")}<input name="address" defaultValue={c?.address ?? ""} /></label>
                <label>{tr(lang, "Website", "الموقع الإلكتروني")}<input name="website" dir="ltr" placeholder="https://" defaultValue={c?.website ?? ""} /></label>
                <label>{tr(lang, "Phone / WhatsApp", "الهاتف / واتساب")}<input name="phone" dir="ltr" defaultValue={c?.phone ?? ""} /></label>
                <label>{tr(lang, "Video link (YouTube etc.)", "رابط فيديو (يوتيوب وغيره)")}<input name="video" dir="ltr" defaultValue={c?.video_url ?? ""} /></label>
              </div>
              <div className="checks">
                <span className="muted">{tr(lang, "Languages spoken:", "اللغات:")}</span>
                {[["ar", "العربية"], ["en", "English"], ["tr", "Türkçe"], ["fr", "Français"], ["zh", "中文"], ["ru", "Русский"], ["de", "Deutsch"], ["es", "Español"]].map(([k, v]) => (
                  <label key={k}><input type="checkbox" name="languages" value={k} defaultChecked={langs.includes(k)} /> {v}</label>
                ))}
              </div>
              <p className="muted" style={{ margin: 0 }}>{tr(lang, "Website and phone are shown only to signed-in members.", "يظهر الموقع والهاتف للأعضاء المسجلين فقط.")}</p>
            </fieldset>
            <fieldset>
              <legend>{tr(lang, "About the company", "نبذة عن الشركة")}</legend>
              <div className="cols2">
                <label>{tr(lang, "Description (English)", "الوصف (بالإنجليزية)")}<textarea name="descEn" defaultValue={c?.description_en ?? ""} /></label>
                <label>{tr(lang, "Description (Arabic)", "الوصف (بالعربية)")}<textarea name="descAr" dir="rtl" defaultValue={c?.description_ar ?? ""} /></label>
              </div>
              <div className="cols2">
                <label>{tr(lang, "Logo (JPG, PNG or WebP)", "الشعار (JPG أو PNG أو WebP)")}
                  {c?.logo_url && <img src={smallImage(c.logo_url)} alt="" className="logo-sm" />}
                  <ImageInput lang={lang} name="logo" />
                </label>
                {seller && (
                  <label>{tr(lang, "Factory photo", "صورة المصنع")}
                    {c?.cover_url && <img src={smallImage(c.cover_url)} alt="" style={{ maxWidth: 160, border: "1px solid #DDD" }} />}
                    <ImageInput lang={lang} name="cover" />
                  </label>
                )}
              </div>
            </fieldset>
            {seller && (
              <fieldset>
                <legend>{tr(lang, "Factory and capabilities", "المصنع والقدرات")}</legend>
                <div className="checks">
                  <span className="muted">{tr(lang, "Main product categories (you get buying requests in these, even before you list products):", "فئات المنتجات الرئيسية (تصلك طلبات الشراء فيها حتى قبل إضافة منتجات):")}</span>
                  {categories.filter((x) => x.id).map((x) => (
                    <label key={x.id}><input type="checkbox" name="mainCategories" value={x.id!} defaultChecked={myMainCats.includes(x.id!)} /> {t(x.name, lang)}</label>
                  ))}
                </div>
                <div className="cols2">
                  <label>{tr(lang, "Factory area (m²)", "مساحة المصنع (م²)")}<input type="number" min="0" name="factoryArea" defaultValue={cap?.factory_area_m2 ?? ""} /></label>
                  <label>{tr(lang, "Production lines", "خطوط الإنتاج")}<input type="number" min="0" name="lines" defaultValue={cap?.production_lines ?? ""} /></label>
                  <label>{tr(lang, "Monthly capacity", "الطاقة الإنتاجية الشهرية")}<input name="capacityNote" defaultValue={cap?.monthly_capacity_note ?? ""} placeholder={tr(lang, "e.g. 200 tons / month", "مثال: 200 طن شهرياً")} /></label>
                  <label>{tr(lang, "Sample lead time (days)", "مدة تجهيز العينة (أيام)")}<input type="number" min="0" name="sampleDays" defaultValue={cap?.sample_lead_days ?? ""} /></label>
                  <label>{tr(lang, "Bulk order lead time (days)", "مدة تسليم الطلبات الكبيرة (أيام)")}<input type="number" min="0" name="bulkDays" defaultValue={cap?.bulk_lead_days ?? ""} /></label>
                  <label>{tr(lang, "Nearest port", "أقرب ميناء")}<input name="port" defaultValue={cap?.nearest_port ?? ""} /></label>
                </div>
                <div className="checks">
                  <label><input type="checkbox" name="oem" defaultChecked={cap?.oem} /> OEM</label>
                  <label><input type="checkbox" name="odm" defaultChecked={cap?.odm} /> ODM</label>
                  <label><input type="checkbox" name="privateLabel" defaultChecked={cap?.private_label} /> {tr(lang, "Private label", "علامة خاصة")}</label>
                  <label><input type="checkbox" name="rnd" defaultChecked={cap?.rnd_team} /> {tr(lang, "R&D team", "فريق بحث وتطوير")}</label>
                  <label><input type="checkbox" name="qc" defaultChecked={cap?.qc_lab} /> {tr(lang, "Quality control lab", "مختبر جودة")}</label>
                </div>
                <div className="checks">
                  <span className="muted">{tr(lang, "Delivery terms:", "شروط التسليم:")}</span>
                  {incoterms.map((k) => <label key={k}><input type="checkbox" name="incoterms" value={k} defaultChecked={inco.includes(k)} /> {k}</label>)}
                </div>
                <div className="checks">
                  <span className="muted">{tr(lang, "Payment terms:", "شروط الدفع:")}</span>
                  {[["TT", "T/T"], ["LC", "L/C"], ["DP", "D/P"], ["cash", tr(lang, "Cash", "نقداً")], ["open_account", tr(lang, "Open account", "حساب مفتوح")]].map(([k, v]) => (
                    <label key={k}><input type="checkbox" name="payment" value={k} defaultChecked={pay.includes(k)} /> {v}</label>
                  ))}
                </div>
                <div className="cols2">
                  <label>{tr(lang, "Main export markets (hold Ctrl / Cmd to pick several)", "أسواق التصدير الرئيسية (اضغط Ctrl لاختيار أكثر من دولة)")}
                    <CountrySelect lang={lang} d={d} name="markets" multiple values={(markets ?? []).map((m) => m.country_code)} />
                  </label>
                  <label>{tr(lang, "Trade shows (comma separated)", "المعارض التجارية (افصل بفاصلة)")}<textarea name="tradeShows" defaultValue={(cap?.trade_shows ?? []).join(", ")} style={{ minHeight: 60 }} /></label>
                </div>
              </fieldset>
            )}
            {buyer && (
              <fieldset id="buyer">
                <legend>{tr(lang, "Buyer profile", "ملف المشتري")}</legend>
                <p className="muted" style={{ margin: 0 }}>{tr(lang, "Suppliers see this when you contact them, so they can reply with the right offer.", "يرى الموردون هذه المعلومات عند تواصلك معهم ليقدموا العرض المناسب.")}</p>
                <div className="cols2">
                  <label>{tr(lang, "Type of buyer", "نوع المشتري")}<select name="buyerType" defaultValue={bp?.buyer_type ?? ""}><Opt map={buyerTypes} lang={lang} /></select></label>
                  <label>{tr(lang, "Annual purchasing", "حجم المشتريات السنوي")}<select name="annualVolume" defaultValue={bp?.annual_volume ?? ""}><Opt map={moneyRanges} lang={lang} /></select></label>
                  <label>{tr(lang, "Typical order size", "حجم الطلب المعتاد")}<select name="typicalOrder" defaultValue={bp?.typical_order ?? ""}><Opt map={moneyRanges} lang={lang} /></select></label>
                  <label>{tr(lang, "How often you order", "تكرار الطلب")}
                    <select name="frequency" defaultValue={bp?.order_frequency ?? ""}>
                      <option value="">—</option>
                      <option value="one_off">{tr(lang, "One-off", "مرة واحدة")}</option>
                      <option value="monthly">{tr(lang, "Monthly", "شهرياً")}</option>
                      <option value="quarterly">{tr(lang, "Quarterly", "كل ثلاثة أشهر")}</option>
                      <option value="yearly">{tr(lang, "Yearly", "سنوياً")}</option>
                    </select>
                  </label>
                  <label>{tr(lang, "When you plan to buy", "موعد الشراء")}
                    <select name="timeline" defaultValue={bp?.timeline ?? ""}>
                      <option value="">—</option>
                      <option value="urgent">{tr(lang, "Urgent", "عاجل")}</option>
                      <option value="within_3_months">{tr(lang, "Within 3 months", "خلال 3 أشهر")}</option>
                      <option value="researching">{tr(lang, "Just researching", "أبحث فقط")}</option>
                    </select>
                  </label>
                  <label>{tr(lang, "Destination ports", "موانئ الوصول")}<input name="ports" defaultValue={(bp?.destination_ports ?? []).join(", ")} /></label>
                  <label>{tr(lang, "Certificates you require", "الشهادات المطلوبة")}<input name="certsRequired" defaultValue={(bp?.certifications_required ?? []).join(", ")} placeholder="ISO 9001, HALAL" /></label>
                </div>
                <div className="checks">
                  <span className="muted">{tr(lang, "Categories you buy:", "الفئات التي تشتريها:")}</span>
                  {categories.filter((x) => x.id).map((x) => (
                    <label key={x.id}><input type="checkbox" name="interests" value={x.id!} defaultChecked={myInterests.includes(x.id!)} /> {t(x.name, lang)}</label>
                  ))}
                </div>
              </fieldset>
            )}
            <div><Submit label={tr(lang, "Save company profile", "حفظ ملف الشركة")} busy={d.working} className="btn btn-orange" /></div>
          </ActionForm>
        </div>
      </Box>

      <div className="row">
        <Box title={tr(lang, "Certificates", "الشهادات")} style={{ flex: "1 1 360px" }}>
          {(certs ?? []).length > 0 && (
            <ul className="rfq">
              {(certs ?? []).map((x) => (
                <li key={x.id}>
                  <form action={deleteCertificationAction} className="inline-form">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={x.id} />
                    <strong>{x.cert_type}</strong>
                    <span className="muted">{[x.issuer, x.number, x.expires_at ? `${tr(lang, "expires", "تنتهي")} ${fmtDate(x.expires_at, lang)}` : ""].filter(Boolean).join(" · ")}</span>
                    {x.verified && <span className="verified">✓</span>}
                    <PendingButton className="linkbtn danger" style={{ fontSize: 12 }}>{tr(lang, "Remove", "حذف")}</PendingButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="box-body">
            <ActionForm action={addCertificationAction} messages={formMessages(d)} lang={lang}>
              <div className="cols2">
                <label>{tr(lang, "Certificate", "الشهادة")}<input name="certType" required placeholder="ISO 9001" /></label>
                <label>{tr(lang, "Issued by", "الجهة المانحة")}<input name="issuer" /></label>
                <label>{tr(lang, "Number", "الرقم")}<input name="number" /></label>
                <label>{tr(lang, "Expiry date", "تاريخ الانتهاء")}<input type="date" name="expires" /></label>
              </div>
              <div><Submit label={tr(lang, "Add certificate", "إضافة شهادة")} busy={d.working} className="btn-sm" /></div>
            </ActionForm>
          </div>
        </Box>

        <Box title={<span id="verify">{tr(lang, "Verification", "التوثيق")}</span>} style={{ flex: "1 1 360px" }}>
          <div className="box-body">
            <p style={{ marginTop: 0 }}>
              {tr(lang, "Current level:", "المستوى الحالي:")} <strong>{label(verification, c?.verification_level ?? "none", lang)}</strong> <Verified level={c?.verification_level} lang={lang} />
            </p>
            {vreq?.status === "submitted" ? (
              <p className="ok">{tr(lang, "Your request is waiting for review.", "طلبك قيد المراجعة.")} ({fmtDate(vreq.created_at, lang)})</p>
            ) : verified ? (
              <p className="muted">{tr(lang, "Your company shows the Verified badge on its profile and products.", "تظهر شارة التوثيق على ملف شركتك ومنتجاتك.")}</p>
            ) : (
              <>
                {vreq?.status === "rejected" && <p className="err">{tr(lang, "Your last request was not approved.", "لم تتم الموافقة على طلبك السابق.")} {vreq.reviewer_note}</p>}
                <p className="muted">{tr(lang, "Send your commercial registration so our team can check it. Verified companies get a badge and rank higher.", "أرسل السجل التجاري ليتحقق منه فريقنا. تحصل الشركات الموثقة على شارة وتظهر في مرتبة أعلى.")}</p>
                <ActionForm action={requestVerificationAction} messages={formMessages(d)} lang={lang}>
                  <label>{tr(lang, "Registration number", "رقم السجل التجاري")}<input name="registrationNo" required defaultValue={c?.registration_no ?? ""} /></label>
                  <label>{tr(lang, "Photo or scan of the registration (JPG, PNG, WebP or PDF, up to 3 files)", "صورة السجل التجاري (JPG أو PNG أو WebP أو PDF، حتى 3 ملفات)")}<ImageInput lang={lang} name="documents" max={3} pdf /></label>
                  <label>{tr(lang, "Contact person and phone for a quick call", "اسم ورقم للتواصل لمكالمة قصيرة")}<input name="contact" /></label>
                  <label>{tr(lang, "Note", "ملاحظة")}<textarea name="note" style={{ minHeight: 60 }} /></label>
                  <div><Submit label={tr(lang, "Request verification", "طلب التوثيق")} busy={d.working} className="btn-sm" /></div>
                </ActionForm>
              </>
            )}
          </div>
        </Box>
      </div>

      {acc.company.kind !== "both" && (
        <Box title={seller ? tr(lang, "Also buying?", "هل تشتري أيضاً؟") : tr(lang, "Also selling?", "هل تبيع أيضاً؟")}>
          <form action={changeCompanyKindAction} className="box-body inline-form">
            <input type="hidden" name="lang" value={lang} />
            <span>{seller ? tr(lang, "Turn on buyer tools: post buying requests and compare quotes.", "فعّل أدوات المشتري: انشر طلبات شراء وقارن العروض.") : tr(lang, "Turn on supplier tools: list products, receive inquiries and manage leads.", "فعّل أدوات المورد: أضف منتجات واستقبل الاستفسارات وأدر العملاء.")}</span>
            <PendingButton className="btn-sm">{tr(lang, "Turn on", "تفعيل")}</PendingButton>
          </form>
        </Box>
      )}
    </>
  );
}
