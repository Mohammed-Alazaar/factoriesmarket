import Link from "next/link";
import { t, type ProductVM } from "@/lib/db";
import { href, type Dict, type Lang } from "@/lib/i18n";
import { CrateMark } from "./Logo";

export function ProductThumb({ src, alt = "" }: { src?: string | null; alt?: string }) {
  if (src) return <img src={src} alt={alt} className="thumbimg" loading="lazy" />;
  return (
    <div className="thumb" aria-hidden="true">
      <span style={{ opacity: 0.25 }}>
        <CrateMark size={56} />
      </span>
    </div>
  );
}

export function SampleTag({ show, d }: { show: boolean; d: Dict }) {
  return show ? <span className="tag">{d.sampleTag}</span> : null;
}

export default function ProductCard({ p, lang, d }: { p: ProductVM; lang: Lang; d: Dict }) {
  return (
    <Link href={href(lang, `/products/${p.id}`)} className="card">
      <ProductThumb src={p.image} />
      <span className="name">{t(p.name, lang)}</span>
      {t(p.price, lang) && <strong style={{ color: "#222" }}>{t(p.price, lang)}</strong>}
      {t(p.moq, lang) && (
        <span className="muted">
          {d.moq}: {t(p.moq, lang)}
        </span>
      )}
      {p.supplier && (
        <span className="muted">
          {p.supplier.verified && <span className="verified" style={{ marginInlineEnd: 4 }}>✓</span>}
          {t(p.supplier.name, lang)} · {t(p.supplier.country, lang)}
        </span>
      )}
    </Link>
  );
}
