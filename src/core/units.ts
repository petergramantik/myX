// Jednotky: model ponoru je vždy v SI – hloubka m, tlak lahví bar, teplota °C, objem plynu l, hmotnost kg.
// Adaptéry převádějí z jednotek výrobce sem; zobrazení převádí odsud (A86 – imperiální jednotky).
// Jen zobrazení a zadávání: uložená data zůstávají v SI. Neměnné jednotky: pO₂ (bar), CO₂ a atmosférický
// tlak (mbar), hustota plynu (g/l), objem lahve (l – u rebreatherů se udává v litrech i v USA).
import { LOC } from "../app/i18n";

/** psi → bar */
export const PSI_BAR = 1 / 14.5038; // stejná hodnota jako dřív – změna by posunula zaokrouhlení tlaků
/** stopa → m */
export const FT_M = 0.3048;
/** libra → kg */
export const LB_KG = 0.45359237;
/** kubická stopa → l */
export const CUFT_L = 28.316846592;
/** míle → km */
export const MI_KM = 1.609344;

export type UnitSystem = "metric" | "imperial";
/** depth hloubka, pressure tlak v lahvi, temp teplota, volume objem plynu, gasRate spotřeba za minutu, mass hmotnost,
 *  vrate vertikální rychlost, elev nadmořská výška, dist vzdálenost, wind rychlost větru (m/s) */
export type Qty = "depth" | "pressure" | "temp" | "volume" | "gasRate" | "mass" | "vrate" | "elev" | "dist" | "wind";

const UNIT: Record<UnitSystem, Record<Qty, string>> = {
  metric: { depth: "m", pressure: "bar", temp: "°C", volume: "l", gasRate: "l/min", mass: "kg", vrate: "m/min", elev: "m", dist: "km", wind: "m/s" },
  imperial: { depth: "ft", pressure: "psi", temp: "°F", volume: "cuft", gasRate: "cuft/min", mass: "lb", vrate: "ft/min", elev: "ft", dist: "mi", wind: "mph" },
};
/** výchozí počet desetinných míst (metrika / imperiální) */
const DIG: Record<Qty, [number, number]> = {
  depth: [1, 0], pressure: [0, 0], temp: [1, 0], volume: [0, 1], gasRate: [1, 2], mass: [1, 0], vrate: [1, 0], elev: [0, 0], dist: [1, 1], wind: [1, 0],
};

const UNITS_K = "myx-units";
let SYS: UnitSystem = (() => {
  try {
    const v = localStorage.getItem(UNITS_K);
    return v === "imperial" ? "imperial" : "metric"; // výchozí metrika – imperiální jen výslovnou volbou v Nastavení
  } catch { return "metric"; }
})();
/** Zobrazovaná soustava (volba v zařízení). */
export const unitSystem = () => SYS;
export const imperial = () => SYS === "imperial";
/** Nastaví soustavu (testy; aplikace po změně v Nastavení znovu načte stránku). */
export function setUnitSystem(u: UnitSystem, save = false) {
  SYS = u;
  if (save) try { localStorage.setItem(UNITS_K, u); } catch { /* bez úložiště */ }
}

/** Jednotka veličiny v dané soustavě. */
export const unitOf = (q: Qty, u: UnitSystem = SYS) => UNIT[u][q];

/** Převod hodnoty z modelu (SI) do zobrazované soustavy. */
export function toDisplay(q: Qty, v: number, u: UnitSystem = SYS): number {
  if (u === "metric") return v;
  switch (q) {
    case "depth": case "vrate": case "elev": return v / FT_M;
    case "pressure": return v / PSI_BAR;
    case "temp": return v * 9 / 5 + 32;
    case "volume": case "gasRate": return v / CUFT_L;
    case "mass": return v / LB_KG;
    case "dist": return v / MI_KM;
    case "wind": return v * 3.6 / MI_KM;
  }
}

/** Převod zadané hodnoty ze zobrazované soustavy zpět do modelu (SI). */
export function fromDisplay(q: Qty, v: number, u: UnitSystem = SYS): number {
  if (u === "metric") return v;
  switch (q) {
    case "depth": case "vrate": case "elev": return v * FT_M;
    case "pressure": return v * PSI_BAR;
    case "temp": return (v - 32) * 5 / 9;
    case "volume": case "gasRate": return v * CUFT_L;
    case "mass": return v * LB_KG;
    case "dist": return v * MI_KM;
    case "wind": return v * MI_KM / 3.6;
  }
}

/** Převod rozdílu (např. „o 5 °C víc“): u teploty bez posunu nuly. */
export const deltaToDisplay = (q: Qty, v: number, u: UnitSystem = SYS) => (q === "temp" && u === "imperial" ? v * 9 / 5 : toDisplay(q, v, u));

/** Zaokrouhlení na počet desetinných míst. */
export const roundTo = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

/** Číslo v zobrazované soustavě bez jednotky. V metrice s formátovačem f vrací přesně f(v) (beze změny proti dřívějšímu textu). */
export function numQ(q: Qty, v: number | null | undefined, f?: (n: number) => string, digits?: number): string {
  if (SYS === "metric" && f && v != null) return f(v);
  if (v == null || !Number.isFinite(v)) return "–";
  const d = digits ?? DIG[q][SYS === "metric" ? 0 : 1];
  return toDisplay(q, v).toLocaleString(LOC, { maximumFractionDigits: d });
}

/** Hodnota s jednotkou („12,5 m“ / „41 ft“). V metrice s formátovačem f přesně `${f(v)} m` jako dřív. */
export function fmtQ(q: Qty, v: number | null | undefined, f?: (n: number) => string, digits?: number): string {
  return `${numQ(q, v, f, digits)} ${unitOf(q)}`;
}

/** Rozdíl s jednotkou (teplota bez posunu nuly). */
export function fmtDeltaQ(q: Qty, v: number, f?: (n: number) => string, digits?: number): string {
  if (SYS === "metric") return `${f ? f(v) : v.toLocaleString(LOC, { maximumFractionDigits: digits ?? DIG[q][0] })} ${unitOf(q)}`;
  return `${deltaToDisplay(q, v).toLocaleString(LOC, { maximumFractionDigits: digits ?? DIG[q][1] })} ${unitOf(q)}`;
}

type F = ((n: number) => string) | undefined;
// zkratky pro texty: hloubka, tlak v lahvi, teplota, objem plynu, spotřeba/min, hmotnost, vertikální rychlost
export const uD = (v: number | null | undefined, f?: F, d?: number) => fmtQ("depth", v, f, d);
export const uP = (v: number | null | undefined, f?: F, d?: number) => fmtQ("pressure", v, f, d);
export const uT = (v: number | null | undefined, f?: F, d?: number) => fmtQ("temp", v, f, d);
export const uV = (v: number | null | undefined, f?: F, d?: number) => fmtQ("volume", v, f, d);
export const uG = (v: number | null | undefined, f?: F, d?: number) => fmtQ("gasRate", v, f, d);
export const uM = (v: number | null | undefined, f?: F, d?: number) => fmtQ("mass", v, f, d);
export const uW = (v: number | null | undefined, f?: F, d?: number) => fmtQ("wind", v, f, d);
export const uR = (v: number | null | undefined, f?: F, d?: number) => fmtQ("vrate", v, f, d);
/** Jednotky pro popisky (bez čísla). */
export const U = {
  get d() { return unitOf("depth"); }, get p() { return unitOf("pressure"); }, get t() { return unitOf("temp"); },
  get v() { return unitOf("volume"); }, get g() { return unitOf("gasRate"); }, get m() { return unitOf("mass"); }, get r() { return unitOf("vrate"); },
};

/** Hodnota do vstupního pole v zobrazované soustavě (v metrice beze změny). */
export function inQ(q: Qty, v: number | null | undefined): string {
  if (v == null) return "";
  if (SYS === "metric") return String(v);
  const k = 10 ** DIG[q][1];
  return String(Math.round(toDisplay(q, v) * k) / k);
}
/** Zadaný text → hodnota v SI. V metrice jen číslo (zaokrouhlení nechává volající jako dřív), v imperiálních
 *  jednotkách převod a zaokrouhlení na 0,01 (bar, m…), aby se zadané číslo po uložení ukázalo stejně (3000 psi → 206,84 bar → 3000 psi). */
export function parseQ(q: Qty, text: string): number | undefined {
  const t = text.trim().replace(",", ".");
  if (!t) return undefined;
  const n = +t;
  if (!Number.isFinite(n)) return undefined;
  return SYS === "metric" ? n : Math.round(fromDisplay(q, n) * 100) / 100;
}

/** Text hodnoty s jednotkou v dané soustavě (nezávisle na volbě zařízení). */
export function fmtQty(q: Qty, v: number | null | undefined, digits = 0, u: UnitSystem = "metric", loc = "cs-CZ"): string {
  if (v == null || !Number.isFinite(v)) return "–";
  const n = roundTo(toDisplay(q, v, u), digits);
  return `${n.toLocaleString(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${unitOf(q, u)}`;
}
