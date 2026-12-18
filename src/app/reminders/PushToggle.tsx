"use client";
import { useEffect, useState } from "react";

const toBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const send = (method: string, body: unknown) => fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"checking" | "unsupported" | "off" | "on" | "denied">("checking");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
    navigator.serviceWorker.getRegistration().then((reg) => reg?.pushManager.getSubscription()).then((s) => setState(s ? "on" : Notification.permission === "denied" ? "denied" : "off"), () => setState("unsupported"));
  }, []);

  async function enable() {
    setError("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
      const r = await send("POST", sub.toJSON());
      if (!r.ok) { await sub.unsubscribe(); throw new Error((await r.json().catch(() => ({}))).error ?? "Server rejected the subscription"); }
      setState("on");
      location.reload(); // the server just created the default reminder
    } catch (e) { setError(e instanceof Error ? e.message : "Could not enable notifications"); }
  }
  async function disable() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await send("DELETE", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    setState("off");
  }

  if (state === "checking") return null;
  if (state === "unsupported") return <p className="error">This browser cannot receive push notifications. On iPhone and iPad, add the app to the Home Screen first (Share, Add to Home Screen, iOS 16.4 or later), then open it from there.</p>;
  if (state === "denied") return <p className="error">Notifications are blocked for this site. Allow them in the browser or system settings, then reload.</p>;
  return (
    <div>
      <p>Notifications on this device: <strong>{state === "on" ? "on" : "off"}</strong></p>
      <p className="error" role="alert">{error}</p>
      {state === "on" ? <button type="button" className="secondary" onClick={disable}>Turn off on this device</button> : <button type="button" onClick={enable}>Turn on notifications</button>}
    </div>
  );
}
