import { saveProductAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import UnitSelect from "@/components/UnitSelect";
import { getCategories, t } from "@/lib/db";
import { formMessages, getDict, tr, type Lang } from "@/lib/i18n";
import { currencies, incoterms } from "@/lib/labels";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function ProductForm({ lang, product, categorySlug }: { lang: Lang; product?: any; categorySlug?: string }) {
  const d = getDict(lang);
  const categories = await getCategories();
  const p = product ?? {};
  const custom: string[] = p.customization ?? [];
  return (
    <ActionForm action={saveProductAction} messages={formMessages(d)} lang={lang}>
      {p.id && <input type="hidden" name="id" value={p.id} />}
      <fieldset>
        <legend>{tr(lang, "Basic information", "المعلومات الأساسية")}</legend>
        <div className="cols2">
          <label>{d.titleEn}<input name="titleEn" defaultValue={p.title_en ?? ""} maxLength={160} /></label>
          <label>{d.titleAr}<input name="titleAr" dir="rtl" defaultValue={p.title_ar ?? ""} maxLength={160} /></label>
        </div>
        <label>{d.category}
          <select name="category" required defaultValue={categorySlug ?? ""}>
            <option value="" disabled>—</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{t(c.name, lang)}</option>)}
          </select>
        </label>
        <div className="cols2">
          <label>{d.descEn}<textarea name="descEn" defaultValue={p.description_en ?? ""} /></label>
          <label>{d.descAr}<textarea name="descAr" dir="rtl" defaultValue={p.description_ar ?? ""} /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend>{tr(lang, "Price and order", "السعر والطلب")}</legend>
        <div className="cols2">
          <label>{tr(lang, "Lowest price per unit", "أقل سعر للوحدة")}<input type="number" step="any" min="0" name="priceMin" defaultValue={p.price_min ?? ""} /></label>
          <label>{tr(lang, "Highest price per unit", "أعلى سعر للوحدة")}<input type="number" step="any" min="0" name="priceMax" defaultValue={p.price_max ?? ""} /></label>
          <label>{tr(lang, "Currency", "العملة")}
            <select name="currency" defaultValue={p.currency ?? "USD"}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label>{tr(lang, "Price basis (Incoterm)", "أساس السعر (شروط التسليم)")}
            <select name="priceBasis" defaultValue={p.price_basis ?? ""}><option value="">—</option>{incoterms.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label>{d.moq}<input type="number" name="moq" min="0" step="any" defaultValue={p.moq ?? ""} /></label>
          <label>{d.unit}<UnitSelect lang={lang} defaultValue={p.moq_unit ?? undefined} /></label>
        </div>
        <p className="muted" style={{ margin: 0 }}>{tr(lang, "Leave the price empty to show \"Price on request\".", "اترك السعر فارغاً لإظهار \"السعر عند الطلب\".")}</p>
      </fieldset>
      <fieldset>
        <legend>{tr(lang, "Supply details", "تفاصيل التوريد")}</legend>
        <div className="cols2">
          <label>{tr(lang, "Lead time (days)", "مدة التسليم (أيام)")}<input type="number" min="0" name="leadTime" defaultValue={p.lead_time_days ?? ""} /></label>
          <label>{tr(lang, "Monthly capacity", "الطاقة الشهرية")}<input type="number" min="0" step="any" name="capacity" defaultValue={p.monthly_capacity ?? ""} /></label>
          <label>{tr(lang, "Capacity unit", "وحدة الطاقة")}<UnitSelect lang={lang} name="capacityUnit" defaultValue={p.capacity_unit ?? undefined} /></label>
          <label>{tr(lang, "Certifications (comma separated)", "الشهادات (افصل بفاصلة)")}<input name="certifications" placeholder="ISO 9001, CE, HALAL" defaultValue={(p.certifications ?? []).join(", ")} /></label>
        </div>
        <div className="checks">
          <label><input type="checkbox" name="sample" defaultChecked={Boolean(p.sample_available)} /> {tr(lang, "Samples available", "عينات متوفرة")}</label>
          {[
            ["logo", tr(lang, "Custom logo", "شعار مخصص")],
            ["packaging", tr(lang, "Custom packaging", "تغليف مخصص")],
            ["size", tr(lang, "Custom size", "مقاس مخصص")],
            ["colour", tr(lang, "Custom colour", "لون مخصص")],
            ["formula", tr(lang, "Custom formula / material", "تركيبة / مادة مخصصة")],
          ].map(([v, l]) => (
            <label key={v}><input type="checkbox" name="customization" value={v} defaultChecked={custom.includes(v)} /> {l}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{tr(lang, "Photos", "الصور")}</legend>
        <label>{tr(lang, "Add photos (JPG, PNG or WebP, up to 3 MB each, up to 6 at a time)", "أضف صوراً (JPG أو PNG أو WebP، حتى 3 ميغابايت لكل صورة، حتى 6 صور في المرة)")}
          <input type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple />
        </label>
      </fieldset>
      <label>{tr(lang, "Visibility", "الظهور")}
        <select name="status" defaultValue={p.status === "unpublished" ? "unpublished" : "published"}>
          <option value="published">{tr(lang, "Published (visible to buyers)", "منشور (يظهر للمشترين)")}</option>
          <option value="unpublished">{tr(lang, "Hidden (only you can see it)", "مخفي (يظهر لك فقط)")}</option>
        </select>
      </label>
      <div><Submit label={p.id ? tr(lang, "Save changes", "حفظ التغييرات") : d.publish} busy={d.working} className="btn btn-orange" /></div>
    </ActionForm>
  );
}
