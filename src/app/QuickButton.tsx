"use client";
import { useFormStatus } from "react-dom";

/** Submit button that ignores further taps while its form is being saved. */
export function QuickButton({ children, label }: { children: React.ReactNode; label?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className="quick" disabled={pending} aria-label={label}>{children}</button>;
}
