import Link from "next/link";
import { getSupplier, t, type Product } from "@/lib/data";
import { href, type Dict, type Lang } from "@/lib/i18n";
import { CrateMark } from "./Logo";

export function ProductThumb() {
  return (
    <div className="thumb" aria-hidden="true">
      <span style={{ opacity: 0.25 }}>
        <CrateMark size={56} />
      </span>
    </div>
  );
}

export default function ProductCard({ p, lang, d }: { p: Product; lang: Lang; d: Dict }) {
  const s = getSupplier(p.supplierId);
  return (
    <Link href={href(lang, `/products/${p.id}`)} className="card">
      <ProductThumb />
      <span className="name">{t(p.name, lang)}</span>
      <span className="muted">
        {d.moq}: {t(p.moq, lang)}
      </span>
      {s && <span className="muted">{t(s.country, lang)}</span>}
    </Link>
  );
}
