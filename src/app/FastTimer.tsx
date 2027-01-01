"use client";
import { useEffect, useState } from "react";
import { FAST_HOURS } from "@/lib/mood";

const span = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`; };

/** `now` and `ends` come from the server, so the first render matches and uses its timezone. */
export function FastTimer({ since, now: first, ends, lastMs, children }: { since: number; now: number; ends: string; lastMs: number | null; children: React.ReactNode }) {
  const [now, setNow] = useState(first);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 10_000);
    return () => clearInterval(t);
  }, []);
  const target = FAST_HOURS * 36e5, done = now - since >= target;
  return (
    <>
      <div>
        <strong role="timer">{span(now - since)}</strong>
        <span className="hint">{done ? `${FAST_HOURS} h reached at ${ends}` : `${FAST_HOURS} h at ${ends}`}{lastMs !== null && ` · previous ${span(lastMs)}`}</span>
      </div>
      {children}
      <progress max={target} value={Math.min(Math.max(0, now - since), target)} aria-label={`Fasting, target ${FAST_HOURS} hours`} />
    </>
  );
}
