"use client";
import { useActionState } from "react";
import type { FormState } from "./actions";

export function Form({ action, submit, children }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; children: React.ReactNode }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="card">
      {children}
      <p className="error" role="alert">{state?.error}</p>
      <button type="submit" disabled={pending}>{submit}</button>
    </form>
  );
}
