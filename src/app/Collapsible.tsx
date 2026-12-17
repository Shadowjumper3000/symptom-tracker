/** Native disclosure: keyboard accessible, closed content is not focusable or visible but stays in the form. */
export function Collapsible({ summary, open, children }: { summary: string; open?: boolean; children: React.ReactNode }) {
  return <details className="more" open={open}><summary>{summary}</summary><div className="more-body">{children}</div></details>;
}
