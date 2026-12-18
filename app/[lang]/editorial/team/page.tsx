import { removeStaff, saveStaff } from "@/app/article-actions";
import Box from "@/components/Box";
import EditorialNotice from "@/components/EditorialNotice";
import { requireStaff } from "@/lib/articles/server";
import { tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Writers & reviewers" };

export default async function TeamPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  await requireStaff(lang, "admin");
  const { data } = await db().from("article_staff").select("user_id,role,created_at,profile:profiles(full_name)").order("created_at");
  return (
    <>
      <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />
      <Box as="h1" title={tr(lang, "Writers & reviewers", "الكتّاب والمراجعون")}>
        <p className="muted box-body" style={{ margin: 0 }}>
          {tr(lang, "Admins can do everything. Writers create and edit drafts and send them for review. Reviewers also approve, schedule and publish.", "المدير يستطيع كل شيء. الكاتب ينشئ المسودات ويعدلها ويرسلها للمراجعة. المراجع يعتمد ويجدول وينشر أيضاً.")}
        </p>
        {(data ?? []).length > 0 && (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Name", "الاسم")}</th><th>{tr(lang, "Role", "الدور")}</th><th /></tr></thead>
              <tbody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data ?? []).map((s: any) => (
                  <tr key={s.user_id}>
                    <td>{s.profile?.full_name ?? s.user_id}</td>
                    <td>{s.role === "reviewer" ? tr(lang, "Reviewer", "مراجع") : tr(lang, "Writer", "كاتب")}</td>
                    <td>
                      <form action={removeStaff}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="user_id" value={s.user_id} />
                        <PendingButton className="linkbtn danger">{tr(lang, "Remove", "إزالة")}</PendingButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form action={saveStaff} className="inline-form box-body">
          <input type="hidden" name="lang" value={lang} />
          <label className="inline-form">{tr(lang, "Account email", "البريد الإلكتروني للحساب")}<input name="email" type="email" required /></label>
          <select name="role" defaultValue="writer"><option value="writer">{tr(lang, "Writer", "كاتب")}</option><option value="reviewer">{tr(lang, "Reviewer", "مراجع")}</option></select>
          <PendingButton className="btn-sm">{tr(lang, "Add / change role", "إضافة / تغيير الدور")}</PendingButton>
        </form>
      </Box>
    </>
  );
}
