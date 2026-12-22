// Lahve a spotřeba: „Před ponorem“ – lahve (on-board z Výstroje, externí) s tlakem potvrzeným z Výstroje nebo naměřeným,
// hydratace a kalibrace; „Po ponoru“ – tlaky lahví, které počítač neměří (zavřená on-board, externí), a „jenom oblek“.
// Tlaky se převezmou do Výstroje přes historii lahve (gearSync).
import { addO2Cal } from "../app/cal";
import { LOC } from "../app/i18n";
import { useState } from "react";
import { gasColorOf, gasDisp } from "../app/gas";
import { HYD_LABEL, diveMs, gearVol, prepSuitOnly, tankMix, tankVol, uid, type Logbook, type Prep, type PrepTank } from "../app/model";
import { tankLabel } from "./Gear";
import { ownMetas, rbAssign, saveSettings, saveTank, tankCheck } from "../app/store";
import { diveDilMix, onboardPress, rbMatch, tankEvents } from "../app/gearSync";
import { ask } from "../app/dialog";
import { num, useStore } from "./common";
import { U, imperial, inQ, numQ, parseQ, uP, uV, unitOf } from "../core/units";

/** Pod touto hodnotou počítač měří jen středotlak – lahev nebyla otevřená (P). */
const CLOSED = 20;
const CAL_GASES = ["AIR", "O₂", "kalibrační plyn"];
/** Úroveň podle tlaku: pod 50 bar červeně, pod 100 bar žlutě. */
const lvl = (bar?: number | null) => (bar == null ? "" : bar < 50 ? "c-bad" : bar < 100 ? "c-warn" : "");
const todayIso = () => new Date().toLocaleDateString("sv-SE");
const fmtAt = (ms: number) => new Date(ms).toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
// v imperiálních jednotkách se tlak zadává v psi a ukládá v bar na 0,01 (bez zaokrouhlení na celé bary)
const parseBar = (v: string) => { const p = parseQ("pressure", v); if (p == null) return undefined; const n = imperial() ? p : Math.round(p); return n >= 0 && n < 400 ? n : undefined; };

function BarInput({ value, onSave, placeholder }: { value?: number; onSave: (v?: number) => void; placeholder?: string }) {
  const [t, setT] = useState(inQ("pressure", value));
  return <input className={"bar-in " + lvl(parseBar(t))} type="number" inputMode="numeric" value={t} placeholder={placeholder || unitOf("pressure")}
    onChange={(e) => setT(e.target.value)} onBlur={() => { const v = parseBar(t); if (v !== value) onSave(v); }} />;
}

const TANKS = ["S40", "S80", "12 l", "3 l", "2,5 l"];
const GASES = ["AIR", "O₂", "EAN32", "EAN36", "EAN50", "TMX 21/35", "TMX 18/45", "TMX 15/55", "TMX 10/70", "Argon"];
/** Plyn z poměru O₂/He: vzduch, O₂, EANxx nebo TMX a/b. */
const gasName = (o2: number, he: number) => (he > 0 ? `TMX ${o2}/${he}` : o2 === 21 ? "AIR" : o2 === 100 ? "O₂" : `EAN${o2}`);
/** Stávající textový zápis plynu → položka seznamu (nebo null = jiný). */
const gasKnown = (g0: string) => { const g = gasDisp(g0); if (GASES.includes(g)) return g; if (/^argon$/i.test(g.trim())) return "Argon"; const m = tankMix(g); if (!m) return null; const [o, h] = m.split("/").map(Number); const n = gasName(o, h); return GASES.includes(n) ? n : null; };

/** Tlak lahve z Výstroje před ponorem (poslední událost před začátkem ponoru; bez ponoru aktuální tlak). */
function barBefore(lb: Logbook, id: string, t0?: number): number | undefined {
  const t = lb.tanks?.[id];
  if (!t) return undefined;
  if (t0 == null) return t.bar;
  const ev = tankEvents(lb, ownMetas(), id).filter((e) => e.at < t0 && e.bar != null);
  return ev.length ? ev[ev.length - 1].bar! : undefined;
}

/** Tlak do výběru lahve: před ponorem, bez historie před ponorem aktuální („nyní“). */
function optBar(lb: Logbook, id: string, t0?: number): string {
  const b = barBefore(lb, id, t0);
  if (b != null) return ` · ${uP(b, String)}`;
  const now = lb.tanks?.[id]?.bar;
  return now != null && t0 != null ? ` · ${uP(now, String)} (nyní)` : "";
}

/** Novější záznam lahve než konec ponoru (plnění, kontrola, jiný ponor) – tlak po ponoru se do Výstroje nepřepíše. */
function laterNote(lb: Logbook, id: string | undefined, diveId?: string): string | null {
  if (!id || !diveId) return null;
  const m = ownMetas().find((x) => x.id === diveId);
  if (!m) return null;
  const t1 = diveMs(m.start + m.h.diveTimeS);
  const e = tankEvents(lb, ownMetas(), id).find((x) => x.at > t1 && x.diveId !== diveId);
  if (!e) return null;
  const d = new Date(e.at).toLocaleDateString(LOC, { day: "numeric", month: "numeric" });
  return `Ve Výstroji se nepřepíše – ${e.kind === "fill" ? `${d} plnění na ${uP(e.bar, String)}` : e.kind === "check" ? `${d} kontrola ${uP(e.bar, String)}` : `použita v ponoru ${d}`}`;
}

/** Tlak před ponorem: potvrzený z Výstroje (✓, klepnutím upravit), jinak pole s nabídkou tlaku z Výstroje. */
function StartBar({ value, mg, onSave }: { value?: number; mg?: number; onSave: (v?: number) => void }) {
  const [edit, setEdit] = useState(false);
  if (value != null && value === mg && !edit) return <span className="pv ro" onClick={() => setEdit(true)}>{numQ("pressure", value, String)} <span className="c-ok">✓</span></span>;
  return (<>
    <BarInput key={value ?? "x"} value={value} placeholder={mg != null ? numQ("pressure", mg, String) : "?"} onSave={(v) => { setEdit(false); onSave(v); }} />
    {mg != null && value == null && <button className="btn small ok-btn" onClick={() => onSave(mg)}>✓</button>}
  </>);
}

/** Barevný štítek plynu podle našich barev (AIR, NX, TMX, O₂, argon). */
export function GasChip({ gas }: { gas: string }) {
  const c = gasColorOf(gas) || "var(--muted)";
  return <span className="gchip" style={{ color: c, borderColor: c }}>{gasDisp(gas) || "plyn?"}</span>;
}

/** Úbytek lahve: bary a litry. */
function Use({ a, b, vol, suit }: { a?: number | null; b?: number | null; vol?: number | null; suit?: boolean }) {
  if (a == null || b == null) return <span className="pt-use" />;
  const d = a - b;
  return <span className="pt-use"><b>{d > 0 ? `${uP(d, String)}` : d === 0 ? "0" : `+${numQ("pressure", -d, String)}`}</b><small>{d > 0 && vol ? `${uV(d * vol, (n) => num(n, 0))}` : d < 0 ? "ohřátí" : ""}{d > 0 && vol && suit ? <> · oblek</> : null}</small></span>;
}

/** Úpravy externí lahve (po klepnutí): lahev z Výstroje nebo vlastní, plyn, role, oblek, beze změny, odebrání. */
function TankEdit({ t, set, del, t0, post }: { t: PrepTank; set: (p: Partial<PrepTank>) => void; del: () => void; t0?: number; post: boolean }) {
  const known = TANKS.includes(t.name);
  const v = tankVol(t);
  const gk = gasKnown(t.gas);
  const [editVol, setEditVol] = useState(!known && !v);
  const [editGas, setEditGas] = useState(!gk && !t.gas);
  const [o2, setO2] = useState(""), [he, setHe] = useState("");
  const st = useStore();
  const gear = Object.values(st.lb.tanks || {}).filter((g) => !g.onboard).sort((a, b) => tankLabel(a).localeCompare(tankLabel(b), "cs", { numeric: true }));
  const g = t.gearId ? st.lb.tanks?.[t.gearId] : undefined;
  const argon = /^\s*argon\s*$/i.test(t.gas), isO2 = tankMix(t.gas) === "100/0";
  return (
    <div className="pt-edit">
      <div className="pt-row pt-full">
        <select className="pt-gear" value={t.gearId || ""} onChange={(e) => {
          const x = st.lb.tanks?.[e.target.value];
          if (!x) { set({ gearId: undefined }); return; }
          set({ gearId: x.id, name: TANKS.includes(x.kind) ? x.kind : "Jiná", vol: gearVol(x), gas: gasDisp(x.mix), bar: undefined, ...(/^argon$/i.test(x.mix) ? { role: "suit" as const } : tankMix(x.mix) === "100/0" && t.role === "bo" ? { role: "deco" as const } : {}) });
        }}>
          <option value="">{gear.length ? "lahev mimo Výstroj" : "lahev (Výstroj je prázdná)"}</option>{gear.map((x) => <option key={x.id} value={x.id}>{tankLabel(x)} · {gasDisp(x.mix)}{optBar(st.lb, x.id, t0)}</option>)}
        </select>
        <select className="pt-role" value={t.role} onChange={(e) => set({ role: e.target.value as PrepTank["role"] })}>
          <option value="bo">BO</option><option value="deco">Deko</option><option value="o2">O₂</option><option value="dil">Dil</option><option value="suit">Oblek</option><option value="other">Jiná</option>
        </select>
      </div>
      {!g && <div className="pt-row">
        <select value={known ? t.name : "Jiná"} onChange={(e) => { const x = e.target.value; if (x === "Jiná") { set({ name: "Jiná", vol: undefined }); setEditVol(true); } else { set({ name: x, vol: undefined }); setEditVol(false); } }}>
          {TANKS.map((x) => <option key={x}>{x}</option>)}<option>Jiná</option>
        </select>
        <select value={gk ?? "_jiny"} onChange={(e) => { const x = e.target.value; if (x === "_jiny") { setEditGas(true); return; } setEditGas(false); set({ gas: x, ...(x === "Argon" ? { role: "suit" as const } : {}) }); }}>
          {GASES.map((x) => <option key={x}>{x}</option>)}<option value="_jiny">Jiný</option>
        </select>
      </div>}
      {!g && (editVol || editGas) && <div className="pt-row">
        {editVol && <><input className="tank-vol" inputMode="decimal" placeholder="objem" defaultValue={v ?? ""} onBlur={(e) => { const x = parseFloat(e.target.value.replace(",", ".")); if (x > 0) { set({ name: "Jiná", vol: x }); setEditVol(false); } }} /><span className="small muted">l</span></>}
        {editGas && <><input className="tank-vol" inputMode="numeric" placeholder="O₂ %" value={o2} onChange={(e) => setO2(e.target.value)} />
          <input className="tank-vol" inputMode="numeric" placeholder="He %" value={he} onChange={(e) => setHe(e.target.value)} />
          <button className="btn small" onClick={() => { const a = Math.round(+o2), h = Math.round(+he || 0); if (a > 0 && a <= 100 && h >= 0 && a + h <= 100) { set({ gas: gasName(a, h) }); setEditGas(false); } }}>OK</button></>}
      </div>}
      <div className="pt-row pt-checks">
        {!isO2 && !argon && t.role !== "suit" && <label className="small inline same"><input type="checkbox" checked={!!t.suit} onChange={(e) => set({ suit: e.target.checked, ...(e.target.checked ? {} : { suitOnly: undefined }) })} />plní i oblek</label>}
        {post && t.suit && <label className="small inline same"><input type="checkbox" checked={!!t.suitOnly} onChange={(e) => set({ suitOnly: e.target.checked || undefined })} />jen oblek</label>}
        {post && <label className="small inline same"><input type="checkbox" checked={!!t.same} onChange={(e) => set({ same: e.target.checked, end: e.target.checked ? t.bar : undefined })} />beze změny</label>}
        <button className="btn small pt-del" aria-label="Odebrat" onClick={del}>✕ odebrat</button>
      </div>
    </div>
  );
}

/** Externí lahev: jeden řádek – název, plyn, role, před → po, úbytek; klepnutím úpravy. */
function TankRow({ t, set, del, t0, diveId }: { t: PrepTank; set: (p: Partial<PrepTank>) => void; del: () => void; t0?: number; diveId?: string }) {
  const st = useStore();
  const [open, setOpen] = useState(!t.gas);
  const g = t.gearId ? st.lb.tanks?.[t.gearId] : undefined;
  const mg = g ? barBefore(st.lb, g.id, t0) : undefined;
  const end = t.same ? t.bar : t.end;
  const suitOnly = prepSuitOnly(t);
  const later = laterNote(st.lb, t.gearId, diveId);
  const miss = t.bar == null || (!!diveId && end == null);
  return (
    <div className={"pt" + (open ? " open" : "") + (miss ? " miss" : "")}>
      <div className="pt-h" onClick={() => setOpen(!open)}>
        <span className="pt-n">{g ? tankLabel(g) : t.name}</span>
        <GasChip gas={t.gas} />
        {!(t.role === "o2" && tankMix(t.gas) === "100/0") && <span className="chip">{suitOnly && t.role !== "suit" ? "Oblek" : ROLE[t.role]}</span>}
        {t.suit && !suitOnly && <span className="chip">+ oblek</span>}
        <span className="pt-tg">{open ? "▴" : "▾"}</span>
      </div>
      <div className="pt-v">
        <StartBar value={t.bar} mg={mg} onSave={(b) => set({ bar: b, ...(t.same ? { end: b } : {}) })} />
        {diveId && <><span className="arr">→</span>{t.same ? <span className="pv ro">= {t.bar != null ? numQ("pressure", t.bar, String) : "?"}</span> : <BarInput key={"e" + (t.end ?? "x")} value={t.end} placeholder="?" onSave={(b) => set({ end: b })} />}</>}
        <span className="muted small">{U.p}</span>
        {diveId && (miss ? <span className="chip warn pt-use">doplň</span> : <Use a={t.bar} b={end} vol={tankVol(t)} suit={suitOnly} />)}
      </div>
      {mg != null && t.bar != null && t.bar !== mg && <div className="pt-mini">{`Výstroj ${numQ("pressure", mg, String)} → uloží se ${numQ("pressure", t.bar, String)}`}</div>}
      {later && <div className="pt-mini">{later}</div>}
      {g?.check && <div className="pt-mini c-warn">Ve Výstroji: ověřit tlak ({g.check.text}).</div>}
      {open && <TankEdit t={t} set={set} del={del} t0={t0} post={!!diveId} />}
    </div>
  );
}
const ROLE: Record<PrepTank["role"], string> = { bo: "BO", o2: "O₂", dil: "Dil", deco: "Deko", suit: "Oblek", other: "Jiná" };

/** Krátké shrnutí pro sbalený stav. */
function summary(p?: Prep): string {
  if (!p) return "nevyplněno";
  const parts: string[] = [];
  if (p.o2 != null) parts.push(`O₂ ${uP(p.o2, String)}`);
  if (p.dil != null) parts.push(`diluent ${uP(p.dil, String)}`);
  if (p.tanks?.length) parts.push(`${p.tanks.length} ${p.tanks.length === 1 ? "externí lahev" : p.tanks.length < 5 ? "externí lahve" : "externích lahví"}`);
  return parts.join(" · ") || "nevyplněno";
}

export function PrepCard({ prep, onChange, real, closed, cc = true, diveId, foot }: { prep?: Prep; onChange: (p: Prep) => void; real?: { dil: number | null; o2: number | null }; closed?: { dil: boolean; o2: boolean }; cc?: boolean; /** u ponoru: přiřazení on-board lahví z Výstroje */ diveId?: string; /** souhrn spotřeby (detail ponoru) */ foot?: React.ReactNode }) {
  const st = useStore();
  const [open, setOpen] = useState(false);
  const [rbOpen, setRbOpen] = useState<"o2" | "dil" | null>(null);
  const p: Prep = prep || {};
  const upd = (patch: Partial<Prep>) => onChange({ ...p, ...patch });
  const tanks = p.tanks || [];
  const setTank = (id: string, patch: Partial<PrepTank>) => upd({ tanks: tanks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  // lahve z poslední přípravy (bailouty se obvykle nemění)
  const lastTanks = [...Object.values(st.lb.notes), ...Object.values(st.lb.drafts)].filter((n) => n.prep?.tanks?.length && n.prep !== prep)
    .sort((a, b) => (b.updated || 0) - (a.updated || 0))[0]?.prep?.tanks;
  const meta = diveId ? st.metas.find((m) => m.id === diveId) : undefined;
  const t0 = meta ? diveMs(meta.start) : undefined;
  const post = !!meta;

  // on-board lahev z Výstroje: u ponoru přiřazení (automatické / ruční), v rozpracovaném ponoru výběr v přípravě
  const rbList = (key: "o2" | "dil") => Object.values(st.lb.tanks || {}).filter((t) => t.onboard === key).sort((a, b) => (a.name || "").localeCompare(b.name || "", "cs", { numeric: true }));
  const rbCur = (key: "o2" | "dil") => (meta ? st.lb.notes[meta.id]?.rb?.[key] : p[key === "o2" ? "o2Tank" : "dilTank"] ? { id: p[key === "o2" ? "o2Tank" : "dilTank"]!, auto: false } : undefined);
  const rbSel = (key: "o2" | "dil") => {
    const list = rbList(key);
    if (!list.length) return <p className="small muted">On-board lahve přidáš ve Výstroji.</p>;
    const cur = rbCur(key);
    return (
      <select className="pt-gear" value={cur?.id || ""} onChange={async (e) => {
        const id = e.target.value || null;
        if (!meta) { upd({ [key === "o2" ? "o2Tank" : "dilTank"]: id || undefined }); return; }
        await rbAssign(meta.id, key, id);
        const t = id ? st.lb.tanks?.[id] : undefined, mix = diveDilMix(meta);
        if (key === "dil" && t && mix && tankMix(t.mix) !== mix && await ask(`Směs v logu je ${mix}, u ${t.name} je ${gasDisp(t.mix)}. Změnit směs lahve na ${mix}?`, { ok: "Změnit" }))
          await saveTank({ ...t, mix: (() => { const [o, h] = mix.split("/").map(Number); return gasName(o, h); })() });
      }}>
        <option value="">{cur ? "nepřiřazeno" : "Která lahev?"}</option>{list.map((t) => <option key={t.id} value={t.id}>{t.name} · {gasDisp(t.mix)}{optBar(st.lb, t.id, t0)}</option>)}
      </select>
    );
  };
  /** On-board lahev: tlak před (z logu, nebo potvrzený / zadaný), po (z logu, nebo zadaný), úbytek. */
  const obInfo = (key: "o2" | "dil") => {
    const cur = rbCur(key), tk = cur ? st.lb.tanks?.[cur.id] : undefined, mg = cur ? barBefore(st.lb, cur.id, t0) : undefined;
    const r = real?.[key], rr = r != null && r >= CLOSED ? Math.round(r) : null;
    const ob = meta ? onboardPress(meta, p, key) : null;
    const endKey = (key === "o2" ? "o2End" : "dilEnd") as "o2End" | "dilEnd";
    const start = rr ?? p[key], end = ob?.src === "log" ? ob.end : p[endKey];
    const miss = (rr == null && p[key] == null) || (post && ob?.src !== "log" && p[endKey] == null);
    return { cur, tk, mg, rr, ob, endKey, start, end, miss };
  };
  const obRow = (key: "o2" | "dil", label: string) => {
    const { cur, tk, mg, rr, ob, endKey, start, end, miss } = obInfo(key);
    const why = meta && !cur && rbList(key).length ? rbMatch(st.lb, meta, key).why : "";
    const confKey = key === "o2" ? "o2Conf" : "dilConf";
    const diff = rr != null && mg != null && Math.abs(rr - mg) > 15;
    const mix = key === "o2" ? "O₂" : meta ? (() => { const m = diveDilMix(meta); if (!m) return tk ? gasDisp(tk.mix) : ""; const [o, h] = m.split("/").map(Number); return gasName(o, h); })() : tk ? gasDisp(tk.mix) : "";
    const vol = tk ? gearVol(tk) : st.lb.settings.cyl?.[key] ?? 3;
    const shut = !!closed?.[key] || !!ob?.closed;
    const later = laterNote(st.lb, cur?.id, meta?.id);
    return (
      <div className={"pt" + (rbOpen === key ? " open" : "") + (miss ? " miss" : "")}>
        <div className="pt-h" onClick={() => setRbOpen(rbOpen === key ? null : key)}>
          <span className="pt-n">{label} · {tk ? tk.name : <span className="muted">lahev?</span>}</span>
          {mix && <GasChip gas={mix} />}
          {shut && <span className="chip">zavřená</span>}
          {cur?.auto && <span className="chip">auto</span>}
          <span className="pt-tg">{rbOpen === key ? "▴" : "▾"}</span>
        </div>
        <div className="pt-v">
          {rr != null ? <span className="pv ro">{numQ("pressure", rr, String)}</span> : <StartBar value={p[key]} mg={mg} onSave={(v) => upd({ [key]: v })} />}
          {post && <><span className="arr">→</span>{ob?.src === "log" ? <span className="pv ro">{numQ("pressure", ob.end, String)}</span> : <BarInput key={"e" + (p[endKey] ?? "x")} value={p[endKey]} placeholder="?" onSave={(v) => upd({ [endKey]: v })} />}</>}
          <span className="muted small">{U.p}</span>
          {post && (miss ? <span className="chip warn pt-use">doplň</span> : <Use a={start} b={end} vol={vol} />)}
        </div>
        {rr != null && <div className="pt-mini">{ob?.src === "log" ? "před i po z logu" : "před z logu"}{mg != null && !diff ? <> · {`Výstroj ${mg}`}</> : null}</div>}
        {shut && rr == null && post && <div className="pt-mini">zavřená – počítač měřil jen tlak v hadicích, zadej tlaky lahve</div>}
        {diff && (p[confKey] === rr
          ? <div className="pt-mini c-ok">{`✓ ${uP(rr, String)} potvrzeno (Výstroj ${mg})`}</div>
          : <div className="pt-mini c-warn">{`Výstroj ${mg} ≠ log ${rr}`} <button className="btn small" onClick={async () => { upd({ [confKey]: rr }); if (cur && t0 != null) await tankCheck(cur.id, rr!, false, undefined, t0 - 60000); }}>Potvrdit {rr}</button></div>)}
        {why && <div className="pt-mini c-warn">{why}</div>}
        {later && <div className="pt-mini">{later}</div>}
        {rbOpen === key && <div className="pt-edit"><div className="pt-row pt-full">{rbSel(key)}</div></div>}
      </div>
    );
  };
  // chybějící údaje: tlaky před (a u ponoru po) u všech lahví
  const missN = (cc ? (["o2", "dil"] as const).filter((k) => obInfo(k).miss).length : 0)
    + tanks.filter((t) => t.bar == null || (post && (t.same ? t.bar : t.end) == null)).length;

  return (<>
    <section className="card prep">
      <div className="card-h" onClick={() => setOpen(!open)}>
        <h2>{open ? "▾" : "▸"} Lahve a spotřeba</h2>
        {missN > 0 && <span className="chip warn">chybí {missN}</span>}
      </div>
      {!open && <p className="small muted" onClick={() => setOpen(true)}>{summary(prep)}</p>}
      {open && <>
        {cc && <>
          <h4 className="subh">On-board · počítač</h4>
          {obRow("o2", "O₂")}
          {obRow("dil", "Dil")}
        </>}
        <h4 className="subh">Externí</h4>
        {tanks.map((t) => <TankRow key={t.id} t={t} t0={t0} diveId={meta?.id} set={(x) => setTank(t.id, x)} del={() => upd({ tanks: tanks.filter((x) => x.id !== t.id) })} />)}
        <div className="row two">
          <button className="btn small" onClick={() => upd({ tanks: [...tanks, { id: uid(), role: tanks.length ? "deco" : "bo", name: "S80", gas: tanks.length ? "O₂" : "AIR" }] })}>＋ Přidat lahev</button>
          {!tanks.length && lastTanks && <button className="btn small" onClick={() => upd({ tanks: lastTanks.map((t) => ({ ...t, id: uid(), bar: undefined, end: undefined, same: undefined, suitOnly: undefined })) })}>Lahve jako minule</button>}
        </div>
      </>}
      {foot}
    </section>
    <PrepExtra p={p} upd={upd} cc={cc} />
  </>);
}

/** Příprava: hydratace a kalibrace čidel. */
function PrepExtra({ p, upd, cc }: { p: Prep; upd: (x: Partial<Prep>) => void; cc: boolean }) {
  const st = useStore();
  const [gas, setGas] = useState(gasDisp(st.lb.settings.co2Cal?.gas || "AIR"));
  return (
    <section className="card prep prep-x">
      <h2>Příprava</h2>
      <div className="prep-row">
        <span className="prep-l">Hydratace</span>
        <div className="seg hyd">
          {(["low", "mid", "good"] as const).map((k) => <button key={k} className={p.hyd === k ? "on" : ""} onClick={() => upd({ hyd: p.hyd === k ? undefined : k })}>{HYD_LABEL[k]}</button>)}
        </div>
      </div>
      {cc && <>
        <div className="prep-row">
          <span className="prep-l">Čidla O₂</span>
          {p.o2Cal ? <span className="small">{`✓ kalibrace ${fmtAt(p.o2Cal)}`} <button className="btn small" onClick={() => upd({ o2Cal: undefined })}>✕</button></span>
            : <button className="btn small" onClick={async () => { upd({ o2Cal: Date.now() }); await addO2Cal(todayIso(), "O₂"); }}>Potvrdit kalibraci</button>}
        </div>
        <div className="prep-row">
          <span className="prep-l">Čidlo CO₂</span>
          {p.co2Cal ? <span className="small">✓ {p.co2Cal.gas} · {fmtAt(p.co2Cal.at)} <button className="btn small" onClick={() => upd({ co2Cal: undefined })}>✕</button></span>
            : <>
              <select value={CAL_GASES.includes(gas) ? gas : "jiný"} onChange={(e) => setGas(e.target.value === "jiný" ? "" : e.target.value)}>
                {CAL_GASES.map((g) => <option key={g}>{g}</option>)}<option>jiný</option>
              </select>
              {!CAL_GASES.includes(gas) && <input className="tank-gas" value={gas} placeholder="1 % CO₂" onChange={(e) => setGas(e.target.value)} />}
              <button className="btn small" onClick={async () => { const g = gas || "jiný"; upd({ co2Cal: { at: Date.now(), gas: g } }); await saveSettings({ co2Cal: { date: todayIso(), gas: g, at: Date.now() } }); }}>Potvrdit</button>
            </>}
        </div>
      </>}
    </section>
  );
}
