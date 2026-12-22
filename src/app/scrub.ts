// Scrubber v aplikaci: ponory pro výpočet náplní (CC ponory počítače z posledního CC ponoru) a ruční výměny vápna.
import { isCC } from "../core/rig";
import { scrubBatches, type ScrubDive } from "../core/scrubber";
import { sorbStock, type SorbEvent, type SorbStock } from "../core/sorb";
import { ccrModel } from "./model";
import type { Meta, Settings } from "./model";
import { computerCfg, getState, localNow, saveSettings } from "./store";

/** Ruční výměny (od nejstarší); starší nastavení mělo jen jedno datum. */
export const manualFills = (s: Settings): number[] => (s.scrubManual ?? (s.manualFill != null ? [s.manualFill] : [])).slice().sort((a, b) => a - b);

const CO2_FLAG = /^(Alarm CO₂|Vysoké CO₂)/;

/** Ponor (souhrn) → údaje pro náplně scrubberu. */
export const scrubDiveOfMeta = (m: Meta): ScrubDive => ({
  id: m.id, start: m.h.start, diveS: m.h.diveTimeS, total: m.h.scrub?.totalMin ?? 0, leftStart: m.h.scrub?.leftStartMin ?? 0, leftEnd: m.h.scrub?.leftEndMin ?? 0,
  co2Max: m.sum.co2Bad ? null : m.sum.co2Max, co2Flag: !!m.warns?.some((w) => CO2_FLAG.test(w.title)),
  coldMin: m.sum.coldMin, deepMin: m.sum.deepMin,
});

/** CC ponory počítače, se kterým byl poslední CC ponor (jeden rebreather = jeden scrubber). */
export function scrubMetas(metas: Meta[]): { serial: number | null; metas: Meta[] } {
  const cc = metas.filter((m) => isCC(m.h));
  const last = cc[cc.length - 1];
  if (!last) return { serial: null, metas: [] };
  return { serial: last.h.serial, metas: cc.filter((m) => m.h.serial === last.h.serial) };
}

/** Ruční výměna vápna k datu (výchozí dnes). */
export async function addManualFill(t: number = localNow()) {
  const s = getState().lb.settings;
  const list = [...manualFills(s).filter((x) => x !== t), t].sort((a, b) => a - b);
  await saveSettings({ scrubManual: list, manualFill: list[list.length - 1] });
}

/** Oprava času ruční výměny (A146): přesun z půlnoci za ranní ponor na staré náplni; zásoba vápna navázaná na výměnu se přesune s ní. */
export async function moveManualFill(from: number, to: number) {
  const s = getState().lb.settings;
  const list = [...new Set(manualFills(s).map((x) => (x === from ? to : x)))].sort((a, b) => a - b);
  const log = s.sorb?.log?.map((e) => (e.ref === from ? { ...e, ref: to } : e));
  await saveSettings({ scrubManual: list, manualFill: list[list.length - 1], ...(log ? { sorb: { ...s.sorb, log } } : {}) });
}

/** Zrušení ruční výměny (omyl). */
export async function removeManualFill(t: number) {
  const s = getState().lb.settings;
  const list = manualFills(s).filter((x) => x !== t);
  await saveSettings({ scrubManual: list, manualFill: list.length ? list[list.length - 1] : null });
}

/** Velikost náplně scrubberu (kg): zadaná v Nastavení scrubberu, jinak podle přístroje (X-CCR 3,3 kg). */
export function sorbFillKg(s: Settings, serial: number | null): number | null {
  return s.sorb?.fillKg ?? ccrModel(computerCfg(serial ?? 0)?.ccr).scrub?.kg ?? null;
}
/** Zásoba vápna (N15) z náplní aktuálního rebreatheru. */
export function sorbInfo(metas: Meta[], s: Settings): (SorbStock & { fillKg: number }) | { fillKg: number | null; none: true } {
  const sm = scrubMetas(metas), fillKg = sorbFillKg(s, sm.serial);
  const bs = scrubBatches(sm.metas.map(scrubDiveOfMeta), manualFills(s));
  const st = fillKg ? sorbStock(s.sorb?.log || [], bs.map((b) => b.from).filter((t): t is number => t != null), fillKg) : null;
  return st && fillKg ? { ...st, fillKg } : { fillKg, none: true };
}
/** Začátek aktuální náplně (pro zadání stavu zásoby „po“ ní). */
function curFill(metas: Meta[], s: Settings): number | null {
  const sm = scrubMetas(metas), bs = scrubBatches(sm.metas.map(scrubDiveOfMeta), manualFills(s));
  return bs.length ? bs[bs.length - 1].from ?? null : null;
}
/** Zadání stavu zásoby (kolik je doma teď, bez náplně ve scrubberu) nebo doplnění (nákup). */
export async function sorbEvent(kind: SorbEvent["kind"], kg: number) {
  const st = getState(), s = st.lb.settings;
  const e: SorbEvent = { at: localNow(), kg, kind, ...(kind === "set" ? { ref: curFill(st.metas, s) } : {}) };
  await saveSettings({ sorb: { ...s.sorb, log: [...(s.sorb?.log || []), e].slice(-50) } });
}
export async function setSorbFillKg(kg: number | undefined) {
  const s = getState().lb.settings;
  await saveSettings({ sorb: { ...s.sorb, fillKg: kg } });
}
