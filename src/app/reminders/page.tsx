import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, reminders } from "@/db";
import { pushConfigured } from "@/lib/reminders";
import { currentUser } from "@/lib/session";
import { removeReminder, saveReminder, toggleReminderAction } from "../reminder-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";
import { PushToggle } from "./PushToggle";

export default async function Reminders() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const on = pushConfigured();
  const list = on ? await (await getDb()).select().from(reminders).where(eq(reminders.userId, user.id)).orderBy(asc(reminders.timeOfDay)) : [];
  return (
    <>
      <Nav email={user.email} />
      <h1 className="accent">Reminders</h1>
      {!on ? (
        <p className="card">Notifications are not set up on this server. The administrator must set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.</p>
      ) : (
        <>
          <section className="card">
            <h2>Notifications</h2>
            <p>Times are Europe/Berlin. Enabling notifications on a device adds a daily reminder at 08:00. On iPhone and iPad, notifications only work after you add this app to the Home Screen (Share, Add to Home Screen, iOS 16.4 or later) and open it from there.</p>
            <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY!} />
          </section>
          <Form action={saveReminder} submit="Add reminder">
            <h2>Custom reminder</h2>
            <label htmlFor="timeOfDay">Time</label>
            <input id="timeOfDay" name="timeOfDay" type="time" required />
            <label htmlFor="label">Text (optional)</label>
            <input id="label" name="label" maxLength={120} />
            <label className="chip-check"><input type="checkbox" name="repeatDaily" defaultChecked /><span>Repeat daily</span></label>
          </Form>
          {list.length > 0 && (
            <section className="card">
              <h2>Your reminders</h2>
              <ul className="items">
                {list.map((r) => (
                  <li key={r.id} className="row">
                    <span>{r.timeOfDay} {r.label ?? (r.isDefault ? "Daily check-in" : "")} {!r.repeatDaily && "(once)"} {!r.enabled && "(off)"}</span>
                    <form action={toggleReminderAction.bind(null, r.id)}><button className="secondary" type="submit">{r.enabled ? "Turn off" : "Turn on"}</button></form>
                    <form action={removeReminder.bind(null, r.id)}><button className="danger" type="submit" aria-label={`Remove reminder at ${r.timeOfDay}`}>Remove</button></form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
