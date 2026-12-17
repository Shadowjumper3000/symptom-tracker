import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { deleteMyAccount } from "../data-actions";
import { Form } from "../Form";
import { Nav } from "../Nav";

export default async function Account() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <>
      <Nav email={user.email} />
      <h1>Account</h1>
      <p>Signed in as {user.email}.</p>
      <h2>Export all my data</h2>
      <p><a href="/api/export/json">Download JSON</a></p>
      <h2>Delete my account</h2>
      <p>Permanently deletes your account and all your symptoms, entries, medications and logs. There is no undo. Export first.</p>
      <Form action={deleteMyAccount} submit="Delete everything">
        <label htmlFor="password">Confirm with your password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" maxLength={128} required />
      </Form>
    </>
  );
}
