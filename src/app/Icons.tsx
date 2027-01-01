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
  mood: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01",
  factor: "M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  measure: "M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z",
  food: "M7 3v8a2 2 0 0 0 2 2v8M11 3v8M5 3v8M17 21V3c-2 2-3 5-3 8h3",
  water: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  journal: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
};
export function Icon({ name }: { name: keyof typeof P | string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name]} />
    </svg>
  );
}
/** Mood face 1 (very low) to 5 (very good); the button around it carries the label. */
export function Face({ mood }: { mood: number }) {
  const bend = (mood - 3) * 2.4; // mouth: positive smiles, negative frowns
  return (
    <svg className="icon" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d={`M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 15q4 ${bend} 8 0M9 9.5h.01M15 9.5h.01`} />
    </svg>
  );
}
