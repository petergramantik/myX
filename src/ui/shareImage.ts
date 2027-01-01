// Sdílení ponoru jako obrázku (WhatsApp, Messenger…): základní údaje, profil ponoru, plyny, u CC setpointy, CO₂ a scrubber.
// Kreslí se do canvasu (text mimo DOM → překlad přes tr). Bez náhledu; co se vynechá, určují vypínače v Nastavení → Sdílení.
import { appUrl } from "../app/appurl";
import { LOC, tr } from "../app/i18n";
import { co2State, noteProblem, noteStars, type Meta } from "../app/model";
import { starsText } from "./common";
import { compModel, getState, loadDive, myNum, rigInfo, toast } from "../app/store";
import { isCC } from "../core/rig";
import { obUse } from "./Dives";
import { numQ, uD, uP, uT } from "../core/units";

const W = 1080, H = 1350, PAD = 56;
const C = { bg: "#0b1626", panel: "#13223a", panel2: "#1a2d4a", line: "#24395c", fg: "#e8eef7", muted: "#8fa3bf", accent: "#4fc3f7", warn: "#ffb74d", ok: "#66bb6a", po2: "#81c784" };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const nf = (v: number, k = 1) => v.toLocaleString(LOC, { maximumFractionDigits: k });
const hm = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")} min`;

/** Volby obrázku z nastavení (výchozí: vše zapnuto). */
export function shareImgOpts() {
  const o = getState().lb.settings.shareImg || {};
  return { site: o.site !== false, buddies: o.buddies !== false, note: o.note !== false };
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = C.fg, weight = 400, align: CanvasTextAlign = "left") {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = "alphabetic";
  g.fillText(s, x, y);
}
/** Text zkrácený na šířku (…). */
function fit(g: CanvasRenderingContext2D, s: string, size: number, weight: number, max: number): string {
  g.font = `${weight} ${size}px ${FONT}`;
  if (g.measureText(s).width <= max) return s;
  let t = s; while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}
/** Zalomení textu do řádků (max. n). */
function wrap(g: CanvasRenderingContext2D, s: string, size: number, max: number, n: number): string[] {
  g.font = `400 ${size}px ${FONT}`;
  const out: string[] = []; let line = "";
  for (const w of s.replace(/\s+/g, " ").trim().split(" ")) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > max && line) { out.push(line); line = w; if (out.length === n) break; } else line = t;
  }
  if (out.length < n && line) out.push(line);
  if (out.length === n && s.length > out.join(" ").length + 1) out[n - 1] = fit(g, out[n - 1] + "…", size, 400, max);
  return out;
}
function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
}

/** Nakreslí obrázek ponoru do canvasu. */
export async function drawDiveImage(meta: Meta): Promise<HTMLCanvasElement> {
  const st = getState(), lb = st.lb, opt = shareImgOpts();
  const note = lb.notes[meta.id];
  const d = await loadDive(meta.id);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);

  // záhlaví: logo a ponor
  let y = PAD + 40;
  text(g, "re", PAD, y, 46, C.fg, 800);
  g.font = `800 46px ${FONT}`; const rw = g.measureText("re").width;
  text(g, "Log", PAD + rw, y, 46, C.accent, 800);
  const when = new Date(meta.start * 1000).toLocaleString(LOC, { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
  text(g, when, W - PAD, y, 32, C.muted, 500, "right");

  // místo, parťáci, přístroj
  y += 78;
  const site = opt.site && note?.siteId ? lb.sites[note.siteId]?.name : "";
  const title = site ? site : tr(`Ponor ${myNum(meta.id) || meta.num}`);
  text(g, fit(g, title, 58, 800, W - 2 * PAD), PAD, y, 58, C.fg, 800);
  const buds = opt.buddies ? (note?.buddyIds || []).map((b) => lb.buddies[b]?.name).filter(Boolean) as string[] : [];
  const cc = isCC(meta.h);
  const rig = rigInfo(meta.h.serial, meta.id, meta.h).rig || (cc ? "CCR" : "OC");
  const comp = compModel(meta.model) || "";
  y += 50;
  text(g, fit(g, [site ? tr(`Ponor ${myNum(meta.id) || meta.num}`) : "", buds.length ? tr("s") + " " + buds.join(", ") : "", [rig, comp].filter(Boolean).join(" · ")].filter(Boolean).join("  ·  "), 32, 400, W - 2 * PAD), PAD, y, 32, C.muted);

  // velké hodnoty 3 × 2
  y += 34;
  const tiles: [string, string][] = [
    [tr("Max. hloubka"), `${uD(meta.h.maxDepth, nf)}`],
    [tr("Čas"), `${Math.round(meta.h.diveTimeS / 60)} min`],
    [tr("Prům. hloubka"), `${uD(meta.sum.avgDepth, nf)}`],
    [tr("Voda"), `${uT(meta.sum.tempMin, (n) => nf(n, 0))}`],
    [tr("Deko"), meta.sum.decoMin ? `${meta.sum.decoMin} min` : tr("bez deko")],
    [tr("Max. TTS"), meta.sum.ttsMax ? `${meta.sum.ttsMax} min` : "–"],
  ];
  const tw = (W - 2 * PAD - 2 * 20) / 3, th = 138;
  tiles.forEach(([k, v], i) => {
    const x = PAD + (i % 3) * (tw + 20), ty = y + Math.floor(i / 3) * (th + 20);
    rrect(g, x, ty, tw, th, 22, C.panel2);
    text(g, k, x + 24, ty + 44, 28, C.muted, 500);
    text(g, fit(g, v, 54, 800, tw - 40), x + 24, ty + 110, 54, C.fg, 800);
  });
  y += 2 * th + 20 + 36;

  // profil ponoru (hloubka; u CC tenká čára pO₂)
  const ch = 330, cx = PAD, cw = W - 2 * PAD;
  rrect(g, cx, y, cw, ch, 22, C.panel, C.line);
  const s = d.s, T = Math.max(1, d.h.diveTimeS), D = Math.max(5, Math.ceil(meta.h.maxDepth / 10) * 10);
  const px = (t: number) => cx + 24 + (t / T) * (cw - 48), py = (m: number) => y + 24 + (m / D) * (ch - 70);
  const idx = s.t.map((_, i) => i).filter((i) => s.t[i] <= T);
  g.beginPath(); g.moveTo(px(0), py(0));
  for (const i of idx) g.lineTo(px(s.t[i]), py(s.depth[i]));
  g.lineTo(px(T), py(0)); g.closePath();
  const grad = g.createLinearGradient(0, y, 0, y + ch); grad.addColorStop(0, "rgba(79,195,247,0.45)"); grad.addColorStop(1, "rgba(79,195,247,0.05)");
  g.fillStyle = grad; g.fill();
  g.beginPath(); idx.forEach((i, k) => (k ? g.lineTo(px(s.t[i]), py(s.depth[i])) : g.moveTo(px(s.t[i]), py(s.depth[i])))); g.strokeStyle = C.accent; g.lineWidth = 4; g.stroke();
  // deko zastávky
  g.strokeStyle = C.warn; g.lineWidth = 6;
  for (let k = 1; k < idx.length; k++) {
    const i = idx[k], j = idx[k - 1];
    if (s.stop[i] > 0 && s.depth[i] <= s.stop[i] + 3) { g.beginPath(); g.moveTo(px(s.t[j]), py(s.depth[j])); g.lineTo(px(s.t[i]), py(s.depth[i])); g.stroke(); }
  }
  if (cc) {
    const pp = (v: number) => y + ch - 46 - (Math.min(1.8, v) / 1.8) * (ch - 90);
    g.beginPath(); idx.forEach((i, k) => (k ? g.lineTo(px(s.t[i]), pp(s.ppo2[i])) : g.moveTo(px(s.t[i]), pp(s.ppo2[i])))); g.strokeStyle = C.po2; g.lineWidth = 2; g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1;
  }
  text(g, `${uD(D, String)}`, cx + 24, y + ch - 14, 24, C.muted);
  text(g, `${Math.round(T / 60)} min`, cx + cw - 24, y + ch - 14, 24, C.muted, 400, "right");
  const leg = [cc ? tr("pO₂") : "", meta.sum.decoMin ? tr("deko zastávky") : ""].filter(Boolean);
  if (leg.length) {
    let lx = cx + cw / 2 - 120;
    if (cc) { g.fillStyle = C.po2; g.fillRect(lx, y + ch - 24, 26, 4); text(g, tr("pO₂"), lx + 34, y + ch - 14, 24, C.muted); lx += 120; }
    if (meta.sum.decoMin) { g.fillStyle = C.warn; g.fillRect(lx, y + ch - 25, 26, 6); text(g, tr("deko zastávky"), lx + 34, y + ch - 14, 24, C.muted); }
  }
  y += ch + 54;

  // plyny a CC údaje
  const rows: [string, string][] = [];
  const mixes = meta.sum.gases.map((x) => x.mix).join(", ");
  if (mixes) rows.push([cc ? tr("Diluent / plyny") : tr("Plyny"), mixes]);
  const dil = obUse("dil", meta, note), o2 = obUse("o2", meta, note);
  if (dil && dil.bar > 0) rows.push([cc ? tr("Diluent") : tr("Lahev"), `${numQ("pressure", dil.start, String)} → ${uP(dil.end, String)}`]);
  if (cc) {
    if (o2 && o2.bar > 0) rows.push([tr("O₂"), `${numQ("pressure", o2.start, String)} → ${uP(o2.end, String)}`]);
    const sps = [...new Set(meta.sum.sp.map((x) => x.to).filter((v) => v >= 0.3))].sort((a, b) => a - b);
    if (sps.length) rows.push([tr("Setpoint"), sps.map((v) => nf(v, 2)).join(" / ")]);
    if (meta.sum.co2Max != null && co2State(meta, note) === "ok") rows.push([tr("Max. CO₂"), `${nf(meta.sum.co2Max, 1)} mbar`]);
    if (meta.h.scrub && meta.h.scrub.totalMin > 0) rows.push([tr("Scrubber"), `${hm(meta.h.scrub.leftStartMin)} → ${hm(meta.h.scrub.leftEndMin)}`]);
  }
  for (const [k, v] of rows.slice(0, 6)) {
    text(g, k, PAD, y, 32, C.muted, 500);
    text(g, fit(g, v, 34, 700, W - 2 * PAD - 330), W - PAD, y, 34, C.fg, 700, "right");
    g.fillStyle = C.line; g.fillRect(PAD, y + 18, W - 2 * PAD, 2);
    y += 58;
  }

  // hodnocení a poznámka
  // A194: hvězdičky a příznak problému na vlastním řádku nad poznámkou
  const nt = opt.note ? (note?.note || "").trim() : "";
  const ns = noteStars(note), pr = noteProblem(note);
  if (ns || pr || nt) {
    y += 14;
    if (ns || pr) { text(g, (ns ? starsText(ns) : "") + (pr ? (ns ? "  " : "") + "⚠️" : ""), PAD, y + 4, 36, "#ffc107"); y += 52; }
    const lines = nt ? wrap(g, nt, 32, W - 2 * PAD, Math.max(1, Math.floor((H - 110 - y) / 42))) : [];
    lines.forEach((l, i) => text(g, l, PAD, y + i * 42, 32, C.fg));
  }

  // patička
  text(g, `reLog · ${appUrl().replace(/^https?:\/\//, "").replace(/\/$/, "")}`, W / 2, H - 40, 26, C.muted, 500, "center");
  return cv;
}

/** Vytvoří obrázek ponoru a pošle ho přes systémové sdílení (jinak uloží). */
export async function shareDiveImage(meta: Meta) {
  try {
    const cv = await drawDiveImage(meta);
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/png"));
    if (!blob) throw new Error(tr("obrázek se nepodařilo vytvořit"));
    const name = `reLog-${myNum(meta.id) || meta.num}.png`;
    const f = new File([blob], name, { type: "image/png" });
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(tr(`Uloženo: ${name}`));
  } catch (e) { toast(tr(`Sdílení se nepovedlo: ${(e as Error).message}`)); }
}
