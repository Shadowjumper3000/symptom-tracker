import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { lastLogged } from "@/lib/data";
import { currentUser } from "@/lib/session";
import { Icon } from "./Icons";
import { MOODS } from "@/lib/mood";
import { Nav } from "./Nav";

const ago = (d: Date) => {
  const h = Math.floor((Date.now() - +d) / 36e5);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

export default async function Today() {
  const user = await currentUser();
  if (!user) redirect("/login");
  const { entry, med, factor, mood } = await lastLogged(await getDb(), user.id);
  const tiles = [
    { href: "/entry/new", icon: "symptom", tone: "t-orange", title: "Symptoms", sub: entry ? `${entry.name} · ${ago(entry.at)}` : "How do you feel?" },
    { href: "/meds", icon: "med", tone: "t-violet", title: "Medications", sub: med ? `${med.name} · ${ago(med.at)}` : "Nothing logged yet" },
    { href: "/mood/new", icon: "mood", tone: "t-yellow", title: "Mood", sub: mood ? `${MOODS[mood.mood - 1]} · ${ago(mood.at)}` : "How is your mood?" },
    { href: "/factors", icon: "factor", tone: "t-blue", title: "Factors", sub: factor ? `${factor.name} · ${ago(factor.at)}` : "Meals, weather, sleep" },
  ];
  return (
    <>
      <Nav />
      <h1 className="accent">Check-In</h1>
      <ul className="tiles">
        {tiles.map((t) => (
          <li key={t.href} className={`tile ${t.tone}`}>
            <a className="tile-link" href={t.href}>
              <span className="tile-icon"><Icon name={t.icon} /></span>
              <strong>{t.title}</strong>
              <span className="hint">{t.sub}</span>
            </a>
            <a className="tile-add" href={t.href} aria-label={`Add ${t.title.toLowerCase()}`}><Icon name="plus" /></a>
          </li>
        ))}
      </ul>
    </>
  );
}
