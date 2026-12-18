import { adminUserAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { fmtDate } from "@/lib/dashdata";
import { tr, type Lang } from "@/lib/i18n";
import { db, requireAdmin } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Users" };

export default async function AdminUsers({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ page?: string }> }) {
  const lang = (await params).lang as Lang;
  const me = await requireAdmin(lang);
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const sb = db();
  const { data: authList } = await sb.auth.admin.listUsers({ page, perPage: 100 });
  const users = authList?.users ?? [];
  const ids = users.map((u) => u.id);
  const [{ data: profiles }, { data: members }] = await Promise.all([
    ids.length ? sb.from("profiles").select("id,full_name,role,is_admin,country_code,phone").in("id", ids) : Promise.resolve({ data: [] }),
    ids.length ? sb.from("company_members").select("user_id,company:companies(trade_name_en,legal_name,kind)").in("user_id", ids) : Promise.resolve({ data: [] }),
  ]);
  const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const comp = new Map((members ?? []).map((m: any) => [m.user_id, m.company]));
  return (
    <Box as="h1" title={`${tr(lang, "Users", "المستخدمون")} (${users.length})`}>
      <div className="tablewrap">
        <table>
          <thead><tr><th>{tr(lang, "Name", "الاسم")}</th><th>{tr(lang, "Email", "البريد")}</th><th>{tr(lang, "Company", "الشركة")}</th><th>{tr(lang, "Joined / last sign-in", "الانضمام / آخر دخول")}</th><th>{tr(lang, "Admin", "مدير")}</th></tr></thead>
          <tbody>
            {users.map((u) => {
              const p = prof.get(u.id);
              const c = comp.get(u.id);
              return (
                <tr key={u.id}>
                  <td>{p?.full_name ?? "—"}<div className="muted">{p?.role}{p?.country_code ? ` · ${p.country_code}` : ""}</div></td>
                  <td dir="ltr">{u.email}{!u.email_confirmed_at && <div className="muted">{tr(lang, "not confirmed", "غير مؤكد")}</div>}</td>
                  <td>{c ? `${c.trade_name_en || c.legal_name} (${c.kind})` : "—"}</td>
                  <td className="nowrap muted">{fmtDate(u.created_at, lang)}<br />{fmtDate(u.last_sign_in_at, lang)}</td>
                  <td>
                    {u.id === me.userId ? (
                      <span className="muted">{tr(lang, "You", "أنت")}</span>
                    ) : (
                      <form action={adminUserAction}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="admin" value={p?.is_admin ? "0" : "1"} />
                        <PendingButton className="btn-sm">{p?.is_admin ? tr(lang, "Remove admin", "إزالة صلاحية المدير") : tr(lang, "Make admin", "تعيين كمدير")}</PendingButton>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="box-body inline-form">
        {page > 1 && <a className="btn-sm" href={`?page=${page - 1}`}>‹</a>}
        {users.length === 100 && <a className="btn-sm" href={`?page=${page + 1}`}>›</a>}
      </div>
    </Box>
  );
}
