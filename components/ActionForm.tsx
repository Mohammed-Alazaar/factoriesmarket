"use client";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions";
import { capture } from "./Analytics";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function Submit({ label, busy, className = "btn btn-navy" }: { label: string; busy: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? busy : label}
    </button>
  );
}

/** Form bound to a server action. `messages` maps result codes to text in the page language. */
export default function ActionForm({
  action,
  children,
  messages,
  lang,
  className = "form",
  hideOnSuccess = false,
  trackEvent,
}: {
  action: Action;
  children: ReactNode;
  messages: Record<string, string>;
  lang: string;
  className?: string;
  hideOnSuccess?: boolean;
  trackEvent?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ok = state?.ok ? messages[state.ok] ?? state.ok : null;
  const err = state?.error ? messages[state.error] ?? `${messages.genericError ?? "Error"}: ${state.error}` : null;
  if (ok && hideOnSuccess) return <p className="ok" role="status">{ok}</p>;
  return (
    <form
      action={formAction}
      className={className}
      key={ok ?? "form"}
      onSubmit={(e) => {
        if (trackEvent) capture(trackEvent, { role_selected: new FormData(e.currentTarget).get("type"), method: "email", locale: lang });
      }}
    >
      <input type="hidden" name="lang" value={lang} />
      {err && <p className="err" role="alert">{err}</p>}
      {ok && <p className="ok" role="status">{ok}</p>}
      {children}
    </form>
  );
}
