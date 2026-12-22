// N16e: z textu rozpoznaného na fotce karty certifikace vytáhne agenturu, kurz, datum, číslo karty a přístroj.
// Čistá funkce (bez OCR) – testuje se na textech, jaké vrací Tesseract.

import COURSE_LIST from "./courses.json";

export interface CertGuess { agency?: string; level?: string; date?: string; num?: string; unit?: string }

const AGENCIES: [string, RegExp][] = [
  ["ASTD", /\bASTD\b|ASSOCIATION\s+OF\s+SPORT/i],
  ["TDI", /\bTDI\b|TECHNICAL\s+DIVING\s+INTERNATIONAL/i],
  ["SDI", /\bSDI\b|SCUBA\s+DIVING\s+INTERNATIONAL/i],
  ["IANTD", /\bIANTD\b|INTERNATIONAL\s+ASSOCIATION\s+OF\s+NITROX/i],
  ["PADI", /\bPADI\b|PROFESSIONAL\s+ASSOCIATION\s+OF\s+DIVING/i],
  ["SSI", /\bSSI\b|SCUBA\s+SCHOOLS\s+INTERNATIONAL/i],
  ["GUE", /\bGUE\b|GLOBAL\s+UNDERWATER\s+EXPLORERS/i],
  ["UTD", /\bUTD\b|UNIFIED\s+TEAM\s+DIVING/i],
  ["RAID", /\bRAID\b|REBREATHER\s+ASSOCIATION\s+OF\s+INTERNATIONAL/i],
  ["ISE", /\bISE\b|INNERSPACE\s+EXPLORERS/i],
  ["CMAS", /\bCMAS\b|CONFED[EÉ]RATION\s+MONDIALE/i],
  ["NAUI", /\bNAUI\b/i],
  ["BSAC", /\bBSAC\b|BRITISH\s+SUB[-\s]?AQUA/i],
];

/** Kurzy podle agentury (nejdelší shoda vyhrává) – seznam v courses.json. */
const COURSES: Record<string, string[]> = COURSE_LIST.courses;

const UNITS: [string, RegExp][] = (COURSE_LIST.units as [string, string][]).map(([u, re]) => [u, new RegExp(re, "i")]);

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  led: 1, uno: 2, bre: 3, dub: 4, kve: 5, cer: 6, srp: 8, zar: 9, rij: 10, lis: 11, pro: 12 };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9&]+/g, " ").trim();
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => (y > 1950 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : undefined);

/** Všechna data v řádku (YYYY-MM-DD); měsíc a rok bez dne → 1. den. */
export function datesIn(line: string): string[] {
  const out: string[] = [];
  const l = line.replace(/[|]/g, " ");
  let m: RegExpExecArray | null;
  const reIso = /\b(\d{4})[-./](\d{1,2})[-./](\d{1,2})\b/g;
  while ((m = reIso.exec(l))) { const d = iso(+m[1], +m[2], +m[3]); if (d) out.push(d); }
  const reDmy = /\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})\b/g;
  while ((m = reDmy.exec(l))) {
    let d = +m[1], mo = +m[2];
    if (mo > 12 && d <= 12) [d, mo] = [mo, d]; // americké MM/DD
    const x = iso(+m[3], mo, d); if (x) out.push(x);
  }
  const reMdy = /\b([A-Za-zÀ-ž]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g; // June 25, 1984
  while ((m = reMdy.exec(l))) { const mo = MONTHS[norm(m[1]).slice(0, 3)]; if (mo) { const x = iso(+m[3], mo, +m[2]); if (x) out.push(x); } }
  const reDMonY = /\b(\d{1,2})\.?\s+([A-Za-zÀ-ž]{3,})\.?,?\s+(\d{4})\b/g; // 25 June 1984
  while ((m = reDMonY.exec(l))) { const mo = MONTHS[norm(m[2]).slice(0, 3)]; if (mo) { const x = iso(+m[3], mo, +m[1]); if (x) out.push(x); } }
  if (!out.length) {
    const reMonY = /\b([A-Za-zÀ-ž]{3,})\.?,?\s+(\d{4})\b/g; // February 2026
    while ((m = reMonY.exec(l))) { const mo = MONTHS[norm(m[1]).slice(0, 3)]; if (mo) { const x = iso(+m[2], mo, 1); if (x) out.push(x); } }
  }
  return out;
}

const BIRTH = /birth|born|narozen|geburt/i;
const COMPLETION = /complet|certif\w*\s*date|issue|issued|date\s*of\s*cert|vyd[aá]n|datum|ukon[cč]/i;
const NUMKEY = /(certif\w*|cert|card|diver|member|reg\w*)\s*(#|no\.?|number|nr\.?|n[°º]|č\.?)|(č[ií]slo)|(\bid\b)/i;

/** Hlavní funkce: z textu karty vytáhne údaje; co nenajde, nechá prázdné. */
export function parseCertText(text: string): CertGuess {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const all = lines.join("\n");
  const g: CertGuess = {};
  for (const [a, re] of AGENCIES) if (re.test(all)) { g.agency = a; break; }

  // číslo karty: za klíčovým slovem na stejném řádku, jinak typický tvar (CZ21076, 2107654…)
  for (const l of lines) {
    const k = NUMKEY.exec(l);
    if (!k || BIRTH.test(l)) continue;
    const rest = l.slice(k.index + k[0].length).replace(/^[\s:#.\-–]+/, "");
    const t = /^([A-Z0-9][A-Z0-9\-/]{3,})/i.exec(rest);
    if (t && /\d/.test(t[1])) { g.num = t[1].replace(/[-/]$/, "").toUpperCase(); break; }
  }
  if (!g.num) { const t = /\b([A-Z]{1,3}\d{5,}|\d{6,})\b/.exec(all.replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/g, "")); if (t) g.num = t[1]; }

  // datum: řádek s „Course Completion / Certification date…“ (nebo hned další), nikdy datum narození
  for (let i = 0; i < lines.length && !g.date; i++) {
    if (BIRTH.test(lines[i]) || !COMPLETION.test(lines[i])) continue;
    const d = datesIn(lines[i])[0] || (lines[i + 1] && !BIRTH.test(lines[i + 1]) ? datesIn(lines[i + 1])[0] : undefined);
    if (d) g.date = d;
  }
  if (!g.date) { const ds = lines.filter((l) => !BIRTH.test(l)).flatMap(datesIn).sort(); if (ds.length) g.date = ds[ds.length - 1]; }

  // kurz: nejdelší známý kurz agentury, který je v textu celý (po slovech)
  const nt = " " + norm(all) + " ";
  const pool = g.agency ? COURSES[g.agency] || [] : Object.values(COURSES).flat();
  let best: string | undefined;
  for (const c of pool) {
    const nc = norm(c);
    if (nt.includes(" " + nc + " ") && (!best || nc.length > norm(best).length)) best = c;
  }
  if (!best) { // tolerance chyb OCR: aspoň 3/4 slov kurzu
    let sc = 0;
    for (const c of pool) {
      const toks = norm(c).split(" ").filter((t) => t.length > 1);
      const hit = toks.filter((t) => nt.includes(" " + t + " ")).length / (toks.length || 1);
      if (hit >= 0.75 && hit * toks.length > sc) { sc = hit * toks.length; best = c; }
    }
  }
  if (!best) { // řádek s „Diver / Instructor“, který není hlavičkou agentury
    const l = lines.find((x) => /\b(diver|instructor|potap[eě][cč]|instruktor)\b/i.test(norm(x)) && !AGENCIES.some(([, re]) => re.test(x)) && x.length < 60);
    if (l) best = l.replace(/^[^A-Za-z]+/, "").replace(/\s{2,}/g, " ");
  }
  if (best) g.level = best;

  for (const [u, re] of UNITS) if (re.test(all)) { g.unit = u; break; }
  // přístroj uvedený v názvu kurzu („CCR X-CCR Normoxic Trimix Diver“) nepatří do úrovně
  return g;
}
