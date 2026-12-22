// Scrubber: náplně (dávky vápna) z časovače Petrelu a ručních výměn, stav aktuální náplně, historie a souvislosti.
// Čisté funkce bez závislosti na aplikaci – vstupem jsou údaje ponorů jednoho počítače (CC), časy jako místní „UTC“ sekundy.

/** Údaje jednoho ponoru pro výpočet náplní. */
export interface ScrubDive {
  id: string; start: number; diveS: number;
  /** časovač scrubberu z počítače (min): výdrž náplně, zbývá na začátku a na konci ponoru */
  total: number; leftStart: number; leftEnd: number;
  co2Max?: number | null; /** ponor má alarm nebo upozornění na CO₂ */ co2Flag?: boolean;
  coldMin?: number; deepMin?: number;
}

export type FillSrc = "log" | "manual" | "unknown";

/** Jedna náplň vápna. */
export interface Batch {
  from: number | null; /** začátek další náplně (null = aktuální) */ to: number | null; src: FillSrc;
  /** ruční výměna, po které počítač při dalším ponoru nezačal s plným časovačem */ resetMissed: boolean;
  dives: ScrubDive[]; usedMin: number; ratedMin: number;
  /** zbývá (min): u náplně z počítače podle časovače, u ruční podle součtu ponorů */ leftMin: number;
  co2Max: number | null; co2Dives: number; coldMin: number; deepMin: number;
}

/** Ponor začal s plným časovačem = na počítači byla resetována náplň. */
export const fullTimer = (d: ScrubDive) => d.total > 0 && d.leftStart >= d.total - 1;
/** Reset časovače před ponorem: plný časovač, který nenavazuje přesně na konec předchozího ponoru
 *  (krátký ponor do 1 min nechá 239 z 240 min – další ponor s 239 min není nová náplň, A164). */
export const isReset = (d: ScrubDive, prev?: ScrubDive) =>
  fullTimer(d) && !(prev && prev.total > 0 && d.leftStart < d.total && Math.abs(d.leftStart - prev.leftEnd) < 0.5);

/**
 * Čas ruční výměny zadané ke dni (A146): ponory toho dne, u kterých časovač navazuje na předchozí ponor (bez resetu),
 * proběhly ještě na staré náplni – výměna se uloží za konec posledního z nich. Bez časovače to rozhodnout nejde
 * (vrací ask s ponory toho dne). Den = místní půlnoc jako UTC s.
 */
export function fillTimeOnDay(divesIn: ScrubDive[], day0: number): { t: number } | { ask: ScrubDive[] } {
  const dives = [...divesIn].sort((a, b) => a.start - b.start);
  const day = dives.filter((d) => d.start >= day0 && d.start < day0 + 86400);
  if (!day.length) return { t: day0 };
  let lastOld: ScrubDive | null = null;
  for (const d of day) {
    const prev = dives[dives.indexOf(d) - 1];
    if (d.total <= 0 || !prev || prev.total <= 0) return lastOld ? { t: lastOld.start + lastOld.diveS + 1 } : { ask: day };
    if (isReset(d, prev) || Math.abs(d.leftStart - prev.leftEnd) > 2) break; // reset na počítači = už nová náplň
    lastOld = d;
  }
  return { t: lastOld ? lastOld.start + lastOld.diveS + 1 : day0 };
}

/** Dříve zadané výměny na půlnoc, po kterých ponor téhož dne ještě běžel na staré náplni (k nabídnutí opravy). */
export function misplacedFills(dives: ScrubDive[], manual: number[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (const t of manual) {
    if (t % 86400 !== 0) continue;
    const r = fillTimeOnDay(dives, t);
    if ("t" in r && r.t !== t) out.push({ from: t, to: r.t });
  }
  return out;
}

/** Rozdělí ponory do náplní podle resetů časovače a ručních výměn (od nejstarší). */
export function scrubBatches(divesIn: ScrubDive[], manual: number[] = []): Batch[] {
  const dives = [...divesIn].sort((a, b) => a.start - b.start);
  const man = [...new Set(manual)].sort((a, b) => a - b);
  // hranice náplní: ruční výměny a ponory s plným časovačem; reset na počítači hned po ruční výměně = táž výměna
  type Edge = { t: number; src: FillSrc; diveId?: string };
  const edges: Edge[] = man.map((t) => ({ t, src: "manual" as FillSrc }));
  for (const [k, d] of dives.entries()) {
    if (!isReset(d, dives[k - 1])) continue;
    const prevMan = man.filter((t) => t <= d.start).pop();
    const between = prevMan != null && dives.some((x) => x.start >= prevMan && x.start < d.start);
    if (prevMan != null && !between) continue; // první ponor po ruční výměně s resetovaným počítačem
    edges.push({ t: d.start, src: "log", diveId: d.id });
  }
  edges.sort((a, b) => a.t - b.t);
  const out: Batch[] = [];
  const first = edges[0]?.t ?? Infinity;
  const pre = dives.filter((d) => d.start < first);
  if (pre.length) out.push(make(null, edges[0]?.t ?? null, "unknown", pre));
  edges.forEach((e, i) => {
    const to = edges[i + 1]?.t ?? null;
    const ds = dives.filter((d) => d.start >= e.t && (to == null || d.start < to));
    out.push(make(e.t, to, e.src, ds));
  });
  return out;
}

function make(from: number | null, to: number | null, src: FillSrc, dives: ScrubDive[]): Batch {
  const usedMin = Math.round(dives.reduce((a, d) => a + d.diveS, 0) / 60);
  const rated = dives.find((d) => d.total > 0)?.total ?? 0;
  const last = dives[dives.length - 1];
  // reset nepovedený jen když log časovač vůbec má (A159)
  const resetMissed = src === "manual" && !!dives[0] && dives[0].total > 0 && !fullTimer(dives[0]);
  // ruční výměna bez resetu na počítači: počítá se z ponorů; jinak platí časovač počítače
  const leftMin = !last ? rated : src === "manual" && !fullTimer(dives[0]) ? Math.max(0, rated - usedMin) : last.leftEnd;
  const co2s = dives.map((d) => d.co2Max).filter((x): x is number => x != null);
  return {
    from, to, src, resetMissed, dives, usedMin, ratedMin: rated, leftMin,
    co2Max: co2s.length ? Math.max(...co2s) : null, co2Dives: dives.filter((d) => d.co2Flag).length,
    coldMin: dives.reduce((a, d) => a + (d.coldMin || 0), 0), deepMin: dives.reduce((a, d) => a + (d.deepMin || 0), 0),
  };
}

/** Jedna stupnice barev scrubberu všude (A159): žlutá pod nastaveným prahem (%), červená pod 20 %. */
export const SCRUB_BAD_PCT = 20;
export const scrubPctLevel = (pct: number, warnPct: number): "ok" | "warn" | "bad" => (pct <= SCRUB_BAD_PCT ? "bad" : pct <= warnPct ? "warn" : "ok");

/** Stav aktuální náplně: výdrž, zbývá, datum výměny a stáří (dny). */
export interface ScrubState { total: number; left: number; pct: number; fill: number | null; days: number | null; src: FillSrc; resetMissed: boolean; batch: Batch | null }

export function scrubState(dives: ScrubDive[], manual: number[], nowLocal: number): ScrubState | null {
  const bs = scrubBatches(dives, manual);
  const cur = bs[bs.length - 1];
  if (!cur) return null;
  const lastTotal = [...dives].sort((a, b) => a.start - b.start).reverse().find((d) => d.total > 0)?.total ?? 0;
  if (!cur.ratedMin && !lastTotal) return null; // log bez časovače scrubberu: výdrž neznámá, ne „vyčerpán“ (A159)
  const total = cur.ratedMin || lastTotal;
  const left = cur.dives.length ? cur.leftMin : total; // ruční výměna bez ponoru = plná náplň
  const days = cur.from != null ? Math.max(0, Math.floor((nowLocal - cur.from) / 86400)) : null;
  return { total, left, pct: Math.round((left / total) * 100), fill: cur.from, days, src: cur.src, resetMissed: cur.resetMissed, batch: cur };
}

/** Souhrn ukončených náplní se známým začátkem. */
export function scrubStats(bs: Batch[]) {
  const done = bs.filter((b) => b.from != null && b.to != null && b.dives.length);
  if (!done.length) return null;
  const avg = (f: (b: Batch) => number) => Math.round(done.reduce((a, b) => a + f(b), 0) / done.length);
  return {
    n: done.length,
    usedMin: avg((b) => b.usedMin),
    days: avg((b) => Math.floor((b.to! - b.from!) / 86400)),
    unusedMin: avg((b) => Math.max(0, b.ratedMin - b.usedMin)),
    usedPct: avg((b) => (b.ratedMin ? (b.usedMin / b.ratedMin) * 100 : 0)),
  };
}

/** Pearsonův korelační koeficient (null při malém počtu nebo nulovém rozptylu). */
export function pearson(x: number[], y: number[]): number | null {
  const n = x.length;
  if (n < 3) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Souvislost max. CO₂ ponoru s využitím náplně (minuty před ponorem) a se stářím náplně (dny). Jen náplně se známým začátkem. */
export function co2VsBatch(bs: Batch[]) {
  const used: number[] = [], age: number[] = [], co2: number[] = [];
  let batches = 0;
  for (const b of bs) {
    if (b.from == null) continue;
    let acc = 0, any = false;
    for (const d of b.dives) {
      if (d.co2Max != null && d.co2Max > 0) { used.push(acc); age.push((d.start - b.from) / 86400); co2.push(d.co2Max); any = true; }
      acc += d.diveS / 60;
    }
    if (any) batches++;
  }
  const n = co2.length;
  return { n, batches, rUsed: n >= 8 && batches >= 2 ? pearson(used, co2) : null, rAge: n >= 8 && batches >= 2 ? pearson(age, co2) : null };
}

// N7: zátěž vápna podle spotřeby O₂. CO₂ ≈ O₂ × RQ; test výdrže EN 14143 dodává 1,6 l/min CO₂ (40 l/min, 4 °C, nitrox 40 m),
// takže kapacita náplně ≈ výdrž v testu × 1,6 l. RQ 0,9 – horní část rozsahu 0,7–1,0 (tuky–cukry), tedy spíš víc CO₂ (bezpečnější).
// Spotřeba O₂ z tlaku lahví zahrnuje i ztráty (odpouštění, proplachy) → CO₂ spíš nadhodnocuje. Neřeší chlad pod 4 °C, hloubku
// pod 40 m ani tvrdou práci (účinnost vápna pak klesá) – proto jde jen o odhad vedle časovače. Literatura: znalostní báze (N7).
export const RQ = 0.9;
export const EN_CO2 = 1.6;
/** Spotřeba O₂ ponoru (l) a zda je změřená (tlak lahví), nebo odhadnutá z doby. */
export interface LoadDive { o2L: number; measured: boolean }
export interface ScrubLoad { co2L: number; capL: number; usedPct: number; leftPct: number; measured: number; estimated: number }

/** Zátěž náplně: vyprodukované CO₂ proti kapacitě podle testu výdrže (enMin × 1,6 l/min). */
export function scrubLoad(dives: LoadDive[], enMin: number): ScrubLoad | null {
  if (!(enMin > 0)) return null;
  const capL = enMin * EN_CO2;
  const co2L = dives.reduce((a, d) => a + d.o2L * RQ, 0);
  const usedPct = Math.round((co2L / capL) * 100);
  return { co2L: Math.round(co2L), capL: Math.round(capL), usedPct, leftPct: Math.max(0, 100 - usedPct), measured: dives.filter((d) => d.measured).length, estimated: dives.filter((d) => !d.measured).length };
}
