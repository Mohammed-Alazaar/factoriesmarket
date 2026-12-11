import type { ReactNode } from "react";

export default function Box({ title, more, children, as = "h2", style }: { title: ReactNode; more?: ReactNode; children: ReactNode; as?: "h1" | "h2"; style?: React.CSSProperties }) {
  const H = as;
  return (
    <section className="box" style={style}>
      <div className="box-head">
        <H>{title}</H>
        {more}
      </div>
      {children}
    </section>
  );
}
