import Link from "next/link";
import Box from "@/components/Box";
import { getDict, href, type Lang } from "@/lib/i18n";

/** Address for privacy and legal requests. Set NEXT_PUBLIC_CONTACT_EMAIL in Vercel. */
export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";

export function LegalPage({ lang, title, updated, sections }: { lang: Lang; title: string; updated: string; sections: [string, string[]][] }) {
  const d = getDict(lang);
  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {title}
      </div>
      <Box as="h1" title={title}>
        <div className="box-body prose">
          <p className="muted">{updated}</p>
          {sections.map(([h, ps]) => (
            <section key={h}>
              <h2 style={{ fontSize: 16, margin: "18px 0 6px" }}>{h}</h2>
              {ps.map((p, i) => <p key={i}>{p}</p>)}
            </section>
          ))}
        </div>
      </Box>
    </>
  );
}
