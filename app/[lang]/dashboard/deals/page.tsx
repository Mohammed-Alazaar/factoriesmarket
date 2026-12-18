import Link from "next/link";
import { confirmDealAction, replyReviewAction, reviewAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { companyName, fmtDate, money, productTitle } from "@/lib/dashdata";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { db, requireCompany } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Deals & reviews" };

const stars = (n: number | null) => (n ? "★".repeat(n) + "☆".repeat(5 - n) : "—");

export default async function Deals({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await requireCompany(lang, "/dashboard/deals");
  const me = acc.company.id;
  const sb = db();
  const cf = "trade_name_en,trade_name_ar,legal_name";
  const [{ data: deals }, { data: reviewsAbout }] = await Promise.all([
    sb
      .from("deals")
      .select(`*,seller:companies!deals_seller_company_id_fkey(id,${cf}),buyer:companies!deals_buyer_company_id_fkey(id,${cf}),product:products(id,title_en,title_ar),reviews(id,status)`)
      .or(`seller_company_id.eq.${me},buyer_company_id.eq.${me}`)
      .order("closed_at", { ascending: false }),
    sb.from("reviews").select(`*,buyer:companies!reviews_buyer_company_id_fkey(${cf})`).eq("seller_company_id", me).order("created_at", { ascending: false }),
  ]);
  const h = (p: string) => href(lang, p);
  return (
    <>
      <Box as="h1" title={tr(lang, "Deals", "الصفقات")}>
        {(deals ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(deals ?? []).map((x: any) => {
              const iAmBuyer = x.buyer_company_id === me;
              const other = iAmBuyer ? x.seller : x.buyer;
              const reviewed = (x.reviews ?? []).length > 0;
              return (
                <li key={x.id} style={{ padding: "12px 0" }}>
                  <strong>{companyName(other, lang) || "—"}</strong> {x.product && <>· <Link href={h(`/products/${x.product.id}`)}>{productTitle(x.product, lang)}</Link></>}
                  <div className="muted">
                    {money(x.value, x.currency)} · {fmtDate(x.closed_at, lang)} · {!x.seller_confirmed ? tr(lang, "Waiting for supplier confirmation", "بانتظار تأكيد المورد") : x.buyer_confirmed ? tr(lang, "Confirmed by buyer", "مؤكدة من المشتري") : tr(lang, "Waiting for buyer confirmation", "بانتظار تأكيد المشتري")}
                  </div>
                  {!iAmBuyer && !x.seller_confirmed && (
                    <form action={confirmDealAction} style={{ marginTop: 6 }}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={x.id} />
                      <PendingButton className="btn-sm">{tr(lang, "Confirm this order", "تأكيد هذا الطلب")}</PendingButton>
                    </form>
                  )}
                  {iAmBuyer && !x.buyer_confirmed && (
                    <form action={confirmDealAction} style={{ marginTop: 6 }}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={x.id} />
                      <PendingButton className="btn-sm">{tr(lang, "Confirm this deal", "تأكيد الصفقة")}</PendingButton>
                    </form>
                  )}
                  {iAmBuyer && !reviewed && (
                    <details style={{ marginTop: 6 }}>
                      <summary className="linkbtn">{tr(lang, "Review this supplier", "قيّم هذا المورد")}</summary>
                      <ActionForm action={reviewAction} messages={formMessages(d)} lang={lang} hideOnSuccess>
                        <input type="hidden" name="dealId" value={x.id} />
                        <div className="cols2">
                          {[
                            ["quality", tr(lang, "Product quality", "جودة المنتج")],
                            ["communication", tr(lang, "Communication", "التواصل")],
                            ["delivery", tr(lang, "Delivery on time", "الالتزام بالتسليم")],
                            ["accuracy", tr(lang, "Matches description", "مطابقة الوصف")],
                          ].map(([k, lbl]) => (
                            <label key={k}>{lbl}
                              <select name={k} defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)}</option>)}</select>
                            </label>
                          ))}
                        </div>
                        <label>{tr(lang, "Your review", "تقييمك")}<textarea name="body" /></label>
                        <div><Submit label={tr(lang, "Submit review", "إرسال التقييم")} busy={d.working} className="btn-sm" /></div>
                      </ActionForm>
                    </details>
                  )}
                  {iAmBuyer && reviewed && <div className="muted">{tr(lang, "You reviewed this deal.", "قيّمت هذه الصفقة.")}</div>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty">{tr(lang, "Deals appear here when a supplier marks a lead as won, or a buyer marks an accepted quote as ordered. Buyers can then leave a review.", "تظهر الصفقات هنا عندما يسجّل المورد عميلاً كصفقة ناجحة، أو يسجّل المشتري عرضاً مقبولاً كطلب مؤكد. يمكن للمشتري بعدها إضافة تقييم.")}</p>
        )}
      </Box>
      {(reviewsAbout ?? []).length > 0 && (
        <Box title={tr(lang, "Reviews of your company", "تقييمات شركتك")}>
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(reviewsAbout ?? []).map((r: any) => (
              <li key={r.id}>
                <span className="stars">{stars(r.quality)}</span> <strong>{companyName(r.buyer, lang)}</strong> <span className={`status s-${r.status}`}>{r.status}</span>
                {r.body && <div style={{ whiteSpace: "pre-line" }}>{r.body}</div>}
                <form action={replyReviewAction} className="inline-form" style={{ marginTop: 6 }}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={r.id} />
                  <input name="reply" defaultValue={r.seller_reply ?? ""} placeholder={tr(lang, "Public reply", "رد علني")} style={{ flex: 1, minWidth: 200 }} />
                  <PendingButton className="btn-sm">{tr(lang, "Save reply", "حفظ الرد")}</PendingButton>
                </form>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </>
  );
}
