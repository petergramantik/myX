// Okno Varování: všechna upozornění seskupená podle objektu (scrubber, čidla, CO₂, baterie, dotazy na výměnu čidla).
import { manualFills, scrubMetas } from "../app/scrub";
import { isCC } from "../core/rig";
import { alerts, scrubberInfo } from "../core/analysis";
import { compName, localNow } from "../app/store";
import { noteWarns } from "../app/noteWarns";
import { isHiddenW } from "../core/tags";
import { CellPrompt, useCells, useCo2 } from "./Cells";
import { useBatteries } from "./Batteries";
import { SetLink, fmtDate, go, num, useStore, type Screen } from "./common";
import { expiring } from "./cv";
import { LOC } from "../app/i18n";
const fmtIso = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(LOC);

type Level = "bad" | "warn" | "info";
export interface WarnGroup { key: string; title: string; level: Level; items: { level: Level; text: string }[]; to?: Screen; prompts: ReturnType<typeof useCells>["prompts"] }
const RANK: Record<Level, number> = { bad: 0, warn: 1, info: 2 };
const DAY = 86400;

export function useWarnings() {
  const st = useStore();
  const c = useCells();
  const b = useBatteries();
  const co2 = useCo2();
  const th = st.lb.settings.th;
  const groups = new Map<string, WarnGroup>();
  const add = (key: string, title: string, level: Level, text: string, to?: Screen) => {
    const g = groups.get(key) || { key, title, level, items: [], to, prompts: [] };
    if (text) g.items.push({ level, text });
    if (RANK[level] < RANK[g.level]) g.level = level;
    groups.set(key, g);
  };
  // scrubber a čidla jen u ponorů s čidly O₂ (CC mód) – Gauge / OC je nemá
  const ccMetas = st.metas.filter((m) => isCC(m.h));
  const sch = scrubMetas(st.metas).metas.map((m) => m.h);
  const sc = sch.length ? scrubberInfo(sch, localNow(), th, st.guest ? null : manualFills(st.lb.settings)) : null;
  for (const a of sc?.alerts || []) add("scrub", "Scrubber", a.level, `${a.title}: ${a.text}`, { t: "scrub" });
  // poslední ponor: bailout a SurfGF při vynoření (podle údajů v „Lahve a spotřeba“ a nastavení)
  const lastDive = st.metas[st.metas.length - 1];
  if (lastDive && !st.guest) for (const w of noteWarns(lastDive, st.lb.notes[lastDive.id], st.lb.settings).filter((w) => !isHiddenW(w.title, st.lb.notes[lastDive.id]?.hideW)))
    add("lastdive", "Poslední ponor", w.level, `${w.title} (${fmtDate(lastDive.start)}): ${w.text}`, { t: "dive", id: lastDive.id });
  if (ccMetas.length) c.status.forEach((s, k) => s.reasons.forEach((r) => {
    if (s.level !== "ok") add("cell" + (k + 1), `Čidlo ${k + 1}`, s.level === "info" ? "info" : s.level, r, { t: "cells", pos: k + 1 });
  }));
  for (const p of ccMetas.length ? c.prompts.filter((p) => c.now - p.meta.start < 400 * DAY && isCC(p.meta.h)) : []) {
    add("cell" + p.pos, `Čidlo ${p.pos}`, "info", "", { t: "cells", pos: p.pos });
    groups.get("cell" + p.pos)!.prompts.push(p);
  }
  // CO₂ podle stavu čidla u posledního ponoru (A148): porucha = bez varování, podezřelé = žlutě; skrytá upozornění ponoru platí
  const last = co2.last, hideCo2 = last ? st.lb.notes[last.id]?.hideW : undefined;
  if (last && co2.lastSt === "suspect")
    add("co2", "Čidlo CO₂", "warn", `Podezřelá hodnota CO₂ v posledním ponoru (${fmtDate(last.start)}): maximum ${num(last.sum.co2Max ?? 0, 1)} mbar – nejspíš chyba čidla. Potvrď nebo označ poruchu v detailu ponoru.`, { t: "dive", id: last.id });
  else if (last && co2.lastSt !== "fault") {
    if (last.sum.co2Max != null && last.sum.co2Max >= th.co2Mbar && !isHiddenW("Vysoké CO₂", hideCo2))
      add("co2", "Čidlo CO₂", "bad", `Vysoké CO₂ v posledním ponoru (${fmtDate(last.start)}): maximum ${num(last.sum.co2Max, 1)} mbar.`, { t: "dive", id: last.id });
    if (last.sum.co2AlarmN > 0 && !isHiddenW("Alarm CO₂ z počítače", hideCo2))
      add("co2", "Čidlo CO₂", "bad", `Alarm CO₂ z počítače v posledním ponoru: ${last.sum.co2AlarmN}× (celkem ${last.sum.co2AlarmS < 60 ? "pod 1 min" : Math.round(last.sum.co2AlarmS / 60) + " min"}).`, { t: "dive", id: last.id });
  }
  if (last?.sum.co2Bad && !co2.recal) add("co2", "Čidlo CO₂", "warn", `Nejspíš podhodnocuje – v posledním ponoru ukazovalo v hloubce přesnou nulu (oříznutá nula). Zkontroluj kalibraci.`, { t: "co2" });
  for (const a of b.petrelAlerts) add("petrel", "Petrel – baterie", a.level, `${a.title}: ${a.text}`, { t: "bats" });
  for (const x of b.head) for (const r of x.reasons) add("head" + x.pos, `Hlava – baterie ${x.pos}${x.role ? ` (${x.role})` : ""}`, x.suspect && r.startsWith("Alarm") ? "bad" : "warn", r, { t: "bats", pos: x.pos });
  // baterie dalších počítačů (jiné sériové číslo než poslední ponor)
  const lastSer = st.metas[st.metas.length - 1]?.h.serial;
  const bySer = new Map<number, typeof st.metas>();
  for (const m of st.metas) if (m.h.serial !== lastSer) bySer.set(m.h.serial, [...(bySer.get(m.h.serial) || []), m]);
  for (const [ser, ms] of bySer) for (const a of alerts(ms.map((m) => m.h), localNow(), th, null, st.lb.settings.batSwap?.[String(ser)]).filter((a) => a.kind === "battery"))
    add("pc" + ser, `Baterie – ${compName(ser)}`, a.level, `${a.title}: ${a.text}`);
  // N16: konec platnosti pojištění a certifikací (≤ 30 dní)
  if (!st.guest) for (const x of expiring(st.lb.profile)) add("profile", "Profil", x.days < 0 ? "bad" : "warn", x.days < 0 ? `${x.what}: platnost skončila ${fmtIso(x.until)}.` : `${x.what}: platnost končí ${fmtIso(x.until)} (za ${x.days} ${x.days === 1 ? "den" : x.days >= 2 && x.days <= 4 ? "dny" : "dní"}).`, { t: "profile" });
  const list = [...groups.values()].sort((x, y) => RANK[x.level] - RANK[y.level]);
  return { list, count: list.length, worst: list[0]?.level ?? null };
}

export function WarningsScreen() {
  const w = useWarnings();
  return (
    <div className="screen">
      {!w.count && <p className="muted center big">✓ Žádná varování</p>}
      {w.list.map((g) => (
        <div key={g.key} className={"alert wgroup " + g.level}>
          <div className={"wg-h" + (g.to ? " link" : "")} onClick={() => g.to && go(g.to)}>
            <b>{g.title}</b>{g.to && <small className="muted">Otevřít ›</small>}
          </div>
          {g.items.length > 0 && <ul>{g.items.map((it, i) => <li key={i} className={"c-" + it.level}>{it.text} <SetLink text={it.text} /></li>)}</ul>}
          {g.prompts.map((p) => <CellPrompt key={p.key} p={p} bare />)}
        </div>
      ))}
      <p className="note center">Na přehled se vrátíš přejetím prstem doleva nebo šipkou nahoře.</p>
    </div>
  );
}
