export function RangeForm({ from, to, symptom, symptoms, action }: { from: string; to: string; symptom?: string; symptoms?: string[]; action: string }) {
  return (
    <form method="get" action={action} className="row card">
      <div><label htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={from} required /></div>
      <div><label htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={to} required /></div>
      {symptoms && (
        <div><label htmlFor="symptom">Symptom</label>
          <select id="symptom" name="symptom" defaultValue={symptom ?? ""}><option value="">All</option>{symptoms.map((s) => <option key={s}>{s}</option>)}</select></div>
      )}
      <button type="submit">Show</button>
    </form>
  );
}
