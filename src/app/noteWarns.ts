// Upozornění ponoru, která závisí na údajích uživatele (lahve v „Lahve a spotřeba“, nastavení): bailout a SurfGF při vynoření.
import { tankMix, tankVol, type DiveNote, type Meta, type Settings } from "./model";
import { BO_PO2_MIN, NO_GAS, bailoutPlan, gasLabelOf, gasMaxDepth, gasMinDepth, type BoPlan } from "../core/bailout";
const num2 = (v: number) => v.toLocaleString(LOC, { minimumFractionDigits: 2 });
import { LOC } from "./i18n";
import { uD, uG, uV } from "../core/units";

export const BO_SAC = 20, BO_AIR_MAX = 40, BO_TTS_MUL = 1.5, SURF_GF_LIM = 70;
export const boOpts = (m: Meta, set: Settings) => ({ sac: set.boSac || BO_SAC, airMax: set.boAirMax || BO_AIR_MAX, ttsMul: set.boTtsMul || BO_TTS_MUL, surfP: m.h.surfP, sal: m.h.salinity });

/** BO a deko lahve z „Lahve a spotřeba“ (tlak před × objem) podle směsi; null = nezadané nebo neúplné.
 *  Externí O₂ a diluent se počítají také (O₂ od 6 m podle MOD) – s tlakem po ponoru (část se spotřebovala do smyčky),
 *  jinak před ponorem; bez tlaku se vynechají. Jen jako doplněk k BO/deko lahvím. */
export function boTanks(note?: DiveNote): { mix: string; liters: number }[] | null {
  const all = note?.prep?.tanks || [];
  const ts = all.filter((t) => t.role === "bo" || t.role === "deco");
  const ext = all.filter((t) => t.role === "o2" || t.role === "dil").map((t) => {
    const mix = t.role === "o2" ? tankMix(t.gas) || "100/0" : tankMix(t.gas), p = t.end ?? t.bar, v = tankVol(t);
    return mix && p != null && v ? { mix, liters: Math.round(p * v) } : null;
  }).filter((x): x is { mix: string; liters: number } => !!x);
  if (!ts.length) return []; // bez BO lahví se bailout nehodnotí (externí O₂/diluent jen doplňují)
  const out = ts.map((t) => ({ mix: tankMix(t.gas), l: t.bar != null && tankVol(t) ? t.bar * tankVol(t)! : null }));
  if (out.some((x) => x.l == null || !x.mix)) return null;
  return [...out.map((x) => ({ mix: x.mix!, liters: Math.round(x.l!) })), ...ext];
}

/** Bailout: plán podle plynů a souhrn pro dlaždici. */
export function bailoutOf(m: Meta, note: DiveNote | undefined, set: Settings): { plan: BoPlan | null; need: number; have: number | null; t: number; tanks: number; reserve: number | null; short: { gas: string; need: number; have: number; short: number; depth?: number } | null } | null {
  if (!m.sum.boP?.t.length) return null;
  const tanks = boTanks(note);
  const plan = bailoutPlan(m.sum.boP, tanks || [], boOpts(m, set));
  const w = plan.worst;
  if (!w) return null;
  const nTanks = (note?.prep?.tanks || []).filter((t) => t.role === "bo" || t.role === "deco").length;
  if (!tanks || !tanks.length) return { plan: tanks ? null : plan, need: w.total, have: null, t: w.t, tanks: nTanks, reserve: null, short: null };
  const have = tanks.reduce((a, b) => a + b.liters, 0);
  const short = w.short > 0 && w.gas ? { gas: w.gas, need: w.need, have: w.have, short: w.short, depth: w.depth } : null;
  return { plan, need: w.total, have, t: w.t, tanks: nTanks, reserve: Math.round(((have - w.total) / w.total) * 100), short };
}

export function surfGfOf(m: Meta, set: Settings): { gf: number; lim: number; over: boolean; shallowMin: number | null } | null {
  if (set.surfGfOff || m.sum.surfGF == null) return null;
  const lim = set.surfGfLim || SURF_GF_LIM;
  return { gf: m.sum.surfGF, lim, over: m.sum.surfGF > lim, shallowMin: m.sum.shallowMin ?? null };
}

const mmss = (s: number) => `${Math.floor(s / 60)}′${String(Math.round(s % 60)).padStart(2, "0")}″`;

/** Upozornění pro seznam, detail a ⚠ (název určuje kategorii štítku: „Bailout…“ → BO, „SurfGF…“ → GF). */
export function noteWarns(m: Meta, note: DiveNote | undefined, set: Settings): { level: "warn" | "bad"; title: string; text: string }[] {
  const out: { level: "warn" | "bad"; title: string; text: string }[] = [];
  const bo = bailoutOf(m, note, set);
  if (bo?.short) {
    if (bo.short.gas === NO_GAS) {
      // žádný z plynů s sebou nejde v té hloubce dýchat: uvést hranici a důvod (vzduch omezený nastavením, MOD)
      const airMax = set.boAirMax || BO_AIR_MAX;
      const mixes = (boTanks(note) || []).map((x) => x.mix);
      const lim = Math.floor(Math.max(0, ...mixes.map((x) => gasMaxDepth(x, airMax, m.h.surfP, m.h.salinity))));
      const k = m.sum.boP!.t.findIndex((t) => t >= bo.t), z = Math.round(m.sum.boP!.z[k < 0 ? m.sum.boP!.z.length - 1 : k]);
      const air = mixes.some((x) => gasLabelOf(x) === "AIR");
      const why = air && lim === airMax ? `vzduch je jako bailout povolen jen do ${uD(airMax, String)} (Nastavení → Výbava → Bailout: AIR dýchat do hloubky)` : `žádný plyn s sebou tam nejde dýchat (MOD při pO₂ 1,6)`;
      out.push({ level: "warn", title: `Chybí bailout pod ${uD(lim, String)}`, text: `V ${mmss(bo.t)} (${uD(z, String)}) by bylo potřeba asi ${uV(bo.short.need, String)} plynu, který tam jde dýchat – ${why}.` });
    } else {
      const g = `${gasLabelOf(bo.short.gas)}:`;
      out.push({ level: "warn", title: "Bailout by nestačil", text: `${g} při problému v ${mmss(bo.t)} by došel v ${bo.short.depth != null ? uD(bo.short.depth, String) : "? m"} i po využití ostatních lahví – potřeba asi ${uV(bo.short.need, String)}, s sebou ${uV(bo.short.have, String)}, chybělo ${uV(bo.short.short, String)} (spotřeba ${uG(set.boSac || BO_SAC, String)}, deko × ${set.boTtsMul || BO_TTS_MUL}).` });
    }
  }
  // hypoxický bailout: plyn, který by se mělčeji musel dýchat s pO₂ pod 0,18 bar, protože jiný nebyl (A144)
  for (const [g, d] of Object.entries(bo?.plan?.hypoxic || {})) out.push({ level: "warn", title: "Bailout: hypoxický plyn", text: `${gasLabelOf(g)} má mělčeji než ${uD(Math.ceil(gasMinDepth(g, m.h.surfP, m.h.salinity)), String)} pO₂ pod ${num2(BO_PO2_MIN)} bar – při výstupu by se musel dýchat až do ${uD(d, String)}, protože jiný plyn s sebou není nebo došel. Přidej cestovní nebo deko plyn.` });
  const sg = surfGfOf(m, set);
  if (sg?.over) out.push({ level: "warn", title: "SurfGF nad hranicí", text: `SurfGF při vynoření ${sg.gf} % (hranice ${sg.lim} %)${sg.shallowMin != null ? `, mělčeji než 7 m ${sg.shallowMin} min` : ""}. Delší poslední zastávka by ho snížila.` });
  return out;
}
