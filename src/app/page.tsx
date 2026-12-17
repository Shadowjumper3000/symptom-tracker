import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { logout } from "./actions";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <>
      <h1>Symptom Tracker</h1>
      <p>Signed in as {user.email}.</p>
      <form action={logout}><button className="link" type="submit">Log out</button></form>
    </>
  );
}
