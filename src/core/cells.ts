// O₂ čidla: citlivost (mV/bar) z každého ponoru, linearita, rychlost reakce, odhad výměn a kalibrací.
import { DEC, LOC } from "../app/i18n";
import { isCC } from "./rig";
import { has, type Dive } from "./dive";
import { cellCalibration, injections } from "./analysis";

/** Údaje o čidlech z jednoho ponoru (pozice 1–3). */
export interface CellDive {
  mvBar: (number | null)[];  // citlivost v mV na 1 bar O₂ (= 1 / kalibrační faktor)
  lin: (number | null)[];    // poměr čidla vůči průměru při pO₂ > 1,15 ku 0,5–1,0 (1 = lineární; < 0,9 = current limiting)
  early: (number | null)[];  // podíl nárůstu po vstřiku O₂ v prvním vzorku (nižší = pomalejší čidlo)
}

const med = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

export function cellsOfDive(d: Dive): CellDive {
  // bez čidel O₂ (Gauge, OC…): pole mV v logu nejsou čidla – nic nevyhodnocovat
  if (!isCC(d.h) || !has(d, "cellsMv")) return { mvBar: [null, null, null], lin: [null, null, null], early: [null, null, null] };
  const cal = cellCalibration(d);
  const mvs = [d.s.mv1, d.s.mv2, d.s.mv3];
  const lin = mvs.map((mv, k) => {
    const c = cal[k];
    if (!c) return null;
    const hi: number[] = [], lo: number[] = [];
    for (let i = 0; i < mv.length; i++) {
      if (d.s.depth[i] < 1.5 || d.s.ppo2[i] <= 0 || ((d.s.st?.[i] ?? 0) & 0x10)) continue; // ne úseky na OC (A150)
      const r = (mv[i] * c) / d.s.ppo2[i];
      if (d.s.ppo2[i] > 1.15) hi.push(r); else if (d.s.ppo2[i] > 0.5 && d.s.ppo2[i] < 1.0) lo.push(r);
    }
    return hi.length >= 30 && lo.length >= 30 ? Math.round((med(hi) / med(lo)) * 100) / 100 : null;
  });
  const inj = injections(d);
  const idx = new Map(d.s.t.map((t, i) => [t, i]));
  const early = mvs.map((mv, k) => {
    const c = cal[k];
    if (!c) return null;
    const f: number[] = [];
    for (const x of inj) {
      const i = idx.get(x.t);
      if (i == null || i + 3 >= mv.length) continue;
      const tot = (mv[i + 3] - mv[i]) * c;
      if (tot < 0.03) continue;
      f.push(((mv[i + 1] - mv[i]) * c) / tot);
    }
    return f.length >= 5 ? Math.round(med(f) * 100) / 100 : null;
  });
  return { mvBar: cal.map((c) => (c ? Math.round((1 / c) * 10) / 10 : null)), lin, early };
}

export interface CellEvent { kind: "change" | "cal"; pos: number[]; index: number; tentative?: boolean } // index = pořadí ponoru (0 = nejstarší)

/** Najde pravděpodobné výměny čidel a kalibrace.
 *  Výměna: citlivost vyskočí nahoru o ≥ 10 % proti mediánu 3 předchozích ponorů a další ponor nový stav potvrdí
 *  (u posledního ponoru jen „možná“), nebo čidlo začne znovu dávat signál. Pokles citlivosti se jako výměna nebere – to je stárnutí.
 *  Kalibrace: posun citlivosti ≥ 1,5 % u aspoň dvou čidel. */
export function detectCellEvents(series: CellDive[]): CellEvent[] {
  const out: CellEvent[] = [];
  for (let n = 1; n < series.length; n++) {
    const changed: number[] = [], shifted: number[] = [];
    let tentative = false;
    for (let k = 0; k < 3; k++) {
      const cur = series[n].mvBar[k];
      if (cur == null) continue;
      const last = series[n - 1].mvBar[k];
      if (last == null) { changed.push(k + 1); continue; }
      const prev = series.slice(Math.max(0, n - 3), n).map((s) => s.mvBar[k]).filter((x): x is number => x != null);
      const ref = med(prev);
      const next = series[n + 1]?.mvBar[k];
      if ((cur - ref) / ref >= 0.1 && (cur - last) / last >= 0.08) {
        if (next == null) { changed.push(k + 1); tentative = true; }
        else if (Math.abs(next - cur) / cur < 0.06) changed.push(k + 1);
        else if (Math.abs(cur - last) / last >= 0.015) shifted.push(k + 1);
      } else if (Math.abs(cur - last) / last >= 0.015) shifted.push(k + 1);
    }
    if (changed.length) out.push({ kind: "change", pos: changed, index: n, tentative });
    else if (shifted.length >= 2) out.push({ kind: "cal", pos: shifted, index: n });
  }
  return out;
}

export interface CellThresholds { cellLifeM: number; cellMaxM: number; cellAirWarn: number; cellAirBad: number; cellDropPct: number; cellLinWarn: number }
export const DEFAULT_CELL_TH: CellThresholds = { cellLifeM: 12, cellMaxM: 18, cellAirWarn: 9, cellAirBad: 8, cellDropPct: 15, cellLinWarn: 0.9 };

export interface CellStatus { level: "ok" | "info" | "warn" | "bad"; reasons: string[] }

/** Stav čidla na pozici k z posledních ponorů. ageM = stáří od instalace (měsíce), madeM = od výroby, life = životnost čidla.
 *  ref = ponory starší 30–120 dní (pro pokles citlivosti; porovnává se medián s mediánem dvou posledních ponorů). */
/** Trend čidla od instalace: změna citlivosti (% za měsíc, lineární regrese), odhad měsíců do hranice na vzduchu, linearita na začátku a teď. */
export interface CellTrend { n: number; slopePctM: number | null; monthsToWarn: number | null; linFirst: number | null; linNow: number | null }
export function cellTrend(pts: { t: number; mv: number | null; lin: number | null }[], airWarn: number): CellTrend {
  const p = pts.filter((x) => x.mv != null) as { t: number; mv: number; lin: number | null }[];
  const lins = pts.map((x) => x.lin).filter((x): x is number => x != null);
  const linFirst = lins.length >= 3 ? med(lins.slice(0, 3)) : null, linNow = lins.length >= 3 ? med(lins.slice(-3)) : null;
  if (p.length < 5 || p[p.length - 1].t - p[0].t < 30 * 86400000) return { n: p.length, slopePctM: null, monthsToWarn: null, linFirst, linNow };
  const M = 30.44 * 86400000, xs = p.map((x) => (x.t - p[0].t) / M), ys = p.map((x) => x.mv);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
  const slope = sxx ? sxy / sxx : 0; // mV/bar za měsíc
  const now = my + slope * (xs[xs.length - 1] - mx);
  const monthsToWarn = slope < 0 ? Math.max(0, (now * 0.21 - airWarn) / (-slope * 0.21)) : null;
  return { n: p.length, slopePctM: Math.round((slope / my) * 1000) / 10, monthsToWarn: monthsToWarn != null ? Math.round(monthsToWarn * 10) / 10 : null, linFirst, linNow };
}
/** Varování z trendu (dřív, než se čidlo rozejde s ostatními): rychlý pokles citlivosti nebo zhoršující se linearita. */
export function trendReasons(tr: CellTrend): { level: "warn" | "info"; text: string }[] {
  const out: { level: "warn" | "info"; text: string }[] = [];
  if (tr.slopePctM != null && tr.slopePctM <= -2 && tr.monthsToWarn != null && tr.monthsToWarn <= 6)
    out.push({ level: "warn", text: `Citlivost klesá o ${Math.abs(tr.slopePctM).toString().replace(".", DEC)} % za měsíc – pod hranici na vzduchu zhruba za ${tr.monthsToWarn < 1 ? "méně než měsíc" : `${Math.round(tr.monthsToWarn)} měs.`}` });
  if (tr.linNow != null && tr.linFirst != null && tr.linNow < 0.95 && tr.linFirst - tr.linNow >= 0.03)
    out.push({ level: "warn", text: `Linearita se zhoršuje: ${tr.linFirst.toFixed(2).replace(".", DEC)} → ${tr.linNow.toFixed(2).replace(".", DEC)} (začínající current limiting)` });
  return out;
}

export function cellStatus(k: number, recent: CellDive[], th: CellThresholds, ageM: number | null, madeM: number | null, life: number | null, ref: CellDive[]): CellStatus {
  const reasons: string[] = [];
  let level: CellStatus["level"] = "ok";
  const up = (l: CellStatus["level"]) => { const o = ["ok", "info", "warn", "bad"]; if (o.indexOf(l) > o.indexOf(level)) level = l; };
  const last = recent[recent.length - 1];
  const mvb = last?.mvBar[k] ?? null;
  if (mvb != null) {
    const air = mvb * 0.21;
    if (air < th.cellAirBad) { up("bad"); reasons.push(`Jen ${air.toFixed(1).replace(".", DEC)} mV na vzduchu (hranice ${th.cellAirBad} mV)`); }
    else if (air < th.cellAirWarn) { up("warn"); reasons.push(`${air.toFixed(1).replace(".", DEC)} mV na vzduchu – pod ${th.cellAirWarn} mV`); }
    const refV = ref.map((r) => r.mvBar[k]).filter((x): x is number => x != null);
    const curV = recent.slice(-2).map((r) => r.mvBar[k]).filter((x): x is number => x != null);
    if (refV.length && curV.length) {
      const a = med(refV), b = curV.reduce((x, y) => x + y, 0) / curV.length;
      const drop = ((a - b) / a) * 100;
      if (drop >= th.cellDropPct) { up("warn"); reasons.push(`Citlivost klesla o ${Math.round(drop)} % proti ponorům před 1–4 měsíci`); }
    }
  } else if (last) { up("warn"); reasons.push("V posledním ponoru bez signálu"); }
  const lin = last?.lin[k];
  if (lin != null && lin < th.cellLinWarn) { up("bad"); reasons.push(`Podezření na current limiting – při vysokém pO₂ ukazuje o ${Math.round((1 - lin) * 100)} % méně`); }
  const lifeM = life || th.cellLifeM;
  // stáří samo o sobě nikdy není červené – jen oranžové, dokud čidlo dává funkční hodnoty
  const fine = level === "ok" || level === "info";
  const tail = fine ? ", hodnoty zatím v pořádku" : "";
  if (ageM != null && ageM >= th.cellMaxM) { up("warn"); reasons.push(`Za životností: ${Math.floor(ageM)} měsíců od výměny (max. ${th.cellMaxM})${tail}`); }
  else if (ageM != null && ageM >= lifeM) { up("warn"); reasons.push(`Za životností: ${Math.floor(ageM)} měsíců od výměny (životnost ${lifeM})${tail}`); }
  if (madeM != null && madeM >= th.cellMaxM) { up("warn"); reasons.push(`Za životností: ${Math.floor(madeM)} měsíců od výroby (max. ${th.cellMaxM})${tail}`); }
  return { level, reasons };
}

/**
 * Upozornění na čidla v konkrétním ponoru podle vývoje citlivosti proti vlastní historii.
 * Nové čidlo je vždy citlivější než stará, proto samotný rozdíl proti ostatním není problém.
 *  – červená: pokles ≥ 25 % proti ponorům před 1–4 měsíci, na vzduchu < cellAirBad nebo current limiting
 *  – oranžová (stárnutí): pokles 10–25 % nebo na vzduchu < cellAirWarn
 *  – modrá: čidlo o > 20 % slabší než ostatní, ale proti své historii skoro nekleslo
 */
/** Začátek instalace čidla na pozici v čase t (místní čas jako UTC s) podle evidence čidel; null = neevidované. */
export function cellInstalledAt(cells: { pos: number; installed: string; removed?: string }[], pos: number, t: number): number | null {
  const ds = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, (m || 1) - 1, d || 1) / 1000; };
  const c = cells.filter((x) => x.pos === pos && x.installed && ds(x.installed) <= t && (!x.removed || ds(x.removed) + 86400 > t))
    .sort((a, b) => ds(b.installed) - ds(a.installed))[0];
  return c ? ds(c.installed) : null;
}

/** Upozornění na čidla v ponoru. Srovnání s historií jen s ponory téhož počítače a téhož čidla (od jeho instalace) – A158. */
export function cellDiveWarnings(series: { start: number; cells: CellDive; h?: { serial: number } }[], i: number, th: CellThresholds, installedAt?: (pos: number, t: number) => number | null): { level: "bad" | "warn" | "info"; title: string; text: string }[] {
  const out: { level: "bad" | "warn" | "info"; title: string; text: string }[] = [];
  const cur = series[i]?.cells;
  if (!cur) return out;
  const DAYS = 86400;
  const now = series[i].start;
  for (let k = 0; k < 3; k++) {
    const v = cur.mvBar[k];
    if (v == null) continue;
    // pokles proti vlastní historii, očištěný o společný posun všech čidel (kalibrace, teplota)
    const dropOf = (j: number) => {
      const x = cur.mvBar[j];
      if (x == null) return null;
      const since = installedAt?.(j + 1, now) ?? -Infinity, ser = series[i].h?.serial;
      const same = (s: { start: number; h?: { serial: number } }) => s.start >= since && (ser == null || s.h?.serial == null || s.h.serial === ser);
      let ref = series.filter((s) => s.start <= now - 30 * DAYS && s.start >= now - 120 * DAYS && same(s)).map((s) => s.cells.mvBar[j]).filter((y): y is number => y != null);
      if (!ref.length) ref = series.slice(Math.max(0, i - 3), i).filter(same).map((s) => s.cells.mvBar[j]).filter((y): y is number => y != null);
      return ref.length ? (med(ref) - x) / med(ref) : null;
    };
    const own = dropOf(k) ?? 0;
    const od = [0, 1, 2].filter((j) => j !== k).map(dropOf).filter((x): x is number => x != null);
    const common = od.length ? Math.max(0, Math.min(...od, own)) : 0;
    const drop = own - common;
    const air = v * 0.21;
    const others = cur.mvBar.filter((x, j): x is number => j !== k && x != null);
    const dev = others.length ? (v - others.reduce((a, b) => a + b, 0) / others.length) / (others.reduce((a, b) => a + b, 0) / others.length) : 0;
    const lin = cur.lin[k];
    const airTxt = air.toLocaleString(LOC, { maximumFractionDigits: 1 });
    if (drop >= 0.25 || air < th.cellAirBad || (lin != null && lin < th.cellLinWarn))
      out.push({ level: "bad", title: `Problém s čidlem ${k + 1}`, text: [
        drop >= 0.25 ? `Citlivost prudce klesla o ${Math.round(drop * 100)} %` : "",
        air < th.cellAirBad ? `na vzduchu jen ${airTxt} mV` : "",
        lin != null && lin < th.cellLinWarn ? `při vysokém pO₂ ukazuje o ${Math.round((1 - lin) * 100)} % méně (current limiting)` : "",
      ].filter(Boolean).join(", ") + ". Vyměň čidlo." });
    else if (drop >= 0.1 || air < th.cellAirWarn)
      out.push({ level: "warn", title: `Možný problém s čidlem ${k + 1}`, text: (drop >= 0.1 ? `Citlivost klesla o ${Math.round(drop * 100)} % proti ponorům před 1–4 měsíci (stárnutí)` : `Na vzduchu jen ${airTxt} mV (stárnutí)`) + ". Plánuj výměnu." });
    else if (dev <= -0.2)
      out.push({ level: "info", title: `Možný problém s čidlem ${k + 1}`, text: `Dává o ${Math.round(-dev * 100)} % méně mV než ostatní čidla (${Math.round(v)} vs. ${Math.round(others.reduce((a, b) => a + b, 0) / others.length)} mV při 1 bar O₂). Sleduj vývoj.` });
  }
  return out;
}

/**
 * Sloučí upozornění, která se týkají stejného O₂ čidla (odchylka v ponoru + problém z historie čidla), do jednoho:
 * úroveň podle nejzávažnějšího, popisy pod sebou, na závěr jedno doporučení.
 */
export function mergeCellAlerts<T extends { level: string; title: string; text: string }>(as: T[]): { level: string; title: string; text: string; parts?: string[] }[] {
  const rank: Record<string, number> = { bad: 3, warn: 2, info: 1 };
  const cellOf = (t: string) => /(?:nefunkční čidlo|s čidlem) (\d)/.exec(t)?.[1];
  const groups = new Map<string, T[]>();
  for (const a of as) { const c = cellOf(a.title); if (c) groups.set(c, [...(groups.get(c) || []), a]); }
  const out: { level: string; title: string; text: string; parts?: string[] }[] = [];
  const done = new Set<string>();
  const strip = (t: string) => t.replace(/\s*(Vyměň čidlo|Zkontroluj nebo vyměň čidlo|Plánuj výměnu|Sleduj vývoj)\.\s*$/, "").replace(/\.$/, "") + ".";
  for (const a of as) {
    const c = cellOf(a.title);
    if (!c || (groups.get(c)!.length < 2)) { out.push(a); continue; }
    if (done.has(c)) continue;
    done.add(c);
    const g = [...groups.get(c)!].sort((x, y) => (rank[y.level] || 0) - (rank[x.level] || 0));
    const level = g[0].level;
    const parts = g.map((x) => /nefunkční čidlo/.test(x.title) ? strip(x.text.replace(/^Čidlo \d se odchyluje od ostatních – /, "V ponoru se odchyluje od ostatních – ")) : strip(x.text));
    const rec = level === "bad" ? "Vyměň čidlo." : level === "warn" ? "Zkontroluj nebo vyměň čidlo." : "Sleduj vývoj.";
    out.push({ level, title: level === "bad" ? `Problém s čidlem ${c}` : `Podezření na nefunkční čidlo ${c}`, text: [...parts, rec].join(" "), parts: [...parts, rec] });
  }
  return out;
}
