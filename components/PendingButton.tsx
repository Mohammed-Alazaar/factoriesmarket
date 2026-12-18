"use client";
import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";

/**
 * Submit button for server-action forms. While the form is being sent it is disabled and shows a spinner,
 * so people see the click worked and don't press it again.
 */
export default function PendingButton({ className, disabled, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending, data } = useFormStatus();
  // In forms with several buttons (Approve / Reject), only the one that was pressed shows the spinner.
  const pressed = pending && (!rest.name || data?.get(rest.name) === String(rest.value ?? ""));
  return (
    <button {...rest} className={[className, pressed ? "is-pending" : ""].filter(Boolean).join(" ") || undefined} disabled={disabled || pending} aria-busy={pressed || undefined}>
      {children}
    </button>
  );
}
