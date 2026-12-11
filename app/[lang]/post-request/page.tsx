import Link from "next/link";
import Box from "@/components/Box";
import PreviewForm from "@/components/PreviewForm";
import { categories, t } from "@/lib/data";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).postRequestTitle };
}

export default async function PostRequestPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.postRequestTitle}
      </div>
      <Box as="h1" title={d.postRequestTitle} style={{ maxWidth: 720 }}>
        <div className="box-body">
          <p style={{ marginTop: 0 }}>{d.requestFormIntro}</p>
          <PreviewForm done={d.formNotSaved}>
            <label>
              {d.productName}
              <input type="text" name="product" required />
            </label>
            <label>
              {d.category}
              <select name="category">
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{t(c.name, lang)}</option>
                ))}
              </select>
            </label>
            <label>
              {d.quantity}
              <input type="text" name="quantity" required />
            </label>
            <label>
              {d.details}
              <textarea name="details" />
            </label>
            <label>
              {d.targetCountry}
              <input type="text" name="country" />
            </label>
            <label>
              {d.email}
              <input type="email" name="email" required />
            </label>
            <div><button type="submit" className="btn btn-orange">{d.submitRequest}</button></div>
          </PreviewForm>
        </div>
      </Box>
    </>
  );
}
