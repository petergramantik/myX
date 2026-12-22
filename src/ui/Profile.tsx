// N16: B&L → Profil – fotka, jméno, bio, certifikace, pojištění, počet ponorů, ICE, výstroj; export životopisu a sdílení profilu.
import { useEffect, useRef, useState } from "react";
import { CERT_AGENCIES, PROFILE_BIO_MAX, ccrModel, firstName, uid, type Cert, type CvOpts, type Profile } from "../app/model";
import { computerCfg, ownLb, ownMetas, saveProfile, saveSettings, sharedProfileJson, toast } from "../app/store";
import { fitJpeg, pickImage, squareJpeg } from "../app/photo";
import { ask } from "../app/dialog";
import { scrubMetas } from "../app/scrub";
import { shareText } from "./share";
import { LOC } from "../app/i18n";
import { Avatar, BLSwitch, Card, useStore } from "./common";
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
const DIVE_STEPS = Array.from({ length: 50 }, (_, i) => (i + 1) * 100);

async function photoOr(fn: (f: File) => Promise<string>): Promise<string | null> {
  const f = await pickImage();
  if (!f) return null;
  try { return await fn(f); } catch (e) { toast((e as Error).message); return null; }
}

export function ProfileScreen() {
  const st = useStore();
  const p: Profile = st.lb.profile || { updated: 0 };
  return (
    <div className="screen prof">
      <BLSwitch on="profile" />
      <Card title="Profil">
        <div className="prof-top">
          <Avatar src={p.photo} name={p.name || st.lb.settings.myName} size={84} onClick={async () => { const ph = await photoOr((f) => squareJpeg(f)); if (ph) saveProfile({ photo: ph }); }} />
          <div className="pt-btns">
            <button className="btn" onClick={async () => { const ph = await photoOr((f) => squareJpeg(f)); if (ph) saveProfile({ photo: ph }); }}>{p.photo ? "Změnit fotku…" : "Přidat fotku…"}</button>
            {p.photo && <button className="btn ghost" onClick={async () => { if (await ask("Odebrat profilovou fotku?")) saveProfile({ photo: undefined }); }}>Odebrat fotku</button>}
          </div>
        </div>
        <label className="fl">Jméno a příjmení<input defaultValue={p.name || ""} placeholder="např. Peter Novák" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.name || "")) saveProfile({ name: v || undefined }); }} /></label>
        <label className="fl">Jméno v aplikaci (místo „Já“ a v záhlaví)<input defaultValue={st.lb.settings.myName || ""} placeholder={firstName(p.name) || "např. Peter"} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (st.lb.settings.myName || "")) saveSettings({ myName: v || undefined }); }} /></label>
        <Bio p={p} />
        <BioEn p={p} />
      </Card>
      <CertsCard p={p} />
      <Card title="Pojištění">
        <label className="fl">Pojišťovna<input defaultValue={p.ins?.provider || ""} placeholder="např. DAN Europe" onBlur={(e) => saveProfile({ ins: { ...p.ins, provider: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Číslo pojistky<input defaultValue={p.ins?.num || ""} onBlur={(e) => saveProfile({ ins: { ...p.ins, num: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Platné do<input type="date" defaultValue={p.ins?.until || ""} onChange={(e) => saveProfile({ ins: { ...p.ins, until: e.target.value || undefined } })} /></label>
        <label className="fl">Nouzová linka<input type="tel" defaultValue={p.ins?.phone || ""} onBlur={(e) => saveProfile({ ins: { ...p.ins, phone: e.target.value.trim() || undefined } })} /></label>
        <p className="note">Měsíc před koncem platnosti tě upozorní Varování.</p>
      </Card>
      <Card title="Počet ponorů">
        <select value={p.dives || 0} onChange={(e) => saveProfile({ dives: +e.target.value || undefined })}>
          <option value={0}>nezadáno</option>
          {DIVE_STEPS.map((n) => <option key={n} value={n}>{n}+</option>)}
        </select>
        <p className="note">{`V reLogu máš ${ownMetas().length} ponorů. V životopise se ukáže jako „${p.dives || 500}+“.`}</p>
      </Card>
      <Card title="Kontakt pro případ nouze">
        <label className="fl">Jméno<input defaultValue={p.ice?.name || ""} onBlur={(e) => saveProfile({ ice: { ...p.ice, name: e.target.value.trim() || undefined } })} /></label>
        <label className="fl">Telefon<input type="tel" defaultValue={p.ice?.phone || ""} onBlur={(e) => saveProfile({ ice: { ...p.ice, phone: e.target.value.trim() || undefined } })} /></label>
      </Card>
      <Card title="Výstroj pro životopis">
        {(["ccr", "tech", "rec"] as const).map((k) => (
          <label key={k} className="fl">{GEAR_LBL[k]}<input defaultValue={effProfile(p).gear?.[k] || ""} placeholder={k === "tech" ? "např. twinset 2 × 12 l, sidemount" : k === "rec" ? "např. 15 l, křídlo" : "např. X-CCR"} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (effProfile(p).gear?.[k] || "") || p.gear?.[k] === undefined) saveProfile({ gear: { ...effProfile(p).gear, [k]: v } }); }} /></label>
        ))}
      </Card>
      <CvCard p={effProfile(p)} />
      <Card title="Sdílet profil">
        <p className="note">Pošli profil buddymu, který používá reLog – uloží se mu k tobě jako buddymu (fotka, jméno, bio, počet ponorů a názvy certifikací). Čísla a fotky karet, pojištění ani kontakt pro případ nouze se neposílají.</p>
        <button className="btn" onClick={shareProfile}>Sdílet profil do reLogu…</button>
      </Card>
    </div>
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
  const upd = (id: string, patch: Partial<Cert>) => put(certs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const move = (i: number, d: number) => { const l = [...certs]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); put(l); };
  return (
    <Card title={`Certifikace (${certs.length})`}>
      <p className="note">Seřaď od nejvyšší – první tři se v životopise zaškrtnou samy.</p>
      {certs.map((c, i) => (
        <div key={c.id} className="cert">
          <div className="cert-h" onClick={() => setOpen(open === c.id ? null : c.id)}>
            <span className="ct"><b>{c.agency || "?"}</b> {c.level || <i className="muted">bez názvu</i>}<small>{[isoDate(c.date), c.unit, c.until ? `platné do ${isoDate(c.until)}` : ""].filter(Boolean).join(" · ")}</small></span>
            {c.photo && <img className="cert-thumb" src={c.photo} alt="" />}
            <span className="muted">{open === c.id ? "▾" : "▸"}</span>
          </div>
          {open === c.id && <CertEdit c={c} onChange={(x) => upd(c.id, x)} />}
          {open === c.id && (
            <div className="ord">
              <button className="btn ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑ Výš</button>
              <button className="btn ghost" disabled={i === certs.length - 1} onClick={() => move(i, 1)}>↓ Níž</button>
              <button className="btn danger" onClick={async () => { if (await ask(`Smazat certifikaci ${c.agency} ${c.level}?`, { danger: true })) { put(certs.filter((x) => x.id !== c.id)); setOpen(null); } }}>Smazat</button>
            </div>
          )}
        </div>
      ))}
      <button className="btn" onClick={() => { const c: Cert = { id: uid(), agency: "TDI", level: "" }; put([...certs, c]); setOpen(c.id); }}>＋ Přidat certifikaci</button>
    </Card>
  );
}

function CertEdit({ c, onChange }: { c: Cert; onChange: (p: Partial<Cert>) => void }) {
  const other = !!c.agency && !CERT_AGENCIES.includes(c.agency);
  const [oth, setOth] = useState(other);
  return (
    <div className="cert-ed">
      <label className="fl">Agentura
        <select value={oth ? "_" : c.agency} onChange={(e) => { if (e.target.value === "_") { setOth(true); onChange({ agency: "" }); } else { setOth(false); onChange({ agency: e.target.value }); } }}>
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
      {c.photo && <img className="cert-photo" src={c.photo} alt="" />}
      <div className="row">
        <button className="btn" onClick={async () => { const ph = await photoOr((f) => fitJpeg(f)); if (ph) onChange({ photo: ph }); }}>{c.photo ? "Změnit fotku karty…" : "Přidat fotku karty…"}</button>
        {c.photo && <button className="btn ghost" onClick={() => onChange({ photo: undefined })}>Odebrat fotku</button>}
      </div>
    </div>
  );
}

function CvCard({ p }: { p: Profile }) {
  const o = cvDefaults(p);
  const set = (x: Partial<CvOpts>) => saveProfile({ cv: { ...o, ...x } });
  const [prev, setPrev] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const key = JSON.stringify([o, p.updated]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(async () => { const c = await renderCv(p, o); if (!live) return; cv.current = c; setPrev(c.toDataURL("image/jpeg", 0.7)); }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [key, open]);
  const certs = p.certs || [];
  const chk = (label: string, on: boolean, f: (v: boolean) => void, dis = false, cls = "") => (
    <label className={cls}><input type="checkbox" checked={on && !dis} disabled={dis} onChange={(e) => f(e.target.checked)} />{label}</label>
  );
  return (
    <Card title="Životopis (A4)">
      {!open ? <button className="btn" onClick={() => setOpen(true)}>Připravit životopis…</button> : <>
        <div className="seg">
          <button className={o.lang === "cs" ? "on" : ""} onClick={() => set({ lang: "cs" })}>Česky</button>
          <button className={o.lang === "en" ? "on" : ""} onClick={() => set({ lang: "en" })}>English</button>
        </div>
        <div className="cv-opts">
          {chk("Fotka", o.photo, (v) => set({ photo: v }), !p.photo)}
          {certs.length > 0 && <b>Certifikace</b>}
          {certs.map((c) => chk(`${c.agency} ${c.level}`, o.certs.includes(c.id), (v) => set({ certs: v ? certs.filter((x) => x.id === c.id || o.certs.includes(x.id)).map((x) => x.id) : o.certs.filter((x) => x !== c.id) }), false, "sub"))}
          {certs.length > 0 && chk("Čísla karet", o.nums, (v) => set({ nums: v }))}
          {certs.some((c) => c.photo) && chk("Fotky karet", o.photos, (v) => set({ photos: v }))}
          {chk(`Počet ponorů${p.dives ? ` (${p.dives}+)` : ""}`, o.dives, (v) => set({ dives: v }), !p.dives)}
          {chk("Statistiky z reLogu (hodiny na CCR, dekompresní ponory, max. hloubka)", o.stats, (v) => set({ stats: v }), !ownMetas().length)}
          <b>Výstroj</b>
          {(["ccr", "tech", "rec"] as const).map((k) => chk(GEAR_LBL[k], o.gear.includes(k), (v) => set({ gear: v ? [...o.gear, k] : o.gear.filter((x) => x !== k) }), !p.gear?.[k]?.trim(), "sub"))}
          {chk("Pojištění", o.ins, (v) => set({ ins: v }), !(p.ins?.provider || p.ins?.until))}
          {chk("Číslo pojistky", o.insNum, (v) => set({ insNum: v }), !o.ins || !p.ins?.num, "sub")}
          {chk("Kontakt pro případ nouze", o.ice, (v) => set({ ice: v }), !(p.ice?.name || p.ice?.phone))}
        </div>
        {prev ? <img className="cv-prev" src={prev} alt="" style={{ aspectRatio: `${CV_W} / ${CV_H}` }} /> : <p className="muted">Kreslím náhled…</p>}
        <div className="row">
          <button className="btn" disabled={!prev} onClick={() => cv.current && shareCv(cv.current, p)}>Sdílet obrázek…</button>
          <button className="btn" disabled={!prev} onClick={() => cv.current && printCv(cv.current)}>Tisk / PDF…</button>
        </div>
        <p className="note">Tisk / PDF: v tiskovém dialogu zvol „Uložit jako PDF“, formát A4, bez okrajů.</p>
      </>}
    </Card>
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
