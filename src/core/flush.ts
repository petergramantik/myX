// N5: kontrola O₂ čidel proplachem diluentem. Po plném proplachu smyčky má pO₂ odpovídat diluentu: FO₂ × okolní tlak.
// Hodnoty čidel z logu jsou mV × kalibrace odvozená z průměrného pO₂ Petrelu (skutečnou kalibraci drží deska SOLO),
// pO₂ počítače je hodnota, kterou Petrel ukazoval. Detekce je přísná – raději proplach vynechat než vyhodnotit částečný:
//  • pO₂ se za ≤ 40 s posune aspoň o 0,15 bar k hodnotě diluentu (předtím od ní ≥ 0,2 bar),
//  • aspoň jedno čidlo se k ní přiblíží na ≤ 0,05 bar (jinak částečný proplach – nedá se odlišit od vadného čidla),
//  • hloubka se nezmění o víc než 2 m (vyloučí sestup, kdy se smyčka diluentu blíží sama),
//  • s tlakem diluentu v logu: pokles aspoň 2 bar (proplach spotřebuje plyn),
//  • nárůst k diluentu (diluent „bohatší“ než smyčka) se musí ustálit a nesmí ho provázet pokles tlaku O₂ – jinak jde o dávku O₂.
// Literatura: Silent Diving (diluent flush), Divesoft support, US 8820135 (validace čidla dávkou diluentu) – viz znalostní báze.
import { cellCalibration, dilPo2 } from "./analysis";
import { has, type Dive } from "./dive";
import { ocSegments } from "./ocswitch";
import { isCC } from "./rig";

export interface Flush {
  /** začátek proplachu (s) a hloubka (m) */ t: number; depth: number;
  /** diluent O₂/He (%) a očekávané pO₂ (bar) */ dil: string; exp: number;
  /** pO₂ počítače (bar) po proplachu */ comp: number;
  /** pO₂ jednotlivých čidel po proplachu (bar), null = čidlo bez signálu */ cells: (number | null)[];
  /** odchylka čidel od očekávané hodnoty (bar) */ dev: (number | null)[];
  /** zpoždění čidel za nejrychlejším (s) – do 90 % vlastní změny */ lag: (number | null)[];
}

/** Hranice odchylky čidla po proplachu: 0,1 bar a zároveň 10 % očekávané hodnoty. */
export const FLUSH_TOL = { bar: 0.1, rel: 0.1 };
export const flushBad = (dev: number | null, exp: number) => dev != null && Math.abs(dev) >= FLUSH_TOL.bar && Math.abs(dev) >= FLUSH_TOL.rel * exp;

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Plné proplachy diluentem v ponoru s vyhodnocením čidel. */
export function dilFlushes(d: Dive): Flush[] {
  if (!isCC(d.h) || !has(d, "cellsMv")) return [];
  const s = d.s, cal = cellCalibration(d), n = s.t.length, out: Flush[] = [];
  if (cal.every((c) => !c)) return [];
  const oc = ocSegments(d);
  const inOc = (t: number) => oc.some((x) => t >= x.from - 10 && t <= x.to + 10);
  const cellAt = (k: number, i: number) => (cal[k] ? [s.mv1, s.mv2, s.mv3][k][i] * cal[k]! : null);
  let next = 0;
  for (let i = 1; i < n; i++) {
    if (s.t[i] < next || s.t[i] > d.h.diveTimeS || s.depth[i] < 3 || inOc(s.t[i])) continue;
    const exp0 = dilPo2(d, i);
    if (!(exp0 > 0)) continue;
    const pre = s.ppo2[i - 1], gap = pre - exp0, dir = gap > 0 ? -1 : 1; // -1 = pO₂ klesá k diluentu
    if (Math.abs(gap) < 0.2) continue;
    // první vzorek, kde je některé čidlo u hodnoty diluentu
    let hit = -1;
    for (let k = i; k < n && s.t[k] <= s.t[i] + 40; k++) {
      const e = dilPo2(d, k);
      if ([0, 1, 2].some((c) => { const v = cellAt(c, k); return v != null && Math.abs(v - e) <= 0.05; })) { hit = k; break; }
    }
    if (hit < 0) continue;
    if ((s.ppo2[hit] - pre) * dir < 0.15) continue;
    const end = Math.min(n - 1, hit + 3); // ještě 15 s na pomalejší čidla
    if (Math.max(...s.depth.slice(i - 1, end + 1)) - Math.min(...s.depth.slice(i - 1, end + 1)) > 2) continue;
    const p0 = s.dil[Math.max(0, i - 2)], p1 = s.dil[Math.min(n - 1, end + 2)];
    if (p0 != null && p1 != null && p0 >= 20 && p1 >= 20 && p0 - p1 < 2) continue;
    // současný pokles tlaku O₂ = dávka O₂ (pO₂ jen prochází hodnotou diluentu), ne proplach
    const o0 = s.o2p[Math.max(0, i - 2)], o1 = s.o2p[Math.min(n - 1, end + 2)];
    if (dir > 0 && o0 != null && o1 != null && o0 >= 20 && o1 >= 20 && o0 - o1 >= 2) continue;
    // u nárůstu ustálení: medián čidel se po dosažení diluentu skoro nemění (dávka O₂ by pO₂ hnala dál přes diluent);
    // u poklesu ne – tam pO₂ po proplachu zvedá solenoid a dávka O₂ by šla proti směru
    const medAt = (j: number) => { const v = [0, 1, 2].map((c) => cellAt(c, j)).filter((x): x is number => x != null).sort((a, b) => a - b); return v[v.length >> 1]; };
    if (dir > 0) { const pl = [hit, hit + 1].filter((j) => j < n).map(medAt); if (pl.length < 2 || Math.abs(pl[1] - pl[0]) > 0.05) continue; }
    // hodnota po proplachu: krajní hodnota ve směru proplachu (než solenoid / ruční dávka pO₂ zase posune)
    const ext = (v: (number | null)[]) => { const xs = v.filter((x): x is number => x != null); return xs.length ? (dir < 0 ? Math.min(...xs) : Math.max(...xs)) : null; };
    // bod obratu průměru (nejblíž diluentu), čidla do 10 s po něm – pak už pO₂ posouvá solenoid nebo ruční dávka
    let m = i; for (let j = i; j <= end; j++) if ((s.ppo2[j] - s.ppo2[m]) * dir > 0) m = j;
    const stop = Math.min(n - 1, m + 2);
    const win = (f: (j: number) => number | null) => Array.from({ length: stop - i + 1 }, (_, q) => f(i + q));
    // začátek proplachu: poslední vzorek před dosažením diluentu, kdy pO₂ ještě bylo na původní hodnotě
    let i0 = i; for (let j = i; j < hit; j++) if (Math.abs(s.ppo2[j] - pre) < 0.05) i0 = j;
    const kHit = i0 + 1;
    const exp = r2(dilPo2(d, hit));
    const cells = [0, 1, 2].map((c) => { const v = ext(win((j) => cellAt(c, j))); return v == null ? null : r2(v); });
    // zpoždění: čas do 90 % vlastní změny čidla
    const t90 = [0, 1, 2].map((c) => {
      const a = cellAt(c, kHit - 1), b = cells[c];
      if (a == null || b == null || Math.abs(b - a) < 0.1) return null;
      for (let j = kHit; j <= stop; j++) { const v = cellAt(c, j)!; if ((v - a) / (b - a) >= 0.9) return s.t[j] - s.t[kHit - 1]; }
      return null;
    });
    const fastest = Math.min(...t90.filter((x): x is number => x != null));
    out.push({
      t: s.t[i0], depth: Math.round(s.depth[hit] * 10) / 10, dil: `${s.o2[hit]}/${s.he[hit]}`, exp,
      comp: r2(ext(win((j) => s.ppo2[j]))!), cells, dev: cells.map((v) => (v == null ? null : r2(v - exp))),
      lag: t90.map((x) => (x == null || !Number.isFinite(fastest) ? null : x - fastest)),
    });
    next = s.t[stop] + 120;
    i = stop;
  }
  return out;
}
