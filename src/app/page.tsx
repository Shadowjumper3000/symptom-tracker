import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { lastLogged } from "@/lib/data";
import { currentUser } from "@/lib/session";
import { Icon } from "./Icons";
import { MEASURE_LABELS, MOODS } from "@/lib/mood";
import { Nav } from "./Nav";
import { getOrder, orderTiles } from "@/lib/checkin";
import { moveTile, resetOrder } from "./checkin-actions";

const ago = (d: Date) => {
  const h = Math.floor((Date.now() - +d) / 36e5);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

export default async function Today({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const edit = (await searchParams).edit === "1";
  const db = await getDb();
  const { entry, med, factor, mood, measure, weight, intake, water, journal } = await lastLogged(db, user.id);
  const all = [
    { id: "symptoms", href: "/entry/new", icon: "symptom", tone: "t-orange", title: "Symptoms", sub: entry ? `${entry.name} · ${ago(entry.at)}` : "How do you feel?" },
    { id: "meds", href: "/meds", icon: "med", tone: "t-violet", title: "Medications", sub: med ? `${med.name} · ${ago(med.at)}` : "Nothing logged yet" },
    { id: "mood", href: "/mood/new", icon: "mood", tone: "t-yellow", title: "Mood", sub: mood ? `${MOODS[mood.mood - 1]} · ${ago(mood.at)}` : "How is your mood?" },
    { id: "factors", href: "/factors", icon: "factor", tone: "t-blue", title: "Factors", sub: factor ? `${factor.name} · ${ago(factor.at)}` : "Meals, weather, sleep" },
    { id: "weight", href: "/weight/new", icon: "measure", tone: "t-green", title: "Weight", sub: weight ? `${weight.value} kg · ${ago(weight.at)}` : "Log your weight" },
    { id: "measurements", href: "/measurements/new", icon: "measure", tone: "t-pink", title: "Measurements", sub: measure ? `${measure.label ?? MEASURE_LABELS[measure.kind]} · ${ago(measure.at)}` : "Temperature, pulse, pressure" },
    { id: "nutrition", href: "/nutrition/new", icon: "food", tone: "t-green", title: "Nutrition", sub: intake ? `${intake.name} · ${ago(intake.at)}` : "Meals and drinks" },
    { id: "water", href: "/water/new", icon: "water", tone: "t-blue", title: "Water", sub: water ? `${water.amountMl ? `${water.amountMl} ml · ` : ""}${ago(water.at)}` : "How much did you drink?" },
    { id: "journal", href: "/journal/new", icon: "journal", tone: "t-violet", title: "Journal", sub: journal ? `Written ${ago(journal.at)}` : "Write a note" },
  ];
  const tiles = orderTiles(all, await getOrder(db, user.id));
  return (
    <>
      <Nav />
      <h1 className="accent">Check-In</h1>
      <p>
        {edit
          ? <Link href="/">Done</Link>
          : <Link href="/?edit=1">Edit order</Link>}
      </p>
      {edit && (
        <form action={resetOrder}><button type="submit" className="secondary">Reset to default</button></form>
      )}
      <ul className="tiles">
        {tiles.map((t, i) => (
          <li key={t.id} className={`tile ${t.tone}`}>
            {edit ? (
              <div className="tile-link">
                <span className="tile-icon"><Icon name={t.icon} /></span>
                <strong>{t.title}</strong>
                <span className="tile-move">
                  <form action={moveTile.bind(null, t.id, "up")}><button type="submit" disabled={i === 0} aria-label={`Move ${t.title} earlier`}>↑</button></form>
                  <form action={moveTile.bind(null, t.id, "down")}><button type="submit" disabled={i === tiles.length - 1} aria-label={`Move ${t.title} later`}>↓</button></form>
                </span>
              </div>
            ) : (
              <>
                <a className="tile-link" href={t.href}>
                  <span className="tile-icon"><Icon name={t.icon} /></span>
                  <strong>{t.title}</strong>
                  <span className="hint">{t.sub}</span>
                </a>
                <a className="tile-add" href={t.href} aria-label={`Add ${t.title.toLowerCase()}`}><Icon name="plus" /></a>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
