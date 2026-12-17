"use client";
import { useActionState } from "react";
import type { FormState } from "./actions";

export function AuthForm({ action, submit, newPassword }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; newPassword?: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="card">
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete={newPassword ? "new-password" : "current-password"} minLength={newPassword ? 12 : undefined} maxLength={128} required />
      {newPassword && <p className="hint">At least 12 characters.</p>}
      <p className="error" role="alert">{state?.error}</p>
      <button type="submit" disabled={pending}>{submit}</button>
    </form>
  );
}
