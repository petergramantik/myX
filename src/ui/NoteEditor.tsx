// Společný editor logbooku (lokalita, buddy, hodnocení, poznámka, počasí) pro ponor i rozpracovaný ponor.
import { useEffect, useRef, useState } from "react";
import { noteProblem, noteStars, siteCoords, type DiveNote, type Meta } from "../app/model";
import { buddyPhoto, findBuddyByName, findSiteByName, upsertBuddy, upsertSite } from "../app/store";
import { weatherAt } from "../app/weather";
import { ask } from "../app/dialog";
import { PrepCard } from "./Prep";
import { Avatar as PhotoAvatar, Card, Picker, RatingPicker, go, num, useAutoText, useStore } from "./common";
import { uD, uT, uW } from "../core/units";

export function NoteEditor({ note, onChange, pos, real, cc, diveId, noPrep }: { /** „Lahve a spotřeba“ se vykresluje jinde (detail ponoru: pod grafem profilu) */ noPrep?: boolean; note: DiveNote; onChange: (p: Partial<DiveNote>) => void; pos?: { lat?: number; lon?: number }; real?: { dil: number | null; o2: number | null }; cc?: boolean; diveId?: string }) {
  return (
    <>
      <BLPanel note={note} onChange={onChange} pos={pos} />
      {!noPrep && <PrepCard prep={note.prep} real={real} cc={cc} diveId={diveId} onChange={(prep) => onChange({ prep })} />}
      <RatingCard note={note} onChange={onChange} />
    </>
  );
}

/** Hodnocení a poznámka k ponoru. */
export function RatingCard({ note, onChange }: { note: DiveNote; onChange: (p: Partial<DiveNote>) => void }) {
  const [text, setText, flush] = useAutoText(note.note, (v) => onChange({ note: v }));
  return (
    <Card title="Hodnocení">
      <RatingPicker stars={noteStars(note)} problem={noteProblem(note)} onChange={onChange} />
      <h3 className="subh">Poznámka</h3>
      <textarea value={text} rows={4} placeholder="Jak se ponor povedl, viditelnost, co jste viděli, problémy…" onChange={(e) => setText(e.target.value)} onBlur={flush} />
    </Card>
  );
}

export const PinIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="currentColor" fillOpacity=".25" /><circle cx="12" cy="9.5" r="2.5" fill="currentColor" />
  </svg>
);

const WX_ICON = (c: number) => (c === 0 ? "☀️" : c <= 2 ? "⛅" : c === 3 ? "☁️" : c <= 48 ? "🌫️" : c <= 67 || (c >= 80 && c <= 82) ? "🌧️" : c <= 77 || c === 85 || c === 86 ? "🌨️" : "⛈️");
const COLORS = ["#4fc3f7", "#81c784", "#ffb74d", "#ba68c8", "#f06292", "#4db6ac", "#9575cd", "#e57373"];
const initials = (n: string) => { const w = n.trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0].slice(0, 1)).toUpperCase(); };
const colorOf = (id: string) => COLORS[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const tried = new Set<string>();

/** Dlouhé podržení (600 ms) – krátké klepnutí zavolá onTap. */
function useHold(onTap: () => void, onHold?: () => void) {
  const t = useRef<number | null>(null), held = useRef(false);
  const clear = () => { if (t.current) clearTimeout(t.current); t.current = null; };
  return {
    onPointerDown: () => { held.current = false; if (onHold) t.current = window.setTimeout(() => { held.current = true; onHold(); }, 600); },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent) => { if (onHold) e.preventDefault(); },
    onClick: () => { if (!held.current) onTap(); },
  };
}

function Avatar({ id, name, sub, photo, onRemove }: { id: string; name: string; sub: string; photo?: string; onRemove?: () => void }) {
  const h = useHold(() => go({ t: "buddy", id }), onRemove && (async () => { if (await ask(`Odebrat parťáka ${name} z ponoru?`, { ok: "Odebrat" })) onRemove(); }));
  // fotka parťáka (vlastní, jinak ze sdíleného profilu), bez ní barva a iniciály (A184)
  return <button className="bl-av" {...h}><i style={{ background: colorOf(id) }}>{photo ? <img src={photo} alt="" /> : initials(name)}</i><span>{name.split(/\s+/)[0]}</span><small>{sub}</small></button>;
}

/** Panel B&L: lokalita (hlavička karty), počasí, parťáci. Bez onChange jen ke čtení.
 *  S page = „stránka logbooku“ (režim Log): místo proužku počasí obsah page, nadpisy sekcí, hodnocení a poznámka uvnitř, patička foot. */
export function BLPanel({ note, onChange, pos, meta, diveId, page, foot }: { note: DiveNote; onChange?: (p: Partial<DiveNote>) => void; pos?: { lat?: number; lon?: number }; meta?: Meta; diveId?: string; page?: React.ReactNode; foot?: React.ReactNode }) {
  const st = useStore();
  const lb = st.lb;
  const [add, setAdd] = useState(false);
  const site = note.siteId ? lb.sites[note.siteId] : undefined;
  const w = note.weather;
  // počasí v čase začátku ponoru dotáhnout jednou (lokalita s polohou, ponor bez uloženého počasí)
  useEffect(() => {
    if (!onChange || !diveId || !meta || w || !site || tried.has(diveId) || !navigator.onLine) return;
    const c = siteCoords(site); if (!c) return;
    tried.add(diveId);
    weatherAt(c.lat, c.lon, meta.start).then((x) => { if (x) onChange({ weather: x }); }).catch(() => {});
  }, [diveId, site?.id, site && siteCoords(site)?.lat, !!w]);
  // nejčastější lokality a buddy (počet ponorů, při shodě novější použití)
  const top = (pick: (n: DiveNote) => string[]) => {
    const cnt = new Map<string, { n: number; last: number }>();
    for (const n of [...Object.values(lb.notes), ...Object.values(lb.drafts)]) for (const id of pick(n)) {
      const c = cnt.get(id) || { n: 0, last: 0 };
      cnt.set(id, { n: c.n + 1, last: Math.max(c.last, n.updated || 0) });
    }
    return [...cnt].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last).map(([id]) => id);
  };
  const sp = site?.sp;
  const sub = [sp?.type, sp?.maxDepth ? `max ${uD(sp.maxDepth, String)}` : "", sp?.region].filter(Boolean).join(" · ");
  // pořadí ponoru na lokalitě (u rozpracovaného ponoru počet dosavadních)
  const here = site ? st.metas.filter((m) => lb.notes[m.id]?.siteId === site.id && (!meta || m.start <= meta.start)).length : 0;
  const together = (b: string) => Object.values(lb.notes).filter((n) => n.buddyIds?.includes(b)).length;
  const siteHold = useHold(() => { if (site && !st.guest) go({ t: "site", id: site.id }); }, onChange && site ? async () => { if (await ask(`Odebrat lokalitu ${site.name} z ponoru?`, { ok: "Odebrat" })) onChange({ siteId: undefined }); } : undefined);
  const siteItems = Object.values(lb.sites).map((s) => ({ id: s.id, name: s.name }));
  const buddyItems = Object.values(lb.buddies).filter((b) => !note.buddyIds.includes(b.id)).map((b) => ({ id: b.id, name: b.name }));
  const topSites = top((n) => (n.siteId ? [n.siteId] : [])).filter((id) => lb.sites[id]).slice(0, 3);
  const topBuddies = top((n) => n.buddyIds || []).filter((id) => lb.buddies[id] && !note.buddyIds.includes(id)).slice(0, 3);
  const water = meta?.sum?.tempMin;
  const buddies = <>
      {page && <div className="lp-lab">Parťáci</div>}
      <div className={"bl-bud" + (page ? " lp" : "")}>
        {note.buddyIds.map((b) => lb.buddies[b] && <Avatar key={b} id={b} name={lb.buddies[b].name} photo={buddyPhoto(lb.buddies[b])} sub={`spolu ${together(b)}×`} onRemove={onChange && (() => onChange({ buddyIds: note.buddyIds.filter((x) => x !== b) }))} />)}
        {onChange && <button className={"bl-av add" + (add ? " on" : "")} onClick={() => setAdd(!add)}><i>＋</i><span>přidat</span></button>}
        {!onChange && !note.buddyIds.length && <span className="muted small">bez parťáků</span>}
      </div>
      {onChange && add && (
        <div className="bl-add">
          <Picker items={buddyItems} placeholder="Přidat parťáka" onPick={(bid) => onChange({ buddyIds: [...note.buddyIds, bid] })}
            onCreate={async (name) => { const b = findBuddyByName(name) || (await upsertBuddy({ name })); onChange({ buddyIds: [...new Set([...note.buddyIds, b.id])] }); }} />
          {topBuddies.length > 0 && <div className="quick">{topBuddies.map((id) => <button key={id} className="btn small bud-q" onClick={() => onChange({ buddyIds: [...note.buddyIds, id] })}><PhotoAvatar src={buddyPhoto(lb.buddies[id])} name={lb.buddies[id].name} size={20} />{lb.buddies[id].name}</button>)}</div>}
        </div>
      )}
  </>;
  return (
    <section className="card bl">
      {page ? <>
        {/* stránka logbooku: bez hlavičky lokality (název je nad panelem); nahoře výběr lokality (počasí je dole) */}
        {!site && onChange && <div className="lp-sec">
          <div className="lp-lab">Lokalita</div>
          <Picker items={siteItems} placeholder="Napiš název lokality" onPick={(sid) => onChange({ siteId: sid })}
            onCreate={async (name) => { const s = findSiteByName(name) || (await upsertSite({ name, lat: pos?.lat, lon: pos?.lon })); onChange({ siteId: s.id }); }} />
          {topSites.length > 0 && <div className="quick">{topSites.map((id) => <button key={id} className="btn small" onClick={() => onChange({ siteId: id })}>{lb.sites[id].name}</button>)}</div>}
        </div>}
      </> : site ? (
        <button className="bl-site" {...siteHold}>
          <span className="bl-pin"><PinIcon /></span>
          <span className="bl-sn"><b>{site.name}</b>{sub && <small>{sub}</small>}</span>
          {here > 0 && <span className="bl-cnt"><b>{here}.</b><small>{meta ? "ponor zde" : "ponorů zde"}</small></span>}
        </button>
      ) : (
        <div className="bl-site empty">
          <span className="bl-pin"><PinIcon /></span>
          {onChange ? <div className="bl-pick">
            <Picker items={siteItems} placeholder="Napiš název lokality" onPick={(sid) => onChange({ siteId: sid })}
              onCreate={async (name) => { const s = findSiteByName(name) || (await upsertSite({ name, lat: pos?.lat, lon: pos?.lon })); onChange({ siteId: s.id }); }} />
            {topSites.length > 0 && <div className="quick">{topSites.map((id) => <button key={id} className="btn small" onClick={() => onChange({ siteId: id })}>{lb.sites[id].name}</button>)}</div>}
          </div> : <span className="muted">lokalita nezadaná</span>}
        </div>
      )}
      {page}
      {!page && (w || water != null) && (
        <div className="bl-wx">
          {w && <><span>{WX_ICON(w.code)} <b>{uT(w.temp, (n) => num(n, 0))}</b></span><span>💨 <b>{uW(w.wind, (n) => num(n, 0))}</b></span><span>🧭 <b>{num(w.pressure, 0)} hPa</b></span></>}
          {water != null && <span className="bl-water">voda <b>{uT(water, String)}</b></span>}
        </div>
      )}
      {!page && buddies}
      {page && <div className="lp-sec">
        <div className="lp-lab">Hodnocení a poznámka</div>
        {onChange ? <PageRating note={note} onChange={onChange} /> : <>{(noteStars(note) || noteProblem(note)) && <RatingPicker stars={noteStars(note)} problem={noteProblem(note)} onChange={() => {}} readOnly />}{note.note && <p className="pre">{note.note}</p>}</>}
      </div>}
      {page && buddies}
      {page && <>
        {site && (w ? (
          <div className="lp-wx" onClick={() => { if (!st.guest) go({ t: "site", id: site.id }); }}>
            <span className="lp-pin"><PinIcon size={18} /></span>
            <span>{WX_ICON(w.code)} <b>{uT(w.temp, (n) => num(n, 0))}</b></span><span>💨 <b>{uW(w.wind, (n) => num(n, 0))}</b></span><span>🧭 <b>{num(w.pressure, 0)} hPa</b></span>
          </div>
        ) : !siteCoords(site) && onChange && !st.guest ? (
          <a className="lp-wx link" onClick={() => go({ t: "site", id: site.id, fix: true })}>
            <span className="lp-pin"><PinIcon size={18} /></span><span>Lokalita nemá polohu</span><b>Doplnit ›</b>
          </a>
        ) : null)}
      </>}
      {foot && <div className="lp-foot">{foot}</div>}
    </section>
  );
}

function PageRating({ note, onChange }: { note: DiveNote; onChange: (p: Partial<DiveNote>) => void }) {
  const [text, setText, flush] = useAutoText(note.note, (v) => onChange({ note: v }));
  return <>
    <RatingPicker stars={noteStars(note)} problem={noteProblem(note)} onChange={onChange} />
    <textarea value={text} rows={3} placeholder="Jak se ponor povedl, viditelnost, co jste viděli, problémy…" onChange={(e) => setText(e.target.value)} onBlur={flush} />
  </>;
}

export { WX_ICON };
