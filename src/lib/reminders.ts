import { and, eq, lte } from "drizzle-orm";
import webpush from "web-push";
import { z } from "zod";
import { pushSubscriptions, reminders, type Db } from "@/db";
import { TIME_RE, nextFire } from "./schedule";

export const DEFAULT_TEXT = "Time to log how you feel.";
export const DEFAULT_TIME = "08:00";
const GRACE_MS = 30 * 60_000; // a reminder missed by more than this (app was down) is skipped, not sent late
export const pushConfigured = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);

type Res<T> = { ok: true; value: T } | { ok: false; error: string };
const flag = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());
const reminderSchema = z.object({
  timeOfDay: z.string().regex(TIME_RE, "Time must be HH:MM"),
  label: z.string().trim().max(120).transform((s) => s || null).nullish().transform((s) => s ?? null),
  repeatDaily: flag,
});
// Only the real push services: the server POSTs to this URL, so an open allowlist would be an SSRF hole.
const PUSH_HOST = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
export const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).url().refine((u) => { const x = new URL(u); return x.protocol === "https:" && PUSH_HOST.test(x.hostname); }, "Unsupported push service"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function addReminder(db: Db, userId: string, input: unknown, now = new Date()): Promise<Res<string>> {
  const p = reminderSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const [r] = await db.insert(reminders).values({ userId, ...p.data, nextFireAt: nextFire(p.data.timeOfDay, now) }).returning({ id: reminders.id });
  return { ok: true, value: r.id };
}

export const deleteReminder = (db: Db, userId: string, id: string) => db.delete(reminders).where(and(eq(reminders.id, id), eq(reminders.userId, userId)));

export async function toggleReminder(db: Db, userId: string, id: string, now = new Date()) {
  const [r] = await db.select().from(reminders).where(and(eq(reminders.id, id), eq(reminders.userId, userId)));
  if (!r) return;
  await db.update(reminders).set({ enabled: !r.enabled, nextFireAt: nextFire(r.timeOfDay, now) }).where(eq(reminders.id, id)); // re-arm so enabling never fires a stale time
}

/** Stores the device and makes sure the built-in 08:00 reminder exists. */
export async function saveSubscription(db: Db, userId: string, input: unknown, now = new Date()): Promise<Res<null>> {
  const p = subscriptionSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const { endpoint, keys } = p.data;
  await db.insert(pushSubscriptions).values({ userId, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, p256dh: keys.p256dh, auth: keys.auth } });
  const [has] = await db.select({ id: reminders.id }).from(reminders).where(and(eq(reminders.userId, userId), eq(reminders.isDefault, true)));
  if (!has) await db.insert(reminders).values({ userId, timeOfDay: DEFAULT_TIME, isDefault: true, nextFireAt: nextFire(DEFAULT_TIME, now) });
  return { ok: true, value: null };
}

export const removeSubscription = (db: Db, userId: string, endpoint: string) =>
  db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));

export type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<void>;
const sendWebPush: Sender = async (sub, payload) => {
  await webpush.sendNotification(sub, payload, { TTL: 3600, timeout: 10_000, vapidDetails: { subject: process.env.VAPID_SUBJECT!, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! } });
};

/** Fires every due reminder once. The compare-and-swap on nextFireAt makes a second tick or replica skip rows already claimed. Returns the number sent. */
export async function runDue(db: Db, now = new Date(), send: Sender = sendWebPush): Promise<number> {
  const due = await db.select().from(reminders).where(and(eq(reminders.enabled, true), lte(reminders.nextFireAt, now)));
  let sent = 0;
  for (const r of due) {
    const claimed = await db.update(reminders)
      .set(r.repeatDaily ? { nextFireAt: nextFire(r.timeOfDay, now) } : { enabled: false })
      .where(and(eq(reminders.id, r.id), eq(reminders.nextFireAt, r.nextFireAt))).returning({ id: reminders.id });
    if (!claimed.length || +now - +r.nextFireAt > GRACE_MS) continue;
    const payload = JSON.stringify({ title: "Health tracker", body: r.label ?? DEFAULT_TEXT });
    for (const s of await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, r.userId))) {
      try { await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); sent++; }
      catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id)); // subscription is gone for good
        else console.error("push failed", code ?? (e as Error).message); // transient: next reminder retries naturally
      }
    }
  }
  return sent;
}

let started = false;
export function startScheduler(getDb: () => Promise<Db>) {
  if (started || !pushConfigured()) return;
  started = true;
  setInterval(() => { getDb().then((db) => runDue(db)).catch((e) => console.error("reminder tick failed", e)); }, 60_000).unref();
}
