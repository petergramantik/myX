import { manualFills, scrubDiveOfMeta } from "../app/scrub";
import { ocSegText } from "../core/ocswitch";
import { operationTimeline } from "../core/opsline";
import { scrubBatches } from "../core/scrubber";
import { DEC, LOC } from "../app/i18n";
import { gasDisp } from "../app/gas";
import { obShut, onboardPress } from "../app/gearSync";
import { prepSuitOnly } from "../app/model";
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Dive } from "../core/dive";
import { type Thresholds, BTN_NAMES, pressGaps, GAS_COLOR, dur, tpt, po2HighZones, po2DilZones, po2HiLevel, cellCalibration, pressureAnalysis, cellSpread, diveWarnings, batSwapInfo, gasLabel, gasSegments, o2Doses, realStops, scrName, setpointChanges, summarize, type Alert } from "../core/analysis";
import { answerOc, ME, adoptForeign, aliasGuess, compModel, deleteGuestDives, toast, nearestPair, applySuggestion, diveHeads, loadDive, myNum, ownMetas, segInfo, setNote, setSegOverride, suggestionsFor, viewMetas, type Suggest } from "../app/store";
import { cellDiveWarnings, cellInstalledAt, mergeCellAlerts } from "../core/cells";
/** Začátek instalace čidla (evidence čidel) pro srovnání citlivosti jen s ponory téhož čidla. */
const cellInst = (lb: { cells: Record<string, { pos: number; installed: string; removed?: string }> }) => { const cs = Object.values(lb.cells || {}); return (pos: number, t: number) => cellInstalledAt(cs, pos, t); };
import { computerWarnings } from "../core/compwarn";
import { TAG_ORDER, diveTagsOf, isHiddenW, tagCat, withEmptiedCats, type DiveTag, type TagCat } from "../core/tags";
import { CO2_SUSPECT, noteProblem, noteStars, norm, tankMix, tankVol, uid, type DiveNote, type ExtGas, type Meta } from "../app/model";
import { partIds, shareDives } from "./share";
import { shareDiveImage } from "./shareImage";
import { ask, askText, choose } from "../app/dialog";
import { RIGS, hasDeco, isCC, pscrLoopPo2, supplyPo2, type Rig } from "../core/rig";
import { compName, getState, rigChoices, rigInfo, setDiveRig, typeBreakdown } from "../app/store";
import { AlertBox, Card, ClearInput, KV, Picker, Tiles, back, fmtDate, fmtDateTime, go, hm, leaveY, num, tab, useBackLayer, useStore, ShareIcon } from "./common";
import { BLPanel, RatingCard } from "./NoteEditor";
import { PrepCard } from "./Prep";
import { bailoutOf, boOpts, boTanks, noteWarns, surfGfOf, BO_SAC, BO_SAC2, BO_STRESS_MIN } from "../app/noteWarns";
import { NO_GAS, bailoutAscent, bailoutPlan, boProfile, gasLabelOf, gasMaxDepth, gasMinDepth, type BoOpts, type BoPlan, type BoProfile, type BoStep, type BoTank } from "../core/bailout";
import { co2BadRanges, co2Valid, dilVents, effortOf, gasDensity, workloadIndex, workloadSkip, type EffortBase } from "../core/effort";
import { BuddyDivesCard, commonDives, type Common } from "./Compare";
import { ChartDefs, LineChart, TissueMap, ZoomCtx, fmtTime } from "./Chart";
import { tissueSummary, tissueTrack } from "../core/tissues";
import { U, inQ, numQ, parseQ, uD, uG, uP, uR, uT, uV, unitOf } from "../core/units";

const C = ["#4fc3f7", "#ffb74d", "#81c784", "#ce93d8", "#fff176", "#ef5350"];

const DL0 = { q: "", rate: "", tagF: [] as TagCat[], gasF: [] as string[], onlyCommon: true, bsel: [] as string[], noBuddy: false, pickMode: false, picked: [] as string[], adv: false, sort: "date" as "date" | "depth-" | "depth+" | "dur-" | "dur+" | "site" };
const dlMemo: typeof DL0 & { ctx: string | null; y: number } = { ...DL0, ctx: null, y: 0 };

/** Seznam mých ponorů rovnou ve výběru ke sdílení (z DB → Můj log). */
export function openDivesPick() { Object.assign(dlMemo, { ...DL0, ctx: "||", pickMode: true, picked: [] }); tab({ t: "dives" }); }

export function DivesScreen({ site, buddy }: { site?: string; buddy?: string }) {
  const st = useStore();
  // filtry seznamu přežijí otevření ponoru / srovnání a návrat (do zavření aplikace nebo změny logu)
  const ctx = `${st.guest?.id || ""}|${site || ""}|${buddy || ""}`;
  if (dlMemo.ctx !== ctx) Object.assign(dlMemo, { ...DL0, ctx, bsel: buddy ? [buddy] : [] });
  const mem = <K extends keyof typeof DL0>(k: K) => {
    const [v, set0] = useState<(typeof DL0)[K]>(dlMemo[k] as (typeof DL0)[K]);
    return [v, (x: (typeof DL0)[K]) => { (dlMemo as typeof DL0)[k] = x; set0(x); }] as const;
  };
  const [q, setQ] = mem("q");
  const qd = useDeferredValue(q);
  const [rate, setRate] = mem("rate");
  const [tagF, setTagF] = mem("tagF");
  const [gasF, setGasF] = mem("gasF");
  const [compact, setCompact] = useState(() => { try { return localStorage.getItem("myx-compact") === "1"; } catch { return false; } });
  const lb = st.lb;
  const [onlyCommon, setOnlyCommon] = mem("onlyCommon");
  const [bsel, setBsel] = mem("bsel");
  const [noBuddy, setNoBuddy] = mem("noBuddy");
  const [moreB, setMoreB] = useState(false);
  const [pickMode, setPickMode] = mem("pickMode");
  const [adv, setAdv] = mem("adv");
  const [sort, setSort0] = useState<typeof DL0.sort>(() => { try { return (localStorage.getItem("myx-sort") as typeof DL0.sort) || "date"; } catch { return "date"; } });
  const setSort = (v: typeof DL0.sort) => { setSort0(v); try { localStorage.setItem("myx-sort", v); } catch { /* */ } };
  const [picked, setPicked] = mem("picked");
  const endPick = () => { setPickMode(false); setPicked([]); };
  useBackLayer(pickMode, endPick);
  useEffect(() => { const y = dlMemo.y; if (y) requestAnimationFrame(() => window.scrollTo(0, y)); return () => { dlMemo.y = leaveY; }; }, []);
  // seznam ponorů s buddym: ponory, ke kterým mám log buddyho, se otevřou rovnou jako srovnání
  const [cmp, setCmp] = useState<Map<string, Common>>(new Map());
  const [sugSite, setSugSite] = useState<Map<string, { name: string; who: string }>>(new Map());
  useEffect(() => {
    if (st.guest) return;
    (async () => {
      const out = new Map<string, { name: string; who: string }>();
      for (const m of st.metas) {
        if (lb.notes[m.id]?.siteId) continue;
        const sg = (await suggestionsFor(m)).find((x) => x.site);
        if (sg?.site) out.set(m.id, { name: sg.site.mine ? lb.sites[sg.site.mine]?.name || sg.site.name : sg.site.name, who: sg.who });
      }
      setSugSite(out);
    })();
  }, [st.metas, st.guest, st.guestRev, lb.notes, lb.aliases]);
  useEffect(() => { if (!st.guest) commonDives(diveHeads()).then((c) => setCmp(new Map(c.map((x) => [x.m.id, x])))); }, [st.metas, st.guest, st.guestRev, lb.computers, lb.settings.segOv, lb.settings.segGap]);
  // u cizího logu: ponory, ke kterým mám svůj ponor (začátek do ±15 min)
  const mine = st.guest ? ownMetas() : [];
  const common = (m: Meta) => mine.some((x) => nearestPair([m], x).length > 0);
  const n = norm(qd); // vyhledávání s odkladem – psaní neblokuje přepočet seznamu (A160)
  const match = (note: { siteId?: string; buddyIds: string[]; note: string; rating?: string; stars?: number; problem?: boolean } | undefined, date: number) => {
    if (site && note?.siteId !== site) return false;
    if (bsel.some((b) => !note?.buddyIds.includes(b))) return false;
    // A194: hvězdičky (staré hodnoty filtru up/down = ★4+ / ★1–2)
    if (rate) { const s = noteStars(note) || 0;
      if ((rate === "hi" || rate === "up") && s < 4) return false;
      if ((rate === "lo" || rate === "down") && !(s >= 1 && s <= 2)) return false;
      if (rate === "problem" && !noteProblem(note)) return false; }
    if (!n) return true;
    const txt = norm([note?.siteId ? lb.sites[note.siteId]?.name : "", ...(note?.buddyIds || []).map((b) => lb.buddies[b]?.name || ""), note?.note || "", fmtDate(date)].join(" "));
    return n.split(" ").every((w) => txt.includes(w));
  };
  const vm = viewMetas();
  const rows0 = vm.map((m, i) => ({ m, no: i + 1, note: lb.notes[m.id] })).reverse()
    .filter(({ m, note }) => match(note, m.start) && (!st.guest || !onlyCommon || common(m)) && (!noBuddy || (!note?.buddyIds.length && !cmp.has(m.id))) && (!tagF.length || diveTagsOfMeta(st.metas, m, lb.settings.th).some((t) => tagF.includes(t.cat)))
      && (!gasF.length || gasCats(m).some((g) => gasF.includes(g))));
  // řazení v plném zobrazení: hloubka a doba v obou směrech, lokalita abecedně (uvnitř od nejnovějších), bez lokality na konec
  const siteName = (r: (typeof rows0)[number]) => (r.note?.siteId ? lb.sites[r.note.siteId]?.name : sugSite.get(r.m.id)?.name) || "";
  const rows = compact || sort === "date" ? rows0 : [...rows0].sort((a, b) => {
    switch (sort) {
      case "depth-": return b.m.h.maxDepth - a.m.h.maxDepth;
      case "depth+": return a.m.h.maxDepth - b.m.h.maxDepth;
      case "dur-": return b.m.h.diveTimeS - a.m.h.diveTimeS;
      case "dur+": return a.m.h.diveTimeS - b.m.h.diveTimeS;
      default: { const x = siteName(a), y = siteName(b); if (!x !== !y) return x ? -1 : 1; return x.localeCompare(y, "cs") || b.m.start - a.m.start; }
    }
  });
  // dostupné filtry: kategorie plynů a problémů, které se v ponorech vyskytují
  const gasAll = GAS_CATS.filter((g) => vm.some((m) => gasCats(m).includes(g)));
  const tagAll = TAG_ORDER.filter((c) => vm.some((m) => diveTagsOfMeta(st.metas, m, lb.settings.th).some((t) => t.cat === c)));
  const tog = <T,>(arr: T[], v: T, set: (x: T[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  // buddy s počtem mých ponorů (pro štítky filtru)
  const bcount = new Map<string, number>();
  for (const m of st.metas) for (const b of lb.notes[m.id]?.buddyIds || []) if (lb.buddies[b]) bcount.set(b, (bcount.get(b) || 0) + 1);
  const blist = [...bcount].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  // počet aktivních pokročilých filtrů (plyny, tagy, parťáci, řazení) – ukazuje se na tlačítku Filtry
  const advN = gasF.length + tagF.length + bsel.length + (noBuddy ? 1 : 0) + (!compact && sort !== "date" ? 1 : 0);
  const withSel = (ids: string[]) => st.metas.filter((m) => ids.every((b) => lb.notes[m.id]?.buddyIds.includes(b))).length;
  const drafts = st.guest ? [] : Object.values(lb.drafts).filter((d) => match(d, d.created)).sort((a, b) => b.created - a.created);
  return (
    <div className="screen">
      {site && <p className="muted">Filtr: {lb.sites[site]?.name} · <a onClick={() => go({ t: "dives" })}>zrušit</a></p>}
      <div className="filter-row search-row">
        <ClearInput className="search" placeholder="Hledat lokalitu, parťáka, poznámku, datum…" value={q} onChange={setQ} />
        <button className="btn view-tg" title={compact ? "Kompaktní zobrazení" : "Plné zobrazení"} onClick={() => { setCompact(!compact); try { localStorage.setItem("myx-compact", compact ? "0" : "1"); } catch { /* */ } }}>{compact ? "≡" : "☰"}</button>
      </div>
      {st.guest ? (
        <div className="seg filter">
          <button className={onlyCommon ? "on" : ""} onClick={() => setOnlyCommon(true)}>Jen společné ({st.metas.filter(common).length})</button>
          <button className={!onlyCommon ? "on" : ""} onClick={() => setOnlyCommon(false)}>Všechny ({st.metas.length})</button>
          <button className={pickMode ? "on" : ""} onClick={() => (pickMode ? endPick() : setPickMode(true))}>Vybrat</button>
        </div>
      ) : (
        <div className="filter-row">
          <div className="seg filter">
            {[["", "Vše"], ["hi", "★4+"], ["lo", "★1–2"], ["problem", "❗"]].map(([k, l]) => <button key={k} className={(rate === k || (rate === "up" && k === "hi") || (rate === "down" && k === "lo")) ? "on" : ""} onClick={() => { setRate(k); if (!k) { setQ(""); setTagF([]); setGasF([]); setBsel([]); setNoBuddy(false); dlMemo.y = 0; } }}>{l}</button>)}
          </div>
          <button className={"btn view-tg pick-tg" + (pickMode ? " on" : "")} title="Vybrat ponory ke sdílení" onClick={() => (pickMode ? endPick() : setPickMode(true))}>☑</button>
          <button className={"btn adv-tg" + (adv ? " on" : "") + (advN ? " act" : "")} onClick={() => setAdv(!adv)}>Filtry{advN ? ` (${advN})` : ""} {adv ? "▴" : "▾"}</button>
        </div>
      )}
      {adv && <div className="adv-filters">
        {gasAll.length > 0 && <div className="cat-filter">
          <span className="cf-group">{gasAll.map((g) => <span key={g} className="cf-col"><button className={"gchip cf " + GAS_CLS[g] + (gasF.includes(g) ? " on" : "")} onClick={() => { const n = gasF.includes(g) ? gasF.filter((x) => x !== g) : [...gasF, g]; setGasF(n.length === gasAll.length ? [] : n); }}>{g}</button>{gasF.includes(g) && <small>{vm.filter((m) => gasCats(m).includes(g)).length}</small>}</span>)}</span>
        </div>}
        {tagAll.length > 0 && <div className="cat-filter">
          <span className="cf-group">{tagAll.map((c) => { const y = vm.filter((m) => diveTagsOfMeta(st.metas, m, lb.settings.th).some((t) => t.cat === c)).length; return <span key={c} className="cf-col"><button className={"tag cf" + (tagF.includes(c) ? " on" : "")} onClick={() => tog(tagF, c, setTagF)}>{c === "ČIDLO" ? "ČIDLA" : c}</button>{tagF.includes(c) && <small>{tagF.length > 1 ? `${rows.length}/${y}` : y}</small>}</span>; })}</span>
        </div>}
        {!st.guest && blist.length > 0 && (
          <div className="chips buddyfilter">
            {(moreB ? blist : blist.slice(0, 8)).map((b) => {
              const on = bsel.includes(b), next = on ? bsel.filter((x) => x !== b) : [...bsel, b], n = withSel(next);
              return <button key={b} className={"chip" + (on ? " on" : "")} disabled={!on && !n} onClick={() => { setBsel(next); setNoBuddy(false); }}>{lb.buddies[b].name} ({on ? withSel(bsel) : n})</button>;
            })}
            {blist.length > 8 && <button className="chip" onClick={() => setMoreB(!moreB)}>{moreB ? "méně" : "další…"}</button>}
            <button className={"chip" + (noBuddy ? " on" : "")} onClick={() => { setNoBuddy(!noBuddy); setBsel([]); }}>Bez parťáka</button>
          </div>
        )}
        {!compact && <div className="seg filter sort-row">
          <button className={sort === "date" ? "on" : ""} onClick={() => setSort("date")}>Datum</button>
          <button className={sort.startsWith("depth") ? "on" : ""} onClick={() => setSort(sort === "depth-" ? "depth+" : "depth-")}>Hloubka {sort === "depth+" ? "↑" : "↓"}</button>
          <button className={sort.startsWith("dur") ? "on" : ""} onClick={() => setSort(sort === "dur-" ? "dur+" : "dur-")}>Doba {sort === "dur+" ? "↑" : "↓"}</button>
          <button className={sort === "site" ? "on" : ""} onClick={() => setSort("site")}>Lokalita</button>
        </div>}
      </div>}
      {drafts.map((d) => (
        <div key={d.id} className={"dive-row draft" + (compact ? " compact" : "")} onClick={() => go({ t: "draft", id: d.id })}>
          <div className="dr-main"><b>{d.siteId ? lb.sites[d.siteId]?.name : "bez lokality"}</b><small>{fmtDate(d.created)} · čeká na data z počítače</small></div>
          <div className="dr-num muted">⏳</div>
          <div className="dr-rate"><RateMark n={d} /></div>
        </div>
      ))}
      {rows.map(({ m, no, note }) => {
        const siteEl = note?.siteId ? lb.sites[note.siteId]?.name : sugSite.get(m.id) ? <i className="sugg">{sugSite.get(m.id)!.name} <small>· z logu {sugSite.get(m.id)!.who}</small></i> : <span className="muted">bez lokality</span>;
        const buds = (note?.buddyIds || []).map((b) => lb.buddies[b]?.name).filter(Boolean).join(", ");
        const c = cmp.get(m.id);
        const badge = c ? <span className="badge cmpb">⇄&nbsp;{c.with.length + 1}</span> : null;
        const rate = noteStars(note) || noteProblem(note) ? <span className="dr-rt"><RateMark n={note} /></span> : null;
        const isPicked = picked.includes(m.id);
        const open = () => { if (pickMode) { setPicked(isPicked ? picked.filter((x) => x !== m.id) : [...picked, m.id]); return; } const cc = bsel.length ? c : undefined; go(cc ? { t: "cmp", id: m.id, other: cc.with.map((x) => x.id).join(",") } : { t: "dive", id: m.id }); };
        if (compact) return (
          <div key={m.id} className={"dive-row compact " + rowLevel(diveTagsOfMeta(st.metas, m, lb.settings.th)) + (pickMode ? " pickable" : "") + (isPicked ? " picked" : "")} onClick={open}>
            <div className="dr-main"><b>{siteEl}</b><small>č. {no} · {fmtDate(m.start)}{m.parts ? ` · ${m.parts.length} části` : ""}{buds ? " · " + buds : ""}</small></div>
            <div className="dr-num fixed"><span>{numQ("depth", m.h.maxDepth, num)}<small>{U.d}</small></span><span>{Math.round(m.h.diveTimeS / 60)}<small>min</small></span></div>
            <div className="dr-rate">{rate}{badge}</div>
          </div>
        );
        return (
          <div key={m.id} className={"dive-row full " + rowLevel(diveTagsOfMeta(st.metas, m, lb.settings.th)) + (pickMode ? " pickable" : "") + (isPicked ? " picked" : "")} onClick={open}>
            <div className="dr-mid">
              <div className="dr-main"><b>{siteEl}</b><small>č. {no} · {fmtDate(m.start)}{m.alt ? " · 2 počítače" : ""}{m.parts ? ` · ${m.parts.length} části` : ""}</small></div>
              <div className="dr-num"><span>{numQ("depth", m.h.maxDepth, num)}<small>{U.d}</small></span><span>{Math.round(m.h.diveTimeS / 60)}<small>min</small></span></div>
            </div>
            {(buds || badge) && <div className="dr-bud"><span className="dr-bnames">{buds}</span>{badge}</div>}
            <div className="dr-top"><span className="dr-chips"><DilChip m={m} /><DiveTags m={m} /></span>{rate}</div>
          </div>
        );
      })}
      {!rows.length && !drafts.length && <p className="muted center">Žádné ponory</p>}
      {st.hidden.length > 0 && <p className="muted small center hidden-info">Skryto: {typeBreakdown(st.hidden).text.replace(/ – skryté, zatím nepodporováno/g, "")} – typ ponoru zatím nepodporujeme (zůstávají uložené).</p>}
      {pickMode && <div className="pickbar">
        <span>{picked.length ? `Vybráno ${picked.length}` : "Klepnutím vyber ponory"}</span>
        <button className="btn" onClick={() => setPicked(picked.length === rows.length ? [] : rows.map((r) => r.m.id))}>{picked.length === rows.length ? "Nic" : "Vše"}</button>
        {st.guest && <button className="btn danger" disabled={!picked.length} onClick={async () => {
          const ms = rows.filter((r) => picked.includes(r.m.id)).map((r) => r.m);
          if (!await ask(`Smazat ${ms.length} ponorů z cizího logu? Při dalším importu stejného souboru se znovu přidají.`, { danger: true, ok: "Smazat" })) return;
          toast(`Smazáno ponorů: ${await deleteGuestDives(ms.flatMap(partIds))}`); endPick();
        }}>Smazat</button>}
        <button className="btn primary" disabled={!picked.length} onClick={async () => { await shareDives(rows.filter((r) => picked.includes(r.m.id)).map((r) => r.m)); endPick(); }}>Sdílet{picked.length ? ` (${picked.length})` : ""}</button>
        <button className="btn" onClick={endPick}>✕</button>
      </div>}
    </div>
  );
}

type Tab = "log" | "charts" | "values" | "events";
// přechod na sousední ponor (swipe, ‹ ›) zachová otevřenou záložku
let carryTab: Tab | null = null;
/** A172: graf, na kterém uživatel v záložce Grafy právě je (podle posunu), a graf k obnovení po přechodu na sousední ponor. */
let activeChart: string | null = null, carryChart: string | null = null;
// režim Tech / Log se při přechodu na sousední ponor zachová
let carryView: "tech" | "log" | null = null;

export function DiveScreen({ id }: { id: string }) {
  const st = useStore();
  const [d, setD] = useState<Dive | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => { const t = carryTab ?? "log"; carryTab = null; return t; });
  const [focus, setFocus] = useState<ChartFocus | null>(null);
  const [view, setView] = useState<"tech" | "log">(() => carryView ?? (st.lb.settings.diveView || "tech"));
  useBackLayer(tab !== "log", () => { setTab("log"); window.scrollTo(0, 0); }); // Zpět ze záložky vede na začátek Logbooku
  useEffect(() => { const on = (e: Event) => { setFocus({ ...(e as CustomEvent<ChartFocus>).detail }); setTab("charts"); }; focusBus.addEventListener("focus", on); return () => focusBus.removeEventListener("focus", on); }, []);
  const [slide, setSlide] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { carryTab = null; carryView = null; setD(null); loadDive(id).then(setD).catch((e) => setErr(e.message)); }, [id]);
  const headId = segInfo().head.get(id) || id;
  useEffect(() => { if (headId !== id) go({ t: "dive", id: headId }); }, [headId, id]);
  const vm = viewMetas();
  const meta = vm.find((m) => m.id === headId);
  if (!meta) return <div className="screen"><p>Ponor nenalezen.</p></div>;
  const idx = vm.indexOf(meta);
  const prev = vm[idx - 1], next = vm[idx + 1];
  const onTouchStart = (e: React.TouchEvent) => {
    const el = e.target as HTMLElement;
    // grafy a aktivní prvky mají vlastní gesta – tam přejetí ponor nepřepíná
    touch.current = el.closest(".chart, .tile.link, .toggle, button, input, textarea, select, a, label, .picker, .heat") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const t0 = touch.current; touch.current = null;
    if (!t0) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (dx < 0 && next) { carryTab = tab; carryView = view; carryChart = tab === "charts" ? activeChart : null; setSlide("from-right"); go({ t: "dive", id: next.id }); }
    else if (dx > 0 && prev) { carryTab = tab; carryView = view; carryChart = tab === "charts" ? activeChart : null; setSlide("from-left"); go({ t: "dive", id: prev.id }); }
  };
  return (
    <div className={"screen " + slide} key={id} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onAnimationEnd={() => setSlide("")}>
      <div className="dive-head">
        <button className="btn small" disabled={!prev} onClick={() => { if (prev) { carryTab = tab; carryView = view; carryChart = tab === "charts" ? activeChart : null; setSlide("from-left"); go({ t: "dive", id: prev.id }); } }}>‹</button>
        <div><b>Ponor {myNum(id)}</b><small>{fmtDateTime(meta.start)} · v počítači #{meta.num}</small></div>
        <button className="btn small share-btn" title="Sdílet ponor" onClick={async () => { const k = await choose("Sdílet ponor", [{ key: "img", label: "Jako obrázek", note: "Základní údaje a profil ponoru – např. do WhatsAppu.", primary: true }, { key: "log", label: "Log ponoru (soubor)", note: "Pro otevření v reLogu nebo Shearwater Cloudu." }]); if (k === "img") await shareDiveImage(meta); else if (k === "log") await shareDives([meta]); }}><ShareIcon /></button>
        <button className="btn small" disabled={!next} onClick={() => { if (next) { carryTab = tab; carryView = view; carryChart = tab === "charts" ? activeChart : null; setSlide("from-right"); go({ t: "dive", id: next.id }); } }}>›</button>
      </div>
      <div className="tabs">
        {([["log", "Logbook"], ["charts", "Grafy"], ["values", "Hodnoty"], ["events", "Události"]] as [Tab, string][]).map(([k, l]) =>
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <DiveTitle id={id} view={tab === "log" ? view : null} setView={setView} />
      {err && <p className="alert bad">{err}</p>}
      {tab === "log" && <LogTab id={id} d={d} view={view} />}
      {tab !== "log" && !d && !err && <p className="muted center">Dekóduji…</p>}
      {tab === "charts" && d && <ChartsTab d={d} focus={focus} />}
      {tab === "values" && d && <ValuesTab d={d} />}
      {tab === "events" && d && <EventsTab d={d} />}
    </div>
  );
}

const DOSE_COLOR = { sol: "#4fc3f7", man: "#ffb74d", amb: "#b39ddb", dil: "#cfd8dc" } as const;
const DOSE_LABEL = { sol: "solenoid (P)", man: "ručně O₂", amb: "ručně O₂ nebo diluent", dil: "diluent" } as const;
const fmtSp = (v: number) => v.toLocaleString(LOC, { maximumFractionDigits: 2 });
/** Značky přepnutí setpointu do grafů. */
function spPins(d: Dive) {
  return setpointChanges(d).map((c) => ({ t: c.t, label: `SP ${fmtSp(c.to)}${c.manual ? "" : "?"}`, color: c.to >= 1 ? "#ffb74d" : c.to < 0.3 ? "#b0bec5" : "#81c784" }));
}

/** Sloučí upozornění se stejným nadpisem do jednoho („Nadpis – N×“), popisy pod sebe; úroveň podle nejzávažnějšího. */
/** Osobní základ potápěče z jeho ponorů v aktuálním logu (medián): zátěž, spotřeba O₂, doplňování diluentu. */
function useEffortBase(): EffortBase | null {
  const st = useStore();
  return useMemo(() => {
    const md = (a: (number | null | undefined)[]) => { const b = a.filter((x): x is number => x != null && x > 0).sort((p, q) => p - q); return b.length >= 3 ? b[b.length >> 1] : null; };
    const ms = st.metas;
    if (ms.length < 3) return null;
    return { lo: md(ms.map((m) => m.sum.wLo)), hi: md(ms.map((m) => m.sum.wHi)), o2: md(ms.map((m) => m.sum.o2Rate)), vents: (() => { const v = ms.map((m) => m.sum.vents).sort((p, q) => p - q); return v[v.length >> 1]; })() };
  }, [st.metas]);
}

/** Odkaz z varování do grafu: přepnout na Grafy, přiblížit a ukázat místo. */
const focusBus = new EventTarget();
type ChartFocus = { chart: string; from: number; to: number };
const showInChart = (b: ChartFocus) => focusBus.dispatchEvent(new CustomEvent("focus", { detail: b }));
type GBlock = { head: string; steps: string[]; from: number; to: number; chart: string };
function groupAlerts<T extends { level: string; title: string; text: string; parts?: string[]; blocks?: GBlock[] }>(as: T[]): { level: string; title: string; text: string; parts?: string[]; blocks?: GBlock[] }[] {
  const rank: Record<string, number> = { bad: 3, warn: 2, info: 1 };
  const m = new Map<string, { level: string; title: string; text: string; parts: string[]; own?: string[]; blocks?: GBlock[] }>();
  for (const a of as) {
    const g = m.get(a.title);
    if (!g) { m.set(a.title, { level: a.level, title: a.title, text: a.text, parts: [a.text], own: a.parts, blocks: a.blocks }); continue; }
    g.parts.push(a.text);
    if ((rank[a.level] || 0) > (rank[g.level] || 0)) g.level = a.level;
  }
  return [...m.values()].map((g) => g.parts.length > 1 ? { level: g.level, title: `${g.title} – ${g.parts.length}×`, text: g.text, parts: g.parts } : { level: g.level, title: g.title, text: g.text, parts: g.own, blocks: g.blocks });
}

/** Skrýt upozornění u ponoru: jen toto, nebo celou kategorii (tag v seznamu). */
async function hideWarn(id: string, note: DiveNote, title: string, all: string[]) {
  const base = title.replace(/ – \d+×$/, ""), cat = tagCat(base);
  const k = await choose(`Skrýt u tohoto ponoru „${base}“? Nebude se počítat do hodnocení ponoru (barva a tagy v seznamu), v událostech pod grafy zůstane.`, [
    { key: "t", label: "Jen toto upozornění", primary: true },
    ...(cat ? [{ key: "c", label: `Celou kategorii ${cat}` }] : []),
  ]);
  if (!k) return;
  setNote(id, { hideW: withEmptiedCats([...new Set([...(note.hideW || []), k === "c" ? "c:" + cat : "t:" + base])], all) });
}

/** Skrytá upozornění ponoru – sbalený seznam s možností vrátit. */
function HiddenWarns({ id, note, all }: { id: string; note: DiveNote; all: string[] }) {
  const [open, setOpen] = useState(false);
  const keys = (note.hideW || []).filter((k) => !k.startsWith("x:"));
  const titles = [...new Set(all.filter((t) => isHiddenW(t, keys)))];
  if (!keys.length) return null;
  return (
    <div className="hidden-w small muted">
      <a onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} Skrytá upozornění ({titles.length || keys.length})</a>
      {open && keys.map((k) => (
        <div key={k} className="hw-row">{k.startsWith("c:") ? `kategorie ${k.slice(2)}` : k.slice(2)}{k.startsWith("t:") && !titles.some((t) => t.replace(/ – \d+×$/, "") === k.slice(2)) ? " (v ponoru teď není)" : ""}
          <button className="btn small" onClick={() => setNote(id, { hideW: withEmptiedCats(keys.filter((x) => x !== k), all) })}>Vrátit</button></div>
      ))}
    </div>
  );
}

/** Štítek hlavního diluentu (plyn s nejdelším časem) v pravém horním rohu řádku. */
function DilChip({ m }: { m: Meta }) {
  const g = [...(m.sum.gases || [])].sort((a, b) => b.s - a.s)[0];
  if (!g) return null;
  const l = gasLabel(g.mix);
  return <span className={"gchip " + l.cls}>{l.label}</span>;
}

/** Tagy ponoru v seznamu (jen důležité): CO₂, nevěrohodné čidlo CO₂, vysoké a nízké pO₂, rozjetá čidla. */
/** Souhrnné kategorie plynů ponoru pro filtr (AIR, TMX, NX). */
const GAS_CATS = ["AIR", "TMX", "NX"];
const GAS_CLS: Record<string, string> = { AIR: "air", TMX: "tmx", NX: "nx" };
function gasCats(m: Meta): string[] {
  return [...new Set((m.sum.gases || []).map((g) => gasLabel(g.mix).cls).filter((c) => c !== "o2").map((c) => c.toUpperCase()))];
}

function DiveTags({ m }: { m: Meta }) {
  const st = useStore();
  const tags = diveTagsOfMeta(st.metas, m, st.lb.settings.th);
  if (!tags.length) return null;
  return <div className="dr-tags">{tags.map((t) => <span key={t.cat} className={"tag " + t.level}>{t.label}</span>)}</div>;
}

/** Tagy ponoru = kategorie oranžových a červených varování ze záhlaví detailu (včetně čidel z historie). */
/** Řádek tabulky KV (název, hodnota, jistota J/P/H). */
type Row = [string, React.ReactNode, string?];
/** Tagy se počítají jednou na ponor, dokud se nezmění ponory, záznamy, nastavení nebo čidla (A160 – rychlý seznam). */
let tagCache: { metas: Meta[]; notes: unknown; settings: unknown; cells: unknown; guest: unknown; map: Map<string, DiveTag[]> } | null = null;
function diveTagsOfMeta(metas: Meta[], m: Meta, th: Parameters<typeof cellDiveWarnings>[2] & Partial<Thresholds>): DiveTag[] {
  const gs = getState();
  if (!tagCache || tagCache.metas !== metas || tagCache.notes !== gs.lb.notes || tagCache.settings !== gs.lb.settings || tagCache.cells !== gs.lb.cells || tagCache.guest !== gs.guest)
    tagCache = { metas, notes: gs.lb.notes, settings: gs.lb.settings, cells: gs.lb.cells, guest: gs.guest, map: new Map() };
  let t = tagCache.map.get(m.id);
  if (!t) { t = diveTagsOf0(metas, m, th); tagCache.map.set(m.id, t); }
  return t;
}
function diveTagsOf0(metas: Meta[], m: Meta, th: Parameters<typeof cellDiveWarnings>[2] & Partial<Thresholds>): DiveTag[] {
  const idx = metas.findIndex((x) => x.id === m.id);
  const cw = idx >= 0 && isCC(m.h) ? cellDiveWarnings(metas, idx, th, cellInst(getState().lb)) : []; // čidla jen u CC ponorů
  const hi = po2HiLevel(m.sum, th);
  const late = th.spLateWarn && m.sum.spLate != null && m.sum.spLate > (th.spLateMin ?? 2);
  const gs = getState(), hide = gs.lb.notes[m.id]?.hideW;
  const nw = gs.guest ? [] : noteWarns(m, gs.lb.notes[m.id], gs.lb.settings).filter((w) => w.level !== "info"); // info do štítků nepatří
  return diveTagsOf([...(m.warns || []), ...cw, ...nw, ...(hi ? [{ level: hi, title: "Vysoké pO₂ (vlastní detekce)" }] : []), ...(late ? [{ level: "warn", title: "Pozdní přepnutí na vysoký setpoint" }] : [])].filter((w) => !isHiddenW(w.title, hide)));
}

/** A194: hodnocení v řádku seznamu – „★4“ a ❗. */
export function RateMark({ n }: { n?: { rating?: string; stars?: number; problem?: boolean } }) {
  const s = noteStars(n), p = noteProblem(n);
  if (!s && !p) return null;
  return <span className="rate-mark">{s ? <b className="rm-st">★{s}</b> : null}{p ? <span className="rm-pr">❗</span> : null}</span>;
}

/** Nejzávažnější úroveň tagů pro barevný rámeček řádku (kompaktní i plné zobrazení, A193). */
function rowLevel(tags: DiveTag[]): string {
  return tags.some((t) => t.level === "bad") ? "lvl-bad" : tags.length ? "lvl-warn" : "lvl-ok";
}

/** Návrhy lokality a parťáků z logů ostatních ke stejnému ponoru – každé jméno s nabídkou Akce. */
function SuggestCard({ meta }: { meta: Meta }) {
  const st = useStore();
  const [sg, setSg] = useState<Suggest[]>([]);
  useEffect(() => { suggestionsFor(meta).then(setSg); }, [meta.id, st.lb.notes[meta.id]?.updated, st.lb.aliases, st.lb.buddies, st.lb.sites, st.guestRev]);
  const note = st.lb.notes[meta.id];
  // lokalita: nepropojenou nabídnout vždy (jde ji propojit), propojenou jen když ponor lokalitu nemá
  const items = sg.map((x) => ({ ...x, site: x.site && (!x.site.mine || (!note?.siteId && x.site.mine !== ME)) ? x.site : null })).filter((x) => x.site || x.buddies.length);
  if (!items.length) return null;
  return (
    <Card title="Z logů ostatních">
      {items.map((x) => (
        <div key={x.who} className="suggest">
          <small className="muted">{x.who} má u tohoto ponoru zapsáno:</small>
          {x.site && <ForeignRow kind="site" v={x.site} who={x.who} diveId={meta.id} />}
          {x.buddies.map((b) => <ForeignRow key={b.name} kind="buddy" v={b} who={x.who} diveId={meta.id} />)}
        </div>
      ))}
    </Card>
  );
}

/** Jedno jméno z cizího logu: tučně, vpravo Akce (To je…, přidat k ponoru, založit, To jsem já). */
function ForeignRow({ kind, v, who, diveId }: { kind: "site" | "buddy"; v: { name: string; mine: string | null }; who: string; diveId: string }) {
  const st = useStore();
  const [open, setOpen] = useState(false), [pick, setPick] = useState(false);
  useBackLayer(open || pick, () => { setOpen(false); setPick(false); });
  const items = Object.values(kind === "site" ? st.lb.sites : st.lb.buddies);
  const mineName = v.mine ? items.find((i) => i.id === v.mine)?.name : null;
  const guess = !v.mine ? aliasGuess(kind, v.name) : null;
  const run = async (f: () => Promise<unknown>) => { setOpen(false); setPick(false); await f(); };
  return (
    <div className="fr">
      <div className="fr-h">
        <span className="fr-n">{kind === "site" ? "📍 " : ""}<b>{v.name}</b>{mineName && mineName !== v.name ? <small className="muted"> → {mineName}</small> : null}</span>
        <button className={"btn small act" + (open ? " on" : "")} onClick={() => { setOpen(!open); setPick(false); }}>Akce ▾</button>
      </div>
      {open && <div className="actmenu">
        {guess && <button onClick={() => run(() => adoptForeign(kind, v.name, guess.id, undefined, who))}>To je {guess.name}?</button>}
        {!v.mine && <button onClick={() => { setOpen(false); setPick(true); }}>To je…</button>}
        <button onClick={() => run(() => applySuggestion(diveId, kind, v.name, who))}>{mineName ? `Přidat ${mineName} k ponoru` : "Přidat k ponoru"}</button>
        {!v.mine && <button onClick={() => run(() => adoptForeign(kind, v.name, null, undefined, who))}>{kind === "site" ? "Založit jako novou lokalitu" : "Založit jako nového parťáka"}</button>}
        {!v.mine && kind === "buddy" && <button onClick={() => run(() => adoptForeign(kind, v.name, ME, undefined, who))}>To jsem já</button>}
      </div>}
      {pick && <Picker items={items.map((i) => ({ id: i.id, name: i.name }))} placeholder={kind === "site" ? "Vyber mou lokalitu" : "Vyber mého parťáka"}
        onPick={(id) => run(() => adoptForeign(kind, v.name, id, undefined, who))} onCreate={() => run(() => adoptForeign(kind, v.name, null, undefined, who))} />}
    </div>
  );
}

/** Lokalita, buddy a poznámka cizího logu – jen k přečtení (ze Shearwater Cloud). */
function GuestNote({ note }: { note: DiveNote }) {
  return (
    <>
      <BLPanel note={note} />
      {note.note && <Card title="Poznámka"><p className="pre">{note.note}</p><p className="note">Cizí log (ze Shearwater Cloud) je jen k prohlížení.</p></Card>}
    </>
  );
}

/** Popis grafu ve sbalovacím řádku (výchozí sbaleno, stav se pamatuje pro každý graf). */
function Desc({ k, children }: { k: string; children: React.ReactNode }) {
  const sk = "myx.desc." + k;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(sk) === "1"; } catch { return false; } });
  const set = (v: boolean) => { setOpen(v); try { localStorage.setItem(sk, v ? "1" : "0"); } catch { /* bez úložiště */ } };
  return <div className="chart-desc"><button className="ev-head" onClick={() => set(!open)}>{open ? "▾" : "▸"} Popis grafu</button>{open && children}</div>;
}

/** Barevné události pod grafem (varování a informace s odkazem do tohoto grafu), chronologicky, ve sbalovacím řádku.
 *  Klepnutí na událost nastaví posuvník; odkaz z detailu ponoru seznam rozbalí a událost zvýrazní. */
function ChartEvents({ warns, keys, focus }: { warns: Alert[]; keys: string[]; focus?: ChartFocus | null }) {
  const sk = "myx.ev." + keys[0];
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(sk) === "1"; } catch { return false; } });
  const set = (v: boolean) => { setOpen(v); try { localStorage.setItem(sk, v ? "1" : "0"); } catch { /* bez úložiště */ } };
  const mine = !!focus && (keys.includes(focus.chart));
  useEffect(() => { if (mine) setOpen(true); }, [focus]);
  const rows = warns.flatMap((a) => (a.blocks || []).filter((b) => keys.includes(b.chart)).map((b) => ({ a, b, txt: (b.head || a.text.split("\n")[0]).replace(/^\d+\. /, "") })))
    .sort((x, y) => x.b.from - y.b.from);
  if (!rows.length) return null;
  return (
    <div className="chart-ev">
      <button className="ev-head" onClick={() => set(!open)}>{open ? "▾" : "▸"} Události ({rows.length})</button>
      {open && rows.map(({ a, b, txt }, i) => (
        <p key={i} className={"small c-" + a.level + (mine && focus!.from === b.from ? " ev-on" : "")} onClick={() => showInChart(b)}><span className="ev-dot">•</span>{/^\d+′\d+″/.test(txt) ? "" : tpt(b.from) + " "}{a.title.replace(/ – \d+×$/, "")}: {txt}</p>
      ))}
    </div>
  );
}

/** CO₂ ve smyčce (hlavní údaj) se zátěží a hustotou plynu (doplňkově, pravá osa). */
/** Ruční posouzení CO₂ ponoru: porucha čidla (ze statistik ven, upozornění CO₂ skrytá) / skutečné CO₂ (i nad 20 mbar). */
function Co2Verdict({ d }: { d: Dive }) {
  const st = useStore();
  if (st.guest) return null;
  const note = st.lb.notes[d.id] || { buddyIds: [], note: "", updated: 0 };
  const max = Math.max(0, ...d.s.co2.filter((v): v is number => v != null));
  const set = (v: "fault" | "real" | undefined) => {
    const had = (note.hideW || []).includes("c:CO₂");
    if (v === "fault") {
      // skrýt upozornění CO₂ – a zapamatovat si, jestli skrytí přidala tato volba
      setNote(d.id, { co2: v, hideW: had ? note.hideW : [...(note.hideW || []), "c:CO₂"], co2Hid: had ? !!note.co2Hid : true });
    } else {
      // zrušení poruchy vrátí jen skrytí, které přidala sama (ruční skrytí zůstane)
      const hideW = note.co2Hid ? (note.hideW || []).filter((k) => k !== "c:CO₂") : note.hideW;
      setNote(d.id, { co2: v, hideW, co2Hid: undefined });
    }
  };
  return (
    <div className="co2v">
      {max > CO2_SUSPECT && !note.co2 && <small className="c-warn">Maximum {num(max, 1)} mbar je nad {CO2_SUSPECT} mbar – nejspíš porucha čidla (?).</small>}
      <div className="co2v-btns">
        <button className={"btn small" + (note.co2 === "fault" ? " on" : "")} onClick={() => set(note.co2 === "fault" ? undefined : "fault")}>Porucha čidla{note.co2 === "fault" ? " ✓" : ""}</button>
        <button className={"btn small" + (note.co2 === "real" ? " on" : "")} onClick={() => set(note.co2 === "real" ? undefined : "real")}>Skutečné CO₂{note.co2 === "real" ? " ✓" : ""}</button>
      </div>
      <p className="note">Porucha čidla: ponor se nezapočítá do statistik CO₂ a jeho upozornění CO₂ se skryjí. Skutečné CO₂: potvrdí hodnotu nad {CO2_SUSPECT} mbar jako skutečnou, aby se započítala (běžné hodnoty se počítají vždy). Opětovné klepnutí volbu zruší.</p>
    </div>
  );
}

function Co2Card({ d, focusT, warns, focus }: { d: Dive; focusT?: number; warns: Alert[]; focus?: ChartFocus | null }) {
  const s = d.s, cc = isCC(d.h); // bez čidel O₂ se zátěž z poklesu pO₂ spočítat nedá
  const base = useEffortBase();
  const w = useMemo(() => workloadIndex(d, base).map((x) => (x == null ? null : Math.min(4, x))), [d, base]);
  const skip = useMemo(() => workloadSkip(d), [d]);
  // zobrazení: posuvný průměr 2 min (bez skoků na 0 mezi dávkami); bez údaje = mezera v čáře, důvod v pruhu pod grafem
  const wSm = useMemo(() => w.map((_, i) => { if (w[i] == null) return null; let a = 0, n = 0; for (let k = i; k >= 0 && s.t[i] - s.t[k] <= 60; k--) if (w[k] != null) { a += w[k]!; n++; } for (let k = i + 1; k < w.length && s.t[k] - s.t[i] <= 60; k++) if (w[k] != null) { a += w[k]!; n++; } return n ? Math.round((a / n) * 100) / 100 : null; }), [w]);
  // mezery do 3 min přemostit (jen zobrazení, tečkovaně)
  const wBr = useMemo(() => {
    const out: (number | null)[] = Array(wSm.length).fill(null);
    let a = -1;
    for (let i = 0; i < wSm.length; i++) {
      if (wSm[i] == null) continue;
      if (a >= 0 && i - a > 1 && s.t[i] - s.t[a] <= 180) for (let k = a; k <= i; k++) out[k] = Math.round((wSm[a]! + ((wSm[i]! - wSm[a]!) * (s.t[k] - s.t[a])) / (s.t[i] - s.t[a])) * 100) / 100;
      a = i;
    }
    return out;
  }, [wSm]);
  const wTxt = useMemo(() => wSm.map((v, i) => (s.t[i] > d.h.diveTimeS ? "–" : v != null ? `${v.toLocaleString(LOC)} ×` : wBr[i] != null ? `≈ ${wBr[i]!.toLocaleString(LOC)} × (dopočteno)` : `– (${skip[i] || (s.depth[i] < 3 ? "u hladiny" : "klesání")})`)), [wSm, wBr, skip]);
  const ef2 = useMemo(() => effortOf(d, 5, base), [d, base]);
  const co2V = useMemo(() => co2Valid(d), [d]);
  const dens = useMemo(() => gasDensity(d), [d]);
  const ef = useMemo(() => effortOf(d), [d]);
  const vents = useMemo(() => dilVents(d), [d]);
  const hasCo2 = s.co2.some((v) => v != null && v > 0);
  const bad = co2BadRanges(d);
  return (
    <Card title={hasCo2 ? "CO₂ a dechová práce" : cc ? "Dechová práce" : "Hustota plynu"}>
      <LineChart t={s.t} focusT={focusT}
        bands={[...d.alarms.filter((a) => a.kind === "co2").map((a) => ({ from: a.start, to: a.end, color: "#ef5350", label: "Alarm CO₂ z počítače" })), ...bad.map((r) => ({ ...r, color: "#90a4ae", label: "Čidlo CO₂ nejspíš chybné" })), ...(cc ? ef2.high : []).map((h) => ({ from: h.from, to: h.to, color: "#ffb74d", label: `Zvýšená zátěž až ${h.max}×${h.co2 ? ", nárůst CO₂" : ""}` }))]}
        bandLegend={[...(d.alarms.some((a) => a.kind === "co2") ? [{ color: "#ef5350", label: "alarm CO₂" }] : []), ...(bad.length ? [{ color: "#90a4ae", label: "čidlo nejspíš chybné" }] : []), ...(cc && ef2.high.length ? [{ color: "#ffb74d", label: "zvýšená zátěž" }] : []), ]}
        marks={vents.map((t) => ({ t, color: "#ce93d8", h: 18, label: "doplnění diluentu" }))}
        series={[
          ...(hasCo2 ? [{ label: "CO₂", color: "#ef5350", values: co2V, unit: "mbar", width: 2.5 }] : []),
          ...(cc ? [{ label: "Zátěž (×)", color: "#ffb74d", values: wSm, unit: "×", width: 1.5, right: true, noTip: true },
          { label: "zátěž dopočtená", color: "#ffb74d", values: wBr, unit: "×", width: 1.5, dash: "1 3", right: true, noTip: true }] : []),
          { label: "Hustota (g/l)", color: "#4fc3f7", values: dens, unit: "g/l", width: hasCo2 || cc ? 1.2 : 2, dash: hasCo2 || cc ? "4 3" : undefined, right: hasCo2 || cc },
        ]}
        extra={[...(cc ? [{ label: "Zátěž", values: wTxt }] : []), ...(hasCo2 ? [{ label: "Surová hodnota CO₂", values: s.co2raw }] : [])]} />
      <ChartEvents warns={warns} keys={["co2", "effort"]} focus={focus} />
      <Desc k="co2"><p className="note">{hasCo2 ? <><b>CO₂</b> ve smyčce (levá osa, mbar) je hlavní údaj. </> : null}{cc ? <><b>Zátěž</b> (pravá osa) = rychlost poklesu pO₂ opravená o změnu tlaku, úměrná spotřebě O₂, tedy námaze; 1 = tvoje obvyklá úroveň (medián z tvých ponorů, zvlášť pro nízký a vysoký setpoint). Počítá se z 3min okna bez rušených vzorků (klesání, hladina, přepnutí SP a ruční dávka O₂ do ustálení pO₂, 90 s po doplnění diluentu). Při úvodním sestupu chybí vždy – ADV přidává diluent. Mezery do 3 min jsou přemostěné tečkovaně (dopočteno), delší zůstávají prázdné; důvod v pruhu pod grafem. Oranžově = zvýšená zátěž (nad 2× aspoň 3 min{ef2.high.some((h) => h.o2 != null) ? ", potvrzená spotřebou O₂ z lahve" : ""}). </> : null} <b>Hustota plynu</b> (pravá osa, g/l, čárkovaně): nad 5,2 g/l roste dechová práce a riziko hromadění CO₂, nad 6,2 g/l výrazně; max. {num(ef.densMax, 1)} g/l, nad 5,2 g/l {Math.round(ef.densOver52)} min. Fialové čárky dole = doplnění diluentu – ADV, proplach smyčky nebo masky ({vents.length}×).</p></Desc>
      {hasCo2 && <Co2Verdict d={d} />}
    </Card>
  );
}

function SpTile({ meta }: { meta: Meta }) {
  const up = meta.sum.sp.find((c) => c.to >= 1);
  const man = meta.sum.sp.filter((c) => c.manual).length;
  return <span className="use">{up ? `${fmtSp(up.to)} v ${tpt(up.t)}` : "beze změny"}<small>{up ? `${uD(up.depth, num)} · ` : ""}{meta.sum.sp.length}× přepnuto{man ? `, ${man}× ručně` : ""}</small></span>;
}

/** Dvě hodnoty v jedné dlaždici: vlevo a vpravo, každá s malým popiskem. */
function Pair({ l, ll, r, rl }: { l: React.ReactNode; ll: string; r: React.ReactNode; rl: string }) {
  return <span className="pair"><span>{l}<small>{ll}</small></span><span className="r">{r}<small>{rl}</small></span></span>;
}

export function GasChips({ mixes }: { mixes: string[] }) {
  return <span className="gas-chips">{mixes.map((m) => { const g = gasLabel(m); return <span key={m} className={"gchip " + g.cls}>{g.label}</span>; })}</span>;
}

const fmtL = (l: number) => `${uV(l, (n) => String(Math.round(n)))}`;

/** Osobní rychlost spotřeby O₂ (l/min) z ponorů se známou spotřebou: měřený tlak on-board lahve nebo zadaná externí lahev. */
export function personalO2Rate(metas: Meta[], notes: Record<string, DiveNote>, cylO2: number): { lo: number; hi: number; n: number; med: number } | null {
  const rates: number[] = [];
  for (const m of metas) {
    const min = m.h.diveTimeS / 60;
    if (min < 15) continue;
    const l = measuredO2L(m, notes[m.id], cylO2);
    if (l != null) rates.push(l / min);
  }
  const ok = rates.filter((r) => r > 0.4 && r < 3);
  if (ok.length < 2) return null;
  const so = [...ok].sort((a, b) => a - b);
  return { lo: Math.min(...ok) * 0.95, hi: Math.max(...ok) * 1.05, n: ok.length, med: so[so.length >> 1] };
}

/** Změřená spotřeba O₂ ponoru (l): on-board lahev měřená (nebo zadaná) celý ponor bez externího plynu, nebo zadaná externí lahev; jinak null. */
export function measuredO2L(m: Meta, n: DiveNote | undefined, cylO2: number): number | null {
  const ob = obUse("o2", m, n);
  const own = ob ? ob.bar * cylO2 : 0;
  const ext = prepExt("o2", m, n).reduce((a, e) => a + Math.max(0, e.start! - e.end!) * e.vol, 0);
  return (own && !(ob?.src === "log" && m.sum.o2Use.ext.length)) || ext ? own + ext : null;
}

/** Metabolická spotřeba O₂ pro zátěž vápna: nejvýš 2 l/min (těžší práce celý ponor). Víc z tlaku lahví = i ztráty
 *  (proplachy O₂, odpouštění smyčky při výstupu, O₂ na deko), které na CO₂ nevzniknou. Odhad z doby v rozmezí 0,8–1,6 l/min. */
export const O2_MET_MAX = 2, O2_EST_RANGE: [number, number] = [0.8, 1.6];
/** Spotřeba O₂ ponoru pro zátěž vápna: změřená (omezená na O2_MET_MAX), jinak odhad z doby (medián osobní rychlosti, bez ní 1,15 l/min). */
export function diveO2Load(m: Meta, n: DiveNote | undefined, cylO2: number, rate: { med: number } | null): { o2L: number; measured: boolean; capped?: boolean } {
  const l = measuredO2L(m, n, cylO2), min = Math.max(1, m.h.diveTimeS / 60);
  if (l != null && l / min > 0.3) return l / min > O2_MET_MAX ? { o2L: O2_MET_MAX * min, measured: true, capped: true } : { o2L: l, measured: true };
  const r = rate ? Math.min(O2_EST_RANGE[1], Math.max(O2_EST_RANGE[0], rate.med)) : 1.15;
  return { o2L: min * r, measured: false };
}

/** Úbytek on-board lahve: z logu (otevřená lahev, spolehlivý tlak), jinak ručně zadaný tlak před a po ponoru. */
export function obUse(gas: "dil" | "o2", meta: Meta, note: DiveNote | undefined): { bar: number; start: number; end: number; src: "log" | "typed" } | null {
  const u = gas === "dil" ? meta.sum.dilUse : meta.sum.o2Use;
  if (u.ok && !u.noisy) return { bar: u.bar, start: Math.round(u.start ?? 0), end: Math.round(u.end ?? 0), src: "log" };
  const p = onboardPress(meta, note?.prep, gas);
  if (p.src === "typed" && p.start != null && p.end != null && p.start >= p.end) return { bar: p.start - p.end, start: p.start, end: p.end, src: "typed" };
  return null;
}

/** Spotřeba plynu ponoru: on-board lahev (z průběhu tlaku, nebo zadaná) + externí lahve. */
export function gasUseOf(gas: "dil" | "o2", meta: Meta, note: DiveNote | undefined, vol: number, rate?: { lo: number; hi: number; n: number } | null) {
  const u = gas === "dil" ? meta.sum.dilUse : meta.sum.o2Use;
  // externí (off-board) lahve se zadávají jen v sekci Lahve a spotřeba
  const ext = prepExt(gas, meta, note);
  const extL = ext.reduce((a, e) => a + (e.start != null && e.end != null ? Math.max(0, e.start - e.end) * e.vol : 0), 0);
  const ob = obUse(gas, meta, note);
  const ownL = ob ? ob.bar * vol : null;
  const min = meta.h.diveTimeS / 60;
  const metab = rate ? [rate.lo * min, rate.hi * min] as const : [0.8 * min, 1.5 * min] as const;
  return { u, ob, ext, extL, ownL, total: ownL != null || extL ? (ownL || 0) + extL : null, min, metab, personal: !!rate };
}

/**
 * Off-board lahve z předponorové přípravy jako externí plyn: O₂ lahve → O₂, Dil → diluent;
 * bailouty se stejným plynem jako diluent se počítají do diluentu jen při zjištěném externím diluentu.
 */
function prepExt(gas: "dil" | "o2", meta: Meta, note: DiveNote | undefined): ExtGas[] {
  const tanks = (note?.prep?.tanks || []).map((t) => (t.same ? { ...t, end: t.bar } : t)).filter((t) => t.bar != null && t.end != null && tankVol(t) && !prepSuitOnly(t));
  const dilMix = meta.sum.gases.map((g) => g.mix).find((m) => m !== "100/0");
  const pick = tanks.filter((t) => gas === "o2" ? t.role === "o2" : t.role === "dil" || (t.role === "bo" && extDetected(meta.sum.dilUse) && (tankMix(t.gas) ?? dilMix) === dilMix));
  return pick.map((t) => ({ id: t.id, gas, kind: t.name, vol: tankVol(t)!, start: t.bar, end: t.end }));
}

/** Plyn na plnění obleku: lahve „jenom oblek“ (argon, role Oblek, zaškrtnuté po ponoru). */
export function suitUseOf(note: DiveNote | undefined): { l: number; tanks: { name: string; gas: string; l: number }[] } | null {
  const ts = (note?.prep?.tanks || []).filter(prepSuitOnly).map((t) => ({ t, end: t.same ? t.bar : t.end, v: tankVol(t) })).filter((x) => x.t.bar != null && x.end != null && x.v);
  if (!ts.length) return null;
  const tanks = ts.map((x) => ({ name: x.t.name, gas: x.t.gas, l: Math.max(0, x.t.bar! - x.end!) * x.v! }));
  return { l: tanks.reduce((a, b) => a + b.l, 0), tanks };
}

/** Externí plyn: snímač ukazuje mezitlak, tlak během ponoru výrazně vzrostl, nebo je zadaná externí lahev. */
const extDetected = (u: Meta["sum"]["dilUse"]) => !u.ok || u.ext.length > 0;
export const hasExt = (meta: Meta, note: DiveNote | undefined, gas: "dil" | "o2") =>
  prepExt(gas, meta, note).length > 0 || (gas === "dil" ? meta.sum.dilUse : meta.sum.o2Use).ext.length > 0 || (extDetected(gas === "dil" ? meta.sum.dilUse : meta.sum.o2Use) && obUse(gas, meta, note)?.src !== "typed");

function UseTile(props: { gas: "dil" | "o2"; meta: Meta; note?: DiveNote }) {
  const ext = hasExt(props.meta, props.note, props.gas);
  return <>{ext && <span className="extflag">EXT</span>}<UseVal {...props} /></>;
}

function UseVal({ gas, meta, note }: { gas: "dil" | "o2"; meta: Meta; note?: DiveNote }) {
  const st = useStore();
  const vol = st.lb.settings.cyl?.[gas] ?? 3;
  const rate = gas === "o2" ? personalO2Rate(st.metas, st.lb.notes, st.lb.settings.cyl?.o2 ?? 3) : null;
  const g = gasUseOf(gas, meta, note, vol, rate);
  if (g.total != null) {
    // velkým písmem bary (on-board lahev + off-board), malým spotřeba v litrech
    const bars = [g.ob && g.ownL ? `${uP(g.ob.bar, String)}${g.ob.src === "typed" ? " zadáno" : ""}` : "", ...g.ext.filter((e) => e.start != null && e.end != null).map((e) => `${uP(Math.max(0, e.start! - e.end!), String)} ${e.kind}`)].filter(Boolean);
    const tk = note?.prep?.tanks || [], full = tk.length > 0 && tk.every((t) => t.bar != null && (t.same || t.end != null) && tankVol(t));
    return <span className="use">{bars.length ? bars.join(" + ") : fmtL(g.total)}<small>{full ? "skutečná · " : ""}{fmtL(g.total)} · {uG(g.total / g.min, (n) => num(n, 1))}</small></span>;
  }
  if (gas === "o2") return <span className="use">~{numQ("volume", g.metab[0], (n) => String(Math.round(n)))}–{uV(g.metab[1], (n) => String(Math.round(n)))}<small>{g.u.noisy ? "tlak nespolehlivý · " : ""}{g.personal ? "osobní odhad" : "odhad z doby"}</small></span>;
  return <span className="use">–<small>{g.u.noisy ? "tlak nespolehlivý" : "zadej lahev v Lahve a spotřeba"}</small></span>;
}

/** Souhrn spotřeby pod lahvemi (Lahve a spotřeba): diluent, O₂, oblek – litry a l/min, bez údajů odhad. */
function GasSum({ meta, note }: { meta: Meta; note?: DiveNote }) {
  const st = useStore();
  const cyl = st.lb.settings.cyl || { dil: 3, o2: 3 };
  const rate = personalO2Rate(st.metas, st.lb.notes, cyl.o2);
  const cell = (gas: "dil" | "o2", name: string) => {
    const g = gasUseOf(gas, meta, note, cyl[gas], gas === "o2" ? rate : null);
    return <div><small>{name}</small>{g.total != null ? <><b>{fmtL(g.total)}</b><i>{uG(g.total / g.min, (n) => num(n, 1))}</i></>
      : gas === "o2" ? <><b>~{numQ("volume", g.metab[0], (n) => String(Math.round(n)))}–{uV(g.metab[1], (n) => String(Math.round(n)))}</b><i>{g.personal ? "osobní odhad" : "odhad z doby"}</i></> : <><b>–</b><i>{g.u.noisy ? "tlak nespolehlivý" : "doplň tlaky"}</i></>}</div>;
  };
  const su = suitUseOf(note);
  const ext = (["dil", "o2"] as const).flatMap((k) => (k === "dil" ? meta.sum.dilUse : meta.sum.o2Use).ext.map(([a, b]) => `${k === "dil" ? "diluent" : "O₂"} ${a === b ? tpt(a * 60) : `${tpt(a * 60)}–${tpt(b * 60)}`}`));
  return (<>
    <div className="gas-sum">{cell("dil", "Diluent")}{cell("o2", "O₂")}<div><small>Oblek</small>{su ? <><b>{fmtL(su.l)}</b><i>{su.tanks.map((x) => gasDisp(x.gas)).join(" + ")}</i></> : <><b>–</b><i>{" "}</i></>}</div></div>
    {ext.length > 0 && <p className="small c-warn gas-sum-x">Externí plyn nebo zavřená lahev nejspíš: {ext.join(", ")}</p>}
  </>);
}

function GasUseCard({ meta, note }: { id: string; meta: Meta; note?: DiveNote }) {
  const st = useStore();
  const cyl = st.lb.settings.cyl || { dil: 3, o2: 3 };
  const rate = personalO2Rate(st.metas, st.lb.notes, cyl.o2);
  const row = (gas: "dil" | "o2", name: string) => {
    const g = gasUseOf(gas, meta, note, cyl[gas], gas === "o2" ? rate : null);
    const u = g.u;
    // hlavní údaj: úbytek tlaku (on-board lahev + off-board) větším písmem, litry menším pod ním
    const bars = [g.ob ? `${uP(g.ob.bar, String)}` : "", ...g.ext.map((e) => `${uP(Math.max(0, e.start! - e.end!), String)} ${e.kind}`)].filter(Boolean);
    return (
      <div className="pcell ptile">
        <div className="pcell-h"><b>{name}</b><span className="muted">on-board lahev {num(cyl[gas], 1)} l</span></div>
        <div className="use-big">{bars.length ? bars.join(" + ") : "–"}</div>
        <small>{g.total != null ? `${fmtL(g.total)} · ${uG(g.total / g.min, (n) => num(n, 1))}` : gas === "o2" ? `odhad ${numQ("volume", g.metab[0], (n) => String(Math.round(n)))}–${uV(g.metab[1], (n) => String(Math.round(n)))} (${g.personal ? "osobní" : "z doby ponoru"})` : "litry spočítám po zadání lahve"}</small>
        {g.ob?.src === "typed" ? <small className="muted">On-board lahev {numQ("pressure", g.ob.start, String)} → {uP(g.ob.end, String)} · zadáno v Lahve a spotřeba (počítač měřil jen mezitlak)</small>
          : u.ok ? <small className="muted">On-board lahev {numQ("pressure", u.start ?? 0, (n) => num(n, 0))} → {uP(u.end ?? 0, (n) => num(n, 0))} · z logu{u.noisy ? " · rozkmitaný tlak, spotřeba nespolehlivá" : ""}</small>
          : <small className="muted">On-board lahev off – snímač ukazuje jen mezitlak (zavřená lahev nebo plyn z externí lahve).{!g.ext.length ? " Tlak po ponoru nebo externí lahev zadej v sekci Lahve a spotřeba." : ""}</small>}
        {u.ext.length > 0 && <small className="c-warn">Externí plyn nebo zavřená lahev nejspíš: {u.ext.map(([a, b]) => (a === b ? tpt(a * 60) : `${tpt(a * 60)}–${tpt(b * 60)}`)).join(", ")}</small>}
      </div>
    );
  };
  return (
    <Card title="Spotřeba plynu">
      <AllTanks meta={meta} note={note} cyl={cyl} rate={rate} />
      {row("dil", "Diluent")}
      {row("o2", "O₂")}
      {(() => { const su = suitUseOf(note); return su && <div className="pcell ptile"><div className="pcell-h"><b>Oblek</b><span className="muted">{su.tanks.map((x) => `${gasDisp(x.gas)} ${x.name}`).join(", ")}</span></div><div className="use-big">{fmtL(su.l)}</div><small className="muted">lahve „jenom oblek“ – celý úbytek je plnění obleku</small></div>; })()}
      <p className="note">Spotřeba z on-board lahve = součet poklesů tlaku (malé nárůsty z ohřátí se odečtou, větší nárůst nebo mezitlak = externí plyn). Externí a doplňkové lahve zadáváš v sekci Lahve a spotřeba. Objemy on-board lahví nastavíš ve Výstroji.</p>
    </Card>
  );
}

/** Všechny lahve ponoru (on-board + off-board z „Lahve a spotřeba“) a skutečná spotřeba O₂ a diluentu, když jsou všechny vyplněné. */
function AllTanks({ meta, note, cyl, rate }: { meta: Meta; note?: DiveNote; cyl: { dil: number; o2: number }; rate: { lo: number; hi: number; n: number } | null }) {
  const tanks = note?.prep?.tanks || [];
  if (!tanks.length && !note?.prep) return null;
  const dilIds = new Set(prepExt("dil", meta, note).map((e) => e.id)), o2Ids = new Set(prepExt("o2", meta, note).map((e) => e.id));
  const onb = (gas: "dil" | "o2", name: string) => {
    const u = gas === "dil" ? meta.sum.dilUse : meta.sum.o2Use, ob = obUse(gas, meta, note);
    return <tr key={gas}><td>{name} on-board</td><td>{num(cyl[gas], 1)} l</td><td>{ob ? `${numQ("pressure", ob.start, String)} → ${numQ("pressure", ob.end, String)}${ob.src === "typed" ? " (zadáno)" : ""}` : u.ok ? `${numQ("pressure", u.start ?? 0, (n) => num(n, 0))} → ${numQ("pressure", u.end ?? 0, (n) => num(n, 0))}` : "off"}</td><td>{ob ? `${uP(ob.bar, String)} · ${fmtL(ob.bar * cyl[gas])}` : "–"}</td></tr>;
  };
  const missing = tanks.filter((t) => t.bar == null || (!t.same && t.end == null) || !tankVol(t));
  const g = (gas: "dil" | "o2") => gasUseOf(gas, meta, note, cyl[gas], gas === "o2" ? rate : null);
  const role: Record<string, string> = { bo: "BO", o2: "O₂", dil: "Dil", deco: "Deko", suit: "Oblek", other: "Jiná" };
  const su = suitUseOf(note);
  return (
    <div className="all-tanks">
      <table className="small">
        <thead><tr><th>Lahev</th><th>Objem</th><th>Tlak</th><th>Úbytek</th></tr></thead>
        <tbody>
          {onb("o2", "O₂")}{onb("dil", "Diluent")}
          {tanks.map((t) => { const v = tankVol(t), end = t.same ? t.bar : t.end, used = t.bar != null && end != null ? Math.max(0, t.bar - end) : null;
            return <tr key={t.id} className={o2Ids.has(t.id) || dilIds.has(t.id) ? "" : "muted"} title={o2Ids.has(t.id) ? "počítá se do O₂" : dilIds.has(t.id) ? "počítá se do diluentu" : "jen informativně"}><td>{prepSuitOnly(t) ? "Oblek" : role[t.role]} {t.name} <span className="muted">{gasDisp(t.gas)}</span></td><td>{v ? `${num(v, 1)} l` : "?"}</td><td>{t.bar != null ? numQ("pressure", t.bar, String) : "–"} → {t.same ? "beze změny" : end != null ? numQ("pressure", end, String) : "–"}</td>
              <td>{used != null ? `${uP(used, String)}${v ? ` · ${fmtL(used * v)}` : ""}` : "–"}</td></tr>; })}
        </tbody>
      </table>
      {missing.length ? <p className="note c-warn">Skutečnou spotřebu spočítám po vyplnění všech lahví – chybí {missing.map((t) => `${role[t.role]} ${t.name}: ${t.bar == null ? "tlak před" : !tankVol(t) ? "objem" : "tlak po ponoru (nebo beze změny)"}`).join(", ")}.</p>
        : <p className="real-use"><b>Skutečná spotřeba:</b> O₂ {g("o2").total != null ? fmtL(g("o2").total!) : "–"} · diluent {g("dil").total != null ? fmtL(g("dil").total!) : "–"}{su ? ` · oblek ${fmtL(su.l)}` : ""}</p>}
    </div>
  );
}

function DiveTitle({ id, view, setView }: { id: string; view: "tech" | "log" | null; setView: (v: "tech" | "log") => void }) {
  const st = useStore();
  const lb = st.lb;
  const meta = st.metas.find((m) => m.id === id);
  const note = lb.notes[id];
  const site = note?.siteId ? lb.sites[note.siteId] : null;
  const buddies = (note?.buddyIds || []).map((b) => lb.buddies[b]?.name).filter(Boolean);
  const [sug, setSug] = useState<{ name: string; who: string } | null>(null);
  useEffect(() => {
    setSug(null);
    if (site || !meta || st.guest) return;
    suggestionsFor(meta).then((x) => { const g = x.find((y) => y.site); if (g?.site) setSug({ name: g.site.mine ? lb.sites[g.site.mine]?.name || g.site.name : g.site.name, who: g.who }); });
  }, [id, site?.id, st.guest, st.guestRev, lb.aliases]);
  if (!site && !sug && !view) return null;
  return (
    <div className="dive-title">
      <div className="dt-main">
        {site ? <h2 onClick={() => { if (!st.guest) go({ t: "site", id: site.id }); }}>{site.name}</h2> : sug ? <h2 className="sugg"><i>{sug.name}</i> <small>· z logu {sug.who}</small></h2> : <h2 className="muted">Bez lokality</h2>}
        <small>{meta ? fmtDate(meta.start) : ""}{buddies.length ? ` · ${buddies.join(", ")}` : ""}</small>
      </div>
      {view && <div className="seg" role="group" aria-label="Zobrazení">
        {(["tech", "log"] as const).map((k) => <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{k === "tech" ? "Tech" : "Log"}</button>)}
      </div>}
    </div>
  );
}

/** Části spojeného ponoru (víc záznamů počítače) a ruční spojení / rozdělení. */
function PartsCard({ meta }: { meta: Meta }) {
  const lbS = useStore().lb.settings, gapMin = lbS.segGap ?? 30;
  const vm = viewMetas(), i = vm.findIndex((m) => m.id === meta.id), next = vm[i + 1];
  const ps = meta.parts;
  const mm = (s: number) => `${Math.round(s / 60)} min`;
  const hhmm = (t: number) => new Date(t * 1000).toISOString().slice(11, 16);
  // spojit zpět jen ručně oddělenou část (automatické spojení do segGap min, jinak se nenabízí)
  const canJoin = next && lbS.segOv?.[next.id] === false && (next.h.serial || 0) === (meta.h.serial || 0);
  if (!ps && !canJoin) return null;
  return (
    <Card title={ps ? `Ponor z ${ps.length} částí` : "Části ponoru"}>
      {ps && ps.map((p, k) => (
        <div key={p.id} className="row between">
          <span className="small">{k + 1}. část {hhmm(p.start)} · {mm(p.h.diveTimeS)} · max {uD(p.h.maxDepth, num)}{k > 0 ? ` · po ${mm(p.start - (ps[k - 1].start + ps[k - 1].h.diveTimeS))} na hladině` : ""}</span>
          {k > 0 && <button className="btn small" onClick={() => setSegOverride(p.id, false)}>Oddělit</button>}
        </div>
      ))}
      {canJoin && <button className="btn small" onClick={() => setSegOverride(next.id, null)}>Spojit zpět s ručně oddělenou částí ({hhmm(next.start)})</button>}
      <p className="note">Záznamy se stejným číslem ponoru z Cloudu nebo s povrchovým intervalem do {gapMin} min se spojují automaticky (Nastavení → Výbava). Část jde oddělit a oddělenou zase spojit zpět.</p>
    </Card>
  );
}

/** Potřeba bailoutu v čase podle plynů (odhad P) proti plynu v BO a deko lahvích. */
const BO_COL = ["#4fc3f7", "#ffb74d", "#81c784", "#ce93d8", "#e57373", "#fff176"];
function BailoutCard({ d, bo, extra, focusT }: { d: Dive; bo: NonNullable<ReturnType<typeof bailoutOf>>; extra?: Parameters<typeof LineChart>[0]["extra"]; focusT?: number }) {
  const st = useStore();
  const m = viewMetas().find((x) => x.id === d.id) || st.metas.find((x) => x.id === d.id);
  // A168: normální výpočet (stresová spotřeba jen na začátku) nebo stresový (stresová po celou dobu)
  const [crisis, setCrisis] = useState(false);
  const [byDepth, setByDepth] = useState(true); // A182: výchozí pohled „Výstup v čase“
  const set = st.lb.settings;
  const o = m ? boOpts(m, set, crisis) : { sac: BO_SAC, airMax: 40, ttsMul: 1.5 };
  const tk = boTanks(st.lb.notes[d.id]) || [];
  // stejný profil (po 30 s) jako upozornění – časy a litry v grafu, textu i upozornění se shodují (A169)
  const prof = m?.sum.boP?.t.length ? m.sum.boP : boProfile(d, 30);
  const plan = bailoutPlan(prof, tk, o);
  const cr = m ? bailoutOf(m, st.lb.notes[d.id], set, crisis) : bo;
  // hodnoty výpočtu (po 30 s) rozložit na vzorky grafu: každý vzorek bere poslední vypočtený okamžik
  const idx: number[] = []; let k = 0;
  for (const t of d.s.t) { while (k + 1 < prof.t.length && prof.t[k + 1] <= t) k++; idx.push(t > (prof.t[prof.t.length - 1] ?? -1) + 30 ? -1 : k); }
  const spread = (a: (number | null)[]) => idx.map((j) => (j < 0 ? null : a[j] ?? null));
  // barva podle druhu plynu; dva plyny téhož druhu (např. dva TMX) – druhý z náhradní palety
  const used = new Set<string>();
  const col = (k: number, g: string) => {
    if (g === NO_GAS) return "#ef5350";
    let c = GAS_COLOR[gasLabel(g).cls] as string;
    if (used.has(c)) c = BO_COL[k % BO_COL.length];
    used.add(c); return c;
  };
  const cols = plan.gases.map((g, k) => col(k, g));
  // popisek posuvníku: jeden řádek na plyn – potřeba / s sebou, nedostatek (A169)
  const tip = (g: string, need: (number | null)[]) => need.map((v) => {
    if (v == null) return null;
    if (g === NO_GAS) return `${uV(v, (n) => Math.round(n).toLocaleString(LOC))} – žádný plyn tu nejde dýchat`;
    const h = plan.have[g] ?? 0, f = (n: number) => Math.round(n).toLocaleString(LOC);
    return `${numQ("volume", v, f)} / ${uV(h, f)}${v > h + 0.5 ? ` – chybí ${uV(v - h, f)}` : ""}`;
  });
  const series = !tk.length ? [] : plan.gases.flatMap((g, k) => {
    const need = spread(plan.need[g]);
    return [
      { label: gasLabelOf(g), color: cols[k], values: need, unit: "l", width: 2, tipText: tip(g, need) },
      ...(g !== NO_GAS && plan.have[g] != null ? [{ label: `${gasLabelOf(g)} s sebou`, color: cols[k], values: d.s.t.map(() => plan.have[g]), unit: "l", dash: "4 3", width: 1, noTip: true, noLegend: true }] : []),
    ];
  });
  const w = plan.worst;
  const sh = cr?.short;
  return (
    <section className="card" id="bo-card">
      <h2>Bailout</h2>
      <div className="bo-switch">
        <div className="seg small">
          <button className={byDepth ? "on" : ""} title="Výstup v čase" onClick={() => setByDepth(true)}>Výstup</button>
          <button className={!byDepth ? "on" : ""} title="Potřeba v čase" onClick={() => setByDepth(false)}>Potřeba</button>
        </div>
        <div className="seg small">
          <button className={!crisis ? "on" : ""} title="Normální výpočet: stresová spotřeba jen na začátku, pak běžná" onClick={() => setCrisis(false)}>Norm</button>
          <button className={crisis ? "on" : ""} title="Stresový výpočet: stresová spotřeba po celou dobu" onClick={() => setCrisis(true)}>Stres</button>
        </div>
      </div>
      {byDepth ? <BoDepthView prof={prof} tk={tk} o={o} plan={plan} cols={Object.fromEntries(plan.gases.map((g, k) => [g, cols[k]]))} />
        : <LineChart t={d.s.t} focusT={focusT} extra={extra}
        series={series.length ? series : [{ label: "Potřeba", color: "#ffb74d", values: spread(plan.total), unit: "l", width: 2 }]} />}
      {!byDepth && series.length > 0 && <p className="note">Plná čára = potřeba z plynu při problému v daném okamžiku, čárkovaná = kolik ho máš s sebou. Kde plná přeleze čárkovanou, plyn nestačí.</p>}
      {w && <p className="small">{sh ? <span className="c-warn">Nejhůř v {dur(w.t)}: {`${gasLabelOf(sh.gas)} dojde v ${sh.depth != null ? uD(sh.depth, String) : "? m"}`} – potřeba {uV(sh.need, String)}, s sebou {uV(sh.have, String)}, chybí {uV(sh.short, String)}.</span>
        : <>Nejhůř v {dur(w.t)}: celkem {uV(w.total, String)}{cr?.have != null ? `, s sebou ${uV(cr.have, String)}` : " – bailout lahve nezadány"}.</>}</p>}
      <Desc k="bailout"><p className="note">Odhad (P): kolik plynu by bylo potřeba při přechodu na otevřený okruh v každém okamžiku – 1 min řešení problému v hloubce, výstup {uR(9, String)} a zbytek TTS z počítače × {o.ttsMul} (dekomprese na OC je delší než na CCR) na zastávkách. Normální výpočet: stresová spotřeba {uG(set.boSac || BO_SAC, String)} prvních {set.boStressMin ?? BO_STRESS_MIN} min, pak běžná {uG(Math.min(set.boSac2 || BO_SAC2, set.boSac || BO_SAC), String)}; stresový: stresová spotřeba po celou dobu. Upozornění „Bailout by nestačil“ se řídí normálním výpočtem, když nestačí jen stresový, je to informace. Potřeba se dělí podle plynů: v každém úseku výstupu (od nejhlubšího) se dýchá nejvhodnější dýchatelný plyn – víc O₂ (méně inertů, rychlejší deko), při stejném O₂ méně N₂ – a když dojde, pokračuje se dalším dýchatelným. Dýchatelné: AIR do {o.airMax} m, ostatní směsi včetně trimixu podle MOD při pO₂ 1,6 a od pO₂ 0,16 (hypoxický plyn mělčeji jen nouzově); červeně úseky, kde žádný zadaný plyn dýchat nejde. Plyn s sebou: BO a deko lahve z „Lahve a spotřeba“ (tlak před × objem), externí O₂ a diluent s tlakem po ponoru. Nastavení → Výbava: spotřeby, hloubka pro vzduch, násobek TTS.</p></Desc>
    </section>
  );
}

/** Bailout – výstup v čase (A174, nahrazuje pohled podle hloubky z A170): profil ponoru a z vybraného okamžiku promítnutý
 *  výstup na hladinu obarvený plynem, který by se dýchal; vpravo pásma dýchatelnosti plynů. */
function BoDepthView({ prof, tk, o, plan, cols }: { prof: BoProfile; tk: BoTank[]; o: BoOpts; plan: BoPlan; cols: Record<string, string> }) {
  const [sel, setSel] = useState<number | null>(null);
  const i = sel ?? plan.worst?.i ?? 0;
  if (!tk.length || !prof.t.length) return <p className="note">Bez zadaných bailout lahví (Lahve a spotřeba) není co zobrazit.</p>;
  const z = prof.z[i], t0 = prof.t[i];
  const steps = z >= 3 ? bailoutAscent(prof, i, tk, o) : [];
  const col = (g: string) => (g === NO_GAS ? "#ef5350" : cols[g] || "#90a4ae");
  const mixes = Object.keys(plan.have).sort((a, b) => mixOfBo(a) - mixOfBo(b));
  // průběh výstupu v čase: body (čas s, hloubka) s plynem úseku
  type Seg = { x0: number; x1: number; z0: number; z1: number; gas: string; short: boolean };
  const segs: Seg[] = [];
  let tc = t0;
  for (const st of steps) {
    const dur = st.min * 60;
    const z0 = st.kind === "asc" ? st.from! : st.d, z1 = st.kind === "asc" ? st.to! : st.d;
    const used = st.use.reduce((a, u) => a + u.l, 0);
    // úsek s více plyny rozdělit v poměru litrů (přepnutí uprostřed úseku), nedostatek na konec
    const parts = [...st.use.map((u) => ({ gas: u.gas, l: u.l, short: false })), ...(st.short > 0.5 ? [{ gas: st.shortGas || NO_GAS, l: st.short, short: true }] : [])];
    const tot = used + (st.short > 0.5 ? st.short : 0) || 1;
    let f0 = 0;
    for (const pt of parts) {
      const f1 = f0 + pt.l / tot;
      segs.push({ x0: tc + dur * f0, x1: tc + dur * f1, z0: z0 + (z1 - z0) * f0, z1: z0 + (z1 - z0) * f1, gas: pt.gas, short: pt.short });
      f0 = f1;
    }
    tc += dur;
  }
  const tEnd = Math.max(prof.t[prof.t.length - 1], tc);
  const maxD = Math.max(6, Math.ceil(Math.max(...prof.z) / 10) * 10);
  const W = 340, H = 230, top = 10, bot = 22, left = 30, gw = 14, right = 8 + mixes.length * (gw + 4);
  const X = (t: number) => left + (t / tEnd) * (W - left - right);
  const Y = (d: number) => top + (Math.min(Math.max(d, 0), maxD) / maxD) * (H - top - bot);
  const dTicks = Array.from({ length: Math.floor(maxD / (maxD > 60 ? 20 : 10)) + 1 }, (_, k) => k * (maxD > 60 ? 20 : 10));
  const tStep = tEnd > 120 * 60 ? 30 : tEnd > 50 * 60 ? 20 : 10;
  const tTicks = Array.from({ length: Math.floor(tEnd / 60 / tStep) + 1 }, (_, k) => k * tStep);
  const profPath = prof.t.map((t, k) => `${k ? "L" : "M"}${X(t).toFixed(1)},${Y(prof.z[k]).toFixed(1)}`).join("");
  // litry podle plynu v tomto výstupu
  const by = new Map<string, number>(); let shortL = 0;
  for (const st of steps) { for (const u of st.use) by.set(u.gas, (by.get(u.gas) || 0) + u.l); shortL += st.short > 0.5 ? st.short : 0; }
  const f = (n: number) => Math.round(n).toLocaleString(LOC);
  const total = [...by.values()].reduce((a, b) => a + b, 0) + shortL;
  return (
    <div className="bo-depth">
      <svg viewBox={`0 0 ${W} ${H}`} className="bo-depth-svg" role="img" aria-label="Výstup v čase">
        {dTicks.map((d) => <g key={d}><line x1={left} x2={W - right} y1={Y(d)} y2={Y(d)} stroke="var(--line)" strokeWidth={0.5} /><text x={left - 4} y={Y(d) + 3} textAnchor="end" fontSize="9" fill="var(--muted)">{d}</text></g>)}
        {tTicks.filter((m) => X(m * 60) < W - right - 8).map((m) => <text key={m} x={X(m * 60)} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--muted)">{m}′</text>)}
        <line x1={X(prof.t[prof.t.length - 1])} x2={X(prof.t[prof.t.length - 1])} y1={top} y2={H - bot} stroke="var(--line)" strokeDasharray="2 3" />
        <path d={profPath} fill="none" stroke="#90a4ae" strokeWidth={1.2} opacity={0.7} />
        {segs.map((g, k) => <line key={k} x1={X(g.x0)} y1={Y(g.z0)} x2={X(g.x1)} y2={Y(g.z1)} stroke={g.short ? "#ef5350" : col(g.gas)} strokeWidth={3.2} strokeLinecap="round" strokeDasharray={g.short ? "4 3" : undefined} />)}
        {z >= 3 && <circle cx={X(t0)} cy={Y(z)} r={4} fill="#ffb74d" stroke="var(--bg)" strokeWidth={1.5} />}
        {mixes.map((g, k) => {
          const lo = gasMinDepth(g, o.surfP, o.sal), hi = Math.min(maxD, gasMaxDepth(g, o.airMax, o.surfP, o.sal)), x = W - right + 6 + k * (gw + 4);
          return <g key={g}><rect x={x} y={Y(lo)} width={gw} height={Math.max(1.5, Y(hi) - Y(lo))} rx={3} fill={col(g)} opacity={0.75} /><text x={x + gw / 2} y={H - 6} textAnchor="middle" fontSize="8" fill={col(g)} fontWeight="bold">{mixOfBo(g)}</text></g>;
        })}
      </svg>
      <label className="bo-moment">Problém v {dur(t0)} · {uD(Math.round(z), String)}
        <input type="range" min={0} max={prof.t.length - 1} value={i} onChange={(e) => setSel(+e.target.value)} />
        {plan.worst && sel != null && sel !== plan.worst.i && <button className="btn small" onClick={() => setSel(null)}>Nejhorší okamžik</button>}
      </label>
      {steps.length ? <p className="small">Výstup {Math.round((tc - t0) / 60)} min · potřeba {f(total)} l, s sebou {f(Object.values(plan.have).reduce((a, b) => a + b, 0))} l{shortL > 0.5 ? <span className="c-warn"> · chybí {f(shortL)} l</span> : null}</p> : <p className="note">Mělčeji než 3 m – výstup se nepočítá.</p>}
      <div className="bo-gases">{mixes.filter((g) => by.has(g)).map((g) => <span key={g}><i style={{ background: col(g) }} />{gasLabelOf(g)} {f(by.get(g)!)} / {f(plan.have[g])} l</span>)}</div>
      <p className="note">Šedě profil ponoru, oranžová tečka = okamžik problému. Od ní barevně výstup na hladinu podle tvého výstupového profilu – barva = plyn, který by se v úseku dýchal, červeně čárkovaně = plyn by došel nebo tu žádný nejde dýchat. Sloupce vpravo = hloubky, kde je který plyn dýchatelný (číslo = % O₂). Posuvníkem zvolíš okamžik problému.</p>
      {steps.length > 0 && <details className="bo-detail"><summary>Podrobně</summary><BoStepList steps={steps} col={col} /></details>}
    </div>
  );
}
/** Seznam kroků výstupu (sloučené navazující úseky se stejným plynem). */
function BoStepList({ steps, col }: { steps: BoStep[]; col: (g: string) => string }) {
  type Row = { a: number; b: number; gas: string; l: number; min: number; stop: boolean; short: number; first: boolean };
  const rows: Row[] = [];
  for (const s of steps) {
    const isStop = s.kind === "stop" || s.kind === "deco";
    const gasK = s.use.length ? s.use[s.use.length - 1].gas : s.shortGas || NO_GAS;
    const l = s.use.reduce((a, u) => a + u.l, 0) + s.short;
    const last = rows[rows.length - 1];
    const a = s.kind === "asc" ? s.from! : s.d, b = s.kind === "asc" ? s.to! : s.d;
    if (last && !last.stop && !isStop && s.kind !== "problem" && last.gas === gasK && Math.abs(last.b - a) < 0.01) { last.b = b; last.l += l; last.min += s.min; last.short += s.short; }
    else rows.push({ a, b, gas: gasK, l, min: s.min, stop: isStop || s.kind === "problem", short: s.short, first: s.kind === "problem" });
  }
  const f = (n: number) => Math.round(n).toLocaleString(LOC);
  return <ol className="bo-steps">{rows.map((r, k) => (
    <li key={k} className={r.short > 0.5 ? "c-warn" : ""}><i style={{ background: col(r.gas) }} />
      {r.stop ? `${r.first ? "řešení problému" : "zastávka"} ${uD(Math.round(r.a), String)} · ${Math.round(r.min)} min` : `${uD(Math.round(r.a), String)} → ${uD(Math.round(r.b), String)} · ${Math.round(r.min * 10) / 10} min`}
      {" · "}{gasLabelOf(r.gas)} {f(r.l)} l{r.short > 0.5 ? ` – chybí ${f(r.short)} l` : ""}
    </li>))}</ol>;
}
const mixOfBo = (m: string) => +m.split("/")[0] || 21;

/** Pořadí dlaždic „V kostce“: nejdřív tyto, zbytek v původním pořadí. */
const TILE_FIRST = ["Hloubka", "Doba", "O₂", "Diluent", "Max. pO₂", "Max. pN₂", "Baterie", "Scrubber"];
function orderTiles<T extends [string, ...unknown[]]>(xs: T[]): T[] {
  const r = (k: string) => { const i = TILE_FIRST.indexOf(k); return i < 0 ? 100 : i; };
  return xs.map((x, i) => ({ x, i })).sort((a, b) => r(a.x[0]) - r(b.x[0]) || a.i - b.i).map((y) => y.x);
}

function LogTab({ id, d, view }: { id: string; d: Dive | null; view: "tech" | "log" }) {
  const st = useStore();
  const lb = st.lb;
  const meta = viewMetas().find((m) => m.id === id) || st.metas.find((m) => m.id === id)!;
  const note = lb.notes[id] || { buddyIds: [], note: "", updated: 0 };
  const sg = surfGfOf(meta, lb.settings), bo = isCC(meta.h) ? bailoutOf(meta, note, lb.settings) : null;
  const idx = st.metas.findIndex((m) => m.id === id);
  const base = useEffortBase();
  const warns = mergeCellAlerts([...(d ? diveWarnings(d, summarize(d), lb.settings.th, base) : []).map((w) => {
    // chybné CO₂ čidlo: souvislost s předchozím / dalším ponorem téhož počítače
    if (w.title !== "Čidlo CO₂ nejspíš chybné") return w;
    const same = st.metas.filter((m) => m.h.serial === meta.h.serial), k = same.findIndex((m) => m.id === meta.id);
    const bad = (m?: Meta) => !!m?.warns?.some((x) => x.title === "Čidlo CO₂ nejspíš chybné");
    const prev = same[k - 1], next = same[k + 1];
    const extra = [prev && meta.h.start - prev.h.end < 36 * 3600 && !bad(prev) ? "Předchozí ponor byl v pořádku – typicky orosení po předchozím ponoru, obvykle do druhého dne vyschne." : "", bad(next) ? "Opakuje se i v dalším ponoru – zvaž výměnu čidla." : ""].filter(Boolean).join(" ");
    return extra ? { ...w, text: w.text.replace(" Tyto úseky", ` ${extra} Tyto úseky`) } : w;
  }), ...(isCC(meta.h) ? cellDiveWarnings(st.metas, idx, lb.settings.th, cellInst(lb)) : []), ...(d ? rigAlerts(d, lb.settings.th) : []), ...(st.guest ? [] : noteWarns(meta, note, lb.settings))]);
  // dlaždice Scrubber: před → po ponoru · stáří náplně; barva podle zbývajícího času, stáří a hlášení CO₂
  const scr = (() => {
    const th = lb.settings.th, lim = th.scrubLeftMin ?? 90;
    const c = (m: number) => (m < 30 ? "bad" : m < lim ? "hot" : "");
    // náplň, ve které ponor proběhl (reset časovače na počítači nebo ruční výměna)
    const sd = st.metas.filter((m) => m.h.serial === meta.h.serial && isCC(m.h) && m.h.start <= meta.h.start).map(scrubDiveOfMeta);
    const fill = scrubBatches(sd, st.guest ? [] : manualFills(lb.settings)).find((b) => b.dives.some((x) => x.id === meta.id))?.from ?? null;
    const days = fill != null ? Math.floor((meta.h.start - fill) / 86400) : null;
    const cd = days != null && days >= (th.scrubDays ?? 14) ? "hot" : "";
    const co2 = warns.some((w) => /^Alarm CO₂/.test(w.title)) ? "bad" : warns.some((w) => w.title.startsWith("Souvislost CO₂") && w.level !== "info") ? "hot" : "";
    const cb = c(meta.h.scrub?.leftStartMin ?? 0), ca = c(meta.h.scrub?.leftEndMin ?? 0);
    const all = [cb, ca, cd, co2];
    const cls = all.includes("bad") ? "bad" : all.includes("hot") ? "hot" : "";
    const open = () => { const als = [...document.querySelectorAll(".alert")] as HTMLElement[], tt = (x: HTMLElement) => x.querySelector("b")?.textContent || "";
      const el = als.find((x) => /^Alarm CO₂/.test(tt(x))) || als.find((x) => /^Souvislost CO₂/.test(tt(x))) || als.find((x) => /CO₂/.test(tt(x))); if (el) { const f = el.closest("details"); if (f) (f as HTMLDetailsElement).open = true; el.scrollIntoView({ behavior: "smooth", block: "center" }); if (!el.classList.contains("open")) el.click(); } };
    return { cb, ca, cd, cls, days, open };
  })();
  // dotaz na omylem přepnutý bailout je v rozbalovacím řádku zvlášť – stejné upozornění se neopakuje
  const ocAsk = !st.guest && !st.temp && !!meta.sum.oc?.length && !meta.sum.ocAns;
  const vis = groupAlerts(warns.filter((a) => a.level !== "info" && !isHiddenW(a.title, note.hideW) && !(ocAsk && a.title === "Přepnuto na OC (bailout)")));
  const bl = st.guest ? <GuestNote note={note} /> : <><BLPanel note={note} meta={meta} diveId={id} onChange={(p) => setNote(id, p)} /><RatingCard note={note} onChange={(p) => setNote(id, p)} /></>;
  const page = <BLPanel note={note} meta={meta} diveId={id} onChange={st.guest ? undefined : (p) => setNote(id, p)} page={<LogPage meta={meta} note={note} />}
    foot={<><span>{compName(meta.h.serial)} · #{meta.num}{isCC(meta.h) || meta.h.gfHi ? ` · GF ${meta.h.gfLo}/${meta.h.gfHi}` : ""}</span><span>CNS {meta.h.cnsEnd} %</span></>} />;
  return (
    <>
      {view === "log" && page}
      {view === "log" && (d ? <ProfileCard d={d} /> : <p className="muted center">Dekóduji…</p>)}
      <RigLine meta={meta} />
      {meta.comp && <div className="comp-line small muted">Z počítače {compModel(meta.comp)}{meta.alt && <> · <span className="pill">2 počítače</span> <a onClick={() => go({ t: "cmp", id: meta.id, other: meta.alt! })}>Srovnání počítačů ›</a></>}</div>}
      <WarnFold meta={meta} n={vis.length} level={vis.some((a) => a.level === "bad") ? "bad" : vis.length ? "warn" : "ok"} hidden={(note.hideW || []).some((k) => !k.startsWith("x:"))}>
        <OcPrompt meta={meta} />
        {!st.guest && <PscrPrompt id={id} meta={meta} note={note} />}
        {vis.map((a, i) => <AlertBox key={i} a={a} fold onShow={d ? showInChart : undefined} onHide={st.guest ? undefined : () => hideWarn(id, note, a.title, warns.filter((w) => w.level !== "info").map((w) => w.title))} />)}
        <HiddenWarns id={id} note={note} all={warns.filter((a) => a.level !== "info").map((a) => a.title)} />
      </WarnFold>
      <PartsCard meta={meta} />
      <Card title="V kostce" right={<GasChips mixes={meta.sum.gases.map((g) => g.mix)} />}>
        <Tiles cols={2} hide={meta.h ? tilesHidden(meta, lb.settings.th) : []} cls={{ "Scrubber": scr.cls, "Max. pO₂": meta.sum.ppo2Max > (lb.settings.th.po2HiBad ?? 1.6) ? "bad" : po2HiLevel(meta.sum, lb.settings.th) === "warn" ? "hot" : "", "Max. pN₂": meta.sum.pn2Max > (lb.settings.th.pn2Hot ?? 3.16) ? "hot" : "", "Hustota plynu": meta.sum.densMax > 5.2 ? "hot" : "" }} items={orderTiles([
          ["Hloubka", <Pair l={`${uD(meta.h.maxDepth, num)}`} ll="max" r={`${uD(meta.sum.avgDepth, num)}`} rl="průměr" />],
          ["Doba", <Pair l={`${Math.round(meta.h.diveTimeS / 60)} min`} ll="ponor" r={meta.sum.decoMin ? `${meta.sum.decoMin} min` : "–"} rl="deko" />],
          ["Plyny", <span className="gas-list">{meta.sum.gases.map((g) => <span key={g.mix}><b>{gasLabel(g.mix).label}</b><small>{Math.round(g.s / 60)} min</small></span>)}</span>],
          ["Teplota", <Pair l={`${uT(meta.sum.tempMin, String)}`} ll="min" r={`${uT(meta.sum.tempMax, String)}`} rl="max" />],
          ["Max. pO₂", isCC(meta.h) ? `${num(meta.sum.ppo2Max, 2)} bar` : (() => { const ri = rigInfo(meta.h.serial, meta.id, meta.h), f = ri.supplyO2 ?? +(meta.sum.gases[0]?.mix.split("/")[0] || 21); const p = (f / 100) * ((meta.h.surfP || 1013) / 1000 + meta.h.maxDepth * (meta.h.salinity || 1000) / 1000 * 0.0981);
            return <span className="use">{num(Math.round(p * 100) / 100, 2)} bar<small>zásobní plyn{ri.rig === "pSCR" || ri.rig === "aSCR" ? ", smyčka nižší" : " (vypočteno)"}</small></span>; })()],
          ["Max. pN₂", `${num(meta.sum.pn2Max, 2)} bar`],
          ["Max. CO₂", meta.sum.co2Max != null ? <span className="use">{num(meta.sum.co2Max, 2)} mbar{d && co2BadRanges(d).length ? <small>čidlo?</small> : null}</span> : "–"],
          ["GF / CNS", <Pair l={`${meta.h.gfLo}/${meta.h.gfHi}`} ll="GF" r={`${meta.h.cnsEnd} %`} rl="CNS" />],
          ["Diluent", <UseTile gas="dil" meta={meta} note={note} />], ["O₂", <UseTile gas="o2" meta={meta} note={note} />],
          ...(meta.h.bat ? [["Baterie", <Pair l={`${meta.h.bat.vStart.toFixed(2).replace(".", DEC)} V`} ll="start" r={`${meta.h.bat.vEnd.toFixed(2).replace(".", DEC)} V`} rl="end" />] as [string, React.ReactNode]] : []),
          ["Scrubber", <span className="use scr-v"><span><span className={scr.cb}>{hm(meta.h.scrub?.leftStartMin ?? 0).replace(" min", "")}</span> → <span className={scr.ca}>{hm(meta.h.scrub?.leftEndMin ?? 0).replace(" min", "")}</span></span><small>{scr.days != null ? <>stáří <span className={scr.cd}>{scr.days} d</span></> : "\u00a0"}</small></span>, scr.cls ? scr.open : undefined],
          ["Dávkování O₂", <Pair l={meta.sum.dose.sol} ll="solenoid" r={meta.sum.dose.man} rl="ručně" />],
          ["Setpoint", <SpTile meta={meta} />],
          ["Hustota plynu", <span className="use">{num(meta.sum.densMax, 1)} g/l<small>max · hranice 5,2 / 6,2</small></span>],
          ["Proplach", <span className="use">{meta.sum.vents}×<small>{meta.sum.dilDesc != null ? `sestup ${uP(meta.sum.dilDesc, (n) => num(n, 0))}` : "sestup –"}</small></span>],
          ...(sg ? [["SurfGF", <span className="use"><span className={sg.over ? "c-warn" : ""}>{sg.gf} %</span><small>při vynoření · hranice {sg.lim} %{sg.shallowMin != null ? ` · mělko ${sg.shallowMin} min` : ""}</small></span>] as [string, React.ReactNode]] : []),
          ...(bo && !st.guest ? [["Bailout", bo.have == null ? <span className="use">–<small>{bo.tanks ? "doplň tlak a lahev v Lahve a spotřeba" : "bailout nezadán"}</small></span>
            : bo.short ? <span className="use"><span className="c-warn">chybí {uV(bo.short.short, String)}</span><small>{gasLabelOf(bo.short.gas)} · potřeba {uV(bo.short.need, String)}, s sebou {uV(bo.short.have, String)}</small></span>
            : <span className="use"><span>{bo.reserve! >= 0 ? "+" : ""}{bo.reserve} %</span><small>potřeba {uV(bo.need, String)} · s sebou {uV(bo.have, String)}</small></span>, () => showInChart({ chart: "bailout", from: bo.t, to: bo.t })] as [string, React.ReactNode, () => void]] : []),
        ])} />
      </Card>
      {view === "tech" && (d ? <ProfileCard d={d} /> : <p className="muted center">Dekóduji…</p>)}
      {!st.guest && <PrepCard prep={note.prep} real={{ dil: obShut(meta, note.prep, "dil") ? null : meta.sum.dilStart, o2: obShut(meta, note.prep, "o2") ? null : meta.sum.o2Start }} closed={{ dil: obShut(meta, note.prep, "dil"), o2: obShut(meta, note.prep, "o2") }} foot={isCC(meta.h) ? <GasSum meta={meta} note={note} /> : undefined} cc={isCC(meta.h)} diveId={id} onChange={(prep) => setNote(id, { prep })} />}
      {isCC(meta.h) ? st.guest && <GasUseCard id={id} meta={meta} note={note} /> : <SupplyGasCard id={id} meta={meta} note={note} />}
      {!st.guest && <SuggestCard meta={meta} />}
      {view === "tech" && bl}
      <BuddyDivesCard meta={meta} />
      {st.guest && <button className="btn danger guest-del" onClick={async () => {
        if (!await ask("Smazat tento ponor z cizího logu? Při dalším importu stejného souboru se znovu přidá.", { danger: true, ok: "Smazat" })) return;
        const n = await deleteGuestDives(partIds(meta)); toast(`Smazáno ponorů: ${n}`); back();
      }}>Smazat ponor z cizího logu</button>}
    </>
  );
}

const SUP_KINDS: Record<string, number> = { "7 l": 7, "10 l": 10, "12 l": 12, "15 l": 15, S80: 11.1, S40: 5.7, jiná: 0 };
const parseN = (v: string) => { const x = parseFloat(v.replace(",", ".")); return Number.isNaN(x) ? undefined : x; };

/** pSCR: výrazná výzva k zadání zásobního plynu a tlaku lahve před a po ponoru (bez nich není spotřeba ani odhad smyčky). */
function PscrPrompt({ id, meta, note }: { id: string; meta: Meta; note?: DiveNote }) {
  useStore();
  const ri = rigInfo(meta.h.serial, meta.id, meta.h);
  if (isCC(meta.h) || ri.rig !== "pSCR") return null;
  const sup = (note?.ext || []).find((e) => e.gas === "sup");
  const missing = [!ri.supplyO2 && "zásobní plyn (O₂ %)", !(sup?.start && sup?.end) && "tlak lahve před a po ponoru"].filter(Boolean) as string[];
  if (!missing.length) return null;
  return (
    <div className="alert warn pscr-prompt">
      <b>Zadej {missing.join(" a ")}</b>
      <small>U pSCR bez čidel z toho reLog počítá spotřebu a odhad pO₂ ve smyčce. Plyn platí pro tento ponor (výchozí nastavíš u počítače).</small>
      <div className="ext-row">
        <input inputMode="decimal" defaultValue={ri.supplyO2 ?? ""} placeholder="O₂ %" onBlur={(ev) => { const v = parseN(ev.target.value); if (v !== ri.supplyO2) setDiveRig(meta.h.serial, meta.id, { supplyO2: v ? Math.min(100, Math.max(5, Math.round(v))) : null }); }} /><span>% O₂</span>
      </div>
      <SupplyRows id={id} note={note} />
    </div>
  );
}

/** Lahve se zásobním plynem u ponoru (ruční zadání: typ, objem, tlak před a po). */
function SupplyRows({ id, note, add }: { id: string; note?: DiveNote; add?: boolean }) {
  const st = useStore();
  const ext = note?.ext || [], mine = ext.filter((e) => e.gas === "sup");
  const save = (x: ExtGas[]) => setNote(id, { ext: x });
  const rows = mine.length ? mine : [{ id: "new-sup", gas: "sup" as const, kind: "7 l", vol: 7 }];
  const setRow = (e: ExtGas, p: Partial<ExtGas>) => save(mine.some((x) => x.id === e.id) ? ext.map((x) => (x.id === e.id ? { ...x, ...p } : x)) : [...ext, { ...e, ...p, id: uid() }]);
  if (st.guest) return null;
  return (
    <>
      {rows.map((e) => (
        <div key={e.id} className="ext-row">
          <select value={e.kind} onChange={(ev) => setRow(e, { kind: ev.target.value, vol: SUP_KINDS[ev.target.value] || e.vol })}>
            {Object.keys(SUP_KINDS).map((k) => <option key={k}>{k}</option>)}
          </select>
          <input inputMode="decimal" defaultValue={e.vol} title="Objem (l)" onBlur={(ev) => parseN(ev.target.value) !== e.vol && setRow(e, { vol: parseN(ev.target.value) ?? e.vol })} /><span>l</span>
          <input inputMode="decimal" defaultValue={inQ("pressure", e.start)} placeholder={`před ${unitOf("pressure")}`} onBlur={(ev) => parseQ("pressure", ev.target.value) !== e.start && setRow(e, { start: parseQ("pressure", ev.target.value) })} />
          <input inputMode="decimal" defaultValue={inQ("pressure", e.end)} placeholder={`po ${unitOf("pressure")}`} onBlur={(ev) => parseQ("pressure", ev.target.value) !== e.end && setRow(e, { end: parseQ("pressure", ev.target.value) })} />
          {mine.length > 0 && <button className="btn small" onClick={() => save(ext.filter((x) => x.id !== e.id))}>✕</button>}
        </div>
      ))}
      {add && mine.length > 0 && <button className="btn small" onClick={() => save([...ext, { id: uid(), gas: "sup", kind: "7 l", vol: 7 }])}>+ Další lahev</button>}
    </>
  );
}

/** Spotřeba plynu u ponoru bez vysílačů tlaku: ruční zadání lahví. */
function SupplyGasCard({ id, meta, note }: { id: string; meta: Meta; note?: DiveNote }) {
  const st = useStore();
  const ri = rigInfo(meta.h.serial, meta.id, meta.h);
  const mine = (note?.ext || []).filter((e) => e.gas === "sup");
  const litres = mine.reduce((a, e) => a + (e.start != null && e.end != null ? (e.start - e.end) * e.vol : 0), 0);
  const min = meta.h.diveTimeS / 60;
  return (
    <Card title="Spotřeba plynu">
      {mine.some((e) => e.start != null && e.end != null)
        ? <p>Spotřeba <b>{uV(litres, (n) => String(Math.round(n)))}</b>{ri.supplyO2 ? ` (${ri.supplyO2} % O₂)` : ""} · {uG(litres / Math.max(1, min), (n) => num(n, 1))} za ponor</p>
        : <p className="muted">{st.guest ? "Tlaky lahví v cizím logu nejsou." : "Počítač tlak lahve neměří – zadej lahev a tlak před a po ponoru."}</p>}
      <SupplyRows id={id} note={note} add />
      <p className="note">Spotřeba = (tlak před − tlak po) × objem lahve. U pSCR vypouští přístroj část vydechovaného plynu, spotřeba proto roste s hloubkou.</p>
    </Card>
  );
}

/** Varování z odhadu pSCR (?): spodní okraj pásma pO₂ ve smyčce pod 0,16 bar. Jen se zadaným zásobním plynem. */
function rigAlerts(d: Dive, th: { po2HiWarn?: number; po2HiBad?: number }): Alert[] {
  if (isCC(d.h)) return [];
  const ri = rigInfo(d.h.serial, d.id, d.h), out: Alert[] = [], s = d.s;
  const fo2 = ri.supplyO2 ?? s.o2[0] ?? 21, sup = supplyPo2(d, fo2);
  // vysoké pO₂ zásobního plynu (smyčka víc mít nemůže)
  const bad = th.po2HiBad ?? 1.6, mx = Math.max(...sup.filter((_, i) => s.t[i] <= d.h.diveTimeS));
  if (mx > bad) { const i = sup.findIndex((v) => v > bad); out.push({ level: "bad", title: "Vysoké pO₂ zásobního plynu", text: `${fo2} % O₂ dává v ${uD(s.depth[i], num)} (${tpt(s.t[i])}) pO₂ ${num(mx, 2)} bar – nad ${num(bad, 1)} bar.`, blocks: [{ head: "", steps: [], from: s.t[i], to: s.t[i] + 60, chart: "po2" }] }); }
  if (ri.rig !== "pSCR" || !ri.supplyO2) return out;
  const lo = pscrLoopPo2(d, ri.supplyO2, ri.ratio, 20);
  const spans: { from: number; to: number; min: number }[] = [];
  let a = -1;
  for (let i = 0; i <= s.t.length; i++) {
    const on = i < s.t.length && s.t[i] <= d.h.diveTimeS && s.depth[i] > 1 && (lo[i] ?? 1) < 0.16;
    if (on && a < 0) a = i;
    if (!on && a >= 0) { spans.push({ from: s.t[a], to: s.t[i - 1], min: Math.min(...(lo.slice(a, i) as number[])) }); a = -1; }
  }
  if (spans.length) out.push({ level: "warn", title: "Možná hypoxie ve smyčce pSCR (odhad ?)", text: `Odhad pro ${ri.supplyO2} % O₂ a poměr 1:${ri.ratio} při úsporném dýchání: ${spans.map((x) => `${tpt(x.from)}–${tpt(x.to)} až ${num(x.min, 2)} bar`).join("; ")}. Bez čidla jen výpočet – skutečnost závisí na dýchání a přístroji.`, blocks: spans.map((x) => ({ head: `${tpt(x.from)}–${tpt(x.to)}, až ${num(x.min, 2)} bar`, steps: [], from: x.from, to: x.to, chart: "po2" as const })) });
  return out;
}

/** pO₂ bez čidel: zásobní plyn v hloubce (horní mez), u pSCR odhad smyčky jako pásmo. */
function SupplyPo2Card({ d, focusT, warns, focus }: { d: Dive; focusT?: number; warns: Alert[]; focus?: ChartFocus | null }) {
  useStore();
  const s = d.s, ri = rigInfo(d.h.serial, d.id, d.h), fo2 = ri.supplyO2 ?? s.o2[0] ?? 21;
  const sup = useMemo(() => supplyPo2(d, fo2), [d, fo2]);
  const est = ri.rig === "pSCR" && ri.supplyO2;
  const lo = useMemo(() => (est ? pscrLoopPo2(d, fo2, ri.ratio, 20) : []), [d, est, fo2, ri.ratio]);
  const hi = useMemo(() => (est ? pscrLoopPo2(d, fo2, ri.ratio, 30) : []), [d, est, fo2, ri.ratio]);
  const scr = ri.rig === "pSCR" || ri.rig === "aSCR";
  return (
    <Card title={scr ? "pO₂ (bez čidel)" : "pO₂ plynu"}>
      <LineChart t={s.t} focusT={focusT} yInclude={[0.16, 1.6]} hlines={[{ v: 1.6, color: "#ef5350" }, ...(est ? [{ v: 0.16, color: "#ffb74d" }] : [])]} series={[
        { label: scr ? "Zásobní plyn (horní mez)" : "pO₂ plynu (vypočteno)", color: C[0], values: sup, unit: "bar", width: 2, dash: scr ? "4 3" : undefined },
        ...(est ? [{ label: "Smyčka – odhad, úsporné dýchání", color: "#ffb74d", values: lo, unit: "bar", width: 1.5 }, { label: "Smyčka – odhad, běžné dýchání", color: "#81c784", values: hi, unit: "bar", width: 1.5 }] : []),
      ]} />
      <ChartEvents warns={warns} keys={["po2"]} focus={focus} />
      <Desc k="supply"><p className="note">Počítač v módu {d.h.mode} nemá čidla O₂ – pO₂ je jen vypočtené ze zásobního plynu ({fo2} % O₂{ri.supplyO2 ? "" : ", z nastavení počítače – v Gauge módu plyn nezná, zadej ho u ponoru nebo u počítače"}) a hloubky.
        {scr && <> U polouzavřeného okruhu je pO₂ ve smyčce vždy nižší (smyčka se ochuzuje o spotřebovaný kyslík), čárkovaná čára je horní mez.</>}
        {est ? <> Odhad smyčky (?) pro pSCR s poměrem 1:{ri.ratio}: oranžově úsporné dýchání (dechový ekvivalent 20 – nejnižší pO₂), zeleně běžné (30). Je to výpočet, ne měření – skutečnost závisí na přístroji a dýchání. Oranžová přerušovaná čára = 0,16 bar.</>
          : ri.rig === "pSCR" ? <> Odhad pO₂ ve smyčce se zobrazí po zadání zásobního plynu (u ponoru nebo u počítače).</> : null}</p></Desc>
    </Card>
  );
}

/** Počítač, mód a typ přístroje; klepnutím změna u tohoto ponoru. */
const hhmm = (sec: number) => new Date(sec * 1000).toISOString().slice(11, 16);
const siText = (min: number) => (min >= 2880 ? `${Math.floor(min / 1440)} d ${Math.floor((min % 1440) / 60)} h` : min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`);

/** Obsah „stránky logbooku“ (režim Log): čas, základní údaje, přístroj a plyny. */
function LogPage({ meta, note }: { meta: Meta; note: DiveNote }) {
  useStore();
  const st = getState(), h = meta.h, s = meta.sum, cc = isCC(h);
  // pořadí ponoru na lokalitě
  const here = note.siteId ? st.metas.filter((m) => st.lb.notes[m.id]?.siteId === note.siteId && m.start <= meta.start).length : 0;
  const ri = rigInfo(h.serial, meta.id, h);
  const sps = [...new Set(s.sp.map((c) => c.to))].sort((a, b) => a - b);
  const pp = note.prep;
  const pr = (a: number | null | undefined, b: number | null | undefined) => (a != null ? `${numQ("pressure", a, String)}→${b != null ? uP(b, String) : `? ${U.p}`}` : "");
  const dilSh = obShut(meta, pp, "dil"), o2Sh = obShut(meta, pp, "o2");
  const dilP = dilSh ? pr(pp?.dil, pp?.dilEnd) : pr(s.dilStart, s.dilEnd), o2P = o2Sh ? pr(pp?.o2, pp?.o2End) : pr(s.o2Start, s.o2End);
  const dil = s.gases.find((g) => !/^(99|100)\//.test(g.mix))?.mix;
  const bo = (pp?.tanks || []).filter((t) => t.role === "bo" || t.role === "deco");
  return <>
    <div className="lp-time">
      <div><small>Zanoření</small><b>{hhmm(meta.start)}</b></div>
      <span className="lp-dur"><span>{Math.round(h.diveTimeS / 60)} min</span></span>
      <div className="r"><small>Vynoření</small><b>{hhmm(meta.start + h.diveTimeS)}</b></div>
    </div>
    <div className="lp-grid">
      <div><small>Max. hloubka</small><b>{uD(h.maxDepth, num)}</b></div>
      <div><small>Prům. hloubka</small><b>{uD(s.avgDepth, num)}</b></div>
      <div><small>Deko</small><b>{s.decoMin ? `${s.decoMin} min` : "–"}</b></div>
      <div><small>Voda</small><b>{uT(s.tempMin, String)}</b></div>
      <div><small>Na lokalitě</small><b>{here ? `${here}. ponor` : "–"}</b></div>
      <div><small>Povrch. interval</small><b>{h.siMin != null ? siText(h.siMin) : "–"}</b></div>
    </div>
    <div className="lp-sec">
      <div className="lp-lab">Přístroj a plyny</div>
      <div className="lp-gas">
        <span><b>{ri.rig ?? h.mode}</b>{cc && sps.length ? <small>SP {sps.map(fmtSp).join("/")}</small> : null}</span>
        {cc ? <>
          {(dil || dilP) && <span><b>Dil</b>{dil ? gasLabel(dil).label : ""} {(dilP || dilSh) && <small>{dilP || "externí lahev"}</small>}</span>}
          {(o2P || o2Sh) && <span><b>O₂</b><small>{o2P || "externí lahev"}</small></span>}
        </> : s.gases.map((g) => <span key={g.mix}><b>{gasLabel(g.mix).label}</b><small>{Math.round(g.s / 60)} min</small></span>)}
        {bo.map((t) => <span key={t.id}><b>{t.role === "bo" ? "BO" : "Deko"}</b>{t.gas}{t.name ? <small> · {t.name}</small> : null}</span>)}
        {cc && h.scrub && <span><b>Scrubber</b><small>{hm(h.scrub.leftStartMin).replace(" min", "")} → {hm(h.scrub.leftEndMin).replace(" min", "")}</small></span>}
      </div>
    </div>
  </>;
}

function RigLine({ meta }: { meta: Meta }) {
  useStore();
  const ri = rigInfo(meta.h.serial, meta.id, meta.h), cc = isCC(meta.h);
  const edit = async () => {
    const k = await choose(`Typ přístroje u tohoto ponoru (výchozí se nastavuje u počítače v Nastavení).`, [...rigChoices(ri.rig, meta.h.mode), ...(ri.byDive ? [{ key: "reset", label: "Podle počítače" }] : [])]);
    if (!k) return;
    if (k === "reset") { await setDiveRig(meta.h.serial, meta.id, { rig: null, supplyO2: null }); return; }
    await setDiveRig(meta.h.serial, meta.id, { rig: k as Rig });
    if (!cc && k !== "eCCR") {
      const v = await askText("Zásobní plyn – O₂ % (počítač v módu " + meta.h.mode + " plyn nezná; prázdné = podle počítače)", ri.supplyO2 ? String(ri.supplyO2) : "");
      if (v != null) await setDiveRig(meta.h.serial, meta.id, { supplyO2: v.trim() ? Math.min(100, Math.max(5, Math.round(+v.replace(",", ".")) || 0)) || null : null });
    }
  };
  return (
    <div className="comp-line small muted rig-line" onClick={edit}>
      {compName(meta.h.serial)} · mód {meta.h.mode} · přístroj <b>{ri.rig ?? "nezadán"}</b>
      {!cc && ri.supplyO2 ? <> · zásobní plyn {ri.supplyO2} % O₂</> : null}{ri.byDive ? " (u ponoru)" : ""} <a>Změnit ›</a>
    </div>
  );
}

/** Dlaždice V kostce, které pro daný ponor nedávají smysl (bez čidel, bez dekomprese, bez dat). */
function tilesHidden(meta: Meta, _th: unknown): string[] {
  const out: string[] = [];
  if (!isCC(meta.h)) out.push("Max. pN₂", "Diluent", "O₂", "Scrubber", "Dávkování O₂", "Setpoint", "Proplach");
  if (!hasDeco(meta.h)) out.push("GF / CNS");
  if (meta.sum.co2Max == null && !isCC(meta.h)) out.push("Max. CO₂");
  return out;
}

function ProfileCard({ d }: { d: Dive }) {
  const s = d.s;
  const [btns, setBtns] = useState(false);
  const stops = useMemo(() => realStops(d), [d]);
  const first = stops.findIndex((v) => v != null);
  const lastStop = stops.length - 1 - [...stops].reverse().findIndex((v) => v != null);
  // tenká spojnice mezi úseky skutečných zastávek (hloubka zastávky podle počítače)
  const link = useMemo(() => s.stop.map((v, i) => (first >= 0 && i >= first && i <= lastStop && v > 0 ? v : null)), [d]);
  const segs = useMemo(() => gasSegments(d).map((g) => ({ ...g, color: GAS_COLOR[gasLabel(g.mix).cls], label: gasLabel(g.mix).label })), [d]);
  const gasAt = useMemo(() => s.o2.map((o, i) => gasLabel(`${o}/${s.he[i]}`).label), [d]);
  return (
    <Card title={hasDeco(d.h) ? "Profil a strop" : "Profil"}>
      <LineChart t={s.t} invert height={220} bands={((d as Dive & { surf?: { from: number; to: number }[] }).surf || []).map((b) => ({ ...b, color: "#90a4ae" }))} series={[
        { label: "Hloubka", color: C[0], values: s.depth, unit: "m", width: 2 },
        ...(hasDeco(d.h) ? [{ label: "Strop", color: C[5], values: s.ceil, unit: "m", fillUp: true },
          { label: "", color: C[1], values: link, width: 1 },
          { label: "Zastávka", color: C[1], values: stops, unit: "m", width: 3 }] : []),
        ...(s.temp.some((v) => v != null) ? [{ label: "Teplota", color: "#ce93d8", values: s.temp, unit: "°C", right: true, opt: true, noTip: true }] : []),
      ]} vlines={first >= 0 ? [{ t: s.t[first], to: stops[first]!, color: C[1] }] : undefined} strip={segs} pins={isCC(d.h) ? spPins(d) : undefined} marks={btns ? d.buttons.filter((b) => b.t >= 0 && b.t <= d.h.diveTimeS).map((b) => ({ t: b.t, color: b.btn === 2 ? "#ffb74d" : "#b0bec5", label: BTN_NAMES[b.btn] ?? "tlačítko" })) : undefined} extra={[{ label: "Plyn", values: gasAt }, { label: "Teplota", values: s.temp, unit: "°C" }, { label: "pO₂", values: s.ppo2, unit: "bar" }, { label: "TTS", values: s.tts, unit: "min" }]} />
      {d.buttons.length > 0 && <div className="chart-under"><label className="inline" style={{ display: "inline-flex", alignItems: "center", gap: 6, width: "auto" }}><input type="checkbox" checked={btns} onChange={(e) => setBtns(e.target.checked)} /> stisky tlačítek</label></div>}
      <Desc k="profile"><p className="note">{`Zastávka = úseky, kdy jsi byl na dekompresní zastávce (nejvýš ${uD(3, String)} pod její hloubkou). Vyplněná plocha nad stropem je zakázaná zóna. Barevný pruh dole = použitý plyn (barvy v legendě). Teplotu se stupnicí vpravo zapneš klepnutím na Teplota v legendě. Svislé čárkované značky SP = přepnutí setpointu (? = bez potvrzené obsluhy Petrelu).`}</p></Desc>
    </Card>
  );
}

/** A175–A180: nasycení tkání (N₂ / He / celkem / přesycení) a co z něj plyne – vynoření, start, vedoucí tkáně, účinnost zastávek. */
type TisMode = "n2" | "he" | "sum" | "gf";
function TissueCard({ d, hasHe }: { d: Dive; hasHe: boolean }) {
  const st = useStore();
  const tr = useMemo(() => tissueTrack(d), [d]);
  const sm = useMemo(() => (tr ? tissueSummary(d, tr) : null), [d, tr]);
  const [mode0, setMode0] = useState<TisMode>(() => { try { return (localStorage.getItem("myx.tisMode") as TisMode) || "sum"; } catch { return "sum"; } });
  const mode: TisMode = !hasHe && (mode0 === "he" || mode0 === "sum") ? (mode0 === "sum" ? "n2" : "n2") : mode0;
  const setMode = (m: TisMode) => { setMode0(m); try { localStorage.setItem("myx.tisMode", m); } catch { /* bez úložiště */ } };
  if (!tr || !sm) return null;
  const v2 = (v: number) => v.toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sumV = tr.n2.map((r, k) => r.map((v, c) => v + tr.he[k][c]));
  const hiAll = Math.max(...sumV.flat()), loAll = Math.min(...tr.n2.flat(), ...tr.he.flat());
  const vals = mode === "n2" ? tr.n2 : mode === "he" ? tr.he : mode === "sum" ? sumV : tr.gf;
  const snaps = tr.t.map((t, k) => ({ t, v: vals[k] }));
  const tip = (si: number, i: number) => {
    const t = fmtTime(tr.t[si]), n = tr.n2[si][i], h = tr.he[si][i];
    return mode === "gf" ? `Tkáň ${i + 1}, ${t}: přesycení ${Math.round(tr.gf[si][i])} % (N₂ ${v2(n)} + He ${v2(h)} bar, okolní tlak ${v2(tr.p[si])} bar)${tr.lead[si] === i + 1 ? " – vedoucí tkáň" : ""}`
      : `Tkáň ${i + 1}, ${t}: N₂ ${v2(n)} + He ${v2(h)} = ${v2(n + h)} bar`;
  };
  const legend = mode === "gf" ? "Přesycení tkání v % povolené meze (0 % = rovnováha nebo podsycení, 100 % = hranice modelu, stejně jako GF99). Bílá linka = vedoucí tkáň, která určuje strop. Klepni na políčko."
    : `Tlak ${mode === "n2" ? "N₂" : mode === "he" ? "He" : "N₂ + He"} ve tkáni, škála ${v2(loAll)}–${v2(hiAll)} bar (stejná pro N₂, He i celkem). Klepni na políčko.`;
  // předchozí ponor (A178)
  const meta = st.metas.find((m) => m.id === d.id);
  const prev = meta ? [...st.metas].filter((m) => m.start < meta.start).sort((a, b) => b.start - a.start)[0] : undefined;
  const si = prev && meta ? meta.start - (prev.start + prev.h.diveTimeS) : null;
  const hmin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")} min` : `${Math.round(m)} min`);
  const lbl = (c: [number, number]) => (c[0] === c[1] ? `${c[0]}` : `${c[0]}–${c[1]}`);
  const e = sm.end;
  return (
    <Card title="Nasycení tkání">
      <div className="seg small bo-mode">
        {hasHe && <button className={mode === "sum" ? "on" : ""} onClick={() => setMode("sum")}>Celkem</button>}
        <button className={mode === "n2" ? "on" : ""} onClick={() => setMode("n2")}>N₂</button>
        {hasHe && <button className={mode === "he" ? "on" : ""} onClick={() => setMode("he")}>He</button>}
        <button className={mode === "gf" ? "on" : ""} onClick={() => setMode("gf")}>Přesycení</button>
      </div>
      <TissueMap snaps={snaps} end={tr.t[tr.t.length - 1]} scale={mode === "gf" ? [0, 100] : [loAll, hiAll]} tip={tip} lead={mode === "gf" ? tr.lead : undefined} legend={legend} />
      <div className="tis-sum">
        <p><b>Při vynoření:</b> SurfGF {e.surfGf} %, vedoucí tkáň {sm.endLead || e.comp}. Nejvíc zatížená tkáň ({e.comp}) má {v2(e.excess)} bar inertního plynu nad rovnováhou s hladinou ({e.pctOfMax} % maxima ponoru){e.heShare > 0 ? `, z toho He ${e.heShare} %` : ""}. Tkáně budou v rovnováze s hladinou zhruba za {hmin(e.eqMin)} (P).</p>
        {sm.start && <p className="c-warn"><b>Začátek se zbytkovou zátěží:</b> tkáň {sm.start.comp} měla {v2(sm.start.excess)} bar nad rovnováhou{prev && si != null && si < 48 * 3600 ? ` – po ponoru ${fmtDateTime(prev.start)}, povrchový interval ${hmin(si / 60)}` : ""}; do rovnováhy chybělo ještě asi {hmin(sm.start.eqMin)}. Deko tohoto ponoru proto mohlo být delší.</p>}
        {sm.leads.length > 0 && <p><b>Kdo určoval strop:</b> {sm.leads.map((l, k) => <span key={k}>{k ? " → " : ""}{Math.round(l.from / 60)}.–{Math.max(Math.round(l.from / 60), Math.round(l.to / 60))}. min {l.group} ({lbl(l.comps)}, {l.gas})</span>)}.</p>}
        {sm.stops.some((x) => x.share >= 3) && <>
          <p><b>Kde se zátěž snižovala</b> (pokles SurfGF po hloubkách, podíl na celkovém poklesu):</p>
          <div className="tis-stops">{sm.stops.filter((x) => x.share >= 3).map((x) => (
            <div key={x.depth} className="tis-stop"><span>{x.depth ? uD(x.depth, String) : "hladina"}</span><span className="bar"><i style={{ width: `${(x.share / Math.max(...sm.stops.map((y) => y.share))) * 100}%` }} /></span><span>{x.share} % · {Math.round(x.min)} min</span></div>))}</div>
        </>}
      </div>
      <Desc k="tissue2"><p className="note">Řádky jsou tkáně modelu Bühlmann ZHL-16C – nahoře nejrychlejší (poločas N₂ ~5 min, He ~2 min), dole nejpomalejší (N₂ ~10 h, He ~4 h). Petrel ukládá tkáně asi po 4 minutách; mezi tím je reLog dopočítá ze skutečného pO₂ ve smyčce a složení diluentu (odchylka od uložených snímků ~0,01 bar, P). „Celkem“ = N₂ + He, podle součtu se počítá dekomprese. „Přesycení“ ukazuje, jak blízko je každá tkáň povolené mezi – samotný tlak to neřekne, protože rychlá tkáň snese víc než pomalá. Rovnováha s hladinou a „Kde se zátěž snižovala“ jsou odhady modelu (P), ne doporučení k létání ani k dalšímu ponoru.</p></Desc>
    </Card>
  );
}

/** A173: hodnoty se šumem na poslední číslici (baterie po 0,01 V, teplota po 1 °C) – medián okna ±win s a změna až po minutě trvání. */
function steady(t: number[], v: (number | null)[], win = 60, hold = 60): (number | null)[] {
  const n = v.length, med: (number | null)[] = new Array(n).fill(null);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    while (t[a] < t[i] - win) a++;
    while (b + 1 < n && t[b + 1] <= t[i] + win) b++;
    const w: number[] = [];
    for (let j = a; j <= b; j++) if (v[j] != null) w.push(v[j]!);
    if (w.length) { w.sort((x, y) => x - y); med[i] = w[Math.floor((w.length - 1) / 2)]; }
  }
  const out: (number | null)[] = new Array(n).fill(null);
  let cur: number | null = null, cand: number | null = null, since = 0;
  for (let i = 0; i < n; i++) {
    const m = med[i];
    if (m == null) { out[i] = cur; continue; }
    if (cur == null) cur = m;
    else if (m !== cur) {
      if (cand == null || Math.sign(m - cur) !== Math.sign(cand - cur)) { cand = m; since = t[i]; }
      else cand = m;
      if (t[i] - since >= hold) { cur = cand; cand = null; }
    } else cand = null;
    out[i] = cur;
  }
  return out;
}
/** A173: graf Teplota a baterie – vyhlazené čáry, surové hodnoty v popisku, osa baterie aspoň 0,2 V, hranice slabé baterie, souhrn. */
function TempBatChart({ d, focusT, extra }: { d: Dive; focusT?: number; extra: Parameters<typeof LineChart>[0]["extra"] }) {
  const s = d.s;
  const temp = useMemo(() => steady(s.t, s.temp), [d]);
  const hasBv = s.bv.some((v) => v != null && v > 0);
  const bv = useMemo(() => (hasBv ? steady(s.t, s.bv.map((v) => (v != null && v > 0 ? v : null))) : []), [d]);
  const warn = d.h.bat?.warn;
  const inD = (i: number) => s.t[i] <= d.h.diveTimeS;
  const firstLast = (a: (number | null)[]) => { const xs = a.filter((v, i) => v != null && inD(i)) as number[]; return xs.length ? [xs[0], xs[xs.length - 1], Math.min(...xs)] : null; };
  const tb = firstLast(temp), bb = hasBv ? firstLast(bv) : null;
  // teplota u dna: medián hodnot v hloubce aspoň 90 % max. hloubky
  const deep = s.temp.filter((v, i) => v != null && inD(i) && s.depth[i] >= d.h.maxDepth * 0.9).sort((x, y) => x! - y!);
  const tDeep = deep.length ? deep[Math.floor((deep.length - 1) / 2)] : null;
  const v2 = (v: number) => v.toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tC = (v: number) => uT(v, String);
  const raw = (a: (number | null)[], f: (v: number) => string) => a.map((v) => (v == null ? "–" : f(v)));
  return (
    <>
      <LineChart t={s.t} focusT={focusT} rightSpan={0.2} series={[
        { label: "Teplota", color: C[1], values: temp, unit: "°C", width: 2 },
        ...(hasBv ? [{ label: "Baterie", color: C[4], values: bv, unit: "V", right: true, width: 2 }] : []),
        ...(hasBv && warn ? [{ label: "Hranice slabé baterie", color: "#ef5350", values: s.t.map(() => warn), unit: "V", right: true, dash: "4 3", width: 1, noTip: true }] : []),
      ]} extra={[{ label: "Teplota (záznam)", values: raw(s.temp, tC) }, ...(hasBv ? [{ label: "Baterie (záznam)", values: raw(s.bv, (v) => `${v2(v)} V`) }] : []), ...(extra || [])]} />
      <p className="small">{[bb ? `Baterie ${v2(bb[0])} → ${v2(bb[1])} V (min. ${v2(bb[2])} V)${warn ? `, hranice ${v2(warn)} V` : ""}` : "", tb ? `teplota ${tC(tb[0])} → ${tC(tb[1])}${tDeep != null ? `, u dna ${tC(tDeep)}` : ""}` : ""].filter(Boolean).join(" · ")}</p>
      <Desc k="tempbat"><p className="note">Čáry jsou vyhlazené: počítač ukládá teplotu po celých stupních a napětí po 0,01 V, takže hodnota na hranici poskakuje. Čára se změní, až nová hodnota vydrží asi minutu; přesné záznamy jsou v popisku posuvníku. Pravá osa baterie má rozsah aspoň 0,2 V, červeně čárkovaná hranice slabé baterie podle počítače.</p></Desc>
    </>
  );
}

/** A172: rychlá volba grafu – štítky grafů, které ponor má; přilepené pod záhlavím, aktivní podle posunu, tečka podle upozornění. */
const QC_LABEL: Record<string, string> = { profile: "Profil", po2: "pO₂", co2: "CO₂", deco: "Deko", tissue: "Tkáně", press: "Tlaky", bailout: "Bailout", temp: "Teplota", speed: "Rychlost", sat: "Nasycení" };
const QC_OF_CAT: Record<TagCat, string> = { "pO₂": "po2", "CO₂": "co2", "ČIDLO": "po2", "TLAK": "press", "BAT": "temp", "SP": "po2", "BO": "bailout", "GF": "tissue" };
function QuickCharts({ d, skip }: { d: Dive; skip: boolean }) {
  const st = useStore();
  const [keys, setKeys] = useState<string[]>([]);
  const [act, setAct] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const meta = viewMetas().find((m) => m.id === d.id) || st.metas.find((m) => m.id === d.id);
  // tečky: nejzávažnější upozornění ponoru (stejné jako štítky v seznamu, bez skrytých) u grafu, kam patří
  const dots: Record<string, "warn" | "bad"> = {};
  if (meta) for (const t of diveTagsOfMeta(st.metas, meta, st.lb.settings.th)) { const k = QC_OF_CAT[t.cat]; if (k && dots[k] !== "bad") dots[k] = t.level; }
  const offset = () => ((document.querySelector(".top") as HTMLElement | null)?.getBoundingClientRect().bottom ?? 0) + (bar.current?.offsetHeight ?? 0) + 6;
  const jump = (k: string, smooth = true) => {
    const el = document.querySelector(`[data-qc="${k}"]`) as HTMLElement | null;
    if (!el) return;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - offset(), behavior: smooth ? "smooth" : "auto" });
    const card = el.querySelector(".card") as HTMLElement | null;
    if (card && smooth) { card.classList.remove("qc-flash"); void card.offsetWidth; card.classList.add("qc-flash"); }
  };
  // grafy, které se opravdu vykreslily (prázdné obaly se vynechají)
  useLayoutEffect(() => {
    const ks = [...document.querySelectorAll<HTMLElement>("[data-qc]")].filter((e) => e.offsetHeight > 0).map((e) => e.dataset.qc!);
    setKeys((p) => (p.join() === ks.join() ? p : ks));
    const top = (document.querySelector(".top") as HTMLElement | null)?.offsetHeight ?? 0;
    if (bar.current) bar.current.style.top = `${top}px`;
  });
  // po přechodu na sousední ponor stejný graf (bod 4)
  useEffect(() => {
    const k = carryChart; carryChart = null;
    if (k && !skip) requestAnimationFrame(() => requestAnimationFrame(() => jump(k, false)));
    return () => { activeChart = null; };
  }, [d.id]);
  // aktivní štítek podle posunu
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const lim = offset() + 40;
      let cur: string | null = null;
      for (const e of document.querySelectorAll<HTMLElement>("[data-qc]")) if (e.offsetHeight > 0 && e.getBoundingClientRect().top <= lim) cur = e.dataset.qc!;
      cur ??= document.querySelector<HTMLElement>("[data-qc]")?.dataset.qc ?? null; // nahoře stránky první graf
      activeChart = cur; setAct(cur);
    }); };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);
  // aktivní štítek držet ve viditelné části řádku
  useEffect(() => { bar.current?.querySelector(".on")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [act]);
  return (
    <div className="qc-bar" ref={bar}>
      {keys.map((k) => <button key={k} className={"qc" + (act === k ? " on" : "")} onClick={() => jump(k)}>{QC_LABEL[k] || k}{dots[k] && <i className={"qc-dot " + dots[k]} />}</button>)}
    </div>
  );
}

function ChartsTab({ d, focus }: { d: Dive; focus?: ChartFocus | null }) {
  const s = d.s;
  const stC = useStore();
  const mC = stC.metas.find((m) => m.id === d.id);
  const boC = mC && !stC.guest && isCC(mC.h) ? bailoutOf(mC, stC.lb.notes[d.id], stC.lb.settings) : null;
  const [cellMode, setCellMode] = useState<"cal" | "mv">("cal");
  const cal = useMemo(() => cellCalibration(d), [d]);
  const doses = useMemo(() => o2Doses(d), [d]);
  const vrate = useMemo(() => s.depth.map((_, i) => {
    const a = Math.max(0, i - 3), b = Math.min(s.t.length - 1, i + 3);
    return s.t[b] === s.t[a] ? 0 : +(-(s.depth[b] - s.depth[a]) / (s.t[b] - s.t[a]) * 60).toFixed(1);
  }), [d]);
  const cells = [s.mv1, s.mv2, s.mv3].map((mv, k) => cellMode === "mv" ? mv : mv.map((v) => (cal[k] ? +(v * cal[k]!).toFixed(2) : null)));
  const hasHe = d.tissues.some((x) => x.he.some((v) => v > 0.02));
  // úseky, kdy počítač GF99 neukládá (tkáně se nasycují, displej ukazuje „--“)
  const gfLoad: { from: number; to: number }[] = [];
  { let a = -1; for (let i = 0; i <= s.t.length; i++) { const nul = i < s.t.length && s.t[i] <= d.h.diveTimeS && s.gf99[i] == null; if (nul && a < 0) a = i; if (!nul && a >= 0) { gfLoad.push({ from: s.t[a], to: s.t[Math.min(i, s.t.length - 1)] }); a = -1; } } }
  const depthExtra: { label: string; values: (number | null)[]; unit: string }[] = []; // hloubku ukazuje linka profilu
  const st = useStore(), th = st.lb.settings.th;
  const evBase = useEffortBase();
  const warns = useMemo(() => [...diveWarnings(d, summarize(d), th, evBase), ...rigAlerts(d, th)], [d, th, evBase, rigInfo(d.h.serial, d.id, d.h).rig, rigInfo(d.h.serial, d.id, d.h).supplyO2]);
  const cc = isCC(d.h), deco = hasDeco(d.h), hasPress = s.dil.some((v) => v != null) || s.o2p.some((v) => v != null);
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  useBackLayer(zoom != null, () => setZoom(null)); // Zpět nejdřív zruší přiblížení
  // odkaz z varování: posunout na graf (s nadpisem), posuvník na začátek situace
  useEffect(() => {
    if (!focus) return;
    // jen posuvník (bez přiblížení); když je výřez mimo situaci, zruší se
    setZoom((z) => (z && (focus.from < z[0] || focus.from > z[1]) ? null : z));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.querySelector(`[data-chart="${focus.chart === "effort" ? "co2" : focus.chart}"]`);
      if (!el) return;
      const top = (document.querySelector(".top") as HTMLElement | null)?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - top - 8, behavior: "smooth" }); // vidět i nadpis karty
    }));
  }, [focus]);
  const fT = (k: string) => (focus && focus.chart === k ? focus.from : undefined);
  // typ čidla z Výbavy (čidlo na dané pozici v den ponoru)
  const day = new Date(d.h.start * 1000).toISOString().slice(0, 10);
  const cellName = (k: number) => { const c = Object.values(st.lb.cells).find((x) => x.pos === k && x.installed <= day && (!x.removed || x.removed >= day)); const n = c ? (c.type || c.maker || "").trim() : ""; return `Čidlo ${k}${n ? ` (${n})` : ""}`; };
  const hz = useMemo(() => po2HighZones(d, th), [d, th]);
  const dz = useMemo(() => po2DilZones(d, th), [d, th]);
  const [dilOn, setDilOn] = useState(() => { try { return localStorage.getItem("myx.dilBand") !== "0"; } catch { return true; } });
  const flipDil = () => { const v = !dilOn; setDilOn(v); try { localStorage.setItem("myx.dilBand", v ? "1" : "0"); } catch { /* bez úložiště */ } };
  const spread = cellSpread(d);
  const po2Bands = [
    ...d.alarms.filter((a) => a.kind === "po2high" || a.kind === "po2low").map((a) => ({ from: a.start, to: a.end, color: a.kind === "po2high" ? "#ef5350" : "#ffb74d", label: `Alarm z počítače: ${a.kind === "po2high" ? "vysoké" : "nízké"} pO₂` })),
    ...hz.map((z) => ({ from: z.from, to: z.to, color: z.level === "bad" ? "#ff1744" : "#ffee58", label: z.level === "bad" ? `pO₂ nad ${fmtSp(th.po2HiBad ?? 1.6)} bar (max ${fmtSp(+z.max.toFixed(2))})` : `pO₂ nad ${fmtSp(th.po2HiWarn ?? 1.4)} bar mimo deko (max ${fmtSp(+z.max.toFixed(2))})` })),
    ...(dilOn ? dz.map((z) => ({ from: z.from, to: z.to, color: "#4fc3f7", label: `pO₂ z diluentu nad ${fmtSp(th.po2HiWarn ?? 1.4)} bar (max ${fmtSp(+z.max.toFixed(2))})` })) : []),
    ...(spread?.bands || []).map((b) => ({ ...b, to: b.to + 5, color: "#ff9800", label: "Čidla se rozcházejí (nad 0,3 bar)" })),
    ...((d as Dive & { surf?: { from: number; to: number }[] }).surf || []).map((b) => ({ ...b, color: "#90a4ae", label: "Hladina" })),
  ];
  const usedBands = [
    ...(d.alarms.some((a) => a.kind === "po2high") ? [{ color: "#ef5350", label: "alarm vysokého pO₂" }] : []),
    ...(d.alarms.some((a) => a.kind === "po2low") ? [{ color: "#ffb74d", label: "alarm nízkého pO₂" }] : []),
    ...(hz.some((z) => z.level === "warn") ? [{ color: "#ffee58", label: `nad ${fmtSp(th.po2HiWarn ?? 1.4)} bar mimo deko` }] : []),
    ...(hz.some((z) => z.level === "bad") ? [{ color: "#ff1744", label: `nad ${fmtSp(th.po2HiBad ?? 1.6)} bar` }] : []),
    ...(dz.length ? [{ color: "#4fc3f7", label: `pO₂ z diluentu > ${fmtSp(th.po2HiWarn ?? 1.4)}`, off: !dilOn, onClick: flipDil }] : []),
    ...(spread?.bands?.length ? [{ color: "#ff9800", label: "rozjetá čidla" }] : []),
    ...((d as Dive & { surf?: unknown[] }).surf?.length ? [{ color: "#90a4ae", label: "hladina" }] : []),
  ];
  const cellSeg = <div className="seg"><button className={cellMode === "cal" ? "on" : ""} onClick={() => setCellMode("cal")}>pO₂</button><button className={cellMode === "mv" ? "on" : ""} onClick={() => setCellMode("mv")}>mV</button></div>;
  return (
    <ZoomCtx.Provider value={{ z: zoom, setZ: setZoom }}>
    <ChartDefs.Provider value={{ profile: s.depth, zoom: true }}>
      <QuickCharts d={d} skip={!!focus} />
      <div data-qc="profile"><ProfileCard d={d} /></div>
      {cc ? <>
      <div data-chart="po2" data-qc="po2"><Card title="pO₂ a čidla">
        {cellMode === "cal" ? (
          <LineChart t={s.t} focusT={fT("po2")} under={cellSeg} yInclude={[1.6]} hlines={[{ v: Math.max(...s.ppo2.filter((v, i) => s.t[i] <= d.h.diveTimeS)), color: "#b0bec5" }, { v: 1.6, color: "#ef5350" }]} toggle bandLegend={usedBands} marks={doses.map((x) => ({ t: x.t, color: DOSE_COLOR[x.kind], label: DOSE_LABEL[x.kind] }))} pins={spPins(d)} bands={po2Bands} series={[
            { label: "Průměr pO₂", color: C[0], values: s.ppo2, unit: "bar", width: 2 }, { label: cellName(1), color: C[1], values: cells[0], unit: "bar", width: 1 },
            { label: cellName(2), color: C[2], values: cells[1], unit: "bar", width: 1 }, { label: cellName(3), color: C[3], values: cells[2], unit: "bar", width: 1 }, { label: "Setpoint", color: C[4], values: s.sp, unit: "bar", dash: "4 3", width: 1 },
          ]} extra={depthExtra} />
        ) : (
          <LineChart t={s.t} under={cellSeg} toggle bandLegend={usedBands} bands={po2Bands} series={[
            { label: cellName(1), color: C[1], values: cells[0], unit: "mV", width: 1 }, { label: cellName(2), color: C[2], values: cells[1], unit: "mV", width: 1 }, { label: cellName(3), color: C[3], values: cells[2], unit: "mV", width: 1 },
          ]} extra={[{ label: "Průměr pO₂", values: s.ppo2, unit: "bar" }, ...depthExtra]} />
        )}
        <ChartEvents warns={warns} keys={["po2"]} focus={focus} />
        <Desc k="po2"><p className="note">
          {cellMode === "cal" ? <>Čidla přepočtená společnou kalibrací odvozenou z průměrného pO₂ tohoto ponoru (rozdíl = jiná citlivost čidla): {cal.map((c, k) => `č. ${k + 1} ${c ? (c * 1000).toFixed(1) + " mbar/mV" : "–"}`).join(", ")}. </> : "Surové hodnoty čidel v mV. "}
          {dz.length > 0 && <>Světle modře úseky, kdy pO₂ nad {fmtSp(th.po2HiWarn ?? 1.4)} bar dává sám diluent v dané hloubce (není to chyba, nevaruje se; klepnutím v legendě skryješ). </>}
          Čárky dole = nárůsty O₂ podle druhu: <span style={{ color: DOSE_COLOR.sol }}>■ solenoid (pravděpodobně) {doses.filter((x) => x.kind === "sol").length}×</span>, <span style={{ color: DOSE_COLOR.man }}>■ ručně O₂ {doses.filter((x) => x.kind === "man").length}×</span>, <span style={{ color: DOSE_COLOR.amb }}>■ ručně O₂, nebo diluent {doses.filter((x) => x.kind === "amb").length}×</span>, <span style={{ color: DOSE_COLOR.dil }}>■ diluent {doses.filter((x) => x.kind === "dil").length}×</span>. Solenoid dávkuje jen pod setpointem – nárůst nad ním je ruční. Pásma: červené = alarm vysokého pO₂ z počítače, oranžové = alarm nízkého pO₂, žluté / sytě červené = vlastní detekce vysokého pO₂, tyrkysové = čidla se rozcházejí o víc než 0,3 bar.
        </p></Desc>
      </Card></div>
      </> : <div data-chart="po2" data-qc="po2"><SupplyPo2Card d={d} focusT={fT("po2")} warns={warns} focus={focus} /></div>}
      <div data-chart="co2" data-qc="co2"><Co2Card d={d} focusT={fT("co2") ?? fT("effort")} warns={warns} focus={focus} /></div>
      {deco && <>
      <div data-qc="deco"><Card title="Dekomprese">
        <LineChart t={s.t} invertLeft axisUnits={{ l: "min ↓", r: "min" }} series={[
          // NDL doplňkově na pravé ose omezené na 30 min (vyšší hodnoty u horního okraje), aby deko údaje měly celé měřítko
          { label: "NDL", color: C[0], values: s.stopt.map((v, i) => (s.stop[i] > 0 || s.t[i] > d.h.diveTimeS ? null : Math.min(30, v))), unit: "min", right: true, noTip: true },
          { label: "Čas na zastávce", color: C[2], values: s.stopt.map((v, i) => (s.stop[i] > 0 && s.t[i] <= d.h.diveTimeS ? v : null)), unit: "min" },
          { label: "TTS", color: C[1], values: s.tts, unit: "min", width: 2 }, { label: "@+5", color: C[3], values: s.at5, unit: "min", dash: "4 3" },
          { label: "", color: "transparent", values: s.t.map((_, i) => (i === 0 ? 10 : null)), noTip: true }, // měřítko aspoň 0–10 min (krátké TTS nevypadá dramaticky)
        ]} extra={[{ label: "NDL", values: s.stopt.map((v, i) => (s.stop[i] > 0 || s.t[i] > d.h.diveTimeS ? "–" : v >= 99 ? "> 99 min" : `${v} min`)) }, { label: "Zastávka", values: s.stop.map((v) => (v > 0 ? `${uD(v, String)}` : "–")) }]} />
        <Desc k="deco"><p className="note"><b>Deko údaje rostou dolů</b> (levá osa, 0 nahoře), NDL nahoru – dokud máš rezervu, je NDL nahoře a deko čáry leží u horního okraje; když NDL dojde k nule, deko čáry začnou klesat. <b>NDL</b> (tenká čára, pravá osa omezená na 30 min – vyšší hodnoty jsou u horního okraje, přesná hodnota v pruhu pod grafem) – kolik minut můžeš zůstat v aktuální hloubce bez povinné zastávky. <b>Čas na zastávce</b> – zbývající čas na aktuální deko zastávce (hloubka zastávky v popisku posuvníku). <b>TTS</b> – celkový čas výstupu na hladinu včetně zastávek, kdybys začal stoupat hned. <b>@+5</b> – jaké by bylo TTS, kdybys v aktuální hloubce zůstal ještě 5 min (rozdíl proti TTS = jak rychle deko roste).</p></Desc>
      </Card></div>
      <div data-qc="tissue"><Card title="Tkáně a kyslík">
        <LineChart t={s.t} bands={gfLoad.map((r) => ({ ...r, color: "#90a4ae" }))} bandLegend={gfLoad.length ? [{ color: "#90a4ae", label: "nasycování (počítač ukazuje --)" }] : []} series={[
          { label: "GF99", color: C[5], values: s.gf99, unit: "%", width: 2, nullText: "--" }, { label: `GF High ${d.h.gfHi}`, color: "#b0bec5", values: s.t.map(() => d.h.gfHi), unit: "%", dash: "4 3", width: 1, noTip: true },
          { label: "CNS", color: C[4], values: s.cns, unit: "%" },
        ]} />
        <Desc k="tissue"><p className="note"><b>GF99</b> – jak blízko jsou tkáně povolenému přesycení (0 % = bez přesycení, 100 % = hranice modelu Bühlmann); při výstupu roste, na zastávkách klesá. Čárkovaně tvůj GF High – výš by se jít nemělo. Šedě úseky, kdy se tkáně teprve nasycují (sestup, dno, opětovné zanoření) – přesycení není, počítač ukazuje „--“. Skok na konci je <b>Surface GF</b> po vynoření – během povrchového intervalu pak klesá. <b>CNS</b> – kumulativní kyslíková zátěž centrální nervové soustavy, limit 100 %.</p></Desc>
      </Card></div>
      </>}
      {hasPress && <>
      <div data-chart="press" data-qc="press"><Card title="Tlak v láhvích">
        <LineChart t={s.t} focusT={fT("press")} series={[{ label: "Diluent", color: GAS_COLOR[gasLabel(gasSegments(d).map((g) => g.mix).find((m) => m !== "100/0") || "21/0").cls], values: pressGaps(s.dil), unit: "bar", q: "pressure" }, { label: "O₂", color: GAS_COLOR.o2, values: pressGaps(s.o2p), unit: "bar", q: "pressure" }]} extra={depthExtra} />
        <ChartEvents warns={warns} keys={["press"]} focus={focus} />
        <Desc k="press"><p className="note">{`Hodnota kolem ${numQ("pressure", 8, String)}–${uP(11, String)} u O₂ odpovídá mezitlaku prvního stupně, ne tlaku v láhvi.`}</p></Desc>
      </Card></div>
      </>}
      {boC && <div data-chart="bailout" data-qc="bailout"><BailoutCard d={d} bo={boC} extra={depthExtra} focusT={fT("bailout")} /></div>}
      <div data-chart="temp" data-qc="temp"><Card title="Teplota a baterie">
        <TempBatChart d={d} focusT={fT("temp")} extra={depthExtra} />
        <ChartEvents warns={warns} keys={["temp"]} focus={focus} />
      </Card></div>
      <div data-qc="speed"><Card title="Rychlost">
        <LineChart t={s.t} zero series={[{ label: "Rychlost", color: C[0], values: vrate, unit: "m/min" }]} extra={depthExtra} />
        <Desc k="speed"><p className="note">Vertikální rychlost v m/min, průměr za 30 s. <b>Nad nulou výstup, pod nulou klesání</b> – čím dál od nuly, tím rychleji; zuby jsou střídání zrychlení a zpomalení. Max. výstup a klesání ve V kostce jsou z jednotlivých 5s vzorků, proto bývají vyšší než v grafu.</p></Desc>
      </Card></div>
      {deco && <>
      {d.tissues.length > 0 && <div data-qc="sat"><TissueCard d={d} hasHe={hasHe} /></div>}
      </>}
    </ChartDefs.Provider>
    </ZoomCtx.Provider>
  );
}

function ValuesTab({ d }: { d: Dive }) {
  const h = d.h, sm = summarize(d);
  const cal = cellCalibration(d);
  return (
    <Card title="Všechny hodnoty z hlavičky a patičky">
      <p className="note">J = jisté, P = pravděpodobné, H = hypotéza.</p>
      <KV rows={[
        ["Začátek", fmtDateTime(h.start), "J"], ["Konec", fmtDateTime(h.end), "J"], ["Režim", h.mode, "J"],
        ["Povrchový interval", h.siMin == null ? ">45 dní" : `${Math.floor(h.siMin / 60)} h ${h.siMin % 60} min`, "J"],
        ["GF", `${h.gfLo}/${h.gfHi}`, "J"], ["CNS začátek / konec", `${h.cnsStart} / ${h.cnsEnd} %`, "J"],
        ["Max. strop / TTS", `${uD(sm.ceilMax, String)} / ${sm.ttsMax} min`, "J"],
        ["Deko na zastávkách / v deko režimu", `${sm.decoMin} / ${sm.decoModeMin} min`, "J"], ["GF99 na konci", sm.gf99End ?? "–", "J"],
        ["Max. klesání / výstup", `${numQ("vrate", sm.descMax, String)} / ${uR(sm.ascMax, String)}`, "J"],
        ["Setpointy", `${h.spLo} / ${h.spHi} bar`, "P"], ["OC plyny", h.ocGases.join(", ") || "–", "J"], ["Diluenty", h.ccGases.join(", ") || "–", "P"],
        ["pO₂ min / max", `${sm.ppo2Min} / ${sm.ppo2Max} bar`, "J"],
        ["Citlivost čidel (odvozená)", cal.map((c) => (c ? (c * 1000).toFixed(1) : "–")).join(" / ") + " mbar/mV", "P"],
        ["Max. ppCO₂", sm.co2Max != null ? `${sm.co2Max} mbar` : "–", "P"],
        ["Teplota min / max", `${numQ("temp", sm.tempMin, String)} / ${uT(sm.tempMax, String)}`, "J"],
        ["Atmosférický tlak", `${h.surfP} → ${h.surfPEnd} mbar`, "J"], ["Salinita", `${h.salinity} kg/m³`, "J"],
        ...(h.bat ? [["Baterie", h.bat.type, "P"], ["Napětí začátek / min / konec", `${h.bat.vStart.toFixed(2)} / ${sm.batVMin.toFixed(2)} / ${h.bat.vEnd.toFixed(2)} V`, "P"],
          ["Baterie %", `${h.bat.pctStart} → ${h.bat.pctEnd} %`, "P"], ["Prahy varování / kritický", `${h.bat.warn} / ${h.bat.crit} V`, "H"]] as Row[] : []),
        ...(h.scrub ? [["Scrubber celkem", hm(h.scrub.totalMin), "P"], ["Scrubber zbývá na začátku / na konci", `${hm(h.scrub.leftStartMin)} / ${hm(h.scrub.leftEndMin)}`, "P"]] as Row[] : []),
        ["Diluent začátek / konec", `${numQ("pressure", sm.dilStart, (n) => num(n, 0))} / ${uP(sm.dilEnd, (n) => num(n, 0))}`, "J"], ["O₂ začátek / konec", `${numQ("pressure", sm.o2Start, (n) => num(n, 0))} / ${uP(sm.o2End, (n) => num(n, 0))}`, "J"],
        ...(h.sw ? [["Doba zapnutí počítače", `${h.sw.onTimeH} h`, "P"], ["Verze logu", h.sw.logVersion, "P"]] as Row[] : []), ["Vzorkování", `${h.rateS} s`, "J"],
        ["Sériové číslo", h.serial.toString(16).toUpperCase(), "J"], ["Vzorků / snímků tkání", `${d.s.t.length} / ${d.tissues.length}`],
      ]} />
    </Card>
  );
}

/** Varování zobrazená na počítači a jak byla potvrzena. */
function CompWarnCard({ d }: { d: Dive }) {
  const ws = computerWarnings(d);
  const mmss = tpt;
  const valve = [...pressureAnalysis(d.s.t, d.s.o2p, d.h.diveTimeS).valve.map((v) => ({ ...v, g: "O₂" })), ...pressureAnalysis(d.s.t, d.s.dil, d.h.diveTimeS).valve.map((v) => ({ ...v, g: "diluent" }))].sort((a, b) => a.t - b.t);
  return (
    <Card title="Varování na počítači">
      {ws.length ? (
        <table className="kv"><thead><tr><th>Varování</th><th>Zobrazeno</th><th>Konec</th></tr></thead>
          <tbody>{ws.map((w, i) => <tr key={i}><td>{w.label}{w.c !== "✓" ? ` (${w.c})` : ""}</td><td>{mmss(w.start)}</td>
            <td>{w.how === "open" ? <span className="muted">nepotvrzeno</span> : `${w.how === "ack" ? "potvrzeno" : "zmizelo"} ${mmss(w.end!)} (${dur(w.end! - w.start)})`}</td></tr>)}</tbody>
        </table>
      ) : <p className="muted">Počítač v tomto ponoru nezapsal žádné varování.</p>}
      {valve.length > 0 && <div className="valve-list">{valve.map((v, i) => <div key={i} className="small">{v.fromStart ? `On-board ${v.g} zavřena už od začátku – externí ${v.g} (pokles ${numQ("pressure", v.from, String)} → ${uP(v.to, String)} je tlak v hadicích, ne spotřeba)` : <>On-board {v.g} {v.kind === "close" ? "zavřena (přechod na externí)" : "otevřena"} v {mmss(v.t)} ({numQ("pressure", v.from, String)} → {uP(v.to, String)})</>}</div>)}</div>}
      <p className="note">Z událostí 0 (zobrazeno), 1 a 2 (potvrzeno / zmizelo). „Potvrzeno“ = pravé tlačítko na hlavní obrazovce. (P) pravděpodobný význam, (?) hypotéza.</p>
    </Card>
  );
}

/** Časová osa obsluhy počítače (CC ↔ OC, výběr plynu, setpoint). */
function OpsCard({ d }: { d: Dive }) {
  const ops = operationTimeline(d);
  if (!ops.length) return null;
  const CLS: Record<string, string> = { oc: "c-warn", cc: "c-ok", gas: "", sp: "" };
  return (
    <Card title="Obsluha počítače">
      <table className="kv"><thead><tr><th>Čas</th><th>Hloubka</th><th>Krok</th></tr></thead>
        <tbody>{ops.map((o, i) => <tr key={i}><td>{tpt(o.t)}</td><td>{uD(o.depth, num)}</td><td className={CLS[o.kind]}>{o.text}{o.manual ? "" : <span className="muted"> (ze vzorků)</span>}</td></tr>)}</tbody>
      </table>
      <p className="note">Z tlačítek (záznam 0x51) a změn ve vzorcích: přepnutí na OC (bailout) a zpět, výběr plynu, setpoint.</p>
    </Card>
  );
}

/** Upozornění ponoru a dotazy pod jedním rozbalovacím řádkem (detail ponoru začíná daty ponoru). */
function WarnFold({ meta, n, level, hidden, children }: { meta: Meta; n: number; level: "bad" | "warn" | "ok"; hidden: boolean; children: React.ReactNode }) {
  const st = useStore();
  const ask = !st.guest && !st.temp && !!meta.sum.oc?.length && !meta.sum.ocAns;
  const pscr = !st.guest && !isCC(meta.h) && rigInfo(meta.h.serial, meta.id, meta.h).rig === "pSCR";
  if (!n && !ask && !pscr && !hidden && !meta.sum.ocAns) return null;
  const lv = ask && level === "ok" ? "warn" : level;
  return (
    <details className={"warn-fold " + lv}>
      <summary><span className="wf-t">⚠ Upozornění</span>{n > 0 && <span className={"wf-n c-" + lv}>{n}</span>}{ask && <span className="wf-q">čeká na odpověď</span>}<span className="wf-arr">▾</span></summary>
      <div className="wf-b">{children}</div>
    </details>
  );
}

/** Dotaz po ponoru: přepnutí na OC (bailout) byl omyl, nebo skutečný bailout? */
export function OcPrompt({ meta, link }: { meta: Meta; link?: boolean }) {
  const st = useStore();
  const segs = meta.sum.oc || [];
  if (!segs.length || st.guest || st.temp) return null;
  const txt = segs.map((g) => ocSegText(g, tpt)).join("; ");
  if (meta.sum.ocAns) return link ? null : (
    <p className="muted small">{meta.sum.ocAns === "mistake" ? "Přepnutí na OC označeno jako omyl." : "Přepnutí na OC označeno jako skutečný bailout."} <a onClick={() => answerOc(meta.id, null)}>Změnit odpověď</a></p>
  );
  return (
    <div className="alert warn">
      <b>Přepnuto na OC (bailout)</b>
      <div>{`Počítač byl v režimu OC: ${txt}.`}</div>
      <div>Byl to omyl (dýchal jsi dál ze smyčky), nebo skutečný bailout?</div>
      <div className="row two">
        <button className="btn" onClick={async () => { await answerOc(meta.id, "mistake"); toast("Zapsáno: omylem přepnuto na OC"); }}>Omylem</button>
        <button className="btn" onClick={async () => { await answerOc(meta.id, "real"); toast("Zapsáno: skutečný bailout"); }}>Skutečný</button>
        {link && <button className="btn" onClick={() => go({ t: "dive", id: meta.id })}>Ponor ›</button>}
      </div>
    </div>
  );
}

function EventsTab({ d }: { d: Dive }) {
  const st = useStore(), th = st.lb.settings.th;
  const prevH = st.metas.filter((m) => m.h.serial === d.h.serial && m.h.start < d.h.start).pop()?.h;
  const bsw = batSwapInfo(prevH, d.h);
  const infos = groupAlerts([...(bsw ? [bsw] : []), ...diveWarnings(d, summarize(d), th).filter((a) => a.level === "info")]);
  return (
    <>
    {infos.length > 0 && <Card title="Informace">{infos.map((a, i) => <AlertBox key={i} a={a} fold onShow={showInChart} />)}</Card>}
    {isCC(d.h) && <OpsCard d={d} />}
    {isCC(d.h) && <>
    <Card title="Setpoint">
      {(() => { const sp = setpointChanges(d); return sp.length ? (
        <table className="kv"><thead><tr><th>Čas</th><th>Hloubka</th><th>Setpoint</th><th>Obsluha</th></tr></thead>
          <tbody>{sp.map((c, i) => <tr key={i}><td>{tpt(c.t)}</td><td>{uD(c.depth, num)}</td><td>{fmtSp(c.from)} → {fmtSp(c.to)}{c.to < 0.3 && c.depth <= 6 ? " (před výstupem)" : ""}</td><td>{c.manual ? "ručně (menu Petrelu)" : "bez potvrzené obsluhy"}</td></tr>)}</tbody>
        </table>) : <p className="muted">Setpoint se během ponoru neměnil.</p>; })()}
      <p className="note">Ruční přepnutí = levé tlačítko (menu) a pravé (potvrzení první položky) 0–25 s před změnou ve vzorcích. Ruční dávky O₂ před přepnutím na vysoký setpoint: {o2Doses(d).filter((x) => x.preSw && x.kind === "man").length}×.</p>
    </Card>
    </>}
    <Card title="Ovládání počítače">
      {d.buttons.length ? <>
        <p>{d.buttons.length} stisků · menu otevřeno {d.buttons.filter((b) => b.from === 0xb3 && b.to === 0x06).length}× · mimo hlavní obrazovku {Math.round(summarize(d).offMainS / 60)} min</p>
        <table className="kv"><thead><tr><th>Čas</th><th>Tlačítko</th><th>Obrazovka</th></tr></thead>
          <tbody>{d.buttons.map((b, i) => <tr key={i}><td>{b.clock}<br /><small className="muted">{b.t < 0 ? "před ponorem" : tpt(b.t)}</small></td><td>{BTN_NAMES[b.btn] ?? `tlačítko ${b.btn}`}</td><td>{scrName(b.from)} → {scrName(b.to)}</td></tr>)}</tbody>
        </table>
      </> : <p className="muted">Bez záznamu o ovládání.</p>}
      <p className="note">Ze záznamů 0x51. Čas = minuta:sekunda na hodinách počítače. Petrel je zapisuje v dávkách, pořadí se řadí podle času.</p>
    </Card>
    <Card title="Alarmy z počítače">
      {d.alarms.length ? (
        <table className="kv"><thead><tr><th>Alarm</th><th>Od</th><th>Do</th><th>Délka</th></tr></thead>
          <tbody>{d.alarms.map((a, i) => <tr key={i}><td>{a.label}</td><td>{tpt(a.start)}</td><td>{tpt(a.end)}</td><td>{dur(a.end - a.start)}</td></tr>)}</tbody>
        </table>
      ) : <p className="muted">Počítač v tomto ponoru nehlásil alarm CO₂ ani pO₂.</p>}
      <p className="note">Z událostí 9 (spuštění) a 10 (ukončení). V grafech CO₂ a pO₂ jsou alarmy vyznačené podbarvením.</p>
    </Card>
    <CompWarnCard d={d} />
    <Card title="Události v záznamu">
      <p className="note">Bez CO₂ (to je v grafu) a bez stisků tlačítek (výše). Značka (P) = pravděpodobný význam, (?) = hypotéza.</p>
      <table className="kv"><thead><tr><th>Čas</th><th>Typ</th><th>Význam / data</th></tr></thead>
        <tbody>{d.events.map((e, i) => <tr key={i}><td>{tpt(e.t)}</td><td>{e.kind}</td><td>{e.label}<br /><code>{e.payload}</code></td></tr>)}</tbody>
      </table>
    </Card>
    </>
  );
}
