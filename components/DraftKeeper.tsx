"use client";
import { useEffect } from "react";

/**
 * Keeps what the visitor types in a form in this browser (localStorage), so nothing is lost
 * if they have to sign in, join or finish their profile first. Restored when they come back.
 * Render it inside the <form>; render <ClearDraft> on the page reached after a successful submit.
 */
export default function DraftKeeper({ id }: { id: string }) {
  useEffect(() => {
    const marker = document.querySelector(`[data-draft="${id}"]`);
    const form = marker?.closest("form");
    if (!form) return;
    const key = `draft:${id}`;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null") as Record<string, string> | null;
      if (saved) {
        for (const [name, value] of Object.entries(saved)) {
          const el = form.elements.namedItem(name) as unknown as HTMLInputElement | null;
          if (el && "value" in el && el.type !== "hidden" && value) el.value = value;
        }
      }
    } catch {}
    const save = () => {
      const out: Record<string, string> = {};
      for (const [k, v] of new FormData(form).entries()) if (typeof v === "string" && k !== "lang" && !k.startsWith("$")) out[k] = v;
      try {
        localStorage.setItem(key, JSON.stringify(out));
      } catch {}
    };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
    };
  }, [id]);
  return <span data-draft={id} hidden />;
}

export function ClearDraft({ id }: { id: string }) {
  useEffect(() => {
    try {
      localStorage.removeItem(`draft:${id}`);
    } catch {}
  }, [id]);
  return null;
}
