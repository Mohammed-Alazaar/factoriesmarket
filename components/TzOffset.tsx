"use client";
import { useEffect, useState } from "react";

/** Sends the browser's time-zone offset with a form, so a typed local time is stored correctly. */
export default function TzOffset() {
  const [v, setV] = useState("0");
  useEffect(() => setV(String(new Date().getTimezoneOffset())), []);
  return <input type="hidden" name="tz_offset" value={v} />;
}
