import { editing, flushInput, isBusy, onIdle } from "./app/busy";
import { HelpScreen } from "./ui/Help";
import { IS_DEV } from "./app/db";
import { DialogHost } from "./ui/Dialog";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { startI18n, tr } from "./app/i18n";
import { doBackup, hitOnce } from "./app/backup";
import { gearOnboardSync, init, initFailed, locate, peekPop, scheduleSync, syncNow, takeShared, toast } from "./app/store";

import { Avatar, back, go, onBeforePop, tab, useBackLayer, useScreen, useStore, type Screen } from "./ui/common";
import { OverviewScreen } from "./ui/Overview";
import { DiveScreen, DivesScreen } from "./ui/Dives";
import { BuddiesScreen, BuddyScreen, SiteScreen, SitesScreen } from "./ui/Sites";
import { AboutScreen, SettingsScreen } from "./ui/Settings";
import { DraftScreen } from "./ui/Draft";
import { CellsScreen } from "./ui/Cells";
import { BatteriesScreen } from "./ui/Batteries";
import { ProfileScreen } from "./ui/Profile";
import { PhotoEditHost } from "./ui/PhotoEdit";
import { firstName } from "./app/model";
import { buddyPhoto, guestBuddy, ownLb } from "./app/store";
import { closeGuest, closeTempOwn, openTempOwn, createDraft, localNow, moveDraft, guestIndexLoad, logName, myDisplayName, openGuest, ownerName, type GuestLog } from "./app/store";
import { WarningsScreen, useWarnings } from "./ui/Warnings";
import { Co2Screen } from "./ui/Cells";
import { ScrubScreen } from "./ui/Scrub";
import { GearScreen } from "./ui/Gear";
import { CompareHub, CompareScreen } from "./ui/Compare";
import { OwnerPicker } from "./ui/Owner";
import { APP_VERSION } from "./app/version";
import "./ui/app.css";

/** Pád obrazovky nesmí nechat prázdnou zaseknutou stránku. */
class Guard extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    const e = this.state.err;
    if (!e) return this.props.children;
    return (
      <div className="screen"><div className="alert bad"><b>Něco se pokazilo</b><div className="small">{e.message}</div></div>
        <div className="row"><button className="btn" onClick={() => { this.setState({ err: null }); back(); }}>Zpět</button><button className="btn" onClick={() => location.reload()}>Znovu načíst</button></div>
      </div>
    );
  }
}

const TABS: [Screen, string, string][] = [
  [{ t: "home" }, "Přehled", "◉"], [{ t: "dives" }, "Ponory", "≋"], [{ t: "buddies" }, "B&L", "☺"],
  [{ t: "gear" }, "Výstroj", "◍"], [{ t: "settings" }, "Nastavení", "⚙"],
];

/** Titulek Přehledu: jméno aktivního logu ›, klepnutím výběr mezi mým logem a uloženými cizími (jen čtení). */
function LogSwitch({ label }: { label: string }) {
  const st = useStore();
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => setOpen(false));
  const [list, setList] = useState<{ log: GuestLog; n: number }[]>([]);
  useEffect(() => { if (open) guestIndexLoad().then((ix) => setList(ix.map((g) => ({ log: g.log, n: g.metas.length })))); }, [open, st.guestRev]);
  const myName = myDisplayName() || "Můj log";
  const cur = st.guest ? (firstName(logName(st.guest)) || logName(st.guest)) : st.temp ? `${logName(st.temp)} (jako můj)` : myName;
  const gb = st.guest ? guestBuddy(st.guest) : null;
  const isCur = (l: GuestLog) => !!st.guest && (st.guest.id === l.id || (l.logs || [l]).some((x) => x.id === st.guest!.id));
  return (
    <div className="logsw">
      <h1 className="logsw-t" onClick={() => setOpen(!open)} title={label}><Avatar src={st.guest ? buddyPhoto(gb) : ownLb().profile?.photo} name={cur} /><span className="logsw-n">{cur}</span> <span className="logsw-a">{open ? "⌄" : "›"}</span></h1>
      {open && <>
        <div className="logsw-bg" onClick={() => setOpen(false)} />
        <div className="logsw-m">
          <button className={!st.guest && !st.temp ? "on" : ""} onClick={() => { setOpen(false); if (st.guest) closeGuest(); if (st.temp) closeTempOwn(); }}>{!st.guest && !st.temp ? "✓ " : ""}{myName}{myDisplayName() ? <small>můj log</small> : null}</button>
          {list.map((g) => <button key={g.log.id} className={isCur(g.log) ? "on" : ""} onClick={async () => { setOpen(false); if (!isCur(g.log)) await openGuest(g.log); }}>{isCur(g.log) ? "✓ " : ""}{logName(g.log)} <small>{g.n} ponorů · jen čtení</small></button>)}
          {IS_DEV && list.length > 0 && <small className="muted logsw-e">Dev – otevřít jako můj (změny jen do restartu):</small>}
          {IS_DEV && list.map((g) => <button key={"t" + g.log.id} className={st.temp?.id === g.log.id ? "on" : ""} onClick={async () => { setOpen(false); await openTempOwn(g.log); }}>{st.temp?.id === g.log.id ? "✓ " : ""}{logName(g.log)}<small>jako můj · dočasně</small></button>)}
          {!list.length && <small className="muted logsw-e">Žádné uložené cizí logy (DB → Logy ostatních).</small>}
        </div>
      </>}
    </div>
  );
}

function title(s: Screen, st: ReturnType<typeof useStore>): string {
  return screenName(s, st);
}
function screenName(s: Screen, st: ReturnType<typeof useStore>): string {
  switch (s.t) {
    case "home": return "Přehled";
    case "dives": return "Ponory";
    case "dive": { const n = st.metas.findIndex((m) => m.id === s.id) + 1; return n ? `Ponor ${n}` : "Ponor"; }
    case "sites": return "B&L";
    case "site": return st.lb.sites[s.id]?.name || "Lokalita";
    case "buddies": return "B&L";
    case "buddy": return st.lb.buddies[s.id]?.name || "Buddy";
    case "settings": return "Nastavení";
    case "about": return "Co je nového";
    case "draft": return "Nový ponor";
    case "cells": return "O₂ čidla";
    case "bats": return "Baterie";
    case "warn": return "Varování";
    case "help": return "Nápověda";
    case "co2": return "Čidlo CO₂";
    case "scrub": return "Scrubber";
    case "cmp": return "Porovnání";
    case "hub": return "B&L";
    case "profile": return "B&L";
    case "gear": return "Výstroj";
  }
}

function Body({ s }: { s: Screen }) {
  switch (s.t) {
    case "home": return <OverviewScreen />;
    case "dives": return <DivesScreen site={s.site} buddy={s.buddy} />;
    case "dive": return <DiveScreen id={s.id} />;
    case "sites": return <SitesScreen />;
    case "site": return <SiteScreen id={s.id} fix={s.fix} />;
    case "buddies": return <BuddiesScreen />;
    case "buddy": return <BuddyScreen id={s.id} />;
    case "settings": return <SettingsScreen focus={s.focus} />;
    case "about": return <AboutScreen />;
    case "draft": return <DraftScreen id={s.id} />;
    case "cells": return <CellsScreen pos={s.pos} install={s.install} />;
    case "bats": return <BatteriesScreen pos={s.pos} />;
    case "warn": return <WarningsScreen />;
    case "help": return <HelpScreen />;
    case "co2": return <Co2Screen />;
    case "scrub": return <ScrubScreen focus={s.focus} />;
    case "cmp": return <CompareScreen id={s.id} other={s.other} />;
    case "hub": return <CompareHub sub={s.sub} who={s.who} />;
    case "profile": return <ProfileScreen />;
    case "gear": return <GearScreen sub={s.sub} id={s.id} />;
  }
}

const isTab = (s: Screen) => s.t !== "warn" && (s.t === "sites" || s.t === "hub" || s.t === "profile" || TABS.some(([t]) => t.t === s.t && !("site" in s && s.site) && !("buddy" in s && s.buddy)));

// Zpět z ponoru parťáka (otevřeného z mého ponoru) zavře jeho log
onBeforePop((from, to) => peekPop(from as { t: string; id?: string }, to as { t: string; id?: string }));

function App() {
  const s = useScreen();
  const st = useStore();
  // DB a Nastavení vždy s mými daty – otevřený cizí log se při vstupu zavře
  useEffect(() => { if ((s.t === "settings" || s.t === "hub" || s.t === "profile" || s.t === "gear") && st.guest) closeGuest(); }, [s.t]);
  // Výstroj: tlak on-board lahví z posledního ponoru
  useEffect(() => { if (st.ready) gearOnboardSync(); }, [st.ready, st.metas.length, Object.keys(st.lb.tanks || {}).length]);
  useEffect(() => { if (st.ready) hitOnce(); }, [st.ready]);
  useEffect(() => {
    init().catch(initFailed).then(async () => {
      if (!new URLSearchParams(location.search).has("shared")) return;
      history.replaceState(null, "", location.pathname);
      let msg = "";
      const r = await takeShared().catch((e: Error) => { msg = e?.message || ""; return null; });
      if (!r) { toast(`Sdílený soubor se nepodařilo načíst${msg ? `: ${msg}` : ""}`); return; }
      if (r.profile !== undefined) { if (r.profile) go({ t: "buddy", id: r.profile }); return; }
      if (!r.log) { if (r.last) go({ t: "dive", id: r.last.id }); toast(r.own ? `Načten tvůj log: ${r.own} nových ponorů` : "Tvůj log je aktuální – žádné nové ponory"); return; }
      const who = logName(r.log);
      if (r.mine && r.last) { closeGuest(); go({ t: "cmp", id: r.mine.id, other: r.last.id }); toast(`Načten log: ${who} – porovnání s tvým ponorem`); }
      else if (r.last) { go({ t: "dive", id: r.last.id }); toast(`Načten log: ${who}. Porovnání nabídnu, až stáhneš svůj ponor.`); }
    });
  }, []);
  const [busy, setBusy] = useState(false);
  const [movedAt, setMovedAt] = useState<Record<string, number>>({});
  const w = useWarnings();
  const [anim, setAnim] = useState("");
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const st0 = touch.current; touch.current = null;
    if (!st0) return;
    const t = e.changedTouches[0], dx = t.clientX - st0.x, dy = t.clientY - st0.y;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    // Varování leží „před“ Přehledem: přejetí doprava na Přehledu je otevře, doleva na Varování vrátí zpět
    if (dx > 0 && s.t === "home") { setAnim("from-left"); go({ t: "warn" }); }
    else if (dx < 0 && s.t === "warn") { setAnim("from-right"); back(); }
  };
  // horní ＋: bez rozpracovaného ponoru založí nový; jinak 1. stisk aktualizuje polohu posledního rozpracovaného (📍), další ho otevře (E)
  const active = Object.values(st.lb.drafts).filter((d) => !d.diveId && localNow() - d.created <= 48 * 3600).sort((a, b) => b.created - a.created)[0];
  const moved = active && movedAt[active.id] && Date.now() - movedAt[active.id] < 30 * 60000;
  const newDive = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!active) { const id = await createDraft(); go({ t: "draft", id }); }
      else if (!moved) { const p = await locate(true); if (p) { await moveDraft(active.id, p, true); toast("Poloha a počasí rozpracovaného ponoru aktualizovány"); } else toast("Polohu se nepodařilo zjistit"); setMovedAt({ ...movedAt, [active.id]: Date.now() }); }
      else go({ t: "draft", id: active.id });
    } finally { setBusy(false); }
  };
  return (
    <div className="app">
      <DialogHost />
      <PhotoEditHost />
      <header className="top">
        {!isTab(s) ? <button className="back" onClick={back} aria-label="Zpět">‹</button> : <img className="logo" src="icons/icon-96.png" alt="reLog" />}
        {IS_DEV ? <span className="dev-badge" title="Dev verze – testovací, vlastní kopie dat, bez synchronizace">DEV</span> : <span className="dev-badge beta-badge" title="Testovací verze">BETA</span>}
        {s.t === "home" || s.t === "dives" && !s.site && !s.buddy || s.t === "sites" || s.t === "buddies" ? <LogSwitch label={screenName(s, st)} />
          : isTab(s) ? <h1 className="logsw-t me-t" onClick={() => s.t !== "profile" && tab({ t: "profile" })}><Avatar src={st.lb.profile?.photo} name={myDisplayName() || "Já"} /><span className="logsw-n">{myDisplayName() || "Můj profil"}</span></h1>
          : <h1>{title(s, st)}</h1>}
        <button className="warnbtn none helpbtn" onClick={() => (s.t === "help" ? back() : go({ t: "help" }))} aria-label="Nápověda">?</button>
        <button className={"warnbtn " + (w.worst || "none")} onClick={() => (s.t === "warn" ? back() : (setAnim("from-left"), go({ t: "warn" })))} aria-label="Varování">
          ⚠{w.count > 0 && <span>{w.count}</span>}
        </button>
        {!st.guest && <button className={"plus" + (busy ? " busy" : "")} onClick={newDive} aria-label={!active ? "Nový ponor" : moved ? "Upravit rozpracovaný ponor" : "Aktualizovat polohu rozpracovaného ponoru"}>
          ＋{active && <span className="plus-badge">{moved ? "E" : "📍"}</span>}
        </button>}
      </header>
      <MovedBar />
      {st.temp && !st.guest && (
        <div className="guestbar tempbar">
          <span>Log <b>{logName(st.temp)}</b> označený jako tvůj – jakékoli změny jsou jen dočasné, po restartu aplikace zmizí.</span>
          <button className="btn small" onClick={() => { closeTempOwn(); tab({ t: "home" }); }}>Zpět na můj log</button>
        </div>
      )}
      {st.guest && (
        <div className="guestbar">
          <span>Prohlížíš log: <b>{logName(st.guest)}</b> · {st.guest.count} ponorů</span>
          <button className="btn small" onClick={() => { closeGuest(); tab({ t: "home" }); }}>Zavřít</button>
        </div>
      )}
      {st.guest && !ownerName(st.guest) && st.guest.serial && <OwnerPicker log={st.guest} />}
      <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className={anim} key={s.t + ("id" in s ? s.id : "")} onAnimationEnd={() => setAnim("")}>
        {st.ready ? <Guard><Body s={s} /></Guard> : <p className="muted center">Načítám…</p>}
      </main>
      <nav className="tabs-bottom">
        {TABS.map(([t, l, ic]) => (
          <button key={l} className={s.t === t.t || (t.t === "dives" && s.t === "dive") || (t.t === "buddies" && ["buddy", "sites", "site", "hub", "cmp", "profile"].includes(s.t)) ? "on" : ""} onClick={() => tab(t)}>
            <span>{ic}</span>{l}
          </button>
        ))}
      </nav>
      {st.toast && <div className="toast">{st.toast}{st.toastAct && <button className="toast-act" onClick={() => { const a = st.toastAct!; toast(""); a.run(); }}>{st.toastAct.label}</button>}</div>}
      <span hidden>{APP_VERSION}</span>
    </div>
  );
}

// žádné pole v aplikaci nemá nabízet automatické vyplnění (platební karty, adresy)
const noAutofill = (root: ParentNode) => root.querySelectorAll?.("input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range]):not([data-af]), textarea:not([data-af])").forEach((el) => {
  el.setAttribute("autocomplete", (el as HTMLInputElement).type === "password" ? "new-password" : "off");
  el.setAttribute("data-af", "1");
  el.setAttribute("data-form-type", "other"); el.setAttribute("data-lpignore", "true");
});
new MutationObserver(() => noAutofill(document)).observe(document.body, { childList: true, subtree: true });
startI18n();
createRoot(document.getElementById("root")!).render(<App />);

// automatická aktualizace: nový service worker převezme stránku a ta se znovu načte
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // nová verze: znovu načíst, jen když neběží stahování / import / obnova / synchronizace a nikdo nepíše; jinak lišta (A141)
  const reload = () => { if (reloaded) return; reloaded = true; location.reload(); };
  const tryReload = () => { if (!isBusy() && !editing()) reload(); else showUpdateBar(reload); };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!hadController || reloaded) return; updatePending = tryReload; tryReload(); });
  onIdle(() => { if (updatePending && !editing() && document.visibilityState === "hidden") updatePending(); });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
}
let updatePending: (() => void) | null = null;
/** Lišta „Nová verze – načíst“ (když se aplikace nemohla znovu načíst sama). */
function showUpdateBar(reload: () => void) {
  if (document.getElementById("upd-bar")) return;
  const b = document.createElement("div");
  b.id = "upd-bar"; b.className = "upd-bar";
  const t = document.createElement("span"); t.textContent = tr("Je připravená nová verze reLogu.");
  const btn = document.createElement("button"); btn.className = "btn"; btn.textContent = tr("Načíst");
  btn.onclick = () => { flushInput(); setTimeout(reload, 50); };
  b.append(t, btn); document.body.appendChild(b);
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { flushInput(); if (updatePending && !isBusy()) setTimeout(() => updatePending?.(), 300); return; }
  if (document.visibilityState !== "visible") return;
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
  locate();
  syncNow();
});
window.addEventListener("online", () => scheduleSync());

/** Stará adresa (GitHub Pages) po přesunu na vlastní doménu: oznámení se zálohou a odkazem na novou adresu. */
function MovedBar() {
  const to = (window as unknown as { MYX_MOVED?: string }).MYX_MOVED;
  if (!to || !/github\.io$/.test(location.hostname)) return null;
  const save = async () => { try { if (await doBackup("save")) toast("Záloha vytvořena"); } catch (e) { toast((e as Error).message); } };
  return (
    <div className="guestbar movedbar">
      <span><b>reLog se přestěhoval</b> {`na ${to.replace(/^https?:\/\//, "").replace(/\/$/, "")}.`} Data v telefonu jsou vázaná na adresu: stáhni zálohu, otevři novou adresu a obnov ji v Nastavení → Data → Obnovit ze zálohy. Tato adresa brzy přestane fungovat.</span>
      <div className="row two"><button className="btn small" onClick={save}>Stáhnout zálohu</button><a className="btn small primary" href={to}>Nová adresa ›</a></div>
    </div>
  );
}
