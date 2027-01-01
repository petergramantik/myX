import { flushInput } from "../app/busy";
import { LOC } from "../app/i18n";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getState, subscribe, type State } from "../app/store";
import { norm } from "../app/model";

export const useStore = (): State => useSyncExternalStore(subscribe, getState);

// ---------- navigace (zásobník obrazovek + tlačítko zpět v Androidu)
export type Screen =
  | { t: "home" } | { t: "dives"; site?: string; buddy?: string } | { t: "dive"; id: string }
  | { t: "sites" } | { t: "site"; id: string; /** doplnit polohu (z detailu ponoru) */ fix?: boolean } | { t: "buddies" } | { t: "buddy"; id: string }
  | { t: "settings"; focus?: string } | { t: "about" } | { t: "draft"; id: string } | { t: "cells"; pos?: number; install?: string } | { t: "bats"; pos?: number } | { t: "warn" } | { t: "help" } | { t: "co2" } | { t: "scrub"; focus?: string } | { t: "cmp"; id: string; other: string } | { t: "hub"; sub?: "cmp" | "db"; who?: string } | { t: "profile" } | { t: "gear"; sub?: "home" | "tanks" | "regs"; id?: string };

let stack: Screen[] = [{ t: "home" }];
const navSubs = new Set<() => void>();
const emit = () => navSubs.forEach((f) => f());
export const useScreen = () => useSyncExternalStore((f) => { navSubs.add(f); return () => navSubs.delete(f); }, () => stack[stack.length - 1]);
/** Pozice stránky v okamžiku přechodu na další obrazovku (pro obnovení po návratu). */
export let leaveY = 0;
// pozici stránky řídí aplikace sama (jinak by prohlížeč při návratu v historii skočil nahoru)
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
/** Hloubka našich záznamů v historii prohlížeče (1 = první). */
let curD = 1;
let pending: Screen[] | null = null;
let ignorePop = 0;
/** Vrstvy zavíratelné tlačítkem Zpět (záložka, zoom, nabídka, dialog) – poslední je nahoře. */
const layers: { id: number; close: () => void }[] = [];
let layerId = 0;
const setStack = (st: Screen[]) => { stack = st; emit(); window.scrollTo(0, 0); };
function applyTab(target: Screen[]) {
  stack = [target[0]]; history.replaceState({ d: 1 }, ""); curD = 1;
  if (target.length > 1) { stack = target; curD = 2; history.pushState({ d: 2 }, ""); }
  emit(); window.scrollTo(0, 0);
}
export function go(s: Screen) {
  flushInput(); // rozepsané pole uložit před odchodem (A141)
  leaveY = window.scrollY;
  layers.length = 0; // otevřené vrstvy s přechodem zanikají (jejich záznamy se při návratu přeskočí)
  curD++; history.pushState({ d: curD }, "");
  setStack([...stack, s]);
}
/** Hlavní záložka: Přehled je základ, ostatní nad ním – Zpět z nich vede na Přehled. */
export function tab(s: Screen) {
  flushInput();
  leaveY = window.scrollY;
  layers.length = 0;
  const target: Screen[] = s.t === "home" ? [s] : [{ t: "home" }, s];
  if (curD > 1) { pending = target; history.go(-(curD - 1)); return; }
  applyTab(target);
}
/** Hook před návratem o obrazovku zpět (from → to), např. zavření cizího logu otevřeného z mého ponoru. */
const popHooks = new Set<(from: Screen, to: Screen) => void>();
export const onBeforePop = (f: (from: Screen, to: Screen) => void) => { popHooks.add(f); return () => popHooks.delete(f); };
export function back() { flushInput(); if (stack.length > 1 || layers.length) history.back(); }
window.addEventListener("popstate", (e) => {
  flushInput(); // i systémové Zpět
  const st = e.state as { d?: number; layer?: number } | null;
  const d = st?.d ?? 1;
  if (pending) { const t = pending; pending = null; curD = d; applyTab(t); return; }
  curD = d;
  if (ignorePop > 0) { ignorePop--; return; }
  if (layers.length) { layers.pop()!.close(); return; }
  if (stack.length > 1) { const from = stack[stack.length - 1]; stack = stack.slice(0, -1); popHooks.forEach((f) => f(from, stack[stack.length - 1])); emit(); }
  // přistáli jsme na záznamu zaniklé vrstvy → přeskočit
  if (st?.layer && !layers.some((l) => l.id === st.layer)) { ignorePop++; history.back(); }
});
/** Dokud je `active`, tlačítko Zpět místo opuštění obrazovky zavolá `close`. */
export function useBackLayer(active: boolean, close: () => void) {
  const ref = useRef(close); ref.current = close;
  useEffect(() => {
    if (!active) return;
    const id = ++layerId;
    layers.push({ id, close: () => ref.current() });
    curD++; history.pushState({ d: curD, layer: id }, "");
    return () => {
      const i = layers.findIndex((l) => l.id === id);
      if (i >= 0) { layers.splice(i, 1); if (i === layers.length && (history.state as { layer?: number } | null)?.layer === id) { ignorePop++; history.back(); } }
    };
  }, [active]);
}

// ---------- formátování
export const fmtDate = (ts: number) => new Date(ts * 1000).toLocaleDateString(LOC, { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric" });
export const fmtDateTime = (ts: number) => new Date(ts * 1000).toLocaleString(LOC, { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const fmtMin = (s: number) => `${Math.round(s / 60)} min`;
export const num = (v: number | null | undefined, d = 1) => (v == null ? "–" : v.toLocaleString(LOC, { maximumFractionDigits: d }));

export function Card({ title, children, right, id, onTitle }: { title?: string; children: React.ReactNode; right?: React.ReactNode; id?: string; onTitle?: () => void }) {
  return (
    <section className="card" id={id}>
      {title && <div className="card-h"><h2 onClick={onTitle}>{title}</h2><div className="card-hr">{right}<span className="zslot" /></div></div>}
      {children}
    </section>
  );
}

/** Přepínač podkaret B&L (Buddy | Lokality | DB). */
/** Kulatá profilová fotka; bez fotky kolečko s iniciálou. */
export function Avatar({ src, name, size = 28, onClick }: { src?: string; name?: string; size?: number; onClick?: () => void }) {
  const st = { width: size, height: size, fontSize: Math.round(size * 0.45) };
  return src ? <img className="avatar" src={src} alt="" style={st} onClick={onClick} />
    : <span className="avatar ini" style={st} onClick={onClick}>{(name || "?").trim().charAt(0).toUpperCase() || "?"}</span>;
}

export function BLSwitch({ on }: { on: "profile" | "buddies" | "sites" | "hub" }) {
  return (
    <div className="seg bl">
      <button className={on === "profile" ? "on" : ""} onClick={() => tab({ t: "profile" })}>Profil</button>
      <button className={on === "buddies" ? "on" : ""} onClick={() => tab({ t: "buddies" })}>Buddy</button>
      <button className={on === "sites" ? "on" : ""} onClick={() => tab({ t: "sites" })}>Lokality</button>
      <button className={on === "hub" ? "on" : ""} onClick={() => tab({ t: "hub" })}>DB</button>
    </div>
  );
}

export function Tiles({ items, cols, cls, hide }: { items: [string, React.ReactNode, (() => void)?][]; cols?: number; cls?: Record<string, string>; hide?: string[] }) {
  return <div className={"tiles" + (cols === 2 ? " two" : "")}>{items.filter(([k]) => !hide?.includes(k)).map(([k, v, on]) => <div className={"tile" + (on ? " link" : "") + (cls?.[k] ? " " + cls[k] : "")} key={k} onClick={on}><div className="k">{k}</div><div className="v">{v}</div></div>)}</div>;
}

export function KV({ rows }: { rows: [string, React.ReactNode, string?][] }) {
  return (
    <table className="kv"><tbody>
      {rows.map(([k, v, c]) => <tr key={k}><td>{k}{c && <span className="conf">{c}</span>}</td><td>{v}</td></tr>)}
    </tbody></table>
  );
}

/** Textové pole s křížkem pro vyprázdnění (hledání, výběr jmen). */
export function ClearInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <span className={"clr " + (className || "")}>
      <input ref={ref} name="myx-search" autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="clr-x" aria-label="Vymazat" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(""); ref.current?.focus(); }}>✕</button>}
    </span>
  );
}

/** Pole s našeptávačem: vybere existující položku, nebo založí novou. */
export function Picker({ items, placeholder, onPick, onCreate }: {
  items: { id: string; name: string; hint?: string }[]; placeholder: string;
  onPick: (id: string) => void; onCreate: (name: string) => void;
}) {
  const [q, setQ] = useState("");
  const n = norm(q);
  const hits = n ? items.filter((i) => norm(i.name).includes(n)).slice(0, 8) : [];
  const exact = items.some((i) => norm(i.name) === n);
  return (
    <div className="picker">
      <ClearInput value={q} placeholder={placeholder} onChange={setQ} />
      {n && (
        <div className="picker-list">
          {hits.map((i) => <button key={i.id} onClick={() => { onPick(i.id); setQ(""); }}>{i.name}{i.hint && <small>{i.hint}</small>}</button>)}
          {!exact && <button className="new" onClick={() => { onCreate(q.trim()); setQ(""); }}>+ Přidat „{q.trim()}“</button>}
        </div>
      )}
    </div>
  );
}

export function Chip({ children, onX, onClick }: { children: React.ReactNode; onX?: () => void; onClick?: () => void }) {
  return <span className="chip" onClick={onClick}>{children}{onX && <button onClick={(e) => { e.stopPropagation(); onX(); }} aria-label="Odebrat">×</button>}</span>;
}

/** A194: hvězdičky jako text, např. „★★★★☆“ (kompaktně „★4“). */
export function starsText(n: number | undefined, compact = false): string {
  if (!n) return "";
  return compact ? `★${n}` : "★".repeat(n) + "☆".repeat(5 - n);
}

/** A194: hodnocení ponoru – 1–5 hvězdiček (druhé klepnutí zruší) a samostatný příznak problému. */
export function RatingPicker({ stars, problem, onChange, readOnly }: { stars?: number; problem?: boolean; onChange: (p: { stars?: number; problem?: boolean }) => void; readOnly?: boolean }) {
  return (
    <div className={"rating stars" + (readOnly ? " ro" : "")}>
      <span className="st-row" role="radiogroup" aria-label="Hodnocení">
        {[1, 2, 3, 4, 5].map((k) => (
          <button key={k} className={"st" + (stars && k <= stars ? " on" : "")} aria-label={`${k} z 5`} disabled={readOnly} onClick={() => onChange({ stars: stars === k ? 0 : k })}>★</button>
        ))}
      </span>
      {(!readOnly || problem) && <button className={"st-prob bad" + (problem ? " on" : "")} disabled={readOnly} onClick={() => onChange({ problem: !problem })}><span>❗</span>Problém</button>}
    </div>
  );
}

export { hm } from "../core/analysis";

type ABlock = { head: string; steps: string[]; from: number; to: number; chart: string };
export function AlertBox({ a, fold, onShow, onHide }: { a: { level: string; title: string; text: string; parts?: string[]; blocks?: ABlock[] }; fold?: boolean; onShow?: (b: ABlock) => void; /** skrýt upozornění u ponoru */ onHide?: () => void }) {
  const [open, setOpen] = useState(false);
  const [openB, setOpenB] = useState<number | null>(null);
  if (!fold || !a.text) return <div className={"alert " + a.level}><b>{a.title}</b>{a.text && <div>{a.text}</div>}<SetLink text={a.title} /></div>;
  const bl = a.blocks?.length ? a.blocks : null, many = (bl?.length || 0) > 5;
  return <div className={"alert fold " + a.level + (open ? " open" : "")} onClick={() => setOpen(!open)}><b>{a.title}<span className="fold-arr">{open ? "▴" : "▾"}</span></b>
    {open && (bl ? <div className="ablocks">
      <div>{a.text.split("\n")[0]}</div>
      {bl.map((b, i) => (
        <div key={i} className="ablock" onClick={(e) => e.stopPropagation()}>
          {b.head && <div className="ablock-h" onClick={() => many && setOpenB(openB === i ? null : i)}>{b.head}{many && <span className="fold-arr">{openB === i ? "▴" : "▾"}</span>}</div>}
          {(!many || openB === i) && <>
            {b.steps.map((x, k) => <div key={k} className="ablock-s">• {x}</div>)}
            {onShow && <a className="ablock-l" onClick={() => onShow(b)}>Ukázat v grafu ›</a>}
          </>}
        </div>
      ))}
    </div> : a.parts ? <div className="alert-parts">{a.parts.map((p, i) => <div key={i}>{p}</div>)}</div> : <div>{a.text}</div>)}
    {open && <SetLink text={a.title} />}
    {open && onHide && <a className="alert-hide" onClick={(e) => { e.stopPropagation(); onHide(); }}>Skrýt u tohoto ponoru…</a>}</div>;
}

/** Obecná ikona sdílení (tři kroužky spojené dvěma čarami). */
export const ShareIcon = ({ size = 18 }: { size?: number }) => (
  <svg className="ico-share" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
    <line x1="8.6" y1="10.5" x2="15.4" y2="6.5" /><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" />
  </svg>
);

/** Po otevření obrazovky: rozbalit a ukázat položku nastavení [data-set=key] (krátké zvýraznění). */
export function useFocusSetting(key?: string) {
  useEffect(() => {
    if (!key) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-set="${key}"]`) as HTMLElement | null;
      if (!el) return;
      const d = el.closest("details") as HTMLDetailsElement | null;
      if (d) d.open = true;
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 2200);
    }, 80);
    return () => clearTimeout(t);
  }, [key]);
}

/** Upozornění, jehož hranici nebo chování jde nastavit → kam vede odkaz „Nastavení ›“ (podle nadpisu / textu). */
export function settingsTarget(text: string): Screen | null {
  const t = text.trim();
  if (/^Chybí bailout/.test(t)) return { t: "settings", focus: "boAir" };
  if (/^Bailout by nestačil/.test(t)) return { t: "settings", focus: "bo" };
  if (/^SurfGF nad hranicí/.test(t)) return { t: "settings", focus: "surfgf" };
  if (/^(Scrubber za polovinou|Sorbent příliš starý)/.test(t)) return { t: "scrub", focus: "scrubth" };
  if (/z počítače|^Alarm/.test(t)) return null; // hlášky počítače se v aplikaci nenastavují
  if (/^(Vysoké pO₂|Nízké pO₂|Podezření na hypoxii)/.test(t)) return { t: "settings", focus: "po2" };
  if (/^Vysoké CO₂/.test(t)) return { t: "settings", focus: "co2" };
  if (/^Pozdní přepnutí/.test(t)) return { t: "settings", focus: "sp" };
  if (/^(Citlivost kles|Linearita se zhoršuje|Jen .* mV na vzduchu|.* mV na vzduchu – pod|Podezření na current limiting|Za životností)/.test(t)) return { t: "settings", focus: "cells" };
  if (/^(Slabá baterie|Baterie slábne|Kritická baterie)/.test(t) || /pod vodou od výměny \(limit|měsíců od výměny \(limit/.test(t)) return { t: "settings", focus: "bat" };
  return null;
}
/** Odkaz „Nastavení ›“ k upozornění (nic, když se nenastavuje). */
export function SetLink({ text }: { text: string }) {
  const to = settingsTarget(text);
  if (!to) return null;
  return <a className="set-link" onClick={(e) => { e.stopPropagation(); go(to); }}>Nastavení ›</a>;
}

/**
 * Text, který se ukládá průběžně (prodleva ~500 ms), při skrytí aplikace i při zavření obrazovky – rozepsaná poznámka
 * se neztratí ani při Zpět nebo automatické aktualizaci (A141). Vrací [text, změna, uložit hned].
 */
export function useAutoText(value: string, save: (v: string) => void, ms = 500): [string, (v: string) => void, () => void] {
  const [t, setT] = useState(value);
  const cur = useRef(value), saved = useRef(value), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => { if (value !== saved.current) { saved.current = value; cur.current = value; setT(value); } }, [value]);
  const flush = useRef(() => {
    clearTimeout(timer.current);
    if (cur.current !== saved.current) { saved.current = cur.current; saveRef.current(cur.current); }
  }).current;
  useEffect(() => {
    const h = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", h);
    window.addEventListener("pagehide", flush);
    return () => { document.removeEventListener("visibilitychange", h); window.removeEventListener("pagehide", flush); flush(); };
  }, []);
  const change = (v: string) => { cur.current = v; setT(v); clearTimeout(timer.current); timer.current = setTimeout(flush, ms); };
  return [t, change, flush];
}
