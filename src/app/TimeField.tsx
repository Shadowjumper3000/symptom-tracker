"use client";
import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** ISO string carrying the browser's UTC offset, so the server stores the right instant and the local day stays in the first 10 chars. */
const withOffset = (v: string) => {
  const d = new Date(v), o = -d.getTimezoneOffset(), a = Math.abs(o);
  return `${v}:00${o >= 0 ? "+" : "-"}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
};

/** "When" defaults to now in the browser's timezone; "Change time" reveals the picker. `at` is an ISO instant, `day` a YYYY-MM-DD to default to noon of. */
export function TimeField({ at, day }: { at?: string; day?: string }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const now = new Date();
    setValue(local(at ? new Date(at) : day && day !== local(now).slice(0, 10) ? new Date(`${day}T12:00`) : now));
  }, [at, day]);
  const pretty = value && new Date(value).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="when">
      <input type="hidden" name="occurredAt" value={value ? withOffset(value) : ""} />
      <p className="when-line"><span className="when-label">When:</span> <span data-testid="when-text">{at ? "" : "Now, "}{pretty}</span>{" "}
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>Change time</button></p>
      {open && (
        <>
          <label htmlFor="occurredAtPicker">Date and time</label>
          <input id="occurredAtPicker" type="datetime-local" value={value} onChange={(e) => e.target.value && setValue(e.target.value)} required />
        </>
      )}
    </div>
  );
}
