// Scrubber v aplikaci: ponory pro výpočet náplní (CC ponory počítače z posledního CC ponoru) a ruční výměny vápna.
import { isCC } from "../core/rig";
import type { ScrubDive } from "../core/scrubber";
import type { Meta, Settings } from "./model";
import { getState, localNow, saveSettings } from "./store";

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

/** Zrušení ruční výměny (omyl). */
export async function removeManualFill(t: number) {
  const s = getState().lb.settings;
  const list = manualFills(s).filter((x) => x !== t);
  await saveSettings({ scrubManual: list, manualFill: list.length ? list[list.length - 1] : null });
}
