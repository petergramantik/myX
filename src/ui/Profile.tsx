// N16: B&L → Profil – fotka, jméno, bio, certifikace, pojištění, počet ponorů, ICE, výstroj; export životopisu a sdílení profilu.
import { useEffect, useRef, useState } from "react";
import { CERT_AGENCIES, PROFILE_BIO_MAX, ccrModel, firstName, fmtDives, uid, type Cert, type Crop, type CvOpts, type Profile } from "../app/model";
import { computerCfg, diveTotals, ownLb, ownMetas, saveProfile, saveSettings, sharedProfileJson, toast } from "../app/store";
import { cropJpeg, fitJpeg, pickImage, type CropShape } from "../app/photo";
import { ask, choose } from "../app/dialog";
import { editCrop } from "./PhotoEdit";
import { readCert } from "../app/ocr";
import type { CertGuess } from "../core/certocr";
import { tr } from "../app/i18n";
import { scrubMetas } from "../app/scrub";
import { shareText } from "./share";
import { LOC } from "../app/i18n";
import { Avatar, BLSwitch, Card, KV, useStore } from "./common";
import { CV_H, CV_W, GEAR_LBL, cvDefaults, printCv, renderCv, shareCv } from "./cv";

/** Rebreather z mých ponorů pro předvyplnění výstroje (jen název, např. „X-CCR“). */
function myCcr(): string | undefined {
  const sm = scrubMetas(ownMetas());
  if (sm.serial == null) return undefined;
  return ccrModel(computerCfg(sm.serial)?.ccr).label.replace(/\s*\(.*\)\s*$/, "");
}
/** Profil s předvyplněnou výstrojí (CCR), jak se použije v životopisu. */
export function effProfile(p: Profile): Profile {
  if (p.gear?.ccr !== undefined) return p;
  const ccr = myCcr();
  return ccr ? { ...p, gear: { ...p.gear, ccr } } : p;
}

const isoDate = (d?: string) => (d ? new Date(d + "T12:00:00").toLocaleDateString(LOC) : "");
interface Ph { photo?: string; photoSrc?: string; photoCrop?: Crop; /** nově vybraný soubor v plném rozlišení (neukládá se) */ file?: File }
/** Klepnutí na fotku: bez fotky rovnou výběr, jinak nabídka Upravit výřez / Změnit / Smazat. Vrací změnu, nebo null. */
export async function photoAction(cur: Ph, shape: CropShape, del = true): Promise<Ph | null> {
  const k = cur.photo ? await choose(shape === "circle" ? "Profilová fotka" : "Fotka karty", [
    { key: "edit", label: "Upravit výřez", primary: true }, { key: "new", label: "Změnit fotku…" }, ...(del ? [{ key: "del", label: "Smazat fotku" }] : []),
  ]) : "new";
  try {
    if (k === "del") return (await ask("Smazat fotku?", { danger: true })) ? { photo: undefined, photoSrc: undefined, photoCrop: undefined } : null;
    let src = cur.photoSrc || cur.photo, crop = cur.photoCrop, file: File | undefined;
    if (k === "new") { const f = await pickImage(); if (!f) return null; file = f; src = await fitJpeg(f, 1000, 0.8); crop = undefined; }
    else if (k !== "edit") return null;
    const c = await editCrop(src!, shape, crop);
    if (!c) return null;
    return { photo: await cropJpeg(src!, c, shape), photoSrc: src, photoCrop: c, file };
  } catch (e) { toast((e as Error).message); return null; }
}

/** Rozbalovací sekce profilu; otevřené sekce si pamatuje telefon. */
const OPEN_KEY = "relog-prof-open";
const openSet = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(OPEN_KEY) || "[]")); } catch { return new Set(); } };
const secSubs = new Set<(id: string) => void>();
const saveOpen = (s: Set<string>) => { try { localStorage.setItem(OPEN_KEY, JSON.stringify([...s])); } catch { /* bez úložiště */ } };
/** Rozbalí část a posune stránku na ni (např. odkaz „CV“ z horní karty). */
function showSec(id: string) {
  const s = openSet(); s.add(id); saveOpen(s);
  secSubs.forEach((f) => f(id));
  // znovu i po vykreslení obsahu (náhled životopisu stránku prodlouží až za chvíli)
  for (const ms of [50, 400, 1200]) setTimeout(() => document.getElementById("sec-" + id)?.scrollIntoView({ block: "start" }), ms);
}
function Sec({ id, title, sum, children }: { id: string; title: string; sum?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => openSet().has(id));
  useEffect(() => { const f = (x: string) => { if (x === id) setOpen(true); }; secSubs.add(f); return () => { secSubs.delete(f); }; }, [id]);
  const tog = () => { const s = openSet(); open ? s.delete(id) : s.add(id); saveOpen(s); setOpen(!open); };
  return (
    <Card id={"sec-" + id} title={title} onTitle={tog} right={<span className="sec-r" onClick={tog}>{!open && sum ? <span className="sec-sum">{sum}</span> : null} <span className="muted">{open ? "▾" : "▸"}</span></span>}>
      {open ? children : null}
    </Card>
  );
}

export function ProfileScreen() {
  const st = useStore();
  const p: Profile = st.lb.profile || { updated: 0 };
  return (
    <div className="screen prof">
      <BLSwitch on="profile" />
      <Card title="Profil" right={<a className="cv-link" onClick={() => showSec("cv")}>🪪 CV ›</a>}>
        <div className="prof-top">
          <Avatar src={p.photo} name={p.name || st.lb.settings.myName} size={84} onClick={async () => { const x = await photoAction(p, "circle"); if (x) { delete x.file; saveProfile(x); } }} />
          <p className="note">{p.photo ? "Klepnutím na fotku ji upravíš, změníš nebo smažeš." : "Klepnutím přidáš fotku."}</p>
        </div>
        <label className="fl">Jméno a příjmení<input defaultValue={p.name || ""} placeholder="např. Peter Novák" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.name || "")) saveProfile({ name: v || undefined }); }} /></label>
        <label className="fl">Jméno v aplikaci (místo „Já“ a v záhlaví)<input defaultValue={st.lb.settings.myName || ""} placeholder={firstName(p.name) || "např. Peter"} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (st.lb.settings.myName || "")) saveSettings({ myName: v || undefined }); }} /></label>
      </Card>
      <Sec id="bio" title="Bio" sum={p.bio ? (p.bio.length > 28 ? p.bio.slice(0, 28) + "…" : p.bio) : "nevyplněno"}>
        <Bio p={p} />
        <BioEn p={p} />
      </Sec>
      <CertsCard p={p} />
      <Sec id="ins" title="Pojištění" sum={[p.ins?.provider, p.ins?.until ? `do ${isoDate(p.ins.until)}` : ""].filter(Boolean).join(" · ") || "nevyplněno"}>
        <label className="fl">Pojišťovna<input defaultValue={p.ins?.provider || ""} placeholder="např. DAN Europe" onBlur={(e) => saveProfile({ ins: { ...p.ins, provider: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Číslo pojistky<input defaultValue={p.ins?.num || ""} onBlur={(e) => saveProfile({ ins: { ...p.ins, num: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Platné do<input type="date" defaultValue={p.ins?.until || ""} onChange={(e) => saveProfile({ ins: { ...p.ins, until: e.target.value || undefined } })} /></label>
        <label className="fl">Nouzová linka<input type="tel" defaultValue={p.ins?.phone || ""} onBlur={(e) => saveProfile({ ins: { ...p.ins, phone: e.target.value.trim() || undefined } })} /></label>
        <p className="note">Měsíc před koncem platnosti tě upozorní Varování.</p>
      </Sec>
      <DivesSec p={p} />
      <Sec id="ice" title="Kontakt pro případ nouze" sum={[p.ice?.name, p.ice?.phone].filter(Boolean).join(" · ") || "nevyplněno"}>
        <label className="fl">Jméno<input defaultValue={p.ice?.name || ""} onBlur={(e) => saveProfile({ ice: { ...p.ice, name: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Telefon<input type="tel" defaultValue={p.ice?.phone || ""} onBlur={(e) => saveProfile({ ice: { ...p.ice, phone: e.target.value.trim() || undefined } })} /></label>
      </Sec>
      <Sec id="gear" title="Výstroj" sum={(["ccr", "tech", "rec"] as const).map((k) => effProfile(p).gear?.[k]?.trim()).filter(Boolean).join(" · ") || "nevyplněno"}>
        {(["ccr", "tech", "rec"] as const).map((k) => (
          <label key={k} className="fl">{GEAR_LBL[k]}<input defaultValue={effProfile(p).gear?.[k] || ""} placeholder={k === "tech" ? "např. twinset 2 × 12 l, sidemount" : k === "rec" ? "např. 15 l, křídlo" : "např. X-CCR"} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (effProfile(p).gear?.[k] || "") || p.gear?.[k] === undefined) saveProfile({ gear: { ...effProfile(p).gear, [k]: v } }); }} /></label>
        ))}
        <p className="note">Výstroj pro životopis.</p>
      </Sec>
      <CvCard p={effProfile(p)} />
      <Sec id="share" title="Sdílet profil">
        <p className="note">Pošli profil buddymu, který používá reLog – uloží se mu k tobě jako buddymu (fotka, jméno, bio, počet ponorů a názvy certifikací). Čísla a fotky karet, pojištění ani kontakt pro případ nouze se neposílají.</p>
        <button className="btn" onClick={shareProfile}>Sdílet profil do reLogu…</button>
      </Sec>
    </div>
  );
}

function DivesSec({ p }: { p: Profile }) {
  const t = diveTotals(p), b = p.before || {};
  const numIn = (label: string, k: "total" | "ccr" | "ccrH", ph?: string) => (
    <label className="fl">{label}<input type="number" inputMode="numeric" min={0} defaultValue={b[k] ?? ""} placeholder={ph} onBlur={(e) => { const v = e.target.value.trim() === "" ? undefined : Math.max(0, Math.round(+e.target.value)); if (v !== b[k]) saveProfile({ before: { ...b, [k]: v } }); }} /></label>
  );
  return (
    <Sec id="dives" title="Počet ponorů" sum={`${fmtDives(t.total, p.divesMode)}${t.ccr ? ` · CCR ${fmtDives(t.ccr, p.divesMode)}` : ""}`}>
      <p className="note">{`V reLogu máš ${t.n} ponorů, z toho ${t.nCC} na CCR (${Math.round(t.hReLog)} h). Ponory před reLogem se k nim připočtou.`}</p>
      {numIn("Ponory před reLogem – celkem", "total", "0")}
      {numIn("z toho na CCR", "ccr", "0")}
      {numIn("Hodiny na CCR před reLogem (volitelně)", "ccrH", "0")}
      <div className="seg">
        <button className={p.divesMode !== "exact" ? "on" : ""} onClick={() => saveProfile({ divesMode: "100" })}>Po stovkách</button>
        <button className={p.divesMode === "exact" ? "on" : ""} onClick={() => saveProfile({ divesMode: "exact" })}>Přesně</button>
      </div>
      <KV rows={[
        ["Celkem", `${t.total} → ${fmtDives(t.total, p.divesMode)}`],
        ["Na CCR", `${t.ccr} → ${fmtDives(t.ccr, p.divesMode)}`],
        ["Hodiny na CCR", `${Math.round(t.ccrH)} h`],
      ]} />
    </Sec>
  );
}

function Bio({ p }: { p: Profile }) {
  const [v, setV] = useState(p.bio || "");
  useEffect(() => setV(p.bio || ""), [p.bio]);
  return (
    <label className="fl">Krátké bio
      <textarea value={v} maxLength={PROFILE_BIO_MAX} placeholder="Kdo jsi jako potápěč – od kdy se potápíš, na čem, co tě baví…" onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== (p.bio || "")) saveProfile({ bio: v.trim() || undefined }); }} />
      <span className="cnt">{v.length} / {PROFILE_BIO_MAX}</span>
    </label>
  );
}

function BioEn({ p }: { p: Profile }) {
  const [v, setV] = useState(p.bioEn || "");
  const [open, setOpen] = useState(!!p.bioEn);
  useEffect(() => setV(p.bioEn || ""), [p.bioEn]);
  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>＋ Bio anglicky (pro životopis v angličtině)</button>;
  return (
    <label className="fl">Bio anglicky (pro životopis v angličtině)
      <textarea value={v} maxLength={PROFILE_BIO_MAX} placeholder="Short bio in English…" onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== (p.bioEn || "")) saveProfile({ bioEn: v.trim() || undefined }); }} />
      <span className="cnt">{v.length} / {PROFILE_BIO_MAX}</span>
    </label>
  );
}

function CertsCard({ p }: { p: Profile }) {
  const certs = p.certs || [];
  const [open, setOpen] = useState<string | null>(null);
  const put = (list: Cert[]) => saveProfile({ certs: list });
  // vždy z aktuálního profilu (OCR doplňuje až po uložení fotky)
  const upd = (id: string, patch: Partial<Cert> & { file?: File }) => { const { file: _f, ...x } = patch; return put((ownLb().profile?.certs || []).map((c) => (c.id === id ? { ...c, ...x } : c))); };
  const [rev, setRev] = useState(0);
  const move = (i: number, d: number) => { const l = [...certs]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); put(l); };
  return (
    <Sec id="certs" title={`Certifikace (${certs.length})`} sum={certs[0] ? `${certs[0].agency} ${certs[0].level}` : "nevyplněno"}>
      <p className="note">Seřaď od nejvyšší – první tři se v životopise zaškrtnou samy.</p>
      {certs.map((c, i) => (
        <div key={c.id} className="cert" data-cert={c.id}>
          <div className="cert-h" onClick={() => setOpen(open === c.id ? null : c.id)}>
            <span className="ct"><b>{c.agency || "?"}</b> {c.level || <i className="muted">bez názvu</i>}<small>{[isoDate(c.date), c.unit, c.until ? `platné do ${isoDate(c.until)}` : ""].filter(Boolean).join(" · ")}</small></span>
            {c.photo && <img className="cert-thumb" src={c.photo} alt="" onClick={async (e) => { e.stopPropagation(); const x = await photoAction(c, "card"); if (x) upd(c.id, x); }} />}
            <span className="muted">{open === c.id ? "▾" : "▸"}</span>
          </div>
          {open === c.id && <CertEdit key={c.id + ":" + rev} c={c} onChange={(x) => upd(c.id, x)} onFilled={async (x) => { await upd(c.id, x); setRev((r) => r + 1); }} />}
          {open === c.id && (
            <div className="ord">
              <button className="btn ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑ Výš</button>
              <button className="btn ghost" disabled={i === certs.length - 1} onClick={() => move(i, 1)}>↓ Níž</button>
              <button className="btn danger" onClick={async () => { if (await ask(`Smazat certifikaci ${c.agency} ${c.level}?`, { danger: true })) { put(certs.filter((x) => x.id !== c.id)); setOpen(null); } }}>Smazat</button>
            </div>
          )}
        </div>
      ))}
      <button className="btn" onClick={async (e) => {
        (e.currentTarget as HTMLButtonElement).blur();
        const c: Cert = { id: uid(), agency: "", level: "" };
        setOpen(c.id);
        await put([...(ownLb().profile?.certs || []), c]);
        // nový formulář ukázat od začátku (prohlížeč by jinak držel na místě tlačítko pod ním)
        requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-cert="${c.id}"]`)?.scrollIntoView({ block: "start" })));
      }}>＋ Přidat certifikaci</button>
    </Sec>
  );
}

const OCR_F: [keyof CertGuess, string][] = [["agency", "Agentura"], ["level", "Kurz"], ["unit", "Přístroj"], ["date", "Datum"], ["num", "Číslo karty"]];

function CertEdit({ c, onChange, onFilled }: { c: Cert; onChange: (p: Partial<Cert> & { file?: File }) => Promise<void> | void; onFilled: (p: Partial<Cert>) => Promise<void> }) {
  const other = !!c.agency && !CERT_AGENCIES.includes(c.agency);
  const [oth, setOth] = useState(other);
  const [busy, setBusy] = useState<string | null>(null);
  /** N16e: údaje z fotky karty (OCR v telefonu); vyplněná pole se bez dotazu nepřepíšou. */
  const ocr = async (src: Blob | string) => {
    setBusy("Připravuji rozpoznávání textu…");
    try {
      const gu = await readCert(src, (pct, what) => setBusy(/recogniz/i.test(what) ? `Rozpoznávám text… ${pct} %` : "Stahuji rozpoznávač textu (jen poprvé)…"));
      setBusy(null);
      const found = OCR_F.filter(([k]) => gu[k]);
      if (!found.length) { toast("Na fotce jsem údaje karty nenašel – zkus ostřejší fotku bez odlesků"); return; }
      const cur = c as unknown as Record<string, string | undefined>;
      const clash = found.filter(([k]) => cur[k] && cur[k] !== gu[k] && !(k === "agency" && cur[k] === "TDI" && !c.level));
      const list = found.map(([k, l]) => `${tr(l)}: ${k === "date" ? isoDate(gu[k]) : gu[k]}`).join(" · ");
      const how = await choose(`Na kartě jsem našel: ${list}`, clash.length
        ? [{ key: "empty", label: "Doplnit jen prázdná pole", primary: true }, { key: "all", label: "Přepsat i vyplněná" }]
        : [{ key: "all", label: "Doplnit", primary: true }]);
      if (!how) return;
      const patch: Partial<Cert> = {};
      for (const [k] of found) if (how === "all" || !cur[k] || !clash.some(([x]) => x === k)) (patch as Record<string, string>)[k] = gu[k]!;
      await onFilled(patch);
    } catch (e) { setBusy(null); toast((e as Error).message); }
  };
  /** Fotka karty: výběr / výřez; u nově vybrané fotky se údaje rovnou načtou. */
  const addPhoto = async () => {
    const x = await photoAction(c, "card");
    if (!x) return;
    const f = x.file;
    await onChange(x);
    if (f) ocr(f);
  };
  return (
    <div className="cert-ed">
      {c.photo ? <>
        <img className="cert-photo" src={c.photo} alt="" onClick={addPhoto} />
        <div className="row">
          <button className="btn" disabled={!!busy} onClick={() => ocr(c.photoSrc || c.photo!)}>Načíst údaje z fotky</button>
          <small className="muted">Klepnutím na fotku ji upravíš, změníš nebo smažeš.</small>
        </div>
      </> : (
        <button className="cert-add-photo" disabled={!!busy} onClick={addPhoto}>
          <b>📷 Přidat fotku karty</b>
          <small>Údaje z karty se načtou samy – pak je jen zkontroluješ.</small>
        </button>
      )}
      {busy && <p className="note">{busy}</p>}
      <label className="fl">Agentura
        <select value={oth ? "_" : c.agency} onChange={(e) => { if (e.target.value === "_") { setOth(true); onChange({ agency: "" }); } else { setOth(false); onChange({ agency: e.target.value }); } }}>
          {!c.agency && !oth && <option value="">– vyber –</option>}
          {CERT_AGENCIES.map((a) => <option key={a} value={a}>{a}</option>)}
          <option value="_">Jiná…</option>
        </select>
      </label>
      {oth && <label className="fl">Název agentury<input defaultValue={c.agency} onBlur={(e) => onChange({ agency: e.target.value.trim() })} /></label>}
      <label className="fl">Úroveň / kurz<input defaultValue={c.level} placeholder="např. Advanced Mixed Gas CCR Diver" onBlur={(e) => onChange({ level: e.target.value.trim() })} /></label>
      <label className="fl">Přístroj (u CCR kurzů)<input defaultValue={c.unit || ""} placeholder="např. X-CCR" onBlur={(e) => onChange({ unit: e.target.value.trim() || undefined })} /></label>
      <label className="fl">Datum<input type="date" defaultValue={c.date || ""} onChange={(e) => onChange({ date: e.target.value || undefined })} /></label>
      <label className="fl">Číslo karty<input defaultValue={c.num || ""} onBlur={(e) => onChange({ num: e.target.value.trim() || undefined })} /></label>
      <label className="fl">Platné do (jen když má certifikace platnost)<input type="date" defaultValue={c.until || ""} onChange={(e) => onChange({ until: e.target.value || undefined })} /></label>

    </div>
  );
}

function CvCard({ p }: { p: Profile }) {
  return <Sec id="cv" title="Životopis (A4)" sum="náhled, obrázek, PDF"><CvBody p={p} /></Sec>;
}
function CvBody({ p }: { p: Profile }) {
  const o = cvDefaults(p);
  const set = (x: Partial<CvOpts>) => saveProfile({ cv: { ...o, ...x } });
  const [prev, setPrev] = useState<string | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const key = JSON.stringify([o, p.updated]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => { const c = await renderCv(p, o); if (!live) return; cv.current = c; setPrev(c.toDataURL("image/jpeg", 0.7)); }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [key]);
  const certs = p.certs || [], dt = diveTotals(p);
  /** Přepínací štítek; nedostupná položka se nezobrazí. */
  const chip = (label: string, on: boolean, f: (v: boolean) => void, show = true) => show
    ? <button key={label} className={"chip" + (on ? " on" : "")} onClick={() => f(!on)}>{label}</button> : null;
  const insOk = !!(p.ins?.provider || p.ins?.until), iceOk = !!(p.ice?.name || p.ice?.phone);
  const gearKeys = (["ccr", "tech", "rec"] as const).filter((k) => p.gear?.[k]?.trim());
  return (
    <>
        <div className="seg">
          <button className={o.lang === "cs" ? "on" : ""} onClick={() => set({ lang: "cs" })}>Česky</button>
          <button className={o.lang === "en" ? "on" : ""} onClick={() => set({ lang: "en" })}>English</button>
        </div>
        <div className="cv-opts">
          <small>Obsah</small>
          <div className="chips">
            {chip("Fotka", o.photo, (v) => set({ photo: v }), !!p.photo)}
            {chip("Bio", o.bio, (v) => set({ bio: v }), !!(p.bio?.trim() || p.bioEn?.trim()))}
            {chip(`Počet ponorů ${fmtDives(dt.total, p.divesMode)}`, o.dives, (v) => set({ dives: v }), dt.total > 0)}
            {chip("Statistiky", o.stats, (v) => set({ stats: v }), ownMetas().length > 0)}
          </div>
          {certs.length > 0 && <>
            <small>Certifikace</small>
            <div className="chips">
              {certs.map((c) => chip(`${c.agency} ${c.level}`.trim(), o.certs.includes(c.id), (v) => set({ certs: v ? certs.filter((x) => x.id === c.id || o.certs.includes(x.id)).map((x) => x.id) : o.certs.filter((x) => x !== c.id) })))}
            </div>
            <div className="chips">
              {chip("Čísla karet", o.nums, (v) => set({ nums: v }), certs.some((c) => c.num))}
              {chip("Fotky karet", o.photos, (v) => set({ photos: v }), certs.some((c) => c.photo))}
            </div>
          </>}
          {gearKeys.length > 0 && <>
            <small>Výstroj</small>
            <div className="chips">{gearKeys.map((k) => chip(GEAR_LBL[k], o.gear.includes(k), (v) => set({ gear: v ? [...o.gear, k] : o.gear.filter((x) => x !== k) })))}</div>
          </>}
          {(insOk || iceOk) && <>
            <small>Pojištění a kontakt</small>
            <div className="chips">
              {chip("Pojištění", o.ins, (v) => set({ ins: v }), insOk)}
              {chip("Č. pojistky", o.insNum && o.ins, (v) => set({ insNum: v, ...(v ? { ins: true } : {}) }), insOk && !!p.ins?.num)}
              {chip("Kontakt pro případ nouze", o.ice, (v) => set({ ice: v }), iceOk)}
            </div>
          </>}
        </div>
        {prev ? <img className="cv-prev" src={prev} alt="" style={{ aspectRatio: `${CV_W} / ${CV_H}` }} /> : <p className="muted">Kreslím náhled…</p>}
        <div className="row">
          <button className="btn" disabled={!prev} onClick={() => cv.current && shareCv(cv.current, p)}>Sdílet obrázek…</button>
          <button className="btn" disabled={!prev} onClick={() => cv.current && printCv(cv.current)}>Tisk / PDF…</button>
        </div>
        <p className="note">Tisk / PDF: v tiskovém dialogu zvol „Uložit jako PDF“, formát A4, bez okrajů.</p>
    </>
  );
}

async function shareProfile() {
  const name = firstName(ownLb().profile?.name) || ownLb().settings.myName || "profil";
  const fn = `relog-profil-${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").toLowerCase()}.txt`;
  const f = new File([sharedProfileJson()], fn, { type: "text/plain" });
  try { await navigator.clipboard?.writeText(shareText("Profil")); } catch { /* schránka nedostupná */ }
  try {
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: "Profil", text: shareText("Profil") }); return; }
  } catch (e) { if ((e as Error).name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = fn; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Uloženo: ${fn}`);
}
