// Own simple stroke icons (24x24), decorative: the text next to them carries the meaning.
const P: Record<string, string> = {
  today: "M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  timeline: "M6 4v16M6 7h12M6 12h8M6 17h10",
  insights: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M12 5v14M5 12h14",
  symptom: "M3 12h4l2-6 4 12 2-6h6",
  med: "M8 3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 12h14",
  export: "M12 3v12m0 0l-4-4m4 4l4-4M4 21h16",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  collapse: "M15 5l-7 7 7 7",
  expand: "M9 5l7 7-7 7",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
};
export function Icon({ name }: { name: keyof typeof P | string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name]} />
    </svg>
  );
}
