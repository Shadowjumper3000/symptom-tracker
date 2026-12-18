import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { logout } from "../actions";
import { Icon } from "../Icons";
import { Nav } from "../Nav";

const LINKS = [
  ["/meds", "Medications", "med"], ["/symptoms", "Symptoms", "list"], ["/insights#export", "Export and report", "export"], ["/reminders", "Reminders", "list"], ["/account", "Account, data and delete", "account"],
] as const;

export default async function More() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <>
      <Nav />
      <h1 className="accent">More</h1>
      <ul className="items more-list">
        {LINKS.map(([href, label, icon]) => (
          <li key={href}><a href={href}><Icon name={icon} />{label}</a></li>
        ))}
      </ul>
      <form action={logout}><button className="secondary" type="submit" title={user.email}>Log out</button></form>
    </>
  );
}
