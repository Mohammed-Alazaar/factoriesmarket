"use client";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { capture } from "./Analytics";

/** Sends one event when the page is shown (if analytics was accepted). */
export function TrackView({ event, props }: { event: string; props: Record<string, unknown> }) {
  const key = JSON.stringify(props);
  useEffect(() => {
    capture(event, props);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, key]);
  return null;
}

/** A link that sends an event when clicked. */
export function TrackLink({ href, event, props, className, children, style }: { href: string; event: string; props: Record<string, unknown>; className?: string; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <Link href={href} className={className} style={style} onClick={() => capture(event, props)}>
      {children}
    </Link>
  );
}
