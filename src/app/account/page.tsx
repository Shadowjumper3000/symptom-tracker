import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getDb } from "@/db";
import { listApiKeys } from "@/lib/waterauth";
import { createKey, deleteMyAccount, revokeKey } from "../data-actions";
import { ApiKeyForm } from "../ApiKeyForm";
import { Form } from "../Form";
import { Nav } from "../Nav";

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const keys = await listApiKeys(await getDb(), user.id);
  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "never");
  return (
    <>
      <Nav email={user.email} />
      <h1>Account</h1>
      <p>Signed in as {user.email}.</p>
      <h2>Export all my data</h2>
      <p><a href="/api/export/json">Download JSON</a></p>
      <h2>API keys</h2>
      <p>Keys let scripts and phone shortcuts log water and drinks (see the README). A revoked key stops working at once.</p>
      <ul>
        {keys.map((k) => (
          <li key={k.id}>
            {k.name}: created {day(k.createdAt)}, last used {day(k.lastUsedAt)}
            {k.revokedAt ? " (revoked)" : <form action={revokeKey.bind(null, k.id)} style={{ display: "inline" }}> <button type="submit">Revoke</button></form>}
          </li>
        ))}
      </ul>
      <ApiKeyForm action={createKey} />
      <h2>Delete my account</h2>
      <p>Permanently deletes your account and all your symptoms, entries, medications and logs. There is no undo. Export first.</p>
      <Form action={deleteMyAccount} submit="Delete everything">
        <label htmlFor="password">Confirm with your password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" maxLength={128} required />
      </Form>
    </>
  );
}
