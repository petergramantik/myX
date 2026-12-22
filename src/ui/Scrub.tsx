// Obrazovka Scrubber: aktuální náplň, ruční výměna, historie náplní se seznamem ponorů, souhrn, souvislost CO₂ s náplní a prahy upozornění.
import { useState } from "react";
import { ask, askText, choose } from "../app/dialog";
import { addManualFill, manualFills, moveManualFill, removeManualFill, scrubDiveOfMeta, scrubMetas, setSorbFillKg, sorbEvent, sorbInfo } from "../app/scrub";
import { compName, computerCfg, localNow, rigInfo, saveSettings, setComputerRig, toast } from "../app/store";
import { COLD_C, DEEP_M } from "../core/analysis";
import { RQ, co2VsBatch, fillTimeOnDay, misplacedFills, scrubPctLevel, scrubBatches, scrubLoad, scrubState, scrubStats, type Batch, type ScrubDive, type ScrubLoad } from "../core/scrubber";
import { ccrModel } from "../app/model";
import { diveO2Load, personalO2Rate } from "./Dives";
import { Card, KV, fmtDate, go, hm, num, useFocusSetting, useStore } from "./common";
import { inQ, parseQ, uD, uM, uT, unitOf } from "../core/units";

const DAY = 86400;

/** N7: zátěž náplně podle spotřeby O₂ (odhad) vedle časovače. Kapacita z testu výdrže výrobce (EN 14143), jinak z výdrže časovače. */
export function scrubLoadOf(st: ReturnType<typeof useStore>, b: Batch | null | undefined, serial: number | null): (ScrubLoad & { basis: string; capped: number }) | null {
  if (!b || !b.dives.length) return null;
  // kapacita z výdrže nastavené na časovači (vědomá volba uživatele); test výrobce jen pro informaci
  const spec = ccrModel(computerCfg(serial ?? 0)?.ccr).scrub;
  const enMin = b.ratedMin;
  const cylO2 = st.lb.settings.cyl?.o2 ?? 3, rate = personalO2Rate(st.metas, st.lb.notes, cylO2);
  const byId = new Map(st.metas.map((m) => [m.id, m]));
  const ld = b.dives.map((d) => byId.get(d.id)).filter((m): m is NonNullable<typeof m> => !!m).map((m) => diveO2Load(m, st.lb.notes[m.id], cylO2, rate));
  const r = scrubLoad(ld, enMin);
  return r && { ...r, capped: ld.filter((x) => x.capped).length, basis: `výdrž časovače ${hm(enMin)}${spec ? ` (výrobce: test EN 14143 ${spec.enMin} min, ${spec.src})` : ""}` };
}
/** Druhý pruh: zbývá podle zátěže (šrafovaný). */
export const LoadBar = ({ l }: { l: ScrubLoad }) => <div className="sc-bar load" title="podle zátěže (odhad)"><i style={{ width: `${Math.max(0, Math.min(100, l.leftPct))}%` }} /></div>;
/** Části textu oddělené tečkou – každá jako samostatný text (kvůli překladu). */
const Dots = ({ parts }: { parts: (string | false | null | undefined)[] }) => <>{parts.filter(Boolean).map((p, i) => <span key={i}>{i ? " · " : ""}<span>{p}</span></span>)}</>;
/** Datum „d. m. rrrr“ → místní čas jako UTC s (poledne není potřeba – výměna se počítá ode dne). */
function parseDate(v: string): number | null {
  const m = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(v.trim());
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / 1000 : null;
}
const today = () => { const n = localNow(); return n - (n % DAY); };
const hhmm = (t: number) => { const d = new Date(t * 1000); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };

/** Dialog výměny: dnes nebo jiné datum, pak potvrzení. Vrací čas výměny nebo null.
 *  Ponory toho dne, které podle časovače ještě běžely na staré náplni, zůstanou před výměnou (A146). */
async function pickFillDate(petrel: boolean, dives: ScrubDive[]): Promise<number | null> {
  const c = await choose("Výměna vápna – kdy jsi náplň vyměnil?", [{ key: "today", label: "Dnes", primary: true }, { key: "other", label: "Jiné datum…" }]);
  if (!c) return null;
  let t = today();
  if (c === "other") {
    const v = await askText("Datum výměny (d. m. rrrr)", fmtDate(t));
    if (v == null) return null;
    const p = parseDate(v);
    if (p == null || p > localNow()) { await ask("Neplatné datum – zadej ho jako d. m. rrrr (nejpozději dnes).", { ok: "OK", cancel: "Zavřít" }); return null; }
    t = p;
  }
  const r = fillTimeOnDay(dives, t);
  if ("t" in r) t = r.t;
  else {
    const last = r.ask[r.ask.length - 1];
    const w = await choose(`Ten den máš ponor v ${hhmm(last.start)}. Vyměnil jsi vápno před ním, nebo až po něm?`, [{ key: "after", label: "Po ponoru", primary: true }, { key: "before", label: "Před ponorem" }]);
    if (!w) return null;
    if (w === "after") t = last.start + last.diveS + 1;
  }
  const msg = petrel ? `Zaznamenat výměnu vápna ${fmtDate(t)}? Nezapomeň resetovat časovač scrubberu i na počítači – po dalším ponoru se pak použije jeho časovač.` : `Zaznamenat výměnu vápna ${fmtDate(t)}?`;
  return (await ask(msg, { ok: "Zaznamenat" })) ? t : null;
}

export function ScrubScreen({ focus }: { focus?: string } = {}) {
  useFocusSetting(focus);
  const st = useStore();
  const { metas: ms, serial } = scrubMetas(st.metas);
  if (!ms.length) return <ManualScrub />;
  const th = st.lb.settings.th;
  const manual = st.guest ? [] : manualFills(st.lb.settings);
  const dives = ms.map(scrubDiveOfMeta);
  const now = localNow();
  const s = scrubState(dives, manual, now);
  const bs = scrubBatches(dives, manual);
  const stats = scrubStats(bs);
  const cv = co2VsBatch(bs);
  const noOf = new Map(st.metas.map((m, i) => [m.id, i + 1]));
  if (!s) return <ManualScrub />; // log bez časovače scrubberu: ruční evidence (A159)
  const cur = s.batch;
  const load = scrubLoadOf(st, cur, serial);
  const timeLvl = scrubPctLevel(s.pct, th.scrubPct); // stejná stupnice jako dlaždice a varování (A159)
  const ageLvl = s.days != null && s.days >= th.scrubDays ? "warn" : "ok";
  const co2Top = cur?.dives.reduce<{ id: string; v: number } | null>((b, d) => (d.co2Max != null && (!b || d.co2Max > b.v) ? { id: d.id, v: d.co2Max } : b), null);
  const SRC: Record<string, string> = { log: "z počítače", manual: "ručně", unknown: "neznámé" };
  const isManualCur = cur?.src === "manual" && cur.from != null && manual.includes(cur.from);
  const misplaced = st.guest ? [] : misplacedFills(dives, manual);
  const fixMisplaced = async () => {
    for (const f of misplaced) await moveManualFill(f.from, f.to);
    toast(misplaced.length === 1 ? "Výměna opravena" : `Opraveno výměn: ${misplaced.length}`);
  };
  const change = async () => {
    const t = await pickFillDate(true, dives);
    if (t != null) await addManualFill(t);
  };
  const undo = async () => {
    if (cur?.from == null) return;
    if (await ask(`Opravdu zrušit ruční výměnu vápna ${fmtDate(cur.from)}?`, { ok: "Zrušit výměnu", cancel: "Ponechat" })) await removeManualFill(cur.from);
  };
  const setTh = (k: "scrubPct" | "scrubDays" | "scrubLeftMin", v: string) => { const n = parseFloat(v.replace(",", ".")); if (!Number.isNaN(n) && n >= 0) saveSettings({ th: { ...th, [k]: n } }); };
  return (
    <div className="screen scrub-scr">
      {misplaced.length > 0 && <section className="card fix-card">
        <p>{misplaced.length === 1 ? `Výměna vápna ${fmtDate(misplaced[0].from)} je zadaná na začátek dne, ale ponor téhož dne podle časovače ještě běžel na staré náplni. Výměnu posunu za tento ponor – náplně i zásoba vápna se pak spočítají správně.` : `${misplaced.length} výměny vápna jsou zadané na začátek dne, ale ponor téhož dne podle časovače ještě běžel na staré náplni. Výměny posunu za tyto ponory – náplně i zásoba vápna se pak spočítají správně.`}</p>
        <button className="btn" onClick={fixMisplaced}>Opravit</button>
      </section>}
      <section className={"card scrub " + (timeLvl === "bad" ? "bad" : timeLvl === "warn" || ageLvl === "warn" || s.resetMissed ? "warn" : "ok")}>
        <h2>Aktuální náplň <small className="muted">{compName(serial ?? 0)}</small></h2>
        <div className="sc-two">
          <div><b className={"c-" + timeLvl}>{hm(s.left)}</b><small>{`zbývá ${s.pct} %`}</small></div>
          <div className="r"><b className={"c-" + ageLvl}>{s.days != null ? `${s.days} dní` : "–"}</b><small>stáří</small></div>
        </div>
        <div className={"sc-bar " + timeLvl}><i style={{ width: `${Math.max(0, Math.min(100, s.pct))}%` }} /></div>
        {load && <><LoadBar l={load} /><div className="sc-s"><Dots parts={[`podle zátěže (odhad) zbývá ${load.leftPct} %`, `CO₂ ~${load.co2L} l z ~${load.capL} l`, load.measured ? `O₂ změřený u ${load.measured} z ${load.measured + load.estimated} ponorů` : "O₂ odhadnutý z doby", load.capped ? `u ${load.capped} omezený na 2 l/min` : ""]} /></div></>}
        <div className="sc-s"><Dots parts={[s.fill != null ? `vyměněno ${fmtDate(s.fill)}` : "datum výměny neznámé", s.fill != null && SRC[s.src], `výdrž ${hm(s.total)}`]} /></div>
        {cur && cur.dives.length > 0 && <div className="sc-s"><Dots parts={[`Ponory: ${cur.dives.length}`, `pod vodou ${hm(cur.usedMin)}`]} />{co2Top ? <> · <a onClick={() => go({ t: "dive", id: co2Top.id })}>{`max. CO₂ ${num(co2Top.v, 1)} mbar`}</a></> : null}</div>}
        {cur && (cur.coldMin || cur.deepMin) ? <div className="sc-s muted"><Dots parts={[cur.coldMin ? `ve studené vodě ${hm(cur.coldMin)}` : "", cur.deepMin ? `hlouběji než ${uD(DEEP_M, String)} ${hm(cur.deepMin)}` : ""]} /></div> : null}
        {s.src === "manual" && !s.resetMissed && cur && !cur.dives.length && <p className="note">Do dalšího ponoru počítám s plnou náplní; potom platí časovač počítače (pokud jsi ho resetoval).</p>}
        {s.resetMissed && <p className="note c-warn">Po ruční výměně začal další ponor s neplným časovačem na počítači – reset na počítači se nejspíš nepovedl. Zbývající čas počítám podle ponorů od výměny.</p>}
        {!st.guest && <div className="row-btns">
          <button className="btn" onClick={change}>Vyměnit náplň…</button>
          {isManualCur && <button className="btn" onClick={undo}>Zrušit ruční výměnu</button>}
        </div>}
        {load && <LoadNote load={load} />}
        {!st.guest && <SorbBlock />}
      </section>

      <HistoryCard n={bs.length}>
        {[...bs].reverse().map((b, i) => <BatchRow key={(b.from ?? 0) + ":" + i} b={b} now={now} noOf={noOf} src={SRC[b.src]} load={scrubLoadOf(st, b, serial)} />)}
        <p className="note">{`Náplň začíná ponorem s plným časovačem na počítači nebo ruční výměnou. Studená voda = pod ${uT(COLD_C, String)}, hloubka = pod ${uD(DEEP_M, String)} – obojí snižuje účinnost vápna.`}</p>
      </HistoryCard>

      <Card title="Souhrn náplní">
        {stats ? (
          <KV rows={[["Ukončené náplně", String(stats.n)], ["Průměrně pod vodou na náplň", `${hm(stats.usedMin)} (${stats.usedPct} % výdrže)`],
            ["Průměrně nevyužito při výměně", hm(stats.unusedMin)], ["Průměrné stáří při výměně", `${stats.days} dní`]]} />
        ) : <p className="muted">Zatím žádná ukončená náplň se známým začátkem.</p>}
      </Card>

      <Card title="CO₂ a náplň">
        {cv.rUsed == null ? <p className="muted">{`Zatím málo dat: ${cv.n} ponorů s CO₂ v ${cv.batches} náplních (potřeba aspoň 8 ponorů ve 2 náplních).`}</p> : (
          <>
            <Corr label="S využitím náplně" r={cv.rUsed} />
            <Corr label="Se stářím náplně" r={cv.rAge} />
            <p className="note">{`Korelace max. CO₂ ponoru s odpotápěnými minutami náplně před ponorem a se stářím náplně (n = ${cv.n} ponorů, ${cv.batches} náplní). Souvislost neznamená příčinu – CO₂ ovlivňuje i námaha, teplota a hloubka.`}</p>
          </>
        )}
      </Card>

      {!st.guest && <div data-set="scrubth"><Card title="Upozornění scrubberu">
        <label>Upozornit při zbytku (%)<input inputMode="decimal" defaultValue={th.scrubPct ?? 50} onBlur={(e) => setTh("scrubPct", e.target.value)} /></label>
        <label>Upozornit po dnech od náplně<input inputMode="decimal" defaultValue={th.scrubDays ?? 14} onBlur={(e) => setTh("scrubDays", e.target.value)} /></label>
        <label>Zvýraznit v ponoru, když zbývá méně než (minuty; pod 30 minut červeně)<input inputMode="decimal" defaultValue={th.scrubLeftMin ?? 90} onBlur={(e) => setTh("scrubLeftMin", e.target.value)} /></label>
      </Card></div>}
    </div>
  );
}

function Corr({ label, r }: { label: string; r: number | null }) {
  const v = r == null ? "nelze určit" : r >= 0.5 ? "CO₂ výrazně roste" : r >= 0.3 ? "CO₂ mírně roste" : r <= -0.3 ? "CO₂ spíš klesá" : "bez zřetelné souvislosti";
  return <p><b>{label}</b>: <span>{v}</span>{r != null ? <> <span>{`(r ${num(Math.round(r * 100) / 100, 2)})`}</span></> : null}</p>;
}

function BatchRow({ b, now, noOf, src, load }: { b: Batch; now: number; noOf: Map<string, number>; src: string; load: ScrubLoad | null }) {
  const [open, setOpen] = useState(false);
  const end = b.to ?? now;
  const days = b.from != null ? Math.max(0, Math.floor((end - b.from) / DAY)) : null;
  const pct = b.ratedMin ? Math.round((b.usedMin / b.ratedMin) * 100) : null;
  const range = `${b.from != null ? fmtDate(b.from) : "?"} – ${b.to != null ? fmtDate(b.to) : "teď"}`;
  return (
    <div className={"batch" + (b.to == null ? " cur" : "")}>
      <div className="batch-h link" onClick={() => setOpen(!open)}>
        <div><b>{range}</b> <small className="muted"><Dots parts={[days != null ? `${days} dní` : "", src, b.resetMissed ? "počítač neresetován" : ""]} /></small></div>
        <span className="muted">{open ? "▾" : "▸"}</span>
      </div>
      <div className="batch-s"><Dots parts={[b.dives.length ? `Ponory: ${b.dives.length}` : "Zatím bez ponoru", b.dives.length ? (pct != null ? `${hm(b.usedMin)} z ${hm(b.ratedMin)} (${pct} %)` : hm(b.usedMin)) : "", load ? `zátěž ~${load.usedPct} %` : "",
        b.co2Max != null ? `max. CO₂ ${num(b.co2Max, 1)} mbar` : "", b.co2Dives ? `CO₂ upozornění ${b.co2Dives}×` : "",
        b.coldMin ? `studená ${hm(b.coldMin)}` : "", b.deepMin ? `hloubka ${hm(b.deepMin)}` : ""]} /></div>
      {open && <div className="batch-d">
        {b.dives.length ? b.dives.map((d) => (
          <div key={d.id} className="kvline link" onClick={() => go({ t: "dive", id: d.id })}>
            <span>{`č. ${noOf.get(d.id) ?? "?"} · ${fmtDate(d.start)}`}</span>
            <b>{`${Math.round(d.diveS / 60)} min`}</b>
            {d.co2Max != null && <span className={d.co2Flag ? "c-bad" : "muted"}>{`${num(d.co2Max, 1)} mbar`}</span>}
            <span className="muted">›</span>
          </div>
        )) : <p className="muted">Na této náplni zatím žádný ponor.</p>}
      </div>}
    </div>
  );
}

/** Rebreather bez časovače v logu (pSCR, počítač v Gauge módu): ruční datum naplnění a výdrž u počítače. */
function ManualScrub() {
  const st = useStore(), th = st.lb.settings.th;
  const last = st.metas[st.metas.length - 1];
  if (!last) return <div className="screen"><p className="muted">Zatím žádný ponor.</p></div>;
  const ri = rigInfo(last.h.serial, last.id, last.h);
  if (!ri.rig || ri.rig === "OC") return <div className="screen"><p className="muted">Poslední ponor je na otevřeném okruhu – scrubber se nesleduje.</p></div>;
  const cfg = computerCfg(last.h.serial), fill = cfg?.scrubFill, lim = cfg?.scrubMin;
  const used = fill ? st.metas.filter((m) => m.h.serial === last.h.serial && m.start >= fill).reduce((a, m) => a + m.h.diveTimeS, 0) / 60 : null;
  const left = lim && used != null ? Math.max(0, lim - used) : null;
  const days = fill ? Math.floor((localNow() - fill) / DAY) : null;
  const timeLvl = left == null ? "none" : left < 30 ? "bad" : left < (th.scrubLeftMin ?? 90) ? "warn" : "ok";
  const change = async () => { const t = await pickFillDate(false, st.metas.filter((m) => m.h.serial === last.h.serial).map(scrubDiveOfMeta)); if (t != null) await setComputerRig(last.h.serial, { scrubFill: t }); };
  const setLim = async () => {
    const v = await askText("Výdrž náplně scrubberu (min) – podle výrobce přístroje", lim ? String(lim) : "");
    if (v != null) await setComputerRig(last.h.serial, { scrubMin: Math.round(+v.replace(",", ".")) || undefined });
  };
  return (
    <div className="screen scrub-scr">
      <section className={"card scrub " + (timeLvl === "bad" ? "bad" : timeLvl === "warn" || !fill ? "warn" : "ok")}>
        <h2>Aktuální náplň <small className="muted">{compName(last.h.serial)} · {ri.rig} · ručně</small></h2>
        <div className="sc-two">
          <div><b className={"c-" + timeLvl}>{left != null ? hm(left) : used != null ? hm(used) : "–"}</b><small>{left != null && lim ? `zbývá ${Math.round((left / lim) * 100)} %` : used != null ? "použito" : "zbývá"}</small></div>
          <div className="r"><b className={"c-" + (days != null && days >= th.scrubDays ? "warn" : "ok")}>{days != null ? `${days} dní` : "–"}</b><small>stáří</small></div>
        </div>
        {left != null && lim ? <div className={"sc-bar " + timeLvl}><i style={{ width: `${Math.round((left / lim) * 100)}%` }} /></div> : null}
        <div className="sc-s">{fill ? `naplněno ${fmtDate(fill)}` : "datum naplnění nezadané"} · {lim ? `výdrž ${hm(lim)}` : "výdrž nezadaná"}</div>
        {!st.guest && <div className="row-btns">
          <button className="btn" onClick={change}>Vyměnit náplň…</button>
          <button className="btn" onClick={setLim}>Výdrž náplně…</button>
        </div>}
      </section>
    </div>
  );
}

/** Vysvětlení odhadu podle zátěže. */
function LoadNote({ load }: { load: ScrubLoad & { basis: string; capped: number } }) {
  const [open, setOpen] = useState(false);
  return <p className="note"><a onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} Jak se počítá odhad podle zátěže</a>{open && <><br />
    {`Šrafovaný pruh: CO₂ vyprodukované na této náplni proti kapacitě vápna. CO₂ ≈ spotřeba O₂ × ${RQ.toLocaleString("cs-CZ")} (poměr CO₂/O₂ je 0,7–1,0 podle stravy, při těžké práci i víc). Kapacita = ${load.basis} × 1,6 l/min CO₂ (zátěž jako v testu EN 14143: 40 l/min, 4 °C). Spotřeba O₂ z tlaku lahví (s ručně zadanými externími lahvemi), nejvýš 2 l/min – víc už jsou ztráty (proplachy O₂, odpouštění při výstupu, O₂ na deko), ze kterých CO₂ nevzniká; jinak odhad z doby ponoru (medián tvé změřené spotřeby O₂ v rozmezí 0,8–1,6 l/min, bez ní 1,15 l/min). Neřeší vodu studenější než 4 °C, hloubku pod 40 m ani tvrdou práci – tam vápno funguje hůř, než by odpovídalo vyprodukovanému CO₂. Proto je to jen odhad vedle časovače, ne náhrada.`}</>}</p>;
}

/** Historie náplní – rozbalovací, výchozí sbalená. */
function HistoryCard({ n, children }: { n: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Card title={`Historie náplní (${n})`} onTitle={() => setOpen(!open)} right={<a className="muted" onClick={() => setOpen(!open)}>{open ? "▾" : "▸"}</a>}>{open && children}</Card>;
}

/** N15: zásoba vápna – stav, upozornění na docházející zásobu, doplnění a velikost náplně. */
function SorbBlock() {
  const st = useStore(), s = st.lb.settings;
  const si = sorbInfo(st.metas, s), fillKg = si.fillKg;
  const m1 = (n: number) => num(n, 1);
  const set = async () => {
    const v = await askText(`Kolik vápna máš teď doma (${unitOf("mass")})? Náplň, která je ve scrubberu, nepočítej – další výměny se odečtou samy.`, "none" in si ? "" : inQ("mass", si.kg));
    const kg = v == null ? null : parseQ("mass", v);
    if (kg != null && kg >= 0) await sorbEvent("set", kg);
  };
  const add = async () => {
    const v = await askText(`Kolik vápna přidáváš do zásoby (${unitOf("mass")})?`, "");
    const kg = v == null ? null : parseQ("mass", v);
    if (kg != null && kg > 0) await sorbEvent("add", kg);
  };
  return (
    <div className="sorb">
      <h3 className="subh">Zásoba vápna</h3>
      {"none" in si ? <p className="sc-s muted">Zásoba nezadaná – zadej, kolik vápna máš doma, a každá další výměna náplně se odečte.</p> : <>
        <div className="sc-s"><b className={si.low ? "c-warn" : ""}>{uM(si.kg, m1)}</b>{` · na ${si.left} ${si.left === 1 ? "výměnu" : si.left >= 2 && si.left <= 4 ? "výměny" : "výměn"}`}{si.fills ? ` · od zadání odečteno ${si.fills} × ${uM(fillKg!, m1)}` : ""}</div>
        {si.low && <p className="note c-warn">{si.kg < fillKg! ? "Vápno na další výměnu nemáš – doplň zásobu." : `Dochází zásoba vápna – zbývá už jen na ${si.left} ${si.left === 1 ? "výměnu" : "výměny"}. Doplň zásobu.`}</p>}
      </>}
      <div className="row-btns">
        {!("none" in si) && <button className="btn" onClick={add}>Doplnit zásobu…</button>}
        <button className="btn" onClick={set}>{"none" in si ? "Zadat zásobu…" : "Opravit stav…"}</button>
      </div>
      <label>{`Náplň scrubberu (${unitOf("mass")})`}<input inputMode="decimal" key={fillKg ?? "x"} defaultValue={fillKg != null ? inQ("mass", fillKg) : ""} placeholder="např. 3,3"
        onBlur={(e) => { const v = parseQ("mass", e.target.value); if (v == null || (v > 0.3 && v < 20)) setSorbFillKg(v ?? undefined); }} /></label>
    </div>
  );
}
