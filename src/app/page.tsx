import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { fasting, intakeBetween, lastLogged, moodLogsBetween } from "@/lib/data";
import { dayRange, timeOf, today } from "@/lib/day";
import { CAFFEINE_LIMIT_MG, WATER_GOAL_ML, badges, goalDays, progress, type Goal } from "@/lib/goals";
import { currentUser } from "@/lib/session";
import { Collapsible } from "./Collapsible";
import { FastTimer } from "./FastTimer";
import { Face, Icon } from "./Icons";
import { FAST_HOURS, MEASURE_LABELS, MOODS, WHITE_MONSTER } from "@/lib/mood";
import { Nav } from "./Nav";
import { getOrder, orderTiles } from "@/lib/checkin";
import { moveTile, resetOrder } from "./checkin-actions";
import { QuickButton } from "./QuickButton";
import { quickMeal, quickMonster, quickMood, quickWater } from "./quick-actions";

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
    { id: "symptoms", href: "/entry/new", icon: "symptom", title: "Symptoms", sub: entry ? `${entry.name} · ${ago(entry.at)}` : "How do you feel?" },
    { id: "meds", href: "/meds", icon: "med", title: "Medications", sub: med ? `${med.name} · ${ago(med.at)}` : "Nothing logged yet" },
    { id: "mood", href: "/mood/new", icon: "mood", title: "Mood", sub: mood ? `${MOODS[mood.mood - 1]} · ${ago(mood.at)}` : "How is your mood?" },
    { id: "factors", href: "/factors", icon: "factor", title: "Factors", sub: factor ? `${factor.name} · ${ago(factor.at)}` : "Meals, weather, sleep" },
    { id: "weight", href: "/weight/new", icon: "measure", title: "Weight", sub: weight ? `${weight.value} kg · ${ago(weight.at)}` : "Log your weight" },
    { id: "measurements", href: "/measurements/new", icon: "measure", title: "Measurements", sub: measure ? `${measure.label ?? MEASURE_LABELS[measure.kind]} · ${ago(measure.at)}` : "Temperature, pulse, pressure" },
    { id: "nutrition", href: "/nutrition/new", icon: "food", title: "Nutrition", sub: intake ? `${intake.name} · ${ago(intake.at)}` : "Meals and drinks" },
    { id: "water", href: "/water/new", icon: "water", title: "Water", sub: water ? `${water.amountMl ? `${water.amountMl} ml · ` : ""}${ago(water.at)}` : "How much did you drink?" },
    { id: "journal", href: "/journal/new", icon: "journal", title: "Journal", sub: journal ? `Written ${ago(journal.at)}` : "Write a note" },
  ];
  const tiles = orderTiles(all, await getOrder(db, user.id));
  const day = today();
  const [days, moods, intakes, fast] = await Promise.all([goalDays(db, user.id), moodLogsBetween(db, user.id, ...dayRange(day)), intakeBetween(db, user.id, ...dayRange(day)), fasting(db, user.id)]);
  const p = progress(days, day), got = days.get(day) ?? new Set<Goal>();
  const ml = intakes.reduce((n, r) => n + (r.kind === "water" ? r.amountMl ?? 0 : 0), 0);
  const caffeine = intakes.reduce((n, r) => n + (r.caffeineMg ?? 0), 0);
  const cans = intakes.filter((r) => r.name === WHITE_MONSTER.name).length;
  const litres = (n: number) => (n / 1000).toLocaleString("en-GB", { maximumFractionDigits: 2 });
  const earned = badges(p);
  const ate = <form action={quickMeal}><QuickButton label="Log a meal now and restart the fasting timer">Ate now</QuickButton></form>;
  return (
    <>
      <Nav />
      <h1>Today</h1>
      <section className="level" aria-label="Progress">
        <p><strong>Level {p.level}</strong><span>{p.streak ? `${p.streak}-day streak` : "Two goals a day start a streak"}</span></p>
        <progress max={p.levelSize} value={p.inLevel} aria-label={`Level ${p.level} progress`} />
        <p className="hint"><span>{p.inLevel} of {p.levelSize} points</span><span>Best streak: {p.best}</span></p>
        <ol className="week">
          {p.week.map((d) => <li key={d.day} className={`w${d.done}${d.day === day ? " today" : ""}`}><span aria-hidden="true">{new Date(`${d.day}T12:00`).toLocaleDateString("en-GB", { weekday: "narrow" })}</span><span className="sr">{d.day}: {d.done} of 4 goals</span></li>)}
        </ol>
      </section>

      <h2>{got.size === 4 ? "All four goals done" : `Goals: ${got.size} of 4`}</h2>
      <ul className="goals">
        <li className={got.has("mood") ? "done" : ""}>
          <div><strong>Mood</strong><span className="hint">{moods[0] ? MOODS[moods[0].mood - 1] : "How is it right now?"}</span></div>
          {moods[0] ? <a href="/mood/new">Log again</a> : (
            <div className="quick-set">{MOODS.map((m, i) => <form key={m} action={quickMood.bind(null, i + 1)}><QuickButton label={m}><Face mood={i + 1} /></QuickButton></form>)}</div>
          )}
        </li>
        <li className={got.has("water") ? "done" : ""}>
          <div><strong>Water</strong><span className="hint">{litres(ml)} of {litres(WATER_GOAL_ML)} L</span></div>
          <div className="quick-set">{[250, 750].map((n) => <form key={n} action={quickWater.bind(null, n)}><QuickButton label={`Add ${n} ml water`}>+{n}</QuickButton></form>)}</div>
          <progress max={WATER_GOAL_ML} value={Math.min(ml, WATER_GOAL_ML)} aria-label="Water today" />
        </li>
        <li className={got.has("food") ? "done" : ""}>
          <div><strong>Meal</strong><span className="hint">{intakes.find((r) => r.kind === "meal")?.name ?? "Log at least one"}</span></div>
          <a href="/nutrition/new">Log meal</a>
        </li>
        <li className={got.has("body") ? "done" : ""}>
          <div><strong>Body check</strong><span className="hint">Weight, factor or symptom</span></div>
          <a href="/weight/new">Log weight</a>
        </li>
      </ul>

      <h2>Fasting</h2>
      <ul className="goals plain">
        <li>
          {fast ? <FastTimer since={+fast.since} now={Date.now()} ends={timeOf(new Date(+fast.since + FAST_HOURS * 36e5))} lastMs={fast.lastMs}>{ate}</FastTimer>
            : <><div><strong>No meal logged yet</strong><span className="hint">The timer starts with your last meal</span></div>{ate}</>}
        </li>
      </ul>

      <h2>Caffeine</h2>
      <ul className="goals plain">
        <li className={caffeine > CAFFEINE_LIMIT_MG ? "over" : ""}>
          <div><strong>White Monster</strong><span className="hint">{cans === 1 ? "1 can" : `${cans} cans`} · {caffeine} of max {CAFFEINE_LIMIT_MG} mg</span></div>
          <form action={quickMonster}><QuickButton label="Log a White Monster">+1 can</QuickButton></form>
          <progress max={CAFFEINE_LIMIT_MG} value={Math.min(caffeine, CAFFEINE_LIMIT_MG)} aria-label="Caffeine today" />
        </li>
      </ul>

      <div className="head-row"><h2>Log something</h2>{edit ? <Link href="/">Done</Link> : <Link href="/?edit=1">Edit order</Link>}</div>
      {edit && (
        <form action={resetOrder}><button type="submit" className="secondary">Reset to default</button></form>
      )}
      <ul className="tiles">
        {tiles.map((t, i) => (
          <li key={t.id} className="tile">
            {edit ? (
              <div className="tile-link">
                <Icon name={t.icon} /><strong>{t.title}</strong>
                <span className="tile-move">
                  <form action={moveTile.bind(null, t.id, "up")}><button type="submit" className="secondary" disabled={i === 0} aria-label={`Move ${t.title} earlier`}>↑</button></form>
                  <form action={moveTile.bind(null, t.id, "down")}><button type="submit" className="secondary" disabled={i === tiles.length - 1} aria-label={`Move ${t.title} later`}>↓</button></form>
                </span>
              </div>
            ) : (
              <a className="tile-link" href={t.href}><Icon name={t.icon} /><span><strong>{t.title}</strong><span className="hint">{t.sub}</span></span></a>
            )}
          </li>
        ))}
      </ul>

      <Collapsible summary={`Badges: ${earned.filter((b) => b.done).length} of ${earned.length}`}>
        <ul className="badges">{earned.map((b) => <li key={b.name} className={b.done ? "done" : ""}><strong>{b.name}</strong><span className="hint">{b.done ? "Earned" : b.how}</span></li>)}</ul>
      </Collapsible>
    </>
  );
}
