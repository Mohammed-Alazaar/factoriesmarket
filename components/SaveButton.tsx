import { toggleSaveAction } from "@/app/dash-actions";
import { getAccount } from "@/lib/account";
import { tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

/** Save / unsave a product, company or buying request. */
export default async function SaveButton({ lang, type, id, back }: { lang: Lang; type: "product" | "company" | "rfq"; id: string; back: string }) {
  const acc = await getAccount();
  let saved = false;
  if (acc) {
    const { data } = await db().from("saved_items").select("item_id").eq("user_id", acc.userId).eq("item_type", type).eq("item_id", id).maybeSingle();
    saved = Boolean(data);
  }
  return (
    <form action={toggleSaveAction} className="inline">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="saved" value={saved ? "1" : "0"} />
      <PendingButton className="btn btn-outline" type="submit">{saved ? `★ ${tr(lang, "Saved", "محفوظ")}` : `☆ ${tr(lang, "Save", "حفظ")}`}</PendingButton>
    </form>
  );
}
