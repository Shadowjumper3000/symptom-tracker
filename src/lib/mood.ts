/** Labels for the 5-step mood scale; index + 1 is the stored value. */
export const MOODS = ["Very low", "Low", "Okay", "Good", "Very good"] as const;

/** Fixed units for the built-in measurement kinds (custom takes its own). */
export const MEASURE_UNITS = { temperature: "°C", pulse: "bpm", blood_pressure: "mmHg", weight: "kg" } as const;
export const MEASURE_LABELS = { temperature: "Temperature", pulse: "Resting pulse", blood_pressure: "Blood pressure", weight: "Weight", custom: "Custom" } as const;
/** shortcut: one 16:8 fasting target for everyone, add a per-user column when someone needs another */
export const FAST_HOURS = 16;
/** One can, per the German label: 30 mg caffeine per 100 ml. */
export const WHITE_MONSTER = { kind: "drink", name: "White Monster", amountMl: 500, caffeineMg: 150 } as const;
export const INTAKE_QUICK = { meal: ["Breakfast", "Lunch", "Dinner", "Snack"], drink: ["Coffee", "Tea", "Juice", "Alcohol"] } as const;
