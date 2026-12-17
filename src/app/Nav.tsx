import Link from "next/link";
import { Icon } from "./Icons";
import { NavToggle } from "./NavToggle";

const TABS = [["/", "Today", "today"], ["/timeline", "Timeline", "timeline"], ["/insights", "Insights", "insights"], ["/more", "More", "more"]] as const;

// The phone puts the add button between the 2nd and 3rd tab; the desktop side bar puts it on top.
export function Nav({ email: _email }: { email?: string }) {
  return (
    <nav aria-label="Main">
      <Link className="fab" href="/entry/new" aria-label="New entry"><Icon name="plus" /><span className="fab-text">New entry</span></Link>
      {TABS.map(([href, label, icon]) => (
        <Link key={href} className="tab" href={href}><Icon name={icon} /><span className="tab-text">{label}</span></Link>
      ))}
      <NavToggle />
    </nav>
  );
}
