export function RangeForm({ from, to, symptom, symptoms, region, regions, action }: { from: string; to: string; symptom?: string; symptoms?: string[]; region?: string; regions?: { id: string; label: string }[]; action: string }) {
  return (
    <form method="get" action={action} className="row card">
      <div><label htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={from} required /></div>
      <div><label htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={to} required /></div>
      {symptoms && (
        <div><label htmlFor="symptom">Symptom</label>
          <select id="symptom" name="symptom" defaultValue={symptom ?? ""}><option value="">All</option>{symptoms.map((s) => <option key={s}>{s}</option>)}</select></div>
      )}
      {regions && (
        <div><label htmlFor="region">Body region</label>
          <select id="region" name="region" defaultValue={region ?? ""}><option value="">All</option>{regions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
      )}
      <button type="submit">Show</button>
    </form>
  );
}
