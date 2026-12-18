"use client";
import { useActionState } from "react";
import type { KeyState } from "./data-actions";

export function ApiKeyForm({ action }: { action: (s: KeyState, f: FormData) => Promise<KeyState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="card">
      <label htmlFor="key-name">Key name</label>
      <input id="key-name" name="name" maxLength={60} required placeholder="Phone shortcut" />
      {state?.key && <p role="status">Copy this key now, it is shown only once: <code>{state.key}</code></p>}
      <p className="error" role="alert">{state?.error}</p>
      <button type="submit" disabled={pending}>Create key</button>
    </form>
  );
}
