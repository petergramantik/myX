// Ruční kalibrace čidel O₂ (log Petrelu skutečnou kalibraci neukládá – datum se jinak odvozuje z posunu citlivosti).
import type { Co2Cal, Settings } from "./model";
import { getState, saveSettings } from "./store";

/** Ruční kalibrace O₂ (od nejstarší); starší nastavení mělo jen potvrzení data. */
export const o2Cals = (s: Settings): Co2Cal[] =>
  (s.o2CalList ?? (s.o2Cal ? [{ date: s.o2Cal.date, gas: "O₂" }] : [])).slice().sort((a, b) => a.date.localeCompare(b.date));

/** Zapíše ruční kalibraci (stejné datum se přepíše). */
export async function addO2Cal(date: string, gas: string) {
  const list = [...o2Cals(getState().lb.settings).filter((c) => c.date !== date), { date, gas }].sort((a, b) => a.date.localeCompare(b.date));
  await saveSettings({ o2CalList: list, o2Cal: { date: list[list.length - 1].date } });
}

export async function removeO2Cal(date: string) {
  const list = o2Cals(getState().lb.settings).filter((c) => c.date !== date);
  await saveSettings({ o2CalList: list, o2Cal: list.length ? { date: list[list.length - 1].date } : null });
}
