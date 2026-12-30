// Výstroj: moje lahve, sestavy (automatiky s hadicemi), revize a servisy, závady a jejich řešení.
// Upozornění na termíny jsou jen tady – nepatří mezi upozornění k ponorům.
import { LOC } from "../app/i18n";
import { useEffect, useState } from "react";
import { gasColorOf, gasDisp } from "../app/gas";
import type { Settings } from "../app/model";
import { overdueText, tankLowBar, FILL_BAR, GEAR_TANK_KINDS, REG_KINDS, REV_YEARS, SVC_YEARS, TWIN_VOLS, dueState, diveMs, regPosts, regTemplate, tankMix, gearKindVol, gearVol, nextDue, uid, withPosts, type GearFault, type GearHose, type GearReg, type GearStage, type GearTank, type RegKind, type RegPost, type S2Role } from "../app/model";
import { deleteReg, deleteTank, ownMetas, saveTankGroup, saveReg, saveTank, tankCheck } from "../app/store";
import { RB_TOL, rbMatch, tankEvents } from "../app/gearSync";
import { isCC } from "../core/rig";
import { ask, askText as promptText, choose } from "../app/dialog";
import { Card, go, num, tab, useStore } from "./common";
import { U, imperial, inQ, numQ, parseQ, uM, uP, unitOf } from "../core/units";
import { sorbInfo } from "../app/scrub";

const GASES = ["AIR", "O₂", "EAN32", "EAN36", "EAN50", "TMX 21/35", "TMX 18/45", "TMX 15/55", "TMX 10/70", "Argon"];
const HOSE_TYPES: GearHose["type"][] = ["HP manometr", "inflátor", "suchý oblek", "LP", "HP", "Swagelok", "jiná"];
const S2_ROLES: S2Role[] = ["primární", "oktopus", "long hose", "necklace"];
const kindName = (k?: RegKind) => REG_KINDS.find(([x]) => x === (k || "jina"))![1];
/** Termíny servisu sestavy (jen stupně a rebreather – hadice ani inflátor se nehlídají): díl, termín. */
function regDues(r: GearReg): { part: string; due?: string }[] {
  const out: { part: string; due?: string }[] = [];
  if (r.kind === "rb") out.push({ part: "Rebreather", due: stageDue(r.rb || {}) });
  for (const p of regPosts(r)) {
    const pre = p.side ? `${p.side} · ` : "";
    out.push({ part: `${pre}1. st.`, due: stageDue(p.s1) });
    p.s2s.forEach((x, i) => out.push({ part: `${pre}2. st.${p.s2s.length > 1 ? ` ${x.role || i + 1}` : ""}`, due: stageDue(x) }));
  }
  return out;
}
const fmtD = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(LOC, { day: "numeric", month: "numeric", year: "numeric" }) : "–");
const fmtMs = (ms: number) => new Date(ms).toLocaleDateString(LOC, { day: "numeric", month: "numeric", year: "numeric" });
const DUE_CLS = { over: "c-bad", soon: "c-warn", ok: "", none: "muted" } as const;
const lvlBar = (b: number | undefined, low: number | null) => (b == null ? "muted" : b < 50 ? "c-bad" : low != null && b < low ? "c-warn" : "");
export const tankLabel = (t: GearTank) => t.name || (t.kind === "Dvojče" ? `Dvojče 2×${num(t.vol, 0)} l` : t.kind === "Jiná" ? `${num(t.vol, 1)} l` : t.kind);
const tankDue = (t: GearTank) => nextDue(t.revLast, t.revNext, t.revYears ?? REV_YEARS);
const stageDue = (s: GearStage) => nextDue(s.svcLast, s.svcNext, s.svcYears ?? SVC_YEARS);
const worst = (xs: ("over" | "soon" | "ok" | "none")[]) => (xs.includes("over") ? "over" : xs.includes("soon") ? "soon" : xs.includes("ok") ? "ok" : "none");

/** Technická připravenost výstroje: lahve bez revize po termínu (tlak se nepočítá) a sestavy bez otevřené závady a servisu po termínu. */
export function gearHealth(tanks: GearTank[], regs: GearReg[]): { ok: number; n: number } {
  let ok = 0;
  for (const t of tanks) if (dueState(tankDue(t)) !== "over") ok++;
  for (const r of regs) if (!r.faults.some((f) => !f.fix) && regDues(r).every((x) => dueState(x.due) !== "over")) ok++;
  return { ok, n: tanks.length + regs.length };
}
const HEALTH: [number, string, string, string][] = [
  [100, "h100", "Výstroj v cajku, seš dobrej!", "Výstroj je v pořádku"], [80, "h80", "Chce to doladit, ale asi jako OK.", "Výstroj vyžaduje drobnou údržbu"],
  [60, "h60", "Začni se starat o své krámy!", "Výstroj vyžaduje údržbu"], [40, "h40", "Tohle už bude něco stát, dělej!", "Výstroj vyžaduje rozsáhlou údržbu"],
  [0, "h0", "Prodej to, než se něco stane :(", "Výstroj není připravená"],
];
function GearMotto() {
  const st = useStore();
  if (st.lb.settings.gearMotto === false) return null;
  const h = gearHealth(Object.values(st.lb.tanks || {}), Object.values(st.lb.regs || {}));
  if (!h.n) return null;
  const pct = (h.ok / h.n) * 100;
  const [, cls, fun, plain] = HEALTH.find(([min]) => pct >= min)!;
  const text = st.lb.settings.mottoNeutral ? plain : fun;
  return <div className={"motto gm " + cls}>{text}<small>{h.ok} z {h.n} v pořádku</small></div>;
}

export function GearScreen({ sub = "home", id }: { sub?: "home" | "tanks" | "regs"; id?: string }) {
  return (
    <div className="screen">
      <GearMotto />
      <div className="seg bl">
        <button className={sub === "home" ? "on" : ""} onClick={() => tab({ t: "gear", sub: "home" })}>Přehled</button>
        <button className={sub === "tanks" ? "on" : ""} onClick={() => tab({ t: "gear", sub: "tanks" })}>Láhve</button>
        <button className={sub === "regs" ? "on" : ""} onClick={() => tab({ t: "gear", sub: "regs" })}>Automatiky</button>
      </div>
      {sub === "home" ? <GearHome /> : sub === "tanks" ? <TankList open={id} /> : <RegList open={id} />}
    </div>
  );
}

// ---------- Přehled
type TSec = "onboard" | "stage" | "twin" | "mono" | "argon" | "fill";
const SECS: [TSec, string][] = [["onboard", "On-board"], ["stage", "Stage"], ["twin", "Twin"], ["mono", "Mono"], ["argon", "Argon"], ["fill", "Plnění"]];
const isArgon = (t: GearTank) => /^argon$/i.test(t.mix.trim());
export function tankSec(t: GearTank): TSec {
  if (t.use === "fill") return "fill";
  if (t.onboard) return "onboard";
  if (isArgon(t)) return "argon";
  if (t.kind === "Dvojče") return "twin";
  if (t.kind === "S80" || t.kind === "S40") return "stage";
  return "mono";
}
/** Stav lahve pro dlaždici: Prázdná / Revize (prošlá) červeně, Ověřit / Doplnit / Revize (brzy) žlutě, jinak OK. Plnicí lahve hlídají jen ověření a revizi. */
/** Stav lahve: barva a štítek = plnost (a ověření tlaku); revize zvlášť (fialový pruh na dlaždici). */
export function tankState(t: GearTank, set?: Settings): { lvl: "ok" | "warn" | "bad" | "none"; label: string; rev: "over" | "soon" | null } {
  const ds = dueState(tankDue(t)), fill = t.use === "fill", low = tankLowBar(t, set);
  const rev = ds === "over" || ds === "soon" ? ds : null;
  if (!fill && t.bar != null && t.bar < 50) return { lvl: "bad", label: "Prázdná", rev };
  if (t.check) return { lvl: "warn", label: "Ověřit", rev };
  if (low != null && t.bar != null && t.bar < low) return { lvl: "warn", label: "Doplnit", rev };
  if (t.bar == null) return { lvl: "none", label: "Tlak?", rev };
  return { lvl: "ok", label: "OK", rev };
}

/** Pořadí plynů ve skupinách: vzduch, EAN (podle O₂), TMX (podle O₂ sestupně), O₂, argon, ostatní. */
function gasRank(mix: string): [number, number] {
  const m = tankMix(mix);
  if (/^argon$/i.test(mix.trim())) return [5, 0];
  if (!m) return [6, 0];
  const [o, h] = m.split("/").map(Number);
  if (o === 100) return [4, 0];
  if (h > 0) return [3, -o * 100 - h];
  if (o === 21) return [1, 0];
  return [2, o];
}
/** Skupiny lahví v sekci: On-board O₂ a Diluent; ostatní podle druhu lahve (S80, S40, …). Ve skupině seřazeno podle plynu
 *  (stejný plyn u sebe: AIR, EAN, TMX, O₂, argon), v rámci plynu od nejvyššího tlaku. */
export function tankGroups(list: GearTank[], sec: string): { key: string; label: string; tanks: GearTank[] }[] {
  const kindOrd = (t: GearTank) => { const k = GEAR_TANK_KINDS.indexOf(t.kind); return (k < 0 ? 99 : k) * 1000 + t.vol; };
  const flat = sec === "argon" || sec === "fill" || sec === "mono"; // malé a různorodé lahve – bez podkategorií, vedle sebe
  const key = (t: GearTank) => (sec === "onboard" ? (t.onboard === "o2" ? "0|O₂" : "1|Diluent") : flat ? "0|" : `${kindOrd(t)}|${t.kind === "Dvojče" || t.kind === "Jiná" ? tankLabel({ ...t, name: undefined }) : t.kind}`);
  const map = new Map<string, GearTank[]>();
  for (const t of list) map.set(key(t), [...(map.get(key(t)) || []), t]);
  const byGas = (a: GearTank, b: GearTank) => { const x = gasRank(a.mix), y = gasRank(b.mix); return x[0] - y[0] || x[1] - y[1] || gasDisp(a.mix).localeCompare(gasDisp(b.mix)) || (flat ? gearVol(b) - gearVol(a) : 0) || (b.bar ?? -1) - (a.bar ?? -1) || tankLabel(a).localeCompare(tankLabel(b), "cs", { numeric: true }); };
  return [...map.entries()]
    .sort((a, b) => +a[0].split("|")[0] - +b[0].split("|")[0])
    .map(([k, ts]) => ({ key: k, label: k.split("|")[1], tanks: ts.sort(byGas) }));
}

function TankTile({ t }: { t: GearTank }) {
  const s = tankState(t, useStore().lb.settings);
  return (
    <div className={"celltile tanktile " + s.lvl} onClick={() => tab({ t: "gear", sub: "tanks", id: t.id })}>
      <div className="ct-h"><b>{tankLabel(t)}</b><span className={"dot " + s.lvl} /></div>
      <div className="ct-sub tt-mix" style={{ color: gasColorOf(t.mix) || undefined }}>{gasDisp(t.mix)}</div>
      <div className="ct-v">{t.bar != null ? numQ("pressure", t.bar, String) : "–"}<small>{U.p}</small></div>
      <div className={"ct-l " + s.lvl}>{s.label}</div>
      {s.rev && <div className={"tt-rev " + s.rev}><span>Revize {s.rev === "over" ? "po termínu" : fmtD(tankDue(t))}</span></div>}
    </div>
  );
}

/** Všechny názvy skupin lahví (abecedně). */
const allGroups = (ts: GearTank[]) => [...new Set(ts.flatMap((t) => t.groups || []))].sort((a, b) => a.localeCompare(b, "cs"));

/** Dlaždice lahví v pořadí sekcí a podkategorií (sub = podnadpisy uvnitř skupiny). */
function TankTiles({ list }: { list: GearTank[] }) {
  return (<>{SECS.map(([k, label]) => {
    const l = list.filter((t) => tankSec(t) === k);
    if (!l.length) return null;
    const gs = tankGroups(l, k);
    return gs.map((g) => (
      <div key={k + g.key} className="tgroup">
        <div className="tg-l">{gs.length > 1 ? `${label} · ${g.label}` : label}</div>
        <div className="cells">{g.tanks.map((t) => <TankTile key={t.id} t={t} />)}</div>
      </div>
    ));
  })}</>);
}

/** Nadpis skupiny s úpravou (✎): název, pořadí, smazání. */
function GroupHead({ g, ord }: { g: string; ord?: number }) {
  const [ed, setEd] = useState(false);
  const [name, setName] = useState(g), [o, setO] = useState(ord != null ? String(ord) : "");
  if (!ed) return <div className="card-h"><h2>{g}{ord != null && <small className="muted grp-ord"> {ord}.</small>}</h2><button className="btn small" onClick={() => { setName(g); setO(ord != null ? String(ord) : ""); setEd(true); }}>✎</button></div>;
  const save = async () => {
    const n = name.trim(), v = o.trim() ? Math.round(+o.replace(",", ".")) : null;
    if (!n) return;
    await saveTankGroup(g, n, v != null && Number.isFinite(v) ? v : null); setEd(false);
  };
  return (
    <div className="grp-edit">
      <label>Název skupiny<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Pořadí (1 = první; stejné pořadí podle abecedy; prázdné = na konec)<input inputMode="numeric" value={o} onChange={(e) => setO(e.target.value)} /></label>
      <div className="row">
        <button className="btn primary" onClick={save}>Uložit</button>
        <button className="btn" onClick={() => setEd(false)}>Zrušit</button>
        <button className="btn danger" onClick={async () => { if (await ask(`Smazat skupinu ${g}? Lahve zůstanou, jen bez této skupiny.`, { danger: true, ok: "Smazat" })) await saveTankGroup(g, null, null); }}>Smazat skupinu</button>
      </div>
    </div>
  );
}

const VIEW_K = "myx-gear-view";
function GearHome() {
  const st = useStore();
  const [view, setViewS] = useState<"type" | "groups">(() => { try { return localStorage.getItem(VIEW_K) === "groups" ? "groups" : "type"; } catch { return "type"; } });
  const setView = (v: "type" | "groups") => { setViewS(v); try { localStorage.setItem(VIEW_K, v); } catch { /* bez úložiště */ } };
  const all = Object.values(st.lb.tanks || {}).sort((a, b) => tankLabel(a).localeCompare(tankLabel(b), "cs", { numeric: true }));
  const regs = Object.values(st.lb.regs || {}).sort((a, b) => a.name.localeCompare(b.name, "cs"));
  const cc = ownMetas().filter((m) => isCC(m.h));
  const last = cc[cc.length - 1];
  const rb = last ? st.lb.notes[last.id]?.rb : undefined;
  const unassigned = (["o2", "dil"] as const).filter((g) => last && all.some((t) => t.onboard === g) && !rb?.[g]);
  const ord = st.lb.settings.tankGroupOrd || {};
  const groups = allGroups(all).sort((a, b) => (ord[a] ?? 1e9) - (ord[b] ?? 1e9) || a.localeCompare(b, "cs"));
  const none = all.filter((t) => !t.groups?.length);
  const si = cc.length && !st.guest ? sorbInfo(st.metas, st.lb.settings) : null;
  return (<>
    {si && <section className="card link scrub-link" onClick={() => go({ t: "scrub" })}>
      <h2 className="sc-h">Scrubber <span className="muted">›</span>{!("none" in si) && si.low && <span className="sc-low">Dochází zásoba</span>}</h2>
      <div className="sc-s muted">{"none" in si ? "Náplň, výměny a zásoba vápna" : `Zásoba vápna ${uM(si.kg, (n) => num(n, 1))} · na ${si.left} ${si.left === 1 ? "výměnu" : si.left >= 2 && si.left <= 4 ? "výměny" : "výměn"}`}</div>
    </section>}
    {all.length > 0 && <div className="gview"><div className="seg"><button className={view === "type" ? "on" : ""} onClick={() => setView("type")}>Typ</button><button className={view === "groups" ? "on" : ""} onClick={() => setView("groups")}>Skupiny</button></div></div>}
    {view === "groups" && all.length > 0 ? (<>
      {groups.map((g) => {
        const list = all.filter((t) => t.groups?.includes(g));
        return <section key={g} className="card"><GroupHead g={g} ord={ord[g]} /><TankTiles list={list} /></section>;
      })}
      {none.length > 0 && <section className="card"><div className="card-h"><h2>Bez skupiny</h2></div><TankTiles list={none} /></section>}
      {!groups.length && <p className="note">Zatím žádné skupiny. Lahev přidáš do skupiny v Láhve → Upravit → Skupiny.</p>}
    </>) : SECS.map(([k, label]) => {
      const list = all.filter((t) => tankSec(t) === k);
      if (!list.length && k !== "onboard") return null;
      return (
        <section key={k} className="card">
          <div className="card-h"><h2>{label}</h2></div>
          {list.length ? tankGroups(list, k).map((g) => (
            <div key={g.key} className="tgroup">
              {tankGroups(list, k).length > 1 && <div className="tg-l">{g.label}</div>}
              <div className="cells">{g.tanks.map((t) => <TankTile key={t.id} t={t} />)}</div>
            </div>
          )) : <p className="muted small">Zatím žádné lahve rebreatheru – přidej je přes ＋ Přidat lahev (On-board lahev rebreatheru: O₂ / diluent).</p>}
          {k === "onboard" && unassigned.map((g) => (
            <div key={g} className="reason warn link" onClick={() => go({ t: "dive", id: last!.id })}>Ponor {fmtMs(diveMs(last!.start))}: nepřiřazená lahev {g === "o2" ? "O₂" : "diluentu"} ({rbMatch(st.lb, last!, g).why}) – vyber ji v detailu ponoru v „Lahve a spotřeba“ ›</div>
          ))}
          {k === "onboard" && <p className="note">Po ponoru reLog rozpozná lahev v rebreatheru (diluent podle směsi, pak tlaku ±{uP(RB_TOL, String)}; O₂ podle tlaku) a převezme tlak na konci. Zavřená lahev se nepřepíše – „Ověřit“.</p>}
        </section>
      );
    })}
    <div className="row"><button className="btn primary" onClick={() => tab({ t: "gear", sub: "tanks", id: "new" })}>＋ Přidat lahev</button><button className="btn" onClick={() => tab({ t: "gear", sub: "tanks" })}>Láhve ›</button></div>
    {regs.map((r) => <RegPanel key={r.id} r={r} />)}
    {!regs.length && <Card title="Sestavy"><p className="muted">Zatím žádné sestavy. Přidej automatiky v Automatiky.</p><button className="btn" onClick={() => tab({ t: "gear", sub: "regs" })}>Automatiky ›</button></Card>}
    <p className="note">{`Dlaždice: barva podle plnosti – OK (zeleně), Doplnit (on-board pod ${uP(100, String)}, ostatní pod 85 % plnicího tlaku), Prázdná (pod ${uP(50, String)}), Ověřit (tlak se po ponoru nepřepsal); revize jako fialový pruh dole (světlý 30 dní předem, sytý po termínu). Přepínač Typ / Skupiny: lahve podle druhu, nebo ve tvých skupinách (lahev ve více skupinách je v každé). Upozornění na revize a servisy jsou jen tady ve Výstroji.`}</p>
  </>);
}

/** Panel sestavy (A186): záhlaví se stavem, posty vedle sebe (Levý | Pravý), díly s termíny servisu. */
function RegPanel({ r, onEdit }: { r: GearReg; onEdit?: () => void }) {
  const open = r.faults.filter((f) => !f.fix);
  const dues = regDues(r);
  const due = worst(dues.map((x) => dueState(x.due)));
  const next = dues.filter((x) => x.due).sort((a, b) => a.due!.localeCompare(b.due!))[0];
  const posts = regPosts(r);
  const stRow = (label: string, st: GearStage, key: string) => {
    const d = stageDue(st);
    return <div key={key} className="rp-part"><span><b>{label}</b>{st.model ? ` · ${st.model}` : ""}</span><small className={DUE_CLS[dueState(d)]}>{dueState(d) === "over" ? `po termínu ${overdueText(d!)}` : `servis ${fmtD(d)}`}</small></div>;
  };
  return (
    <Card title={r.name} right={<span><span className="pill">{kindName(r.kind)}</span>{r.o2 ? <span className="pill info">O₂ čistá</span> : null}{open.length ? <span className="pill bad">závady {open.length}</span> : <span className={"pill " + (due === "over" ? "bad" : due === "soon" ? "warn" : "ok")}>{due === "over" ? "servis po termínu" : due === "soon" ? "servis brzy" : "OK"}</span>}</span>}>
      {r.kind === "rb" && stRow("Rebreather", r.rb || {}, "rb")}
      <div className={"rp-posts" + (posts.length > 1 ? " two" : "")}>
        {posts.map((p) => (
          <div key={p.id} className="rp-post">
            {p.side && <div className="rp-side">{p.side}</div>}
            {stRow("1. st.", p.s1, "s1")}
            {p.s2s.map((x, i) => stRow(`2. st.${x.role ? ` ${x.role}` : ""}`, x, x.id || String(i)))}
            {p.hoses.map((h) => <div key={h.id} className="rp-part hose"><span>{h.type}{h.len ? ` · ${h.len} cm` : ""}{h.o2 ? " · O₂" : ""}</span></div>)}
          </div>
        ))}
      </div>
      {next && <small className="muted">Nejbližší servis: {next.part} {fmtD(next.due)}</small>}
      {open.map((f) => <div key={f.id} className="reason warn">{fmtMs(f.at)}{f.part ? ` · ${f.part}` : ""}: {f.text}</div>)}
      <div className="row two">
        <button className="btn small" onClick={() => addFault(r)}>Zapsat závadu</button>
        <button className="btn small" onClick={onEdit || (() => tab({ t: "gear", sub: "regs", id: r.id }))}>{onEdit ? "Upravit" : "Detail ›"}</button>
      </div>
    </Card>
  );
}

async function addFault(r: GearReg) {
  // díl sestavy (volitelně) – A186
  const parts = [...(r.kind === "rb" ? ["Rebreather"] : []), ...regPosts(r).flatMap((p) => {
    const pre = p.side ? `${p.side} · ` : "";
    return [`${pre}1. st.`, ...p.s2s.map((x, i) => `${pre}2. st.${x.role ? ` ${x.role}` : p.s2s.length > 1 ? ` ${i + 1}` : ""}`), ...p.hoses.map((h) => `${pre}${h.type}`)];
  })];
  const part = await choose(`Závada – ${r.name}: který díl?`, [{ key: "", label: "Celá sestava" }, ...[...new Set(parts)].map((x) => ({ key: x, label: x }))]);
  if (part == null) return;
  const text = await promptText(`Závada – ${r.name}${part ? ` (${part})` : ""}, zjištěná po posledním ponoru:`, "");
  if (!text?.trim()) return;
  const last = ownMetas()[ownMetas().length - 1];
  const f: GearFault = { id: uid(), at: Date.now(), text: text.trim(), diveId: last?.id, ...(part ? { part } : {}) };
  await saveReg({ ...r, faults: [...r.faults, f] });
}

// ---------- Láhve
function TankList({ open }: { open?: string }) {
  const st = useStore();
  const [edit, setEdit] = useState<string | null>(open || null);
  useEffect(() => { if (open && open !== "new") setTimeout(() => document.getElementById("tank-" + open)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }, [open]);
  const tanks = Object.values(st.lb.tanks || {}).sort((a, b) => tankLabel(a).localeCompare(tankLabel(b), "cs", { numeric: true }));
  return (<>
    {SECS.map(([k, label]) => {
      const list = tanks.filter((t) => tankSec(t) === k);
      if (!list.length && k !== "onboard") return null;
      return (
        <div key={k} className="tsec">
          <div className="tsec-h"><h3 className="subh">{label}</h3></div>
          {tankGroups(list, k).map((g, _i, gs) => <div key={g.key} className="tcards">{gs.length > 1 && <div className="tg-l">{g.label}</div>}{g.tanks.map((t) => <TankCard key={t.id} t={t} edit={edit === t.id} setEdit={(v) => setEdit(v ? t.id : null)} />)}</div>)}
        </div>
      );
    })}
    {edit === "new" ? <Card title="Nová lahev"><TankForm init={{ kind: "S80", vol: 11.1, mix: "AIR" }} onDone={() => setEdit(null)} /></Card>
      : <button className="btn primary" onClick={() => setEdit("new")}>＋ Přidat lahev</button>}
    <p className="note">Dvojče = 2 ocelové lahve jako jedna lahev. Revize se dopočítá z poslední ({REV_YEARS} let), termín i interval jde změnit.</p>
  </>);
}

function TankCard({ t, edit, setEdit }: { t: GearTank; edit: boolean; setEdit: (v: boolean) => void }) {
  const due = tankDue(t), ds = dueState(due), stg = useStore().lb.settings, ts = tankState(t, stg);
  const [chk, setChk] = useState(false), [hist, setHist] = useState(false);
  return (
    <section className={"card gear-tank tstate " + ts.lvl} id={"tank-" + t.id}>
      <div className="card-h"><h2 className="gear-name">{tankLabel(t)}</h2><span>{t.o2 ? <span className="pill info">O₂ čisté</span> : null}{t.onboard ? <span className="pill">on-board {t.onboard === "o2" ? "O₂" : "dil"}</span> : null}</span></div>
      <div className="gear-big">
        <span className="gear-mix" style={{ color: gasColorOf(t.mix) || undefined }}>{gasDisp(t.mix)}</span>
        <span className="gear-bar"><b className={"gear-barv " + lvlBar(t.bar, tankLowBar(t, stg))}>{t.bar != null ? numQ("pressure", t.bar, String) : "–"}</b> {U.p}</span>
      </div>
      <div className={"ct-l " + ts.lvl}>{ts.label}</div>
      {t.check && <div className="reason warn">Ověřit tlak: {t.check.text}. Zadej ho v ponoru (Po ponoru), nebo přes Kontrolu.</div>}
      <div className="row two tank-acts">
        <button className={"btn small" + (t.check ? " primary" : "")} onClick={() => setChk(!chk)}>Kontrola</button>
        <button className="btn small" onClick={() => setHist(!hist)}>{hist ? "▾" : "▸"} Historie</button>
      </div>
      {chk && <TankCheckForm t={t} onDone={() => setChk(false)} />}
      {hist && <TankHistory t={t} />}
      <small className="muted">{num(gearVol(t), 1)} l{t.use === "fill" ? " · plnění" : ""}{t.barAt ? ` · tlak z ${fmtMs(t.barAt)}` : ""} · revize <span className={ts.rev ? "c-rev " + ts.rev : DUE_CLS[ds]}>{fmtD(due)}</span>{t.revLast ? ` (poslední ${fmtD(t.revLast)})` : ""}</small>
      {t.note && <p className="small">{t.note}</p>}
      <button className="ev-head" onClick={() => setEdit(!edit)}>{edit ? "▾" : "▸"} Upravit</button>
      {edit && <TankForm init={t} onDone={() => setEdit(false)} />}
      {t.groups?.length ? <div className="tank-tags">{t.groups.map((g) => <span key={g} className="tank-tag">{g}</span>)}</div> : null}
      {ts.rev && <div className={"rev-bar " + ts.rev}>Revize {ts.rev === "over" ? `${overdueText(due!)} po termínu` : fmtD(due)}</div>}
    </section>
  );
}

/** Kontrola lahve: potvrdit aktuální tlak, nebo zadat nový (po plnění i se směsí). */
function TankCheckForm({ t, onDone }: { t: GearTank; onDone: () => void }) {
  const [bar, setBar] = useState(""), [fill, setFill] = useState(false), [mix, setMix] = useState(gasDisp(t.mix));
  const p = parseQ("pressure", bar), n = p == null ? NaN : imperial() ? p : Math.round(p), okN = bar.trim() !== "" && n >= 0 && n < 400;
  return (
    <div className="tank-check">
      {t.bar != null && <button className="btn" onClick={async () => { await tankCheck(t.id, t.bar!); onDone(); }}>✓ Tlak sedí ({uP(t.bar, String)})</button>}
      <div className="row">
        <input className="bar-in" type="number" inputMode="numeric" placeholder="nový tlak" value={bar} onChange={(e) => setBar(e.target.value)} />
        <label className="small inline"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} />naplněno</label>
      </div>
      {fill && <label>Směs po plnění<select value={GASES.includes(mix) ? mix : "_"} onChange={(e) => setMix(e.target.value === "_" ? mix : e.target.value)}>{GASES.map((g) => <option key={g}>{g}</option>)}{!GASES.includes(mix) && <option value="_">{mix}</option>}</select></label>}
      <div className="row">
        <button className="btn primary" disabled={!okN} onClick={async () => { await tankCheck(t.id, n, fill, fill && mix !== gasDisp(t.mix) ? mix : undefined); onDone(); }}>Uložit tlak</button>
        <button className="btn" onClick={onDone}>Zrušit</button>
      </div>
    </div>
  );
}

/** Historie lahve: kontroly, plnění a ponory (od nejnovější). */
function TankHistory({ t }: { t: GearTank }) {
  const st = useStore();
  const ev = tankEvents(st.lb, ownMetas(), t.id);
  if (!ev.length) return <p className="muted small">Zatím žádná historie.</p>;
  // ponor: začátek a konec v jednom řádku
  const rows: { at: number; text: string; dive?: string; warn?: boolean }[] = [];
  for (let i = ev.length - 1; i >= 0; i--) {
    const e = ev[i];
    if (e.kind === "end") {
      const s = ev.slice(0, i).reverse().find((x) => x.kind === "start" && x.diveId === e.diveId);
      const m = st.metas.find((x) => x.id === e.diveId);
      rows.push({ at: e.at, dive: e.diveId, warn: e.bar == null, text: `Ponor${m ? ` ${fmtMs(diveMs(m.start))}` : ""}: ${s?.bar != null ? numQ("pressure", s.bar, String) : "?"} → ${e.bar != null ? uP(e.bar, String) : `? (chybí tlak po) ${U.p}`}${e.src === "log" ? " · z logu" : ""}` });
    } else if (e.kind === "start") { if (!ev.slice(i + 1).some((x) => x.kind === "end" && x.diveId === e.diveId)) rows.push({ at: e.at, dive: e.diveId, text: `Ponor: před ${uP(e.bar, String)}` }); }
    else rows.push({ at: e.at, text: `${e.kind === "fill" ? "Plnění" : "Kontrola"} ${fmtMs(e.at)}: ${uP(e.bar, String)}${e.mix ? ` · ${gasDisp(e.mix)}` : ""}` });
  }
  return (
    <ul className="tank-hist small">
      {rows.slice(0, 30).map((r, k) => <li key={k} className={(r.warn ? "c-warn " : "") + (r.dive ? "link" : "")} onClick={() => r.dive && go({ t: "dive", id: r.dive })}>{r.text}{k === 0 ? <span className="muted"> · aktuální</span> : ""}</li>)}
    </ul>
  );
}

/** Skupiny lahve: nenápadný řádek, po klepnutí čipy existujících skupin a nová skupina. */
function GroupPick({ value, onChange }: { value: string[]; onChange: (g: string[]) => void }) {
  const st = useStore();
  const [open, setOpen] = useState(false);
  const [nw, setNw] = useState("");
  const known = [...new Set([...allGroups(Object.values(st.lb.tanks || {})), ...value])].sort((a, b) => a.localeCompare(b, "cs"));
  const flip = (g: string) => onChange(value.includes(g) ? value.filter((x) => x !== g) : [...value, g]);
  const add = () => { const n = nw.trim(); if (n && !value.includes(n)) onChange([...value, n]); setNw(""); };
  return (
    <div className="grp-pick">
      <button type="button" className="grp-line" onClick={() => setOpen(!open)}>Skupiny: {value.length ? value.join(", ") : "žádné"} <span className="muted">✎</span></button>
      {open && <div className="grp-box">
        {known.map((g) => <button type="button" key={g} className={"chip" + (value.includes(g) ? " on" : "")} onClick={() => flip(g)}>{g}</button>)}
        <span className="grp-new"><input value={nw} placeholder="＋ nová skupina" onChange={(e) => setNw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} onBlur={add} /></span>
      </div>}
    </div>
  );
}

function TankForm({ init, onDone }: { init: Partial<GearTank> & { kind: string; vol: number; mix: string }; onDone: () => void }) {
  const [f, setF] = useState({ ...init, mix: gasDisp(init.mix) });
  const stF = useStore(), defFill = stF.lb.settings.fillBar || FILL_BAR;
  const lastDil = Object.values(stF.lb.tanks || {}).filter((t) => t.onboard === "dil").sort((a, b) => b.updated - a.updated)[0]?.mix;
  const set = (p: Partial<GearTank>) => setF({ ...f, ...p });
  const customMix = !GASES.includes(f.mix);
  return (
    <div className="gear-form">
      <label>Lahev<select value={f.kind} onChange={(e) => { const k = e.target.value; set({ kind: k, vol: gearKindVol(k) ?? f.vol }); }}>{GEAR_TANK_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label>On-board lahev rebreatheru<select value={f.onboard || ""} onChange={(e) => { const v = (e.target.value || undefined) as GearTank["onboard"]; set({ onboard: v, ...(!f.id && v ? { kind: "3 l", vol: 3, mix: v === "o2" ? "O₂" : gasDisp(lastDil || "AIR") } : {}) }); }}><option value="">ne</option><option value="o2">O₂</option><option value="dil">diluent</option></select></label>
      {f.kind === "Dvojče" && <label>Objem jedné lahve<select value={f.vol} onChange={(e) => set({ vol: +e.target.value })}>{TWIN_VOLS.map((v) => <option key={v} value={v}>{v} l</option>)}</select></label>}
      {f.kind === "Jiná" && <label>Objem (l)<input inputMode="decimal" defaultValue={f.vol} onBlur={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); if (v > 0) set({ vol: v }); }} /></label>}
      <label>Název (nepovinný)<input defaultValue={f.name || ""} placeholder="např. Stage 1, BO" onBlur={(e) => set({ name: e.target.value.trim() || undefined })} /></label>
      <label>Směs<select value={customMix ? "_" : f.mix} onChange={(e) => set({ mix: e.target.value === "_" ? "" : e.target.value })}>{GASES.map((g) => <option key={g}>{g}</option>)}<option value="_">Jiná</option></select></label>
      {customMix && <label>Směs (např. TMX 18/45)<input defaultValue={f.mix} onBlur={(e) => set({ mix: e.target.value.trim() })} /></label>}
      <label>Poslední revize<input type="date" value={f.revLast || ""} onChange={(e) => set({ revLast: e.target.value || undefined })} /></label>
      <label>Interval revize (roky)<input inputMode="numeric" defaultValue={f.revYears ?? REV_YEARS} onBlur={(e) => { const v = Math.round(+e.target.value); if (v > 0) set({ revYears: v }); }} /></label>
      <label>Příští revize (jinak dopočítaná: {fmtD(nextDue(f.revLast, undefined, f.revYears ?? REV_YEARS))})<input type="date" value={f.revNext || ""} onChange={(e) => set({ revNext: e.target.value || undefined })} /></label>
      <label className="small inline gear-chk"><input type="checkbox" checked={!!f.o2} onChange={(e) => set({ o2: e.target.checked })} />O₂ čisté</label>
      {!f.onboard && f.use !== "fill" && <label>{`Plnicí tlak (${unitOf("pressure")}, nepovinné – jinak ${uP(defFill, String)} z Nastavení)`}<input inputMode="numeric" defaultValue={inQ("pressure", f.fillBar)} onBlur={(e) => { const p = parseQ("pressure", e.target.value), v = p == null ? NaN : imperial() ? p : Math.round(p); set({ fillBar: e.target.value.trim() && v >= 50 && v <= 350 ? v : undefined }); }} /></label>}
      <label>Účel<select value={f.use || ""} onChange={(e) => set({ use: (e.target.value || undefined) as GearTank["use"] })}><option value="">běžná lahev</option><option value="fill">Plnění (přepouštění plynu)</option></select></label>
      <label>Poznámka<input defaultValue={f.note || ""} onBlur={(e) => set({ note: e.target.value.trim() || undefined })} /></label>
      <GroupPick value={f.groups || []} onChange={(g) => set({ groups: g.length ? g : undefined })} />
      <div className="row">
        <button className="btn primary" onClick={async () => { if (!f.mix) return; await saveTank(f); onDone(); }}>Uložit</button>
        <button className="btn" onClick={onDone}>Zrušit</button>
        {f.id && <button className="btn danger" onClick={async () => { if (await ask(`Smazat lahev ${tankLabel(f as GearTank)}?`, { danger: true, ok: "Smazat" })) { await deleteTank(f.id!); onDone(); } }}>Smazat</button>}
      </div>
    </div>
  );
}

// ---------- Automatiky (sestavy)
function RegList({ open }: { open?: string }) {
  const st = useStore();
  const [edit, setEdit] = useState<string | null>(open || null);
  useEffect(() => { if (open) setTimeout(() => document.getElementById("reg-" + open)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }, [open]);
  const regs = Object.values(st.lb.regs || {}).sort((a, b) => a.name.localeCompare(b.name, "cs", { numeric: true }));
  const add = async () => {
    const kind = await choose("Jakou sestavu přidat?", REG_KINDS.map(([k, label]) => ({ key: k, label })));
    if (!kind) return;
    const n = regs.filter((x) => (x.kind || "jina") === kind).length + 1;
    const name = await promptText("Název sestavy:", `${kindName(kind as RegKind)} ${n}`);
    if (!name?.trim()) return;
    const t = regTemplate(kind as RegKind);
    const id = uid();
    await saveReg(withPosts({ id, name: name.trim(), kind: kind as RegKind, ...(t.rb ? { rb: t.rb } : {}), s1: {}, s2: {}, hoses: [], faults: [], updated: 0 }, t.posts));
    setEdit(id);
  };
  return (<>
    {REG_KINDS.map(([k, label]) => {
      const list = regs.filter((r) => (r.kind || "jina") === k);
      if (!list.length) return null;
      return <div key={k} className="tsec"><div className="tsec-h"><h3 className="subh">{label}</h3></div>
        {list.map((r) => <div key={r.id} id={"reg-" + r.id}>{edit === r.id ? <RegCard r={r} close={() => setEdit(null)} /> : <RegPanel r={r} onEdit={() => setEdit(r.id)} />}</div>)}
      </div>;
    })}
    <button className="btn primary" onClick={add}>＋ Přidat sestavu</button>
    <p className="note">Sestava: technická (levý a pravý post), rekreační, sidemount, rebreather (servis přístroje a 1. stupně O₂ / diluentu), stage / CCR bailout nebo jiná – díly se předvyplní podle druhu a dají se upravit. Hlídá se servis 1. a 2. stupňů (dopočítá se z posledního, {SVC_YEARS} roky) a rebreatheru; hadice, inflátor a suchý oblek se jen evidují. Závady po ponoru a jejich řešení se ukládají do historie.</p>
  </>);
}

function StageForm({ label, s, set, extra }: { label: string; s: GearStage; set: (s: GearStage) => void; extra?: React.ReactNode }) {
  const due = stageDue(s);
  return (
    <div className="gear-form">
      <h3 className="subh">{label} <small className={DUE_CLS[dueState(due)]}>servis {fmtD(due)}</small></h3>
      {extra}
      <label>Model<input defaultValue={s.model || ""} onBlur={(e) => set({ ...s, model: e.target.value.trim() || undefined })} /></label>
      <label>Sériové číslo<input defaultValue={s.sn || ""} onBlur={(e) => set({ ...s, sn: e.target.value.trim() || undefined })} /></label>
      <label>Poslední servis<input type="date" value={s.svcLast || ""} onChange={(e) => set({ ...s, svcLast: e.target.value || undefined })} /></label>
      <label>Interval (roky)<input inputMode="numeric" defaultValue={s.svcYears ?? SVC_YEARS} onBlur={(e) => { const v = Math.round(+e.target.value); if (v > 0) set({ ...s, svcYears: v }); }} /></label>
      <label>Příští servis (jinak dopočítaný)<input type="date" value={s.svcNext || ""} onChange={(e) => set({ ...s, svcNext: e.target.value || undefined })} /></label>
    </div>
  );
}

/** Úprava sestavy (A186): druh, posty s 1. a 2. stupni a hadicemi, rebreather, závady. */
function RegCard({ r, close }: { r: GearReg; close: () => void }) {
  const up = (p: Partial<GearReg>) => saveReg({ ...r, ...p });
  const posts = regPosts(r);
  const setPosts = (ps: RegPost[]) => saveReg(withPosts(r, ps));
  const upPost = (id: string, p: Partial<RegPost>) => setPosts(posts.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <section className="card">
      <div className="card-h" onClick={close}><h2>▾ {r.name}</h2><span className="pill">{kindName(r.kind)}</span></div>
      <label>Název<input defaultValue={r.name} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== r.name && up({ name: e.target.value.trim() })} /></label>
      <label>Druh<select value={r.kind || "jina"} onChange={(e) => up({ kind: e.target.value as RegKind, ...(e.target.value === "rb" && !r.rb ? { rb: {} } : {}) })}>{REG_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label className="small inline gear-chk"><input type="checkbox" checked={!!r.o2} onChange={(e) => up({ o2: e.target.checked })} />O₂ čistá</label>
      {r.kind === "rb" && <StageForm label="Rebreather" s={r.rb || {}} set={(rb) => up({ rb })} />}
      {posts.map((p, pi) => (
        <div key={p.id} className="reg-post">
          <div className="reg-post-h">
            <input className="side" defaultValue={p.side || ""} placeholder={posts.length > 1 ? (pi ? "Pravý" : "Levý") : "Post (nepovinné)"} onBlur={(e) => upPost(p.id, { side: e.target.value.trim() || undefined })} />
            {posts.length > 1 && <button className="btn small danger" onClick={async () => { if (await ask(`Odebrat ${p.side || "post"} i s jeho díly?`, { ok: "Odebrat" })) setPosts(posts.filter((x) => x.id !== p.id)); }}>Odebrat post</button>}
          </div>
          <StageForm label="1. stupeň" s={p.s1} set={(s1) => upPost(p.id, { s1 })} />
          {p.s2s.map((x) => (
            <StageForm key={x.id} label="2. stupeň" s={x} set={(nx) => upPost(p.id, { s2s: p.s2s.map((y) => (y.id === x.id ? { ...y, ...nx } : y)) })} extra={
              <div className="gear-hose">
                <select value={x.role || ""} onChange={(e) => upPost(p.id, { s2s: p.s2s.map((y) => (y.id === x.id ? { ...y, role: (e.target.value || undefined) as S2Role | undefined } : y)) })}><option value="">role</option>{S2_ROLES.map((o) => <option key={o}>{o}</option>)}</select>
                <input className="num-s" inputMode="numeric" defaultValue={x.len ?? ""} placeholder="cm" onBlur={(e) => { const v = Math.round(+e.target.value); upPost(p.id, { s2s: p.s2s.map((y) => (y.id === x.id ? { ...y, len: v > 0 ? v : undefined } : y)) }); }} /><span className="small">cm</span>
                <button className="btn small" aria-label="Odebrat 2. stupeň" onClick={() => upPost(p.id, { s2s: p.s2s.filter((y) => y.id !== x.id) })}>✕</button>
              </div>} />
          ))}
          {p.s2s.length < 3 && <button className="btn small" onClick={() => upPost(p.id, { s2s: [...p.s2s, { id: uid() }] })}>＋ 2. stupeň</button>}
          <h3 className="subh">Hadice a příslušenství</h3>
          {p.hoses.map((h) => (
            <div key={h.id} className="gear-hose">
              <select value={h.type} onChange={(e) => upPost(p.id, { hoses: p.hoses.map((x) => (x.id === h.id ? { ...x, type: e.target.value as GearHose["type"] } : x)) })}>{HOSE_TYPES.map((x) => <option key={x}>{x}</option>)}</select>
              <input className="num-s" inputMode="numeric" defaultValue={h.len ?? ""} placeholder="cm" onBlur={(e) => { const v = Math.round(+e.target.value); upPost(p.id, { hoses: p.hoses.map((x) => (x.id === h.id ? { ...x, len: v > 0 ? v : undefined } : x)) }); }} /><span className="small">cm</span>
              <label className="small inline"><input type="checkbox" checked={!!h.o2} onChange={(e) => upPost(p.id, { hoses: p.hoses.map((x) => (x.id === h.id ? { ...x, o2: e.target.checked } : x)) })} />O₂</label>
              <button className="btn small" aria-label="Odebrat" onClick={() => upPost(p.id, { hoses: p.hoses.filter((x) => x.id !== h.id) })}>✕</button>
            </div>
          ))}
          <button className="btn small" onClick={() => upPost(p.id, { hoses: [...p.hoses, { id: uid(), type: "LP" }] })}>＋ Hadice / příslušenství</button>
        </div>
      ))}
      {posts.length < 2 && <button className="btn small" onClick={() => setPosts([...posts.map((x, i) => (!x.side && i === 0 ? { ...x, side: "Levý" } : x)), { id: uid(), side: r.kind === "rb" ? "Diluent" : "Pravý", s1: {}, s2s: r.kind === "rb" ? [] : [{ id: uid() }], hoses: [] }])}>＋ Druhý post (1. stupeň)</button>}
      <label>Poznámka<input defaultValue={r.note || ""} onBlur={(e) => up({ note: e.target.value.trim() || undefined })} /></label>
      <h3 className="subh">Závady a jejich řešení</h3>
      {!r.faults.length && <p className="muted small">Bez závad.</p>}
      {[...r.faults].sort((a, b) => b.at - a.at).map((f) => <FaultRow key={f.id} f={f} set={(nf) => up({ faults: r.faults.map((x) => (x.id === f.id ? nf : x)) })} del={() => up({ faults: r.faults.filter((x) => x.id !== f.id) })} />)}
      <div className="row">
        <button className="btn small" onClick={() => addFault(r)}>Zapsat závadu</button>
        <button className="btn small" onClick={close}>Hotovo</button>
        <button className="btn small danger" onClick={async () => { if (await ask(`Smazat sestavu ${r.name}?`, { danger: true, ok: "Smazat" })) await deleteReg(r.id); }}>Smazat sestavu</button>
      </div>
    </section>
  );
}

function FaultRow({ f, set, del }: { f: GearFault; set: (f: GearFault) => void; del: () => void }) {
  const resolve = async (kind: "oprava" | "výměna") => {
    const text = await promptText(kind === "oprava" ? "Co se opravilo?" : "Co se vyměnilo?", "");
    if (text == null) return;
    set({ ...f, fix: { at: Date.now(), kind, text: text.trim() || undefined } });
  };
  return (
    <div className={"fault " + (f.fix ? "fixed" : "open")}>
      <div><b>{fmtMs(f.at)}</b> {f.text}</div>
      {f.fix ? <small className="c-ok">✓ {f.fix.kind} {fmtMs(f.fix.at)}{f.fix.text ? ` – ${f.fix.text}` : ""} <span className="link" onClick={() => set({ ...f, fix: undefined })}>zrušit</span></small>
        : <div className="row"><button className="btn small" onClick={() => resolve("oprava")}>Opraveno</button><button className="btn small" onClick={() => resolve("výměna")}>Vyměněno</button><button className="btn small" aria-label="Smazat" onClick={del}>✕</button></div>}
    </div>
  );
}
