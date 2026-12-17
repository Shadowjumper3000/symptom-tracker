import Link from "next/link";
import { logout } from "./actions";

export function Nav({ email }: { email: string }) {
  return (
    <nav aria-label="Main">
      <Link href="/">Timeline</Link>
      <a href="/meds">Medications</a>
      <a href="/symptoms">Symptoms</a>
      <Link href="/insights">Insights</Link>
      <form action={logout}><button className="link" type="submit" title={email}>Log out</button></form>
    </nav>
  );
}
