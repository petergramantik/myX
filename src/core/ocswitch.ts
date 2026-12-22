// Přepnutí CC → OC (bailout) během CC ponoru: úseky z logu a úprava ponoru, když potápěč potvrdí, že šlo o omyl.
// Stavový příznak vzorku bit 0x10 = počítač v režimu OC (ověřeno: ponor 18. 12. 2026 + tlačítko Switch CC>OC, Radek #76, #88).
import type { Dive } from "./dive";
import { uD } from "./units";

export const OC_BIT = 0x10;
/** Obrazovka „Switch CC>OC / OC>CC“ v záznamu tlačítek (pravé tlačítko na ní = přepnutí). */
export const SCR_SWITCH = 8;

/** Úsek ponoru, kdy byl počítač v režimu OC. Časy v s od začátku ponoru. */
export interface OcSeg {
  from: number; to: number;
  /** plyn OC (bailout), který počítač použil na začátku úseku */ o2: number; he: number;
  /** stisk „Switch CC>OC“ a „Switch OC>CC“ (pokud je v záznamu tlačítek) */ on?: number; off?: number;
  maxDepth: number;
  /** max. pO₂, které počítač v úseku ukazoval (vypočtené z plynu OC) a O₂ diluentu před přepnutím */ po2Max: number; dilO2: number | null;
}

/** Úseky OC v CC ponoru (sloučí krátké mezery do 15 s). */
export function ocSegments(d: Dive): OcSeg[] {
  if (d.h.mode !== "CCR") return [];
  const s = d.s, out: OcSeg[] = [];
  let cur: OcSeg | null = null;
  for (let i = 0; i < s.t.length; i++) {
    const oc = (s.st[i] & OC_BIT) !== 0;
    if (oc) {
      if (cur && s.t[i] - cur.to <= 15) { cur.to = s.t[i]; cur.maxDepth = Math.max(cur.maxDepth, s.depth[i]); }
      else { cur = { from: s.t[i], to: s.t[i], o2: s.o2[i], he: s.he[i], maxDepth: s.depth[i], po2Max: s.ppo2[i], dilO2: i > 0 && !(s.st[i - 1] & OC_BIT) ? s.o2[i - 1] : null }; out.push(cur); }
      cur.po2Max = Math.max(cur.po2Max, s.ppo2[i]);
    }
  }
  const sw = d.buttons.filter((b) => b.btn === 1 && b.from === SCR_SWITCH);
  for (const g of out) {
    g.on = sw.filter((b) => b.t <= g.from + 5 && b.t >= g.from - 90).pop()?.t;
    g.off = sw.find((b) => b.t >= g.to - 30 && b.t <= g.to + 30)?.t;
  }
  return out;
}

export type OcAnswer = "mistake" | "real";
/** Informace o OC úsecích připojená k ponoru aplikací (odpověď potápěče). */
export interface OcInfo { segs: OcSeg[]; ans?: OcAnswer }

/** Čas t leží v některém úseku OC (s rezervou po konci – počítač dobíhá hlášení). */
const inSeg = (segs: OcSeg[], t: number, after = 0) => segs.some((g) => t >= g.from - 15 && t <= g.to + after);

/** Kalibrace čidel (bar/mV) z CC vzorků mimo OC: medián pO₂ / mV. */
function cellFactors(d: Dive, segs: OcSeg[]): (number | null)[] {
  const s = d.s, mv = [s.mv1, s.mv2, s.mv3];
  return mv.map((arr) => {
    const r: number[] = [];
    for (let i = 0; i < s.t.length; i++) if (!inSeg(segs, s.t[i], 30) && s.ppo2[i] > 0.3 && s.ppo2[i] < 2.4 && arr[i] > 5) r.push(s.ppo2[i] / arr[i]);
    if (r.length < 20) return null;
    r.sort((a, b) => a - b);
    return r[r.length >> 1];
  });
}

/**
 * Ponor po potvrzení, že přepnutí na OC byl omyl (potápěč dýchal dál ze smyčky):
 * pO₂ v úsecích OC z čidel (hlasování = medián), plyn = diluent před přepnutím, příznak OC zrušen,
 * alarmy a varování vysokého pO₂ z úseku vyřazeny (počítač ukazoval vypočtené pO₂ plynu OC, ne smyčku).
 */
export function applyOcMistake(d: Dive, segs: OcSeg[]): Dive {
  if (!segs.length) return d;
  const s = { ...d.s, ppo2: [...d.s.ppo2], o2: [...d.s.o2], he: [...d.s.he], st: [...d.s.st] };
  const f = cellFactors(d, segs);
  for (const g of segs) {
    const i0 = s.t.findIndex((t) => t >= g.from);
    const base = i0 > 0 ? i0 - 1 : s.t.findIndex((t, i) => t > g.to && !(s.st[i] & OC_BIT));
    for (let i = Math.max(0, i0); i < s.t.length && s.t[i] <= g.to; i++) {
      const v = [d.s.mv1[i], d.s.mv2[i], d.s.mv3[i]].map((m, k) => (f[k] != null && m > 0 ? m * f[k]! : null)).filter((x): x is number => x != null).sort((a, b) => a - b);
      if (v.length) s.ppo2[i] = Math.round(v[(v.length - 1) >> 1] * 100) / 100;
      if (base >= 0) { s.o2[i] = d.s.o2[base]; s.he[i] = d.s.he[base]; }
      s.st[i] = s.st[i] & ~OC_BIT;
    }
  }
  const alarms = d.alarms.filter((a) => !(a.kind === "po2high" && inSeg(segs, a.start, 30)));
  // varování „vysoké pO₂“ (bajt 7 0x10) zobrazené v úseku OC – jen pokud nenese i jiný bit (např. CNS)
  const onlyPo2Hi = (p: string) => { const b = p.split(" ").map((x) => parseInt(x, 16)); return b[7] === 0x10 && b.every((v, k) => k === 7 || k === 3 || v === 0); };
  // začátek varování („0“) v úseku OC zahodit i s jeho koncem („1“/„2“, i oba ve stejném okamžiku); pozdější
  // skutečná varování zůstanou (A162 – dřív se párovalo podle lichého počtu záznamů)
  let open = false, closedAt: number | null = null;
  const events = d.events.filter((e) => {
    const k = String(e.kind);
    if (!(k === "0" || k === "1" || k === "2") || !onlyPo2Hi(e.payload)) return true;
    if (k === "0") { if (inSeg(segs, e.t, 30)) { open = true; closedAt = null; return false; } open = false; closedAt = null; return true; }
    if (open || closedAt === e.t) { open = false; closedAt = e.t; return false; }
    return !inSeg(segs, e.t, 30);
  });
  return { ...d, s, alarms, events };
}

/** Text úseku pro kartu a dotaz: „0′07″–6′34″ na plyn 99/0, potápěč přitom až v 40 m“. */
export function ocSegText(g: OcSeg, mmss: (t: number) => string): string {
  const a = g.on ?? g.from, b = g.off ?? g.to;
  return `${mmss(a)}–${mmss(b)} na plyn ${g.o2}/${g.he}, potápěč přitom až v ${uD(g.maxDepth, (n) => String(Math.round(n)))}`;
}
