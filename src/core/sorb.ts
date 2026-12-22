// N15: zásoba vápna. Uživatel zadá, kolik vápna má doma (stav „po“ aktuální náplni), a doplňuje nákupy; každá další
// výměna náplně (nová náplň scrubberu po té, která byla ve scrubberu při zadání stavu) odečte velikost náplně.
export interface SorbEvent {
  /** čas zadání (s) */ at: number;
  /** kg: u „set“ stav zásoby, u „add“ přidané množství */ kg: number;
  kind: "set" | "add";
  /** začátek náplně, která byla ve scrubberu při zadání (s) – odečítají se jen pozdější náplně */ ref?: number | null;
}
export interface SorbStock { kg: number; fills: number; left: number; low: boolean; since: number }

/** Upozornění, když vápno vystačí už jen na tolik výměn (nebo méně). */
export const SORB_LOW_FILLS = 2;

/** Stav zásoby: poslední zadaný stav + pozdější přidání − náplně začaté po náplni platné při zadání stavu. */
export function sorbStock(events: SorbEvent[], fillStarts: number[], fillKg: number): SorbStock | null {
  const ev = [...events].sort((a, b) => a.at - b.at);
  let si = -1;
  ev.forEach((e, i) => { if (e.kind === "set") si = i; });
  if (si < 0 || !(fillKg > 0)) return null;
  const set = ev[si], ref = set.ref ?? set.at;
  const added = ev.slice(si + 1).filter((e) => e.kind === "add").reduce((a, e) => a + e.kg, 0);
  const fills = fillStarts.filter((t) => t > ref).length;
  const kg = Math.round((set.kg + added - fills * fillKg) * 10) / 10;
  const left = Math.max(0, Math.floor(kg / fillKg + 1e-9));
  return { kg, fills, left, low: left <= SORB_LOW_FILLS, since: set.at };
}
