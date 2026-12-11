"use client";
import { useState, type ReactNode } from "react";

/** A form that does not send anything yet (v1 preview). Shows a thank-you note on submit. */
export default function PreviewForm({ children, done, className = "form" }: { children: ReactNode; done: string; className?: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <p className="ok" role="status">{done}</p>;
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
    >
      {children}
    </form>
  );
}
