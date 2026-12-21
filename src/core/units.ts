// Jednotky: model ponoru je vždy v SI – hloubka m, tlak bar, teplota °C, objem l, hmotnost kg.
// Adaptéry převádějí z jednotek výrobce sem; zobrazení převádí odsud (A86 – imperiální jednotky).

/** psi → bar */
export const PSI_BAR = 1 / 14.5038; // stejná hodnota jako dřív – změna by posunula zaokrouhlení tlaků
/** stopa → m */
export const FT_M = 0.3048;
/** libra → kg */
export const LB_KG = 0.45359237;
/** kubická stopa → l */
export const CUFT_L = 28.316846592;

export type UnitSystem = "metric" | "imperial";
export type Qty = "depth" | "pressure" | "temp" | "volume" | "mass";

const UNIT: Record<UnitSystem, Record<Qty, string>> = {
  metric: { depth: "m", pressure: "bar", temp: "°C", volume: "l", mass: "kg" },
  imperial: { depth: "ft", pressure: "psi", temp: "°F", volume: "cuft", mass: "lb" },
};

/** Jednotka veličiny v dané soustavě. */
export const unitOf = (q: Qty, u: UnitSystem = "metric") => UNIT[u][q];

/** Převod hodnoty z modelu (SI) do zobrazované soustavy. */
export function toDisplay(q: Qty, v: number, u: UnitSystem = "metric"): number {
  if (u === "metric") return v;
  switch (q) {
    case "depth": return v / FT_M;
    case "pressure": return v / PSI_BAR;
    case "temp": return v * 9 / 5 + 32;
    case "volume": return v / CUFT_L;
    case "mass": return v / LB_KG;
  }
}

/** Převod zadané hodnoty ze zobrazované soustavy zpět do modelu (SI). */
export function fromDisplay(q: Qty, v: number, u: UnitSystem = "metric"): number {
  if (u === "metric") return v;
  switch (q) {
    case "depth": return v * FT_M;
    case "pressure": return v * PSI_BAR;
    case "temp": return (v - 32) * 5 / 9;
    case "volume": return v * CUFT_L;
    case "mass": return v * LB_KG;
  }
}

/** Zaokrouhlení na počet desetinných míst. */
export const roundTo = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

/** Text hodnoty s jednotkou („42,5 m“); desetinná čárka podle locale. */
export function fmtQty(q: Qty, v: number | null | undefined, digits = 0, u: UnitSystem = "metric", loc = "cs-CZ"): string {
  if (v == null || !Number.isFinite(v)) return "–";
  const n = roundTo(toDisplay(q, v, u), digits);
  return `${n.toLocaleString(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${unitOf(q, u)}`;
}
