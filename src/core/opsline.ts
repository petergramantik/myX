// Časová osa obsluhy počítače: přepnutí CC ↔ OC (bailout), výběr plynu, změny setpointu.
import { LOC } from "../app/i18n";
import { setpointChanges } from "./analysis";
import { OC_BIT } from "./ocswitch";
import { has, type Dive } from "./dive";

/** Obrazovka seznamu plynů v „Select Gas“ (pravé tlačítko na ní = výběr plynu; ponor 18. 12. 2026). */
const SCR_GAS_LIST = 220;

export interface OpItem { t: number; kind: "oc" | "cc" | "gas" | "sp"; text: string; depth: number; manual: boolean }

/** Kroky obsluhy v pořadí času (z původních vzorků – u potvrzeného omylu s OC je ponor upravený, úseky nese d.oc). */
export function operationTimeline(d: Dive): OpItem[] {
  if (!has(d, "buttons")) return [];
  const s = d.s, out: OpItem[] = [];
  const at = (t: number) => { const i = s.t.findIndex((x) => x >= t); return i < 0 ? s.t.length - 1 : i; };
  const dep = (t: number) => Math.round(s.depth[at(t)] * 10) / 10;
  const btn = (scr: number, t: number, back = 40, fwd = 5) => d.buttons.filter((b) => b.btn === 1 && b.from === scr && b.t >= t - back && b.t <= t + fwd).pop()?.t;
  // CC ↔ OC: úseky z aplikace (d.oc), jinak ze vzorků
  const segs = d.oc?.segs ?? [];
  if (segs.length) {
    for (const g of segs) {
      const on = g.on ?? g.from, off = g.off ?? g.to;
      out.push({ t: on, kind: "oc", text: d.oc?.ans === "mistake" ? `Switch CC>OC (bailout) – plyn ${g.o2}/${g.he}, omyl` : `Switch CC>OC (bailout) – plyn ${g.o2}/${g.he}`, depth: dep(on), manual: g.on != null });
      out.push({ t: off, kind: "cc", text: "Switch OC>CC – zpět na smyčku", depth: dep(off), manual: g.off != null });
    }
  }
  const ocAt = (t: number) => segs.some((g) => t >= g.from - 10 && t <= g.to + 10);
  // výběr plynu (změna O₂/He ve vzorcích mimo hranice úseků OC); v úseku OC upraveném po omylu se plyny nevidí – doplní se z tlačítek
  for (let i = 1; i < s.t.length; i++) {
    if (s.o2[i] === s.o2[i - 1] && s.he[i] === s.he[i - 1]) continue;
    if (segs.some((g) => Math.abs(s.t[i] - g.from) <= 30 || Math.abs(s.t[i] - g.to) <= 30)) continue;
    const bt = btn(SCR_GAS_LIST, s.t[i]);
    out.push({ t: bt ?? s.t[i], kind: "gas", text: (s.st[i] & OC_BIT) || ocAt(s.t[i]) ? `Výběr plynu ${s.o2[i]}/${s.he[i]} v OC` : `Výběr plynu ${s.o2[i]}/${s.he[i]}`, depth: dep(bt ?? s.t[i]), manual: bt != null });
  }
  if (d.oc?.ans === "mistake") for (const b of d.buttons.filter((b) => b.btn === 1 && b.from === SCR_GAS_LIST && ocAt(b.t)))
    out.push({ t: b.t, kind: "gas", text: "Výběr plynu v OC", depth: dep(b.t), manual: true });
  // setpoint (jen v CC)
  for (const c of setpointChanges(d)) {
    if (ocAt(c.t)) continue;
    const f = (v: number) => v.toLocaleString(LOC, { maximumFractionDigits: 2 });
    out.push({ t: c.t, kind: "sp", text: `Setpoint ${f(c.from)} → ${f(c.to)}`, depth: c.depth, manual: c.manual });
  }
  return out.filter((x) => x.t >= 0 && x.t <= d.h.diveTimeS + 60).sort((a, b) => a.t - b.t);
}
