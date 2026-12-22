// N16: potápěčský životopis na 1 × A4 – kreslí se do canvasu (bílý podklad pro tisk), česky nebo anglicky
// podle volby v exportu (nezávisle na jazyce aplikace). Výstup: obrázek PNG ke sdílení, nebo tisk / PDF.
import type { Cert, CvOpts, Profile } from "../app/model";
import { fmtDives } from "../app/model";
import { diveTotals, ownLb, ownMetas, toast } from "../app/store";
import { appUrl } from "../app/appurl";
import { imgOf } from "../app/photo";
import { imperial } from "../core/units";

export const CV_W = 1240, CV_H = 1754; // A4 při 150 dpi
const M = 90, LG = 170, FOOT = 50 + LG + 20;
const C = { fg: "#14202e", muted: "#5d6b7c", accent: "#0277bd", line: "#d5dde6", soft: "#eef4f9" };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const T = {
  cs: { cv: "Potápěčský životopis", certs: "Certifikace", ins: "Pojištění", gear: "Výstroj", stats: "Statistiky z logbooku", ice: "Kontakt pro případ nouze", dives: "ponorů", until: "platné do", policy: "č. pojistky", hotline: "nouzová linka", unit: "přístroj", card: "č.", ccrH: "Na CCR", decoN: "Dekompresní ponory", maxD: "Max. hloubka", logged: "Ponory v logbooku", made: "Vytvořeno v reLogu", h: "h", phone: "telefon", ofCcr: "z toho CCR", total: "Ponorů celkem" },
  en: { cv: "Diver CV", certs: "Certifications", ins: "Insurance", gear: "Equipment", stats: "Logbook statistics", ice: "Emergency contact", dives: "dives", until: "valid until", policy: "policy no.", hotline: "hotline", unit: "unit", card: "no.", ccrH: "On CCR", decoN: "Deco dives", maxD: "Max depth", logged: "Logged dives", made: "Created with reLog", h: "h", phone: "phone", ofCcr: "of which CCR", total: "Total dives" },
};
export const GEAR_LBL: Record<"ccr" | "tech" | "rec", string> = { ccr: "CCR", tech: "OC TECH", rec: "OC Rekre" };
const GEAR_EN: Record<"ccr" | "tech" | "rec", string> = { ccr: "CCR", tech: "OC Tech", rec: "OC Recreational" };

/** Výchozí volby exportu; certifikace: první 3 v pořadí profilu. */
export function cvDefaults(p: Profile): Required<Omit<CvOpts, "certs">> & { certs: string[] } {
  const o = p.cv || {};
  return {
    lang: o.lang || "cs", bio: o.bio ?? true, certs: o.certs ?? (p.certs || []).slice(0, 3).map((c) => c.id), photos: o.photos ?? true, nums: o.nums ?? true,
    ins: o.ins ?? false, insNum: o.insNum ?? false, dives: o.dives ?? true, stats: o.stats ?? false, gear: o.gear ?? (["ccr", "tech", "rec"] as const).filter((k) => p.gear?.[k]?.trim()),
    ice: o.ice ?? false, photo: o.photo ?? true,
  };
}

/** Statistiky z mého logbooku: hodiny na CCR, dekompresní ponory, max. hloubka. */
export function cvStats(p?: Profile) {
  const ms = ownMetas(), t = diveTotals(p);
  return { n: t.total, ccrH: t.ccrH, deco: ms.filter((m) => (m.sum.decoMin || 0) > 0).length, maxD: ms.reduce((a, m) => Math.max(a, m.h.maxDepth), 0) };
}

const fmtDate = (d: string | undefined, lang: "cs" | "en") => {
  if (!d) return "";
  const t = new Date(d + "T12:00:00");
  return isNaN(+t) ? d : t.toLocaleDateString(lang === "cs" ? "cs-CZ" : "en-GB", { day: "numeric", month: lang === "cs" ? "numeric" : "short", year: "numeric" });
};

function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = C.fg, weight = 400, align: CanvasTextAlign = "left") {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = "alphabetic"; g.fillText(s, x, y);
}
function fit(g: CanvasRenderingContext2D, s: string, size: number, weight: number, max: number): string {
  g.font = `${weight} ${size}px ${FONT}`;
  if (g.measureText(s).width <= max) return s;
  let t = s; while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}
function wrap(g: CanvasRenderingContext2D, s: string, size: number, max: number, n: number): string[] {
  g.font = `400 ${size}px ${FONT}`;
  const out: string[] = [];
  for (const para of s.split(/\n+/)) {
    let line = "";
    for (const w of para.replace(/\s+/g, " ").trim().split(" ")) {
      const t = line ? line + " " + w : w;
      if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
  }
  if (out.length > n) { const cut = out.slice(0, n); cut[n - 1] = fit(g, cut[n - 1] + "…", size, 400, max); return cut; }
  return out;
}
function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Nakreslí životopis; vrací canvas A4. */
export async function renderCv(p: Profile, o: ReturnType<typeof cvDefaults>): Promise<HTMLCanvasElement> {
  const L = T[o.lang];
  const c = document.createElement("canvas"); c.width = CV_W; c.height = CV_H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, CV_W, CV_H);
  g.fillStyle = C.accent; g.fillRect(0, 0, CV_W, 14);
  const certs = (p.certs || []).filter((x) => o.certs.includes(x.id));
  let y = M;

  // záhlaví: fotka, jméno, nejvyšší certifikace, počet ponorů
  let tx = M;
  const ph = o.photo && p.photo ? await imgOf(p.photo) : null;
  if (ph) {
    const s = 200;
    g.save(); g.beginPath(); g.arc(M + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); g.clip(); g.drawImage(ph, M, y, s, s); g.restore();
    g.strokeStyle = C.line; g.lineWidth = 3; g.beginPath(); g.arc(M + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); g.stroke();
    tx = M + s + 44;
  }
  const dt = diveTotals(p);
  const badgeW = o.dives && dt.total ? 250 : 0;
  const nameMax = CV_W - M - tx - (badgeW ? badgeW + 24 : 0);
  txt(g, L.cv.toUpperCase(), tx, y + 34, 22, C.accent, 700);
  txt(g, fit(g, p.name || ownLb().settings.myName || "", 62, 700, nameMax), tx, y + 108, 62, C.fg, 700);
  if (certs[0]) txt(g, fit(g, `${certs[0].agency} · ${certs[0].level}`, 30, 400, nameMax), tx, y + 156, 30, C.muted);
  if (badgeW) {
    const bx = CV_W - M - badgeW, by = y + 20;
    const bh = dt.ccr ? 178 : 150;
    g.fillStyle = C.soft; rrect(g, bx, by, badgeW, bh, 18); g.fill();
    txt(g, fit(g, fmtDives(dt.total, p.divesMode), 64, 800, badgeW - 20), bx + badgeW / 2, by + 84, 64, C.accent, 800, "center");
    txt(g, L.dives, bx + badgeW / 2, by + 120, 26, C.muted, 600, "center");
    if (dt.ccr) txt(g, `${L.ofCcr} ${fmtDives(dt.ccr, p.divesMode)}`, bx + badgeW / 2, by + 156, 23, C.fg, 600, "center");
  }
  y += Math.max(ph ? 226 : 180, badgeW ? (dt.ccr ? 178 : 150) + 44 : 0);

  // bio
  const bio = o.bio ? (o.lang === "en" && p.bioEn?.trim()) || p.bio?.trim() : "";
  if (bio) {
    const lines = wrap(g, bio, 27, CV_W - 2 * M, 7);
    for (const l of lines) { txt(g, l, M, y + 27, 27, C.fg); y += 39; }
    y += 10;
  }

  // nadpis části: 12 + 54 px
  const head = (title: string, x: number, w: number, yy: number) => {
    txt(g, title.toUpperCase(), x, yy + 36, 22, C.accent, 700);
    g.fillStyle = C.line; g.fillRect(x, yy + 48, w, 2);
  };
  const section = (title: string) => { head(title, M, CV_W - 2 * M, y); y += 66; };
  /** Části ve sloupcích vedle sebe (Statistiky | Výstroj, Pojištění | Kontakt); řádek bez popisku = tučně. */
  type Col = [string, [string, string][]];
  const ROW = 40;
  const colsH = (cols: Col[]) => (cols.length ? 66 + ROW * Math.max(...cols.map(([, r]) => r.length)) : 0);
  const drawCols = (cols: Col[]) => {
    if (!cols.length) return;
    const gap = 50, w = cols.length > 1 ? (CV_W - 2 * M - gap) / 2 : CV_W - 2 * M;
    cols.forEach(([title, rows], ci) => {
      const x = M + ci * (w + gap);
      head(title, x, w, y);
      let yy = y + 66;
      const kw = Math.max(0, ...rows.map(([k]) => { g.font = `600 23px ${FONT}`; return k ? g.measureText(k).width + 18 : 0; }));
      for (const [k, v] of rows) {
        if (!k) txt(g, fit(g, v, 26, 700, w), x, yy + 26, 26, C.fg, 700);
        else { txt(g, k, x, yy + 26, 23, C.muted, 600); txt(g, fit(g, v, 25, 400, w - kw), x + kw, yy + 26, 25, C.fg); }
        yy += ROW;
      }
    });
    y += colsH(cols);
  };

  // certifikace
  if (certs.length) {
    section(L.certs);
    for (const x of certs) {
      txt(g, fit(g, x.agency, 26, 700, 170), M, y + 27, 26, C.fg, 700);
      const right = [x.date ? fmtDate(x.date, o.lang) : "", o.nums && x.num ? `${L.card} ${x.num}` : ""].filter(Boolean).join(" · ");
      g.font = `400 22px ${FONT}`;
      const rw = right ? g.measureText(right).width : 0;
      const lvl = x.level + (x.unit ? ` (${x.unit})` : "") + (x.until ? ` · ${L.until} ${fmtDate(x.until, o.lang)}` : "");
      txt(g, fit(g, lvl, 26, 400, CV_W - 2 * M - 190 - rw - 20), M + 190, y + 27, 26, C.fg);
      if (right) txt(g, right, CV_W - M, y + 27, 22, C.muted, 400, "right");
      y += 38;
    }
  }

  // ostatní části – jejich výška kvůli místu pro fotky karet
  const st = o.stats ? cvStats(p) : null;
  const gear = o.gear.filter((k) => p.gear?.[k]?.trim());
  const insOk = o.ins && !!(p.ins?.provider || p.ins?.until);
  const iceOk = o.ice && !!(p.ice?.name || p.ice?.phone);
  // spodní části ve dvou blocích po dvou sloupcích
  const dep = st ? (imperial() ? `${Math.round(st.maxD * 3.28084)} ft` : `${Math.round(st.maxD)} m`) : "";
  const stRows: [string, string][] = st ? [...(badgeW ? [] : [[L.total, fmtDives(st.n, p.divesMode)] as [string, string]]), ...(st.ccrH > 0 ? [[L.ccrH, `${Math.round(st.ccrH)} ${L.h}`] as [string, string]] : []), [L.decoN, String(st.deco)], [L.maxD, dep]] : [];
  const gearRows: [string, string][] = gear.map((k) => [o.lang === "cs" ? GEAR_LBL[k] : GEAR_EN[k], p.gear![k]!.trim()]);
  const insRows: [string, string][] = insOk ? [...(p.ins?.provider ? [["", p.ins.provider] as [string, string]] : []), ...(p.ins?.until ? [[L.until, fmtDate(p.ins.until, o.lang)] as [string, string]] : []), ...(o.insNum && p.ins?.num ? [[L.policy, p.ins.num] as [string, string]] : []), ...(p.ins?.phone ? [[L.hotline, p.ins.phone] as [string, string]] : [])] : [];
  const iceRows: [string, string][] = iceOk ? [...(p.ice?.name ? [["", p.ice.name] as [string, string]] : []), ...(p.ice?.phone ? [[L.phone, p.ice.phone] as [string, string]] : [])] : [];
  const blk1 = ([[L.stats, stRows], [L.gear, gearRows]] as Col[]).filter(([, r]) => r.length);
  const blk2 = ([[L.ins, insRows], [L.ice, iceRows]] as Col[]).filter(([, r]) => r.length);
  const restH = colsH(blk1) + colsH(blk2);

  // fotky karet zaškrtnutých certifikací
  const pics = o.photos ? certs.filter((x) => x.photo) : [];
  if (pics.length) {
    const avail = CV_H - FOOT - restH - y - 30;
    const cols = 3, gap = 24, cw = (CV_W - 2 * M - gap * (cols - 1)) / cols;
    const rows = Math.ceil(pics.length / cols);
    const chMax = cw / 1.586;
    const ch = Math.min(chMax, (avail - gap * (rows - 1)) / rows);
    if (ch > 90) {
      y += 20;
      for (let i = 0; i < pics.length; i++) {
        const im = await imgOf(pics[i].photo!);
        if (!im) continue;
        const cx = M + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap);
        const k = Math.min(cw / im.naturalWidth, ch / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        g.save(); rrect(g, cx + (cw - w) / 2, cy + (ch - h) / 2, w, h, 12); g.clip();
        g.drawImage(im, cx + (cw - w) / 2, cy + (ch - h) / 2, w, h); g.restore();
        g.strokeStyle = C.line; g.lineWidth = 2; rrect(g, cx + (cw - w) / 2, cy + (ch - h) / 2, w, h, 12); g.stroke();
      }
      y += rows * ch + (rows - 1) * gap + 10;
    }
  }

  drawCols(blk1);
  drawCols(blk2);

  // patička: logo reLogu vpravo dole, vlevo od něj adresa a datum
  const logo = await imgOf("icons/icon-512.png");
  if (logo) g.drawImage(logo, CV_W - M - LG, CV_H - 50 - LG, LG, LG);
  const fy = CV_H - 50 - LG / 2, fx = CV_W - M - (logo ? LG + 30 : 0);
  g.fillStyle = C.line; g.fillRect(M, fy, fx - M, 2);
  const host = appUrl().replace(/^https?:\/\//, "").replace(/\/$/, "");
  txt(g, `${L.made}${host ? " · " + host : ""}`, fx, fy + 44, 24, C.muted, 600, "right");
  txt(g, new Date().toLocaleDateString(o.lang === "cs" ? "cs-CZ" : "en-GB"), fx, fy + 78, 20, C.muted, 400, "right");
  return c;
}

const cvName = (p: Profile) => `zivotopis-${(p.name || "potapec").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").toLowerCase()}.png`;

/** Sdílení životopisu jako obrázku (jinak uložení). */
export async function shareCv(c: HTMLCanvasElement, p: Profile) {
  const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/png"));
  if (!blob) { toast("Obrázek se nepodařilo vytvořit"); return; }
  const f = new File([blob], cvName(p), { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: p.name || "CV" }); return; }
  } catch (e) { if ((e as Error).name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Uloženo: ${f.name}`);
}

/** Tisk / uložení jako PDF – obrázek na celou stránku A4 v neviditelném rámu. */
export function printCv(c: HTMLCanvasElement) {
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(fr);
  const d = fr.contentDocument!;
  d.open();
  d.write(`<!doctype html><html><head><title>CV</title><style>@page{size:A4;margin:0}html,body{margin:0}img{width:210mm;height:297mm;display:block}</style></head><body><img src="${c.toDataURL("image/png")}"></body></html>`);
  d.close();
  const img = d.querySelector("img")!;
  const go = () => { fr.contentWindow!.focus(); fr.contentWindow!.print(); setTimeout(() => fr.remove(), 60000); };
  if (img.complete) setTimeout(go, 100); else img.onload = () => setTimeout(go, 100);
}

/** Certifikace se zadanou platností: blížící se konec (≤ 30 dní) nebo propadlá. */
export function expiring(p: Profile | undefined, now = Date.now()): { what: string; until: string; days: number }[] {
  const out: { what: string; until: string; days: number }[] = [];
  const chk = (what: string, until?: string) => {
    if (!until) return;
    const t = Date.parse(until + "T23:59:59");
    if (isNaN(t)) return;
    const days = Math.floor((t - now) / 86400000);
    if (days <= 30) out.push({ what, until, days });
  };
  if (p?.ins) chk(`Pojištění${p.ins.provider ? ` ${p.ins.provider}` : ""}`, p.ins.until);
  for (const x of p?.certs || []) chk(`${x.agency} ${x.level}`, x.until);
  return out;
}
export type { Cert };
