"use server";

// Server actions for the dashboards, messaging and admin.
// Every action checks who the user is and which company they belong to before it touches the database.
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions";
import { getAccount, isSellerKind } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { href, tr } from "@/lib/i18n";
import { incoterms, stageOrder } from "@/lib/labels";
import {
  audit,

  companyUserIds,
  db,
  isUuid,
  langOf,
  list,
  notify,
  num,
  refresh,
  requireAdmin,
  requireCompany,
  requireSeller,
  str,
} from "@/lib/session";
import { removeImages, uploadImage, uploadPrivate } from "@/lib/storage";
import { buyerGate, buyerScoreItems, sellerScoreItems, total } from "@/lib/score";
import { emailAdmins } from "@/lib/email";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
const suffix = () => Math.random().toString(36).slice(2, 7);
const csv = (v: string) =>
  v
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
const oneOf = <T extends string>(v: string, allowed: readonly T[]): T | null => ((allowed as readonly string[]).includes(v) ? (v as T) : null);
const isoDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const imageError = (e: unknown, lang: "en" | "ar") => {
  const m = e instanceof Error ? e.message : String(e);
  if (m === "badImage") return tr(lang, "Images must be JPG, PNG or WebP.", "يجب أن تكون الصور بصيغة JPG أو PNG أو WebP.");
  if (m === "badDocument") return tr(lang, "Documents must be PDF, JPG, PNG or WebP.", "يجب أن تكون الوثائق بصيغة PDF أو JPG أو PNG أو WebP.");
  if (m === "imageTooBig") return tr(lang, "Each file must be under 3 MB.", "يجب أن يكون حجم كل ملف أقل من 3 ميغابايت.");
  return m;
};

const gateMessage = (lang: "en" | "ar", missing: { en: string; ar: string }[]) =>
  tr(
    lang,
    `Please complete your buyer profile first (missing: ${missing.map((m) => m.en).join(", ")}). Suppliers reply faster when they know who is asking.`,
    `يرجى إكمال ملف المشتري أولاً (الناقص: ${missing.map((m) => m.ar).join("، ")}). يرد الموردون أسرع عندما يعرفون من يسأل.`,
  );

async function ownsProduct(companyId: string, productId: string) {
  if (!isUuid(productId)) return false;
  const { data } = await db().from("products").select("id").eq("id", productId).eq("company_id", companyId).maybeSingle();
  return Boolean(data);
}

async function ownsLead(companyId: string, leadId: string) {
  if (!isUuid(leadId)) return null;
  const { data } = await db().from("leads").select("*").eq("id", leadId).eq("seller_company_id", companyId).maybeSingle();
  return data;
}

// =====================================================================
// SELLER: products
// =====================================================================
export async function saveProductAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/products");
  const id = str(f, "id");
  if (id && !(await ownsProduct(acc.company.id, id))) return { error: "notAllowed" };

  const titleEn = str(f, "titleEn");
  const titleAr = str(f, "titleAr");
  const categorySlug = str(f, "category");
  if (!(titleEn || titleAr) || !categorySlug) return { error: "missingFields" };
  const { data: cat } = await db().from("categories").select("id").eq("slug", categorySlug).maybeSingle();
  if (!cat) return { error: "missingFields" };

  const priceMin = num(f, "priceMin");
  const priceMax = num(f, "priceMax") ?? priceMin;
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) return { error: tr(lang, "The lowest price must be less than the highest price.", "يجب أن يكون أقل سعر أقل من أعلى سعر.") };
  const publish = str(f, "status") !== "unpublished";
  const row = {
    category_id: cat.id,
    title_en: titleEn || null,
    title_ar: titleAr || null,
    description_en: str(f, "descEn") || null,
    description_ar: str(f, "descAr") || null,
    moq: num(f, "moq"),
    moq_unit: str(f, "unit") || null,
    price_min: priceMin,
    price_max: priceMax,
    currency: str(f, "currency") || "USD",
    price_usd_min: str(f, "currency") === "USD" || !str(f, "currency") ? priceMin : null,
    price_usd_max: str(f, "currency") === "USD" || !str(f, "currency") ? priceMax : null,
    price_basis: oneOf(str(f, "priceBasis"), incoterms),
    price_on_request: priceMin === null,
    lead_time_days: num(f, "leadTime"),
    monthly_capacity: num(f, "capacity"),
    capacity_unit: str(f, "capacityUnit") || null,
    sample_available: f.get("sample") === "on",
    certifications: csv(str(f, "certifications")),
    customization: list(f, "customization"),
    status: publish ? "published" : "unpublished",
  };

  const sb = db();
  let productId = id;
  if (id) {
    const { error } = await sb.from("products").update(row).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await sb
      .from("products")
      .insert({ ...row, company_id: acc.company.id, slug: `${slugify(titleEn || titleAr) || "product"}-${suffix()}`, published_at: publish ? new Date().toISOString() : null })
      .select("id")
      .single();
    if (error) return { error: error.message };
    productId = data.id;
  }
  if (publish) await sb.from("products").update({ published_at: new Date().toISOString() }).eq("id", productId).is("published_at", null);

  // Images
  try {
    const files = f.getAll("images").slice(0, 6);
    const { count } = await sb.from("product_media").select("id", { count: "exact", head: true }).eq("product_id", productId);
    let pos = count ?? 0;
    for (const file of files) {
      const url = await uploadImage(file, `products/${acc.company.id}`);
      if (!url) continue;
      const { error } = await sb.from("product_media").insert({ product_id: productId, url, type: "image", position: pos++, alt_en: titleEn || titleAr || null, alt_ar: titleAr || titleEn || null });
      if (error) {
        removeImages([url], `products/${acc.company.id}`);
        throw new Error(error.message);
      }
    }
    // Keep image descriptions (alt text, used by search engines) in step with the product name.
    await sb.from("product_media").update({ alt_en: titleEn || titleAr || null, alt_ar: titleAr || titleEn || null }).eq("product_id", productId);
  } catch (e) {
    refresh();
    return { error: imageError(e, lang) };
  }

  if (!id) {
    await track(
      "product_created",
      { product_id: productId, category_id: cat.id, has_price: priceMin !== null, has_moq: row.moq !== null, photo_count: f.getAll("images").filter((x) => typeof x !== "string" && x.size > 0).length, has_arabic: Boolean(titleAr), company_id: acc.company.id, locale: lang },
      acc.userId,
    );
  }
  refresh();
  if (!id) redirect(`${href(lang, `/dashboard/products/${productId}`)}?saved=1`);
  return { ok: tr(lang, "Saved.", "تم الحفظ.") };
}

export async function setProductStatusAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/products");
  const id = str(f, "id");
  if (!(await ownsProduct(acc.company.id, id))) return;
  const status = str(f, "status") === "published" ? "published" : "unpublished";
  await db().from("products").update({ status, ...(status === "published" ? { published_at: new Date().toISOString() } : {}) }).eq("id", id);
  refresh();
}

export async function deleteProductAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/products");
  const id = str(f, "id");
  if (!(await ownsProduct(acc.company.id, id))) return;
  const { data: media } = await db().from("product_media").select("url").eq("product_id", id);
  const { error } = await db().from("products").delete().eq("id", id);
  if (!error) removeImages((media ?? []).map((m) => m.url), `products/${acc.company.id}`);
  refresh();
  redirect(href(lang, "/dashboard/products"));
}

export async function deleteProductImageAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/products");
  const id = str(f, "mediaId");
  const productId = str(f, "productId");
  if (!isUuid(id) || !(await ownsProduct(acc.company.id, productId))) return;
  const { data: gone } = await db().from("product_media").delete().eq("id", id).eq("product_id", productId).select("url");
  removeImages((gone ?? []).map((m) => m.url), `products/${acc.company.id}`);
  refresh();
}

// =====================================================================
// SELLER: leads (CRM)
// =====================================================================
export async function updateLeadAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/leads");
  const lead = await ownsLead(acc.company.id, str(f, "id"));
  if (!lead) return;
  const stage = oneOf(str(f, "stage"), stageOrder) ?? lead.stage;
  const patch: Record<string, unknown> = { stage };
  if (f.has("value")) patch.value = num(f, "value");
  if (f.has("currency")) patch.currency = str(f, "currency") || "USD";
  if (f.has("title")) patch.title = str(f, "title") || null;
  if (f.has("followUp")) patch.next_follow_up_at = isoDate(str(f, "followUp"));
  if (f.has("tags")) patch.tags = csv(str(f, "tags"));
  patch.lost_reason = stage === "lost" ? str(f, "lostReason") || lead.lost_reason || "other" : null;
  const sb = db();
  await sb.from("leads").update(patch).eq("id", lead.id);
  if (stage !== lead.stage) {
    await sb.from("lead_stage_history").update({ changed_by: acc.userId }).eq("lead_id", lead.id).is("changed_by", null);
    await track("lead_stage_changed", { lead_id: lead.id, from_stage: lead.stage, to_stage: stage, company_id: acc.company.id }, acc.userId);
  }
  if (stage === "won" && lead.stage !== "won") {
    const value = (patch.value as number | null | undefined) ?? lead.value;
    await sb.from("deals").upsert(
      { lead_id: lead.id, seller_company_id: acc.company.id, buyer_company_id: lead.buyer_company_id, product_id: lead.product_id, value, currency: (patch.currency as string) ?? lead.currency, seller_confirmed: true },
      { onConflict: "lead_id" },
    );
    if (lead.buyer_company_id) {
      await notify(await companyUserIds(lead.buyer_company_id), "deal_won", { lead_id: lead.id, seller: acc.company.name });
    }
  }
  refresh();
}

export async function addLeadNoteAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/leads");
  const lead = await ownsLead(acc.company.id, str(f, "id"));
  const body = str(f, "body");
  if (!lead || !body) return;
  await db().from("lead_notes").insert({ lead_id: lead.id, author_id: acc.userId, body: body.slice(0, 4000) });
  refresh();
}

export async function addLeadTaskAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/leads");
  const lead = await ownsLead(acc.company.id, str(f, "id"));
  const title = str(f, "title");
  if (!lead || !title) return;
  const due = isoDate(str(f, "due"));
  await db().from("lead_tasks").insert({ lead_id: lead.id, assignee_id: acc.userId, title: title.slice(0, 300), due_at: due });
  if (due) await db().from("leads").update({ next_follow_up_at: due }).eq("id", lead.id);
  refresh();
}

export async function toggleLeadTaskAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/leads");
  const lead = await ownsLead(acc.company.id, str(f, "id"));
  const taskId = str(f, "taskId");
  if (!lead || !isUuid(taskId)) return;
  await db().from("lead_tasks").update({ done_at: str(f, "done") === "1" ? new Date().toISOString() : null }).eq("id", taskId).eq("lead_id", lead.id);
  refresh();
}

export async function addManualLeadAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/leads");
  const title = str(f, "title");
  if (!title) return { error: "missingFields" };
  const contact = str(f, "contact");
  const { data, error } = await db()
    .from("leads")
    .insert({ seller_company_id: acc.company.id, source: "manual", title: contact ? `${title} · ${contact}` : title, value: num(f, "value"), currency: str(f, "currency") || "USD", owner_user_id: acc.userId })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const note = str(f, "note");
  if (note) await db().from("lead_notes").insert({ lead_id: data.id, author_id: acc.userId, body: note });
  refresh();
  redirect(href(lang, `/dashboard/leads/${data.id}`));
}

// =====================================================================
// Conversations & messages
// =====================================================================
async function findOrCreateConversation(buyerCompanyId: string, sellerCompanyId: string, startedBy: string, opts: { productId?: string | null; rfqId?: string | null; title?: string | null }) {
  const sb = db();
  let q = sb.from("conversations").select("id").eq("buyer_company_id", buyerCompanyId).eq("seller_company_id", sellerCompanyId).neq("status", "blocked");
  q = opts.rfqId ? q.eq("rfq_id", opts.rfqId) : opts.productId ? q.eq("product_id", opts.productId) : q.is("product_id", null).is("rfq_id", null);
  const { data: existing } = await q.limit(1).maybeSingle();
  if (existing) return { id: existing.id as string, created: false };
  const { data, error } = await sb
    .from("conversations")
    .insert({ buyer_company_id: buyerCompanyId, seller_company_id: sellerCompanyId, product_id: opts.productId ?? null, rfq_id: opts.rfqId ?? null, started_by: startedBy })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  // The database creates a lead for the seller; give it a readable title.
  if (opts.title) await sb.from("leads").update({ title: opts.title.slice(0, 200) }).eq("conversation_id", data.id);
  return { id: data.id as string, created: true };
}

export async function startConversationAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  const sellerId = str(f, "sellerId");
  const productId = str(f, "productId");
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(str(f, "back") || href(lang, "/"))}`);
  if (!acc.company) return { error: "noCompany" };
  const body = str(f, "body");
  if (!isUuid(sellerId) || !body) return { error: "missingFields" };
  if (sellerId === acc.company.id) return { error: tr(lang, "You can't send an inquiry to your own company.", "لا يمكنك إرسال استفسار لشركتك.") };
  const gate = await buyerGate(acc.company.id, acc.company.kind, acc.userId);
  if (!gate.ok) return { error: gateMessage(lang, gate.missing) };

  const sb = db();
  const { data: seller } = await sb.from("companies").select("id,status,kind,trade_name_en,legal_name").eq("id", sellerId).maybeSingle();
  if (!seller || seller.status !== "active" || !isSellerKind(seller.kind)) return { error: "notAllowed" };
  let productTitle: string | null = null;
  if (productId) {
    const { data: p } = await sb.from("products").select("id,title_en,title_ar,company_id").eq("id", productId).maybeSingle();
    if (!p || p.company_id !== sellerId) return { error: "notAllowed" };
    productTitle = p.title_en || p.title_ar;
  }
  const qty = str(f, "quantity");
  const fullBody = qty ? `${body}\n\n${tr(lang, "Quantity needed", "الكمية المطلوبة")}: ${qty}` : body;

  let conv;
  try {
    conv = await findOrCreateConversation(acc.company.id, sellerId, acc.userId, {
      productId: productId || null,
      title: productTitle ? `${productTitle} · ${acc.company.name}` : `${tr(lang, "Inquiry", "استفسار")} · ${acc.company.name}`,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  await sb.from("messages").insert({ conversation_id: conv.id, sender_id: acc.userId, sender_company_id: acc.company.id, body: fullBody.slice(0, 8000), language: lang });
  await notify(await companyUserIds(sellerId), "new_inquiry", { conversation_id: conv.id, from: acc.company.name, product: productTitle });
  await track("inquiry_sent", { conversation_id: conv.id, seller_id: sellerId, product_id: productId || null, new_conversation: conv.created, company_id: acc.company.id, locale: lang }, acc.userId);
  refresh();
  redirect(href(lang, `/dashboard/messages/${conv.id}`));
}

async function myConversation(companyId: string, id: string) {
  if (!isUuid(id)) return null;
  const { data } = await db().from("conversations").select("*").eq("id", id).or(`buyer_company_id.eq.${companyId},seller_company_id.eq.${companyId}`).maybeSingle();
  return data;
}

export async function sendMessageAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/messages");
  const conv = await myConversation(acc.company.id, str(f, "id"));
  const body = str(f, "body");
  if (!conv || !body || conv.status !== "open") return;
  const sb = db();
  await sb.from("messages").insert({ conversation_id: conv.id, sender_id: acc.userId, sender_company_id: acc.company.id, body: body.slice(0, 8000), language: lang });
  const isSeller = conv.seller_company_id === acc.company.id;
  const other = isSeller ? conv.buyer_company_id : conv.seller_company_id;
  if (isSeller) {
    // First reply moves a new lead to "contacted".
    await sb.from("leads").update({ stage: "contacted" }).eq("conversation_id", conv.id).eq("stage", "new");
  }
  await notify(await companyUserIds(other), "new_message", { conversation_id: conv.id, from: acc.company.name });
  await track("message_sent", { conversation_id: conv.id, side: isSeller ? "seller" : "buyer", company_id: acc.company.id }, acc.userId);
  refresh();
}

export async function archiveConversationAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/messages");
  const conv = await myConversation(acc.company.id, str(f, "id"));
  if (!conv) return;
  const status = str(f, "status") === "open" ? "open" : str(f, "status") === "blocked" ? "blocked" : "archived";
  await db().from("conversations").update({ status }).eq("id", conv.id);
  refresh();
}

// =====================================================================
// RFQs & quotes
// =====================================================================
export async function sendQuoteAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/rfqs");
  const rfqId = str(f, "rfqId");
  if (!isUuid(rfqId)) return { error: "notAllowed" };
  const sb = db();
  const { data: rfq } = await sb.from("rfqs").select("id,title,status,buyer_company_id,quantity,unit").eq("id", rfqId).maybeSingle();
  if (!rfq || rfq.status !== "open") return { error: tr(lang, "This buying request is closed.", "طلب الشراء هذا مغلق.") };
  if (rfq.buyer_company_id === acc.company.id) return { error: tr(lang, "This is your own request.", "هذا طلبك أنت.") };
  const unitPrice = num(f, "unitPrice");
  if (unitPrice === null || unitPrice <= 0) return { error: "missingFields" };
  const currency = str(f, "currency") || "USD";
  const quote = {
    rfq_id: rfq.id,
    seller_company_id: acc.company.id,
    created_by: acc.userId,
    status: "submitted",
    unit_price: unitPrice,
    currency,
    moq: num(f, "moq"),
    lead_time_days: num(f, "leadTime"),
    incoterm: oneOf(str(f, "incoterm"), incoterms),
    payment_terms: str(f, "paymentTerms") || null,
    valid_until: isoDate(str(f, "validUntil")),
    notes: str(f, "notes") || null,
  };
  const { data: q, error } = await sb.from("quotes").upsert(quote, { onConflict: "rfq_id,seller_company_id" }).select("id").single();
  if (error) return { error: error.message };

  const conv = await findOrCreateConversation(rfq.buyer_company_id, acc.company.id, acc.userId, { rfqId: rfq.id, title: `${rfq.title} · RFQ` });
  const lines = [
    `${tr(lang, "Quotation for", "عرض سعر لـ")}: ${rfq.title}`,
    `${tr(lang, "Unit price", "سعر الوحدة")}: ${unitPrice} ${currency}${quote.incoterm ? ` (${quote.incoterm})` : ""}`,
    quote.moq ? `${tr(lang, "Minimum order", "الحد الأدنى للطلب")}: ${quote.moq}` : "",
    quote.lead_time_days ? `${tr(lang, "Lead time", "مدة التسليم")}: ${quote.lead_time_days} ${tr(lang, "days", "يوم")}` : "",
    quote.payment_terms ? `${tr(lang, "Payment terms", "شروط الدفع")}: ${quote.payment_terms}` : "",
    quote.valid_until ? `${tr(lang, "Valid until", "صالح حتى")}: ${quote.valid_until}` : "",
    quote.notes ?? "",
  ].filter(Boolean);
  await sb.from("messages").insert({ conversation_id: conv.id, sender_id: acc.userId, sender_company_id: acc.company.id, body: lines.join("\n"), language: lang });
  await sb.from("leads").update({ stage: "quote", value: Number(rfq.quantity) ? unitPrice * Number(rfq.quantity) : null, currency }).eq("conversation_id", conv.id).in("stage", ["new", "contacted"]);
  await sb.from("rfq_recipients").upsert({ rfq_id: rfq.id, seller_company_id: acc.company.id, viewed_at: new Date().toISOString() }, { onConflict: "rfq_id,seller_company_id" });
  await notify(await companyUserIds(rfq.buyer_company_id), "quote_received", { rfq_id: rfq.id, quote_id: q.id, from: acc.company.name, title: rfq.title });
  await track("quote_sent", { rfq_id: rfq.id, quote_id: q.id, company_id: acc.company.id, currency }, acc.userId);
  refresh();
  return { ok: tr(lang, "Your quote was sent to the buyer. You can follow up in Messages.", "تم إرسال عرضك إلى المشتري. يمكنك المتابعة من الرسائل.") };
}

export async function quoteDecisionAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/requests");
  const quoteId = str(f, "quoteId");
  if (!isUuid(quoteId)) return;
  const sb = db();
  const { data: q } = await sb.from("quotes").select("id,rfq_id,seller_company_id,rfqs(buyer_company_id,title)").eq("id", quoteId).maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rfq = (q as any)?.rfqs;
  if (!q || rfq?.buyer_company_id !== acc.company.id) return;
  const decision = str(f, "decision") === "accept" ? "accepted" : "rejected";
  await sb.from("quotes").update({ status: decision, rejection_reason: decision === "rejected" ? str(f, "reason") || null : null }).eq("id", q.id);
  if (decision === "accepted") {
    await sb.from("leads").update({ stage: "negotiation" }).eq("rfq_id", q.rfq_id).eq("seller_company_id", q.seller_company_id).in("stage", ["new", "contacted", "quote"]);
  }
  await notify(await companyUserIds(q.seller_company_id), decision === "accepted" ? "quote_accepted" : "quote_declined", { rfq_id: q.rfq_id, title: rfq.title, from: acc.company.name });
  await track("quote_decided", { quote_id: q.id, decision, company_id: acc.company.id }, acc.userId);
  refresh();
}

export async function setRfqStatusAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/requests");
  const id = str(f, "id");
  if (!isUuid(id)) return;
  const status = oneOf(str(f, "status"), ["open", "awarded", "cancelled"] as const);
  if (!status) return;
  await db().from("rfqs").update({ status, closed_at: status === "open" ? null : new Date().toISOString() }).eq("id", id).eq("buyer_company_id", acc.company.id);
  refresh();
}

// =====================================================================
// Deals & reviews
// =====================================================================
export async function confirmDealAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/deals");
  const id = str(f, "id");
  if (!isUuid(id)) return;
  const sb = db();
  const { data: deal } = await sb.from("deals").select("id,lead_id,seller_company_id,buyer_company_id").eq("id", id).maybeSingle();
  if (!deal) return;
  if (deal.buyer_company_id === acc.company.id) await sb.from("deals").update({ buyer_confirmed: true }).eq("id", id);
  if (deal.seller_company_id === acc.company.id) {
    await sb.from("deals").update({ seller_confirmed: true }).eq("id", id);
    if (deal.lead_id) await sb.from("leads").update({ stage: "won" }).eq("id", deal.lead_id).neq("stage", "won");
  }
  refresh();
}

/** Buyer records that an accepted quote became an order. The supplier confirms it from Deals. */
export async function markOrderedAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/requests");
  const quoteId = str(f, "quoteId");
  if (!isUuid(quoteId)) return;
  const sb = db();
  const { data: q } = await sb.from("quotes").select("id,rfq_id,seller_company_id,unit_price,currency,status,rfqs(buyer_company_id,title,quantity,unit)").eq("id", quoteId).maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rfq = (q as any)?.rfqs;
  if (!q || q.status !== "accepted" || rfq?.buyer_company_id !== acc.company.id) return;
  const { data: lead } = await sb.from("leads").select("id").eq("rfq_id", q.rfq_id).eq("seller_company_id", q.seller_company_id).limit(1).maybeSingle();
  if (lead) {
    const { data: existing } = await sb.from("deals").select("id").eq("lead_id", lead.id).maybeSingle();
    if (existing) return;
  }
  const qty = Number(rfq.quantity) || null;
  await sb.from("deals").insert({
    lead_id: lead?.id ?? null,
    seller_company_id: q.seller_company_id,
    buyer_company_id: acc.company.id,
    value: qty ? Number(q.unit_price) * qty : null,
    currency: q.currency,
    quantity: qty,
    unit: rfq.unit,
    seller_confirmed: false,
    buyer_confirmed: true,
  });
  await sb.from("rfqs").update({ status: "awarded", closed_at: new Date().toISOString() }).eq("id", q.rfq_id).eq("status", "open");
  await notify(await companyUserIds(q.seller_company_id), "deal_ordered", { rfq_id: q.rfq_id, title: rfq.title, from: acc.company.name });
  await track("deal_ordered_by_buyer", { quote_id: q.id, company_id: acc.company.id }, acc.userId);
  refresh();
}

export async function reviewAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/deals");
  const dealId = str(f, "dealId");
  if (!isUuid(dealId)) return { error: "notAllowed" };
  const sb = db();
  const { data: deal } = await sb.from("deals").select("id,seller_company_id,buyer_company_id").eq("id", dealId).maybeSingle();
  if (!deal || deal.buyer_company_id !== acc.company.id) return { error: "notAllowed" };
  const score = (k: string) => {
    const n = num(f, k);
    return n && n >= 1 && n <= 5 ? Math.round(n) : null;
  };
  const { error } = await sb.from("reviews").upsert(
    {
      deal_id: deal.id,
      seller_company_id: deal.seller_company_id,
      buyer_company_id: acc.company.id,
      author_id: acc.userId,
      quality: score("quality"),
      communication: score("communication"),
      delivery: score("delivery"),
      accuracy: score("accuracy"),
      body: str(f, "body") || null,
      status: "pending",
    },
    { onConflict: "deal_id" },
  );
  if (error) return { error: error.message };
  await sb.from("deals").update({ buyer_confirmed: true }).eq("id", deal.id);
  refresh();
  return { ok: tr(lang, "Thank you. Your review will appear after a quick check.", "شكراً لك. سيظهر تقييمك بعد مراجعة سريعة.") };
}

export async function replyReviewAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireSeller(lang, "/dashboard/deals");
  const id = str(f, "id");
  if (!isUuid(id)) return;
  await db().from("reviews").update({ seller_reply: str(f, "reply").slice(0, 2000) || null }).eq("id", id).eq("seller_company_id", acc.company.id);
  refresh();
}

// =====================================================================
// Saved items, reports
// =====================================================================
export async function toggleSaveAction(f: FormData) {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(str(f, "back") || href(lang, "/"))}`);
  const type = oneOf(str(f, "type"), ["product", "company", "rfq"] as const);
  const id = str(f, "id");
  if (!type || !isUuid(id)) return;
  const sb = db();
  if (str(f, "saved") === "1") {
    await sb.from("saved_items").delete().eq("user_id", acc.userId).eq("item_type", type).eq("item_id", id);
  } else {
    await sb.from("saved_items").upsert({ user_id: acc.userId, item_type: type, item_id: id }, { onConflict: "user_id,item_type,item_id" });
    await track("item_saved", { item_type: type, item_id: id }, acc.userId);
  }
  refresh();
}

export async function reportAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(str(f, "back") || href(lang, "/"))}`);
  const targetType = oneOf(str(f, "targetType"), ["company", "product", "rfq", "message", "review"] as const);
  const targetId = str(f, "targetId");
  const reason = str(f, "reason");
  if (!targetType || !isUuid(targetId) || !reason) return { error: "missingFields" };
  const { error } = await db().from("reports").insert({ reporter_id: acc.userId, target_type: targetType, target_id: targetId, reason, details: str(f, "details") || null });
  if (error) return { error: error.message };
  await emailAdmins(`New report: ${targetType}`, `Reason: ${reason}\n${str(f, "details")}`.trim(), "/admin/moderation");
  return { ok: tr(lang, "Thank you. Our team will review this report.", "شكراً لك. سيراجع فريقنا هذا البلاغ.") };
}

// =====================================================================
// Company profile, certifications, verification
// =====================================================================
export async function saveCompanyAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/company");
  const sb = db();
  const name = str(f, "name");
  if (!name) return { error: "missingFields" };
  const year = num(f, "year");
  const patch: Record<string, unknown> = {
    legal_name: str(f, "legalName") || name,
    trade_name_en: name,
    trade_name_ar: str(f, "nameAr") || null,
    business_type: str(f, "businessType") || null,
    year_founded: year && year >= 1800 && year <= 2100 ? year : null,
    employees: str(f, "employees") || null,
    revenue_range: str(f, "revenue") || null,
    export_share_pct: (() => {
      const n = num(f, "exportShare");
      return n !== null && n >= 0 && n <= 100 ? n : null;
    })(),
    country_code: str(f, "country") || null,
    city: str(f, "city") || null,
    address: str(f, "address") || null,
    website: str(f, "website") || null,
    phone: str(f, "phone") || null,
    registration_no: str(f, "registrationNo") || null,
    languages: list(f, "languages"),
    description_en: str(f, "descEn") || null,
    description_ar: str(f, "descAr") || null,
    video_url: str(f, "video") || null,
  };
  try {
    const logo = await uploadImage(f.get("logo"), `logos/${acc.company.id}`);
    if (logo) patch.logo_url = logo;
    const cover = await uploadImage(f.get("cover"), `covers/${acc.company.id}`);
    if (cover) patch.cover_url = cover;
  } catch (e) {
    return { error: imageError(e, lang) };
  }
  const { data: before } = await sb.from("companies").select("logo_url,cover_url").eq("id", acc.company.id).maybeSingle();
  const { error } = await sb.from("companies").update(patch).eq("id", acc.company.id);
  // The replaced logo and cover are no longer needed; when the save failed, the new ones are not.
  for (const [column, folder] of [["logo_url", "logos"], ["cover_url", "covers"]] as const) {
    if (patch[column]) removeImages([error ? (patch[column] as string) : before?.[column]], `${folder}/${acc.company.id}`);
  }
  if (error) return { error: error.message };

  if (isSellerKind(acc.company.kind)) {
    await sb.from("seller_capabilities").upsert(
      {
        company_id: acc.company.id,
        factory_area_m2: num(f, "factoryArea"),
        production_lines: num(f, "lines"),
        monthly_capacity_note: str(f, "capacityNote") || null,
        oem: f.get("oem") === "on",
        odm: f.get("odm") === "on",
        private_label: f.get("privateLabel") === "on",
        rnd_team: f.get("rnd") === "on",
        qc_lab: f.get("qc") === "on",
        sample_lead_days: num(f, "sampleDays"),
        bulk_lead_days: num(f, "bulkDays"),
        incoterms: list(f, "incoterms").filter((x) => incoterms.includes(x)),
        payment_terms: list(f, "payment"),
        nearest_port: str(f, "port") || null,
        trade_shows: csv(str(f, "tradeShows")),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "company_id" },
    );
    // Main categories: buying requests in these categories reach the supplier even before it lists products.
    const mainCats = list(f, "mainCategories").filter(isUuid).slice(0, 10);
    await sb.from("seller_categories").delete().eq("company_id", acc.company.id).then(() => null, () => null);
    if (mainCats.length) await sb.from("seller_categories").insert(mainCats.map((category_id) => ({ company_id: acc.company.id, category_id }))).then(() => null, () => null);
    const markets = list(f, "markets").filter((c) => /^[A-Z]{2}$/.test(c));
    await sb.from("company_markets").delete().eq("company_id", acc.company.id).eq("kind", "current_export");
    if (markets.length) await sb.from("company_markets").insert(markets.map((country_code) => ({ company_id: acc.company.id, country_code, kind: "current_export" })));
  }
  if (acc.company.kind === "buyer" || acc.company.kind === "both") {
    const buyerType = str(f, "buyerType");
    if (buyerType) {
      await sb.from("buyer_profiles").upsert(
        {
          company_id: acc.company.id,
          buyer_type: buyerType,
          annual_volume: str(f, "annualVolume") || null,
          typical_order: str(f, "typicalOrder") || null,
          order_frequency: str(f, "frequency") || null,
          timeline: str(f, "timeline") || null,
          destination_ports: csv(str(f, "ports")),
          certifications_required: csv(str(f, "certsRequired")),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "company_id" },
      );
    }
    const interests = list(f, "interests").filter(isUuid);
    await sb.from("buyer_interests").delete().eq("company_id", acc.company.id);
    if (interests.length) await sb.from("buyer_interests").insert(interests.map((category_id) => ({ company_id: acc.company.id, category_id })));
  }

  // Profile completeness, shown to the company and used for ranking. Buyers get a buyer score.
  const { data: c } = await sb.from("companies").select("*").eq("id", acc.company.id).single();
  let score: number;
  if (acc.company.kind === "buyer") {
    const [{ data: bp }, { count }, { data: prof }] = await Promise.all([
      sb.from("buyer_profiles").select("*").eq("company_id", acc.company.id).maybeSingle(),
      sb.from("buyer_interests").select("category_id", { count: "exact", head: true }).eq("company_id", acc.company.id),
      sb.from("profiles").select("phone").eq("id", acc.userId).maybeSingle(),
    ]);
    score = total(buyerScoreItems(c ?? {}, bp, count ?? 0, prof?.phone));
  } else {
    score = total(sellerScoreItems(c ?? {}));
  }
  await sb.from("companies").update({ completeness_score: score }).eq("id", acc.company.id);
  await track("company_profile_updated", { company_id: acc.company.id, completeness: score }, acc.userId);
  refresh();
  const next = str(f, "next");
  if (next.startsWith("/") && !next.startsWith("//") && (await buyerGate(acc.company.id, acc.company.kind, acc.userId)).ok) redirect(next);
  return { ok: tr(lang, "Company profile saved.", "تم حفظ ملف الشركة.") };
}

export async function addCertificationAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/company");
  const certType = str(f, "certType");
  if (!certType) return { error: "missingFields" };
  const { error } = await db().from("company_certifications").insert({
    company_id: acc.company.id,
    cert_type: certType.slice(0, 60),
    issuer: str(f, "issuer") || null,
    number: str(f, "number") || null,
    expires_at: isoDate(str(f, "expires")),
  });
  if (error) return { error: error.message };
  refresh();
  return { ok: tr(lang, "Certificate added.", "تمت إضافة الشهادة.") };
}

export async function deleteCertificationAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/company");
  const id = str(f, "id");
  if (!isUuid(id)) return;
  await db().from("company_certifications").delete().eq("id", id).eq("company_id", acc.company.id);
  refresh();
}

export async function requestVerificationAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/company");
  const sb = db();
  const { data: pending } = await sb.from("verification_requests").select("id").eq("company_id", acc.company.id).eq("status", "submitted").limit(1).maybeSingle();
  if (pending) return { error: tr(lang, "You already have a request waiting for review.", "لديك طلب قيد المراجعة بالفعل.") };
  const docs: { name: string; path: string }[] = [];
  try {
    for (const file of f.getAll("documents").slice(0, 3)) {
      const path = await uploadPrivate(file, `verification/${acc.company.id}`);
      if (path && typeof file !== "string") docs.push({ name: file.name, path });
    }
  } catch (e) {
    return { error: imageError(e, lang) };
  }
  const { error } = await sb.from("verification_requests").insert({
    company_id: acc.company.id,
    level: "documents",
    documents: [{ registration_no: str(f, "registrationNo"), contact: str(f, "contact"), note: str(f, "note") }, ...docs],
  });
  if (error) return { error: error.message };
  if (str(f, "registrationNo")) await sb.from("companies").update({ registration_no: str(f, "registrationNo") }).eq("id", acc.company.id);
  await track("verification_requested", { company_id: acc.company.id }, acc.userId);
  await emailAdmins(`Verification request: ${acc.company.name}`, `${acc.company.name} asked to be verified. Registration no.: ${str(f, "registrationNo") || "—"}`, "/admin/moderation");
  refresh();
  return { ok: tr(lang, "Request sent. We will review it and update your badge.", "تم إرسال الطلب. سنراجعه ونحدّث شارة التوثيق.") };
}

export async function changeCompanyKindAction(f: FormData) {
  const lang = langOf(f);
  const acc = await requireCompany(lang, "/dashboard/company");
  await db().from("companies").update({ kind: "both" }).eq("id", acc.company.id);
  await db().from("profiles").update({ role: "both" }).eq("id", acc.userId);
  refresh();
  redirect(href(lang, "/dashboard"));
}

export async function createCompanyAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(href(lang, "/sign-in"));
  if (acc.company) redirect(href(lang, "/dashboard"));
  const name = str(f, "name");
  const kind = oneOf(str(f, "kind"), ["buyer", "seller", "both"] as const) ?? "buyer";
  if (!name) return { error: "missingFields" };
  const sb = db();
  const { data: company, error } = await sb
    .from("companies")
    .insert({ kind, status: "active", legal_name: name, trade_name_en: name, slug: `${slugify(name) || "company"}-${suffix()}`, country_code: str(f, "country") || null, created_by: acc.userId, business_type: kind === "buyer" ? null : "manufacturer" })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await sb.from("company_members").insert({ company_id: company.id, user_id: acc.userId, role: "owner" });
  await sb.from("profiles").update({ default_company_id: company.id, role: kind }).eq("id", acc.userId);
  refresh();
  redirect(href(lang, "/dashboard/company"));
}

// =====================================================================
// Personal settings, notifications
// =====================================================================
export async function saveProfileAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(href(lang, "/sign-in"));
  const locale = str(f, "locale") === "en" ? "en" : "ar";
  const { error } = await db()
    .from("profiles")
    .update({ full_name: str(f, "fullName") || null, phone: str(f, "phone") || null, job_title: str(f, "jobTitle") || null, locale, country_code: str(f, "country") || null })
    .eq("id", acc.userId);
  if (error) return { error: error.message };
  refresh();
  return { ok: tr(lang, "Saved.", "تم الحفظ.") };
}

export async function changePasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(href(lang, "/sign-in"));
  const pw = str(f, "password");
  if (pw.length < 8) return { error: tr(lang, "Use at least 8 characters.", "استخدم 8 أحرف على الأقل.") };
  const { createClient } = await import("@/lib/supabase/server");
  const sb = await createClient();
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) return { error: error.message };
  return { ok: tr(lang, "Password changed.", "تم تغيير كلمة المرور.") };
}

export async function markNotificationsReadAction(f: FormData) {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(href(lang, "/sign-in"));
  await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", acc.userId).is("read_at", null);
  refresh();
}

// =====================================================================
// ADMIN
// =====================================================================
export async function adminCompanyAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  if (!isUuid(id)) return;
  const patch: Record<string, unknown> = {};
  const status = oneOf(str(f, "status"), ["draft", "pending_review", "active", "suspended", "rejected"] as const);
  if (status) {
    patch.status = status;
    if (status === "active") patch.approved_at = new Date().toISOString();
  }
  const level = oneOf(str(f, "verification"), ["none", "email", "phone", "documents", "video_call", "onsite_audit"] as const);
  if (level) patch.verification_level = level;
  const kind = oneOf(str(f, "kind"), ["buyer", "seller", "both"] as const);
  if (kind) patch.kind = kind;
  if (!Object.keys(patch).length) return;
  await db().from("companies").update(patch).eq("id", id);
  await audit(admin.userId, "update_company", "company", id, patch);
  if (status || level) await notify(await companyUserIds(id), "company_updated", patch);
  refresh();
}

export async function adminProductAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  const status = oneOf(str(f, "status"), ["published", "unpublished", "rejected", "pending_review"] as const);
  if (!isUuid(id) || !status) return;
  await db().from("products").update({ status }).eq("id", id);
  await audit(admin.userId, "update_product", "product", id, { status });
  refresh();
}

export async function adminRfqAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  const status = oneOf(str(f, "status"), ["open", "pending_review", "cancelled", "expired"] as const);
  if (!isUuid(id) || !status) return;
  await db().from("rfqs").update({ status }).eq("id", id);
  await audit(admin.userId, "update_rfq", "rfq", id, { status });
  refresh();
}

export async function adminUserAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  if (!isUuid(id) || id === admin.userId) return;
  const makeAdmin = str(f, "admin") === "1";
  await db().from("profiles").update({ is_admin: makeAdmin }).eq("id", id);
  await audit(admin.userId, makeAdmin ? "grant_admin" : "revoke_admin", "user", id);
  refresh();
}

export async function adminReportAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  const status = oneOf(str(f, "status"), ["open", "reviewing", "resolved", "dismissed"] as const);
  if (!isUuid(id) || !status) return;
  await db().from("reports").update({ status, resolved_by: admin.userId, resolution: str(f, "resolution") || null }).eq("id", id);
  await audit(admin.userId, "update_report", "report", id, { status });
  refresh();
}

export async function adminVerificationAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  if (!isUuid(id)) return;
  const approve = str(f, "decision") === "approve";
  const sb = db();
  const { data: req } = await sb.from("verification_requests").select("id,company_id,level").eq("id", id).maybeSingle();
  if (!req) return;
  await sb.from("verification_requests").update({ status: approve ? "approved" : "rejected", reviewer_id: admin.userId, reviewer_note: str(f, "note") || null, decided_at: new Date().toISOString() }).eq("id", id);
  if (approve) await sb.from("companies").update({ verification_level: req.level }).eq("id", req.company_id);
  await audit(admin.userId, approve ? "approve_verification" : "reject_verification", "company", req.company_id);
  await notify(await companyUserIds(req.company_id), approve ? "verification_approved" : "verification_rejected", { note: str(f, "note") || null });
  refresh();
}

export async function adminReviewAction(f: FormData) {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const id = str(f, "id");
  const status = oneOf(str(f, "status"), ["published", "hidden", "pending"] as const);
  if (!isUuid(id) || !status) return;
  await db().from("reviews").update({ status }).eq("id", id);
  await audit(admin.userId, "update_review", "review", id, { status });
  refresh();
}

export async function adminCategoryAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const admin = await requireAdmin(lang);
  const nameEn = str(f, "nameEn");
  const nameAr = str(f, "nameAr");
  if (!nameEn || !nameAr) return { error: "missingFields" };
  const parent = str(f, "parent");
  const parentId = isUuid(parent) ? parent : null;
  let last = db().from("categories").select("sort_order").order("sort_order", { ascending: false }).limit(1);
  last = parentId ? last.eq("parent_id", parentId) : last.eq("level", 1);
  const { data: lastRow } = await last.maybeSingle();
  const { error } = await db().from("categories").insert({ slug: slugify(nameEn) || `cat-${suffix()}`, name_en: nameEn, name_ar: nameAr, parent_id: parentId, level: parentId ? 2 : 1, sort_order: (lastRow?.sort_order ?? 0) + 1, is_active: true });
  if (error) return { error: error.message };
  await audit(admin.userId, "add_category", "category", null, { nameEn });
  refresh();
  return { ok: tr(lang, "Category added.", "تمت إضافة الفئة.") };
}

