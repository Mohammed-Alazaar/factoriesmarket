"use client";
import { usePathname } from "next/navigation";

export default function LangSwitch({ lang, label }: { lang: "en" | "ar"; label: string }) {
  const path = usePathname() || "/";
  let target: string;
  if (lang === "ar") {
    target = path.replace(/^\/ar(?=\/|$)/, "") || "/";
  } else {
    target = path === "/" ? "/ar" : `/ar${path}`;
  }
  return (
    <a href={target} lang={lang === "en" ? "ar" : "en"}>
      {label}
    </a>
  );
}
