"use client";
import type { ReactNode } from "react";

/** Submit button that asks "are you sure?" before its form is sent. */
export default function ConfirmButton({ message, children, className = "linkbtn danger" }: { message: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
