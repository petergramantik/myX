// Tkáně Bühlmann ZHL-16C (1b) mezi snímky, které Petrel ukládá zhruba po 4 min (A175–A180).
// Mezi snímky se tkáně dopočítají Haldanovou rovnicí ze skutečného pO₂ ve smyčce (u OC z plynu) a poměru He/N₂
// diluentu; každý uložený snímek výpočet znovu srovná. Ověřeno proti logu: odchylka od snímků ~0,01 bar,
// největší přesycení proti GF99 z počítače ~2–4 body (P).
import type { Dive } from "./dive";

const N2H = [5, 8, 12.5, 18.5, 27, 38.3, 54.3, 77, 109, 146, 187, 239, 305, 390, 498, 635];
const HEH = [1.88, 3.02, 4.72, 6.99, 10.21, 14.48, 20.53, 29.11, 41.2, 55.19, 70.69, 90.34, 115.29, 147.42, 188.24, 240.03];
const NA = [1.1696, 1.0, 0.8618, 0.7562, 0.62, 0.5043, 0.441, 0.4, 0.375, 0.35, 0.3295, 0.3065, 0.2835, 0.261, 0.248, 0.2327];
const NB = [0.5578, 0.6514, 0.7222, 0.7825, 0.8126, 0.8434, 0.8693, 0.891, 0.9092, 0.9222, 0.9319, 0.9403, 0.9477, 0.9544, 0.9602, 0.9653];
const HA = [1.6189, 1.383, 1.1919, 1.0458, 0.922, 0.8205, 0.7305, 0.6502, 0.595, 0.5545, 0.5333, 0.5189, 0.5181, 0.5176, 0.5172, 0.5119];
const HB = [0.477, 0.5747, 0.6527, 0.7223, 0.7582, 0.7957, 0.8279, 0.8553, 0.8757, 0.8903, 0.8997, 0.9073, 0.9122, 0.9171, 0.9217, 0.9267];
const WV = 0.0627; // vodní pára v plicích (bar)

export interface TissueTrack {
  /** čas (s), hloubka (m), okolní tlak (bar) */ t: number[]; z: number[]; p: number[];
  /** tlak N₂ a He v 16 tkáních (bar) */ n2: number[][]; he: number[][];
  /** přesycení každé tkáně v % povolené meze (jako GF99, záporné = podsycení) */ gf: number[][];
  /** vedoucí tkáň (1–16, 0 = žádná přesycená) a její přesycení */ lead: number[]; gfMax: number[];
  /** SurfGF: přesycení proti tlaku na hladině (nejvyšší ze tkání) */ surfGf: number[];
  surf: number;
}

/** Přesycení tkání v % meze M (Bühlmann a/b vážené podle N₂/He) při okolním tlaku P. */
export function gfAt(pn: number[], ph: number[], P: number): number[] {
  return pn.map((n, c) => {
    const pt = n + ph[c];
    if (pt <= 0) return 0;
    const a = (NA[c] * n + HA[c] * ph[c]) / pt, b = (NB[c] * n + HB[c] * ph[c]) / pt;
    const M = P / b + a;
    return ((pt - P) / (M - P)) * 100;
  });
}

/** Tkáně po krocích step (s) přes celý záznam; null, když log snímky tkání nemá. */
export function tissueTrack(d: Dive, step = 30): TissueTrack | null {
  const snaps = d.tissues;
  if (!snaps.length) return null;
  const s = d.s, surf = (d.h.surfP || 1013) / 1000, sal = (d.h.salinity || 1000) / 1000;
  let pn = [...snaps[0].n2], ph = [...snaps[0].he];
  let k = 1, next = 0;
  const out: TissueTrack = { t: [], z: [], p: [], n2: [], he: [], gf: [], lead: [], gfMax: [], surfGf: [], surf };
  const push = (i: number, P: number) => {
    const g = gfAt(pn, ph, P), sg = gfAt(pn, ph, surf);
    let lead = 0, mx = -Infinity;
    g.forEach((v, c) => { if (v > mx) { mx = v; lead = c + 1; } });
    out.t.push(s.t[i]); out.z.push(s.depth[i]); out.p.push(P); out.n2.push([...pn]); out.he.push([...ph]);
    out.gf.push(g.map((v) => Math.round(v * 10) / 10)); out.lead.push(mx > 0 ? lead : 0); out.gfMax.push(Math.max(0, mx)); out.surfGf.push(Math.max(0, ...sg));
  };
  for (let i = 0; i < s.t.length; i++) {
    const P = surf + Math.max(0, s.depth[i]) * 0.0981 * sal;
    if (i > 0) {
      const dt = (s.t[i] - s.t[i - 1]) / 60;
      const oc = (s.st?.[i] ?? 0) & 0x10, o2 = s.o2?.[i] || 21, he = s.he?.[i] || 0;
      let inN: number, inH: number;
      if (oc || s.depth[i] < 0.5 || !(s.ppo2[i] > 0)) { inH = (P - WV) * he / 100; inN = (P - WV) * (1 - o2 / 100) - inH; }
      else { const inert = Math.max(0, P - WV - Math.min(s.ppo2[i], P - WV)); inH = inert * he / Math.max(1, 100 - o2); inN = inert - inH; }
      for (let c = 0; c < 16; c++) {
        pn[c] += (inN - pn[c]) * (1 - Math.pow(2, -dt / N2H[c]));
        ph[c] += (inH - ph[c]) * (1 - Math.pow(2, -dt / HEH[c]));
      }
    }
    while (k < snaps.length && snaps[k].t <= s.t[i]) { pn = [...snaps[k].n2]; ph = [...snaps[k].he]; k++; }
    if (s.t[i] >= next || i === s.t.length - 1) { push(i, P); next = s.t[i] + step; }
  }
  return out;
}

/** Rovnováha s hladinou: N₂ ve tkáni = N₂ ve vdechovaném vzduchu, He = 0. */
const eqN2 = (surf: number) => (surf - WV) * 0.7902;
/** Zátěž: nejvyšší přebytek inertního plynu nad rovnováhou s hladinou (bar) a tkáň. */
function excess(pn: number[], ph: number[], surf: number): { v: number; c: number } {
  const e = eqN2(surf);
  let v = 0, c = 0;
  pn.forEach((n, i) => { const x = n + ph[i] - e; if (x > v) { v = x; c = i + 1; } });
  return { v, c };
}
/** Doba (min) na hladině, než je přebytek ve všech tkáních pod lim (bar); nejvýš 72 h. */
export function minutesToEq(pn: number[], ph: number[], surf: number, lim = 0.05): number {
  const e = eqN2(surf);
  const at = (m: number) => Math.max(...pn.map((n, c) => e + (n - e) * Math.pow(2, -m / N2H[c]) + ph[c] * Math.pow(2, -m / HEH[c]) - e));
  if (at(0) < lim) return 0;
  let lo = 0, hi = 72 * 60;
  if (at(hi) >= lim) return hi;
  while (hi - lo > 1) { const m = (lo + hi) / 2; if (at(m) >= lim) lo = m; else hi = m; }
  return Math.ceil(hi);
}

export interface TissueSummary {
  /** při vynoření: přebytek vedoucí tkáně (bar), tkáň, % maxima ponoru, podíl He na přebytku, minuty do rovnováhy */
  end: { excess: number; comp: number; pctOfMax: number; heShare: number; eqMin: number; surfGf: number };
  /** na začátku: zbytková zátěž z předchozího ponoru (bar) a tkáň; null = začátek v rovnováze */
  start: { excess: number; comp: number; eqMin: number } | null;
  /** kdo určoval strop: úseky s vedoucí skupinou tkání a převažujícím plynem */
  leads: { from: number; to: number; group: string; comps: [number, number]; gas: "He" | "N₂" | "N₂ i He" }[];
  /** účinnost úseků výstupu: hloubka (m, zaokrouhleno na 3 m), minuty, pokles SurfGF (body) a podíl na celkovém poklesu */
  stops: { depth: number; min: number; drop: number; share: number }[];
  /** vedoucí tkáň při vynoření */ endLead: number;
}

const GROUPS: [string, number, number][] = [["rychlé", 1, 4], ["střední", 5, 8], ["pomalé", 9, 12], ["velmi pomalé", 13, 16]];
const groupOf = (c: number) => GROUPS.find(([, a, b]) => c >= a && c <= b)!;

export function tissueSummary(d: Dive, tr = tissueTrack(d)): TissueSummary | null {
  if (!tr || !tr.t.length) return null;
  const n = tr.t.length, surf = tr.surf;
  // vynoření: poslední bod v ponoru (doba ponoru), jinak poslední bod záznamu
  let ie = n - 1;
  for (let i = 0; i < n; i++) if (tr.t[i] <= d.h.diveTimeS) ie = i;
  const ex = excess(tr.n2[ie], tr.he[ie], surf);
  let mx = 0;
  for (let i = 0; i <= ie; i++) mx = Math.max(mx, excess(tr.n2[i], tr.he[i], surf).v);
  const e = eqN2(surf);
  let pos = 0, heS = 0;
  tr.n2[ie].forEach((nn, c) => { const x = nn + tr.he[ie][c] - e; if (x > 0) { pos += x; heS += Math.min(x, tr.he[ie][c]); } });
  const end = { excess: ex.v, comp: ex.c, pctOfMax: mx > 0 ? Math.round((ex.v / mx) * 100) : 0, heShare: pos > 0 ? Math.round((heS / pos) * 100) : 0, eqMin: minutesToEq(tr.n2[ie], tr.he[ie], surf), surfGf: Math.round(tr.surfGf[ie]) };
  const ex0 = excess(tr.n2[0], tr.he[0], surf);
  const start = ex0.v >= 0.05 ? { excess: ex0.v, comp: ex0.c, eqMin: minutesToEq(tr.n2[0], tr.he[0], surf) } : null;
  // vedoucí skupina tkání tam, kde je přesycení aspoň 5 %
  const leads: TissueSummary["leads"] = [];
  for (let i = 0; i <= ie; i++) {
    const c = tr.lead[i];
    if (!c || tr.gfMax[i] < 5) continue;
    const g = groupOf(c), hN = tr.he[i][c - 1], nN = tr.n2[i][c - 1] - e;
    const gas = hN > 1.5 * Math.max(0, nN) ? "He" : nN > 1.5 * hN ? "N₂" : "N₂ i He";
    const last = leads[leads.length - 1];
    if (last && last.group === g[0] && tr.t[i] - last.to <= 120) { last.to = tr.t[i]; last.comps = [Math.min(last.comps[0], c), Math.max(last.comps[1], c)]; if (last.gas !== gas) last.gas = "N₂ i He"; }
    else leads.push({ from: tr.t[i], to: tr.t[i], group: g[0], comps: [c, c], gas });
  }
  // účinnost úseků výstupu: od odchodu ze dna do vynoření, pokles SurfGF po hloubkách (po 3 m)
  let iMax = 0;
  for (let i = 0; i <= ie; i++) if (tr.z[i] > tr.z[iMax]) iMax = i;
  let i0 = iMax;
  for (let i = iMax; i <= ie; i++) if (tr.z[i] > tr.z[iMax] - 3) i0 = i;
  const bins = new Map<number, { min: number; drop: number }>();
  for (let i = i0 + 1; i <= ie; i++) {
    const b = Math.round(tr.z[i] / 3) * 3, x = bins.get(b) || { min: 0, drop: 0 };
    x.min += (tr.t[i] - tr.t[i - 1]) / 60; x.drop += tr.surfGf[i - 1] - tr.surfGf[i];
    bins.set(b, x);
  }
  const totalDrop = [...bins.values()].reduce((a, x) => a + Math.max(0, x.drop), 0);
  const stops = [...bins.entries()].filter(([, x]) => x.min >= 0.5).sort((a, b) => b[0] - a[0])
    .map(([depth, x]) => ({ depth, min: Math.round(x.min * 10) / 10, drop: Math.round(x.drop), share: totalDrop > 0 ? Math.round((Math.max(0, x.drop) / totalDrop) * 100) : 0 }));
  return { end, start, leads, stops, endLead: tr.lead[ie] || ex.c };
}
