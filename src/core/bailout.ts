// Bailout po ponoru (odhad P): kolik plynu by bylo potřeba při přechodu na otevřený okruh v každém okamžiku ponoru,
// rozdělené podle plynů. Každý plyn se dýchá jen tam, kde to jde: vzduch do nastavené hloubky, ostatní směsi (i trimix)
// podle MOD při pO₂ 1,6 a od hloubky, kde má pO₂ aspoň 0,16 bar (hypoxický plyn mělčeji jen nouzově, když jiný není –
// s upozorněním). MOD ze skutečného tlaku na hladině a hustoty vody (A144). Úseky výstupu od nejhlubšího; v každém se dýchá nejvhodnější dýchatelný plyn
// (vyšší O₂ = méně inertů = rychlejší deko; při stejném O₂ méně N₂) a když dojde, pokračuje se dalším dýchatelným
// (přelévání). Nedostatek = část úseku, pro kterou už žádný dýchatelný plyn nezbyl.
import type { Dive } from "./dive";

/** Profil pro výpočet: čas (s), hloubka (m), TTS (min), hloubka první zastávky (m). */
export interface BoProfile { t: number[]; z: number[]; tts: number[]; stop: number[] }
export interface BoTank { mix: string; liters: number }
/** sac = krizová spotřeba (l/min); sac2 + stressMin = praktický výpočet: krizová jen prvních stressMin minut, pak běžná sac2 (A168). */
export interface BoOpts { sac: number; airMax: number; ttsMul: number; surfP?: number; sal?: number; sac2?: number; stressMin?: number }
export const NO_GAS = "žádný";

/** Profil z ponoru; step = vzorkování (s) pro uložení v souhrnu, 0 = všechny vzorky. */
export function boProfile(d: Dive, step = 0): BoProfile {
  const s = d.s, p: BoProfile = { t: [], z: [], tts: [], stop: [] };
  let next = 0;
  for (let i = 0; i < s.t.length; i++) {
    if (s.t[i] > d.h.diveTimeS) break;
    if (step && s.t[i] < next) continue;
    next = s.t[i] + step;
    p.t.push(s.t[i]); p.z.push(Math.round(s.depth[i] * 10) / 10); p.tts.push(s.tts[i] || 0); p.stop.push(s.stop[i] || 0);
  }
  return p;
}

const mixOf = (m: string) => { const [o, h] = m.split("/").map(Number); return { o: o || 21, h: h || 0 }; };
export const BO_PO2_MAX = 1.6, BO_PO2_MIN = 0.16; // spodní hranice podle agentur (A167)
/** Hloubka (m), kde má okolní tlak hodnotu bar (tlak na hladině mbar, hustota vody kg/m³). */
const depthAt = (bar: number, surfP = 1013, sal = 1000) => (bar - surfP / 1000) / (0.0981 * sal / 1000);
/** Největší hloubka, kde jde plyn dýchat: vzduch do airMax, ostatní (i trimix) MOD při pO₂ 1,6. */
export function gasMaxDepth(mix: string, airMax: number, surfP?: number, sal?: number): number {
  const { o, h } = mixOf(mix);
  if (o === 21 && h === 0) return airMax;
  return Math.max(0, depthAt(BO_PO2_MAX / (o / 100), surfP, sal));
}
/** Nejmenší hloubka, kde má plyn pO₂ aspoň 0,16 bar (0 = dýchatelný už na hladině). */
export function gasMinDepth(mix: string, surfP?: number, sal?: number): number {
  const { o } = mixOf(mix);
  return Math.max(0, depthAt(BO_PO2_MIN / (o / 100), surfP, sal));
}
export function gasLabelOf(mix: string): string {
  if (mix === NO_GAS) return "bez plynu";
  const { o, h } = mixOf(mix);
  return h > 0 ? `TMX ${o}/${h}` : o === 21 ? "AIR" : o === 100 ? "O₂" : `EAN${o}`;
}

/** Úseky výstupu z hloubky z: 1 min řešení problému, výstup 9 m/min po 3 m, zbytek TTS (× násobek) na zastávkách. */
function slices(z: number, tts: number, stop: number, mul: number): { d: number; min: number }[] {
  const out = [{ d: z, min: 1 }];
  for (let a = z; a > 0; a -= 3) { const b = Math.max(0, a - 3); out.push({ d: (a + b) / 2, min: (a - b) / 9 }); }
  const rest = Math.max(0, tts * mul - z / 9);
  if (rest > 0) {
    const n = stop > 0 ? Math.max(1, Math.ceil(stop / 3)) : 1;
    for (let j = 1; j <= n; j++) out.push({ d: 3 * j, min: rest / n });
  }
  return out;
}

export interface BoPlan {
  gases: string[];
  /** spotřeba z každého plynu v každém okamžiku (včetně nepokrytého zbytku, který by na plyn připadl) */
  need: Record<string, (number | null)[]>; total: (number | null)[]; have: Record<string, number>;
  /** nejhorší okamžik: největší nedostatek (gas = plyn, který by v té hloubce chyběl, depth = kde dojde), jinak největší celková potřeba */
  worst: { i: number; t: number; gas: string | null; need: number; have: number; short: number; total: number; depth?: number } | null;
  /** plyny, které by se někde musely dýchat s pO₂ pod 0,16 (nouzově, jiný nebyl) → nejmělčí taková hloubka */
  hypoxic: Record<string, number>;
}

/** Pořadí plynů pro dýchání v hloubce d: dýchatelné (MOD a pO₂ ≥ 0,16), vyšší O₂, při stejném O₂ méně N₂.
 *  Na konec hypoxické plyny (pO₂ pod 0,16) – jen nouzově, když dýchatelný plyn dojde nebo žádný není. */
export function boOrder(mixes: string[], d: number, airMax: number, surfP?: number, sal?: number): string[] {
  const cmp = (a: string, b: string) => { const x = mixOf(a), y = mixOf(b); return y.o - x.o || (100 - x.o - x.h) - (100 - y.o - y.h); };
  const inMod = mixes.filter((m) => gasMaxDepth(m, airMax, surfP, sal) + 0.5 >= d);
  const ok = inMod.filter((m) => gasMinDepth(m, surfP, sal) - 0.5 <= d).sort(cmp);
  return [...ok, ...inMod.filter((m) => !ok.includes(m)).sort(cmp)];
}
/** Je plyn v hloubce d hypoxický (pO₂ pod 0,16)? */
export const isHypoxicAt = (mix: string, d: number, surfP?: number, sal?: number) => gasMinDepth(mix, surfP, sal) - 0.5 > d;

export function bailoutPlan(p: BoProfile, tanks: BoTank[], o: BoOpts): BoPlan {
  const P = (d: number) => (o.surfP || 1013) / 1000 + d * 0.0981 * (o.sal || 1000) / 1000;
  const have: Record<string, number> = {};
  for (const t of tanks) have[t.mix] = (have[t.mix] || 0) + t.liters;
  const mixes = Object.keys(have);
  const need: Record<string, (number | null)[]> = {};
  const total: (number | null)[] = [];
  let worst: BoPlan["worst"] = null;
  const hypoxic: Record<string, number> = {};
  p.t.forEach((t, i) => {
    const z = p.z[i];
    if (z < 3) { total.push(null); for (const k of Object.keys(need)) need[k][i] = null; return; }
    const left: Record<string, number> = { ...have }, by: Record<string, number> = {}, miss: Record<string, number> = {};
    let tot = 0, el = 0;
    const at: Record<string, number> = {};
    const sac2 = Math.min(o.sac2 ?? o.sac, o.sac), stress = o.stressMin ?? Infinity;
    for (const s of slices(z, p.tts[i], p.stop[i], o.ttsMul).sort((a, b) => b.d - a.d)) {
      // úseky jdou v čase za sebou: krizová spotřeba do stressMin minut od problému, pak běžná
      const hi = Math.max(0, Math.min(s.min, stress - el));
      el += s.min;
      let l = (o.sac * hi + sac2 * (s.min - hi)) * P(s.d);
      tot += l;
      const order = boOrder(mixes, s.d, o.airMax, o.surfP, o.sal);
      for (const g of order) {
        const u = Math.min(l, left[g]);
        if (u > 0) {
          left[g] -= u; by[g] = (by[g] || 0) + u; l -= u;
          if (isHypoxicAt(g, s.d, o.surfP, o.sal)) hypoxic[g] = Math.min(hypoxic[g] ?? Infinity, Math.round(s.d));
        }
      }
      if (l > 0.5) {
        // nepokrytý zbytek připadne nejvhodnějšímu plynu (došel), nebo „bez plynu“ (žádný tu nejde dýchat)
        const g = order[0] ?? NO_GAS;
        miss[g] = (miss[g] || 0) + l; by[g] = (by[g] || 0) + l;
        at[g] ??= Math.round(s.d);
      }
    }
    for (const [g, l] of Object.entries(by)) {
      need[g] ??= p.t.map(() => null);
      need[g][i] = Math.round(l);
    }
    total.push(Math.round(tot));
    let cand = { gas: null as string | null, need: 0, have: 0, short: 0 };
    for (const [g, l] of Object.entries(miss)) if (l > cand.short) cand = { gas: g, need: Math.round(by[g]), have: Math.round(g === NO_GAS ? 0 : have[g] || 0), short: Math.round(l) };
    const better = !worst || (cand.short > 0 ? cand.short > worst.short : worst.short <= 0 && tot > worst.total);
    if (better) worst = { i, t, ...cand, total: Math.round(tot), ...(cand.short > 0 && cand.gas ? { depth: at[cand.gas] } : {}) };
  });
  const gases = Object.keys(need).sort((a, b) => (a === NO_GAS ? 1 : b === NO_GAS ? -1 : mixOf(a).o - mixOf(b).o));
  return { gases, need, total, have, worst, hypoxic };
}
