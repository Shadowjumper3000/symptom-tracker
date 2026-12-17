/** 1-10 radio group: native radios (arrow keys, form value) styled as a green-to-red scale. */
export function SeverityScale({ name = "severity", value }: { name?: string; value: number }) {
  return (
    <fieldset className="scale">
      <legend>Severity (1 mild, 10 worst)</legend>
      <div className="scale-row">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <label key={n} className={`sev sev-${n}`}>
            <input type="radio" name={name} value={n} defaultChecked={n === value} required />
            <span>{n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
