// Datový model logbooku a sloučení dvou verzí (telefon × Worker) po položkách podle času změny.
import type { Rig } from "../core/rig";
import type { Header } from "../core/dive";
import type { Summary, Thresholds } from "../core/analysis";
import { DEFAULT_THRESHOLDS } from "../core/analysis";
import { DEFAULT_CELL_TH, type CellDive, type CellThresholds } from "../core/cells";
import type { SorbEvent } from "../core/sorb";

export interface SpInfo {
  id: number; name?: string; lat?: number; lon?: number; maxDepth?: number; type?: string; region?: string;
  /** stát a nadmořská výška (m), A185 */ country?: string; alt?: number;
  /** starší načtení (bez v) se zobrazuje bez hodnocení a viditelnosti a při otevření lokality se načte znovu */
  visibility?: number; temps?: (number | null)[]; rating?: string; fetched: number; v?: number;
}
export interface Site { id: string; name: string; lat?: number; lon?: number; spId?: number; sp?: SpInfo; note?: string; updated: number }
export interface Buddy { id: string; name: string; note?: string; /** fotka, kterou jsem buddymu přiřadil (data URL, výřez) */ photo?: string; photoSrc?: string; photoCrop?: Crop; /** profil, který mi buddy poslal (N16) */ shared?: SharedProfile; updated: number }

// ---------- N16: profil a životopis
export const CERT_AGENCIES = ["PADI", "SSI", "TDI", "IANTD", "GUE", "UTD", "ISE", "RAID", "ASTD", "SDI", "CMAS", "NAUI", "BSAC"];
export interface Cert { id: string; agency: string; level: string; /** YYYY-MM-DD */ date?: string; num?: string; /** přístroj (CCR kurzy) */ unit?: string; /** platnost do (YYYY-MM-DD) */ until?: string; /** fotka karty (data URL JPEG, výřez) */ photo?: string; /** zmenšený originál a výřez – pro pozdější úpravu */ photoSrc?: string; photoCrop?: Crop }
/** Výřez fotky: střed výřezu v originále (0–1) a zvětšení proti „vyplnit rámeček“. */
export interface Crop { cx: number; cy: number; z: number }
export interface CvOpts { lang?: "cs" | "en"; bio?: boolean; certs?: string[]; photos?: boolean; nums?: boolean; ins?: boolean; insNum?: boolean; dives?: boolean; stats?: boolean; gear?: ("ccr" | "tech" | "rec")[]; ice?: boolean; photo?: boolean }
export interface Profile {
  photo?: string; photoSrc?: string; photoCrop?: Crop; name?: string; bio?: string; /** bio pro anglický životopis */ bioEn?: string; certs?: Cert[];
  ins?: { provider?: string; num?: string; until?: string; phone?: string };
  /** (zastaralé, dev 1.51-dev.1) počet ponorů po stovkách */ dives?: number;
  /** ponory před reLogem: celkem, z toho CCR, hodiny na CCR (volitelně) */ before?: { total?: number; ccr?: number; ccrH?: number };
  /** zobrazení počtu ponorů: po stovkách („500+“) nebo přesně */ divesMode?: "100" | "exact";
  ice?: { name?: string; phone?: string };
  gear?: { ccr?: string; tech?: string; rec?: string };
  cv?: CvOpts;
  updated: number;
}
/** Profil poslaný jinému uživateli reLogu – bez čísel karet, fotek karet, pojištění a ICE. */
export interface SharedProfile { name?: string; photo?: string; bio?: string; dives?: number; certs?: { agency: string; level: string }[]; at: number }
export const PROFILE_BIO_MAX = 400;
/** Počet ponorů pro zobrazení: po stovkách zaokrouhleno dolů („500+“), jinak přesně. */
export const fmtDives = (n: number, mode?: "100" | "exact") => (mode !== "exact" && n >= 100 ? `${Math.floor(n / 100) * 100}+` : String(n));
export const firstName = (n?: string) => (n || "").trim().split(/\s+/)[0] || "";
export type Rating = "up" | "down" | "problem";
/** A194: hvězdičky ponoru – nové pole, jinak ze starého hodnocení (👍 = 4, 👎 = 2). */
export function noteStars(n?: { rating?: string; stars?: number } | null): number | undefined {
  if (!n) return undefined;
  if (n.stars != null) return n.stars > 0 ? Math.min(5, Math.round(n.stars)) : undefined;
  return n.rating === "up" ? 4 : n.rating === "down" ? 2 : undefined;
}
/** A194: příznak problému – nové pole, jinak staré hodnocení „problem“. */
export function noteProblem(n?: { rating?: string; problem?: boolean } | null): boolean {
  if (!n) return false;
  return n.problem ?? n.rating === "problem";
}
export interface WeatherSnap { at: number; temp: number; wind: number; gust: number; cloud: number; pressure: number; precip: number; code: number }
/** Externí lahev připojená během ponoru (Petrel její tlak neměří). */
export interface ExtGas { id: string; /** sup = zásobní plyn přístroje bez vysílačů (pSCR, OC…) */ gas: "dil" | "o2" | "sup"; kind: string; vol: number; start?: number; end?: number }
/** Off-board lahev z předponorové přípravy (bailout, off-board O₂…). */
export interface PrepTank { id: string; role: "bo" | "o2" | "dil" | "deco" | "suit" | "other"; name: string; gas: string; /** lahev z Výstroje */ gearId?: string; /** lahev připojená i k obleku */ suit?: boolean; /** po ponoru: lahev jen na plnění obleku (celý úbytek = oblek) */ suitOnly?: boolean; bar?: number; /** tlak po ponoru */ end?: number; /** beze změny (lahev nepoužitá) – konec = začátek */ same?: boolean; /** objem (l); jinak z označení S80/S40… */ vol?: number }
/** Lahev ponoru jen na oblek: argon, role Oblek nebo „jenom oblek“ po ponoru. */
export const prepSuitOnly = (t: PrepTank) => t.role === "suit" || /^\s*argon\s*$/i.test(t.gas) || (!!t.suit && !!t.suitOnly);
/** Objem lahve (l) z ručního zadání nebo z označení (S80, S40, 12 l…). */
export function tankVol(t: { vol?: number; name: string }): number | null {
  if (t.vol) return t.vol;
  const n = t.name.trim().toUpperCase().replace(",", ".");
  const al: Record<string, number> = { S80: 11.1, S63: 9, S40: 5.7, S30: 4.3, S20: 2.8, S13: 1.9 };
  if (al[n]) return al[n];
  const m = /^(\d+(?:\.\d+)?)\s*L?$/.exec(n);
  return m ? +m[1] : null;
}
/** Plyn lahve jako směs O₂/He (vzduch, EAN32, 18/45, O₂…); null = nečitelné. */
export function tankMix(g: string): string | null {
  const t = g.trim().toLowerCase().replace(/\s+/g, "");
  if (!t) return null;
  if (/^(vzduch|air)$/.test(t)) return "21/0";
  if (/^(o2|o₂|kyslík|kyslik|100)$/.test(t)) return "100/0";
  let m = /^(?:ean|nx|nitrox)(\d+)$/.exec(t); if (m) return `${+m[1]}/0`;
  m = /^(?:tmx|tx|trimix)?(\d+)\/(\d+)$/.exec(t); if (m) return `${+m[1]}/${+m[2]}`;
  return null;
}
/** Předponorová příprava: naměřené tlaky (bar) on-board lahví, off-board lahve a potvrzení kalibrace (ms). */
export interface Prep { o2?: number; dil?: number; /** tlak on-board lahve po ponoru zadaný ručně (zavřená lahev, počítač tlak nezná) */ o2End?: number; dilEnd?: number; /** on-board lahve z Výstroje vybrané v rozpracovaném ponoru (po spárování → DiveNote.rb) */ o2Tank?: string; dilTank?: string; /** potvrzený tlak z logu při rozporu s Výstrojí */ o2Conf?: number; dilConf?: number; tanks?: PrepTank[]; o2Cal?: number; co2Cal?: { at: number; gas: string }; /** hydratace před ponorem (jen informace) */ hyd?: "low" | "mid" | "good" }
export const HYD_LABEL = { low: "Slabá", mid: "Střední", good: "Dobrá" } as const;
export interface DiveNote {
  siteId?: string; buddyIds: string[]; note: string; rating?: Rating; /** A194: 1–5 hvězdiček, 0 = bez hodnocení (přebije staré rating) */ stars?: number; /** A194: příznak problému (přebije rating „problem“) */ problem?: boolean; weather?: WeatherSnap;
  ext?: ExtGas[]; useManual?: { dil?: number; o2?: number }; prep?: Prep; /** poloha z rozpracovaného ponoru (místo ponoru) */ pos?: { lat: number; lon: number }; /** skrytá upozornění: „t:název“ nebo „c:KATEGORIE“ */ hideW?: string[]; /** on-board lahve rebreatheru z Výstroje použité v ponoru (auto = rozpoznáno automaticky) */ rb?: { o2?: { id: string; auto?: boolean }; dil?: { id: string; auto?: boolean } }; /** CO₂ v ponoru: porucha čidla / potvrzené skutečné */ co2?: "fault" | "real"; /** skrytí „c:CO₂“ přidala volba Porucha čidla (při zrušení se vrátí jen ono) */ co2Hid?: boolean; updated: number;
}
/** Hodnota CO₂ nad touto mezí (mbar) je podezřelá (pravděpodobně porucha čidla), dokud ji uživatel nepotvrdí. */
export const CO2_SUSPECT = 20;
/** Stav CO₂ ponoru pro statistiky: ok, porucha (ruční), podezřelé (nad 20 mbar), nevěrohodné (oříznutá nula). */
export function co2State(m: { sum: { co2Max: number | null; co2Bad?: boolean } }, note?: { co2?: "fault" | "real" }): "ok" | "fault" | "suspect" | "clipped" {
  if (note?.co2 === "fault") return "fault";
  if (m.sum.co2Max != null && m.sum.co2Max > CO2_SUSPECT && note?.co2 !== "real") return "suspect";
  if (m.sum.co2Bad) return "clipped";
  return "ok";
}
/** Ponor založený na lokalitě před stažením logu; po importu se spáruje s ponorem z počítače. */
export interface Draft extends DiveNote { id: string; created: number; lat?: number; lon?: number; diveId?: string }
/** Záznam o O₂ čidle v cartridgi. Data ve formátu RRRR-MM-DD. */
export interface Cell { id: string; pos: 1 | 2 | 3; maker: string; type?: string; sn?: string; made?: string; installed: string; lifeM: number; removed?: string; reason?: string; note?: string; updated: number }
/** Baterie v hlavě X-CCR (pozice 1 nebo 2). Data ve formátu RRRR-MM-DD. */
export interface Battery { id: string; pos: 1 | 2; maker: string; model?: string; volt?: string; installed: string; removed?: string; note?: string; updated: number }
export interface HeadBatTh { headBatHours: number; headBatMonths: number } // 0 = vypnuto
/** Ruční údaj o poslední kalibraci čidla CO₂ (log ji neukládá). */
export interface Co2Cal { date: string; gas: string; /** okamžik zadání (ms) – jen u kalibrace zadané „dnes“; jinak se bere poledne dne */ at?: number }
/** Kalibrace CO₂ proběhla až po skončení ponoru m (čas kalibrace v místním čase proti konci ponoru). */
/** Čas ponoru (místní čas počítače uložený jako UTC s) → skutečný okamžik v ms v časovém pásmu telefonu (i letní čas) – pro srovnání s Date.now() (A147). */
export function diveMs(sec: number): number {
  const d = new Date(sec * 1000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getTime();
}
export function co2RecalAfter(cal: Co2Cal | null | undefined, m: { start: number; h: { diveTimeS: number } } | undefined): boolean {
  if (!cal || !m) return false;
  const loc = cal.at != null ? cal.at / 1000 - new Date(cal.at).getTimezoneOffset() * 60 : Date.parse(cal.date + "T12:00:00Z") / 1000;
  return Number.isFinite(loc) && loc > m.start + m.h.diveTimeS;
}
export interface Settings { /** výchozí režim detailu ponoru */ diveView?: "tech" | "log"; th: Thresholds & CellThresholds & HeadBatTh; manualFill: number | null; /** zásoba vápna (N15): velikost náplně scrubberu (kg) a záznamy stavu / doplnění */ sorb?: { fillKg?: number; log?: SorbEvent[] }; /** ruční výměny vápna (místní čas jako UTC s), poslední = manualFill */ scrubManual?: number[]; /** sdílení ponoru jako obrázku: co vynechat (výchozí vše zobrazit) */ shareImg?: { site?: boolean; buddies?: boolean; note?: boolean }; /** spotřeba ve stresu pro výpočet bailoutu (l/min), vzduch do hloubky (m), násobek TTS pro dekompresi na OC */ boSac?: number; boAirMax?: number; boTtsMul?: number; /** lahve mimo rebreather: „Doplnit“ pod tolika % plnicího tlaku; výchozí plnicí tlak (bar) */ fillPct?: number; fillBar?: number; /** pořadí skupin lahví (název → číslo) */ tankGroupOrd?: Record<string, number>; /** SurfGF při vynoření: vypnuto / hranice upozornění (%) */ surfGfOff?: boolean; surfGfLim?: number; co2Cal?: Co2Cal | null; /** poslední potvrzená kalibrace čidel O₂ (z přípravy) */ o2Cal?: { date: string } | null; /** ruční kalibrace čidel O₂ (datum ISO, plyn), poslední = o2Cal */ o2CalList?: Co2Cal[]; motto?: boolean; /** pruh stavu výstroje nahoře ve Výstroji */ gearMotto?: boolean; /** hlášky bez humoru (neutrální oznámení) */ mottoNeutral?: boolean; /** připomínka pravidelné zálohy */ backupEvery?: "off" | "week" | "month"; cyl?: { dil: number; o2: number }; /** objemy on-board lahví parťáků (l) podle počítače – pro srovnání spotřeby */ cylOf?: Record<string, { o2?: number; dil?: number }>; spLateSet?: boolean; /** spojit záznamy s povrchovým intervalem do (min), 0 = vypnuto */ segGap?: number; /** ruční spojení / rozdělení: id záznamu → true = připojit k předchozímu, false = oddělit */ segOv?: Record<string, boolean>; /** „Baterii jsem vyměnil“: sériové číslo počítače → místní čas kliknutí (skryje upozornění do dalšího ponoru) */ batSwap?: Record<string, number>; /** moje jméno ve sdíleném srovnání (místo „Já“) */ myName?: string; /** čas změny jednotlivých položek (A156), klíč „th.x“ = práh */ ts?: Record<string, number>; /** bailout: běžná spotřeba (l/min) a jak dlouho trvá krizová (min), A168 */ boSac2?: number; boStressMin?: number; /** výstup pro bailout (A171): předvolba a vlastní pásma */ boAsc?: import("../core/bailout").AscPreset; boAscBands?: import("../core/bailout").AscBand[]; updated: number }

export interface Logbook {
  drafts: Record<string, Draft>;
  cells: Record<string, Cell>;
  batteries: Record<string, Battery>;
  answered: Record<string, { answer: "change" | "cal" | "mistake" | "real"; updated: number }>; // odpovědi na dotazy: „vyměnil jsi čidlo?“ (klíč pozice:idPonoru), „přepnutí na OC byl omyl?“ (klíč oc:idPonoru)
  sites: Record<string, Site>;
  buddies: Record<string, Buddy>;
  notes: Record<string, DiveNote>;
  deleted: Record<string, number>; // id smazané/sloučené lokality nebo parťáka → čas
  settings: Settings;
  computers?: Record<string, Computer>; // sériové číslo cizího počítače → majitel (buddy)
  aliases?: Record<string, Alias>;     // jméno buddyho/lokality z cizího logu → můj záznam
  tanks?: Record<string, GearTank>;    // Výstroj: moje lahve
  regs?: Record<string, GearReg>;      // Výstroj: moje sestavy (automatiky)
  profile?: Profile;                   // N16: můj profil (B&L → Profil)
}

/** Lahev ve Výstroji. Dvojče = 2 ocelové lahve (objem jedné × 2) jako jedna lahev. */
/** Kontrola lahve: potvrzený nebo nově zadaný tlak (plnění se směsí). */
export interface TankCheck { at: number; bar: number; fill?: boolean; mix?: string }
export interface GearTank {
  id: string; kind: string; /** objem jedné lahve (l); u dvojčete jedné z dvojice */ vol: number; name?: string; mix: string;
  /** zbytkový tlak (bar) a kdy byl zadán / převzat z ponoru */ bar?: number; barAt?: number;
  /** po ponoru se tlak nepřepsal (lahev zavřená / tlak chybí) – zkontrolovat */ check?: { at: number; text: string };
  /** poslední převzetí z ponoru (aby se při úpravě téhož ponoru tlak znovu nepřepisoval); prev = tlak před převzetím (pro vrácení při změně přiřazení) */ fromDive?: { id: string; end?: number; prev?: { bar?: number; barAt?: number } };
  revLast?: string; revNext?: string; revYears?: number; o2?: boolean; note?: string; updated: number;
  /** on-board lahev rebreatheru (objem se bere pro výpočty spotřeby) */ onboard?: "o2" | "dil";
  /** účel: plnění (lahev na přepouštění plynu) */ use?: "fill";
  /** plnicí tlak lahve (bar); jinak výchozí z nastavení */ fillBar?: number;
  /** vlastní skupiny (např. RB, Kurzy); lahev může být ve více */ groups?: string[];
  /** kontroly tlaku (ruční zadání, potvrzení, plnění); aktuální tlak = poslední událost z kontrol a ponorů */ checks?: TankCheck[];
}
export const GEAR_TANK_KINDS = ["S80", "S40", "12 l", "3 l", "2,5 l", "Dvojče", "Jiná"];
export const TWIN_VOLS = [8, 10, 12, 15, 18];
/** Celkový objem lahve (l). */
export const gearVol = (t: GearTank) => (t.kind === "Dvojče" ? 2 * t.vol : t.vol);
export const gearKindVol = (k: string): number | null => ({ S80: 11.1, S40: 5.7, "12 l": 12, "3 l": 3, "2,5 l": 2.5, Dvojče: 12 } as Record<string, number>)[k] ?? null;
export interface GearStage { model?: string; sn?: string; svcLast?: string; svcNext?: string; svcYears?: number }
export interface GearHose { id: string; len?: number; type: "HP" | "LP" | "inflátor" | "Swagelok" | "HP manometr" | "suchý oblek" | "jiná"; o2?: boolean; note?: string }
export interface GearFault { id: string; at: number; text: string; diveId?: string; /** díl sestavy, např. „Levý · 2. st.“ (A186) */ part?: string; fix?: { at: number; kind: "oprava" | "výměna"; text?: string } }
/** A186: druh sestavy, druhý stupeň s rolí a post (1. stupeň s 2. stupni a hadicemi). */
export type RegKind = "stage" | "rekre" | "tech" | "sm" | "rb" | "jina";
export const REG_KINDS: [RegKind, string][] = [["tech", "Technická"], ["rekre", "Rekreační"], ["sm", "Sidemount"], ["rb", "Rebreather"], ["stage", "Stage / CCR bailout"], ["jina", "Jiná"]];
export type S2Role = "primární" | "oktopus" | "long hose" | "necklace";
export interface RegSecond extends GearStage { id: string; role?: S2Role; len?: number }
export interface RegPost { id: string; side?: string; s1: GearStage; s2s: RegSecond[]; hoses: GearHose[] }
/** Sestava automatik: jeden nebo dva posty, u rebreatheru i servis přístroje. s1/s2/hoses = první post pro starší verze aplikace. */
export interface GearReg { id: string; name: string; s1: GearStage; s2: GearStage; hoses: GearHose[]; o2?: boolean; faults: GearFault[]; note?: string; updated: number;
  kind?: RegKind; posts?: RegPost[]; /** servis rebreatheru (kind „rb“) */ rb?: GearStage }
/** Posty sestavy – starší sestava (bez postů) = jeden post z s1, s2 a hadic. */
export function regPosts(r: GearReg): RegPost[] {
  if (r.posts) return r.posts;
  return [{ id: "p1", s1: r.s1 || {}, s2s: [{ ...(r.s2 || {}), id: "s2" }], hoses: r.hoses || [] }];
}
/** Uložení postů: s1/s2/hoses zrcadlí první post (kompatibilita se staršími verzemi). */
export function withPosts(r: GearReg, posts: RegPost[]): GearReg {
  const p0 = posts[0];
  return { ...r, posts, s1: p0?.s1 || {}, s2: p0?.s2s[0] ? (({ id: _i, role: _r, len: _l, ...s }) => s)(p0.s2s[0]) : {}, hoses: posts.flatMap((p) => p.hoses) };
}
/** Předvyplněné díly podle druhu sestavy (A186). */
export function regTemplate(kind: RegKind): { posts: RegPost[]; rb?: GearStage } {
  const h = (type: GearHose["type"]): GearHose => ({ id: uid(), type });
  const s2 = (role?: S2Role): RegSecond => ({ id: uid(), ...(role ? { role } : {}) });
  const post = (side: string | undefined, s2s: RegSecond[], hoses: GearHose[]): RegPost => ({ id: uid(), ...(side ? { side } : {}), s1: {}, s2s, hoses });
  switch (kind) {
    case "stage": return { posts: [post(undefined, [s2("primární")], [h("HP manometr")])] };
    case "rekre": return { posts: [post(undefined, [s2("primární"), s2("oktopus")], [h("inflátor"), h("HP manometr")])] };
    case "tech": return { posts: [post("Levý", [s2("necklace")], [h("suchý oblek"), h("HP manometr")]), post("Pravý", [s2("long hose")], [h("inflátor")])] };
    case "sm": return { posts: [post("Levý", [s2("necklace")], [h("HP manometr"), h("inflátor")]), post("Pravý", [s2("long hose")], [h("HP manometr")])] };
    case "rb": return { rb: {}, posts: [post("O₂", [], [h("HP manometr")]), post("Diluent", [], [h("HP manometr"), h("inflátor")])] };
    default: return { posts: [post(undefined, [s2()], [])] };
  }
}
/** Jak dlouho po termínu (revize): „3 roky“, „7 měsíců“, „méně než měsíc“ – roky zaokrouhlené, pod rok měsíce. */
export function overdueText(due: string, now = Date.now()): string {
  const m = Math.round((now - new Date(due).getTime()) / (30.44 * 86400000));
  const cz = (n: number, a: string, b: string, c: string) => `${n} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
  if (m < 1) return "méně než měsíc";
  if (m < 12) return cz(m, "měsíc", "měsíce", "měsíců");
  return cz(Math.round(m / 12), "rok", "roky", "let");
}
export const REV_YEARS = 5, SVC_YEARS = 2, FILL_PCT = 85, FILL_BAR = 200, RB_LOW = 100;
/** Pod jakým tlakem lahev „Doplnit“: on-board 100 bar, ostatní % plnicího tlaku (lahve na plnění se nehlídají → null). */
export function tankLowBar(t: GearTank, set?: { fillPct?: number; fillBar?: number }): number | null {
  if (t.use === "fill") return null;
  if (t.onboard) return RB_LOW;
  return Math.round(((t.fillBar || set?.fillBar || FILL_BAR) * (set?.fillPct || FILL_PCT)) / 100);
}
/** Datum dalšího termínu: zadané, jinak poslední + interval (roky). */
export function nextDue(last?: string, next?: string, years?: number): string | undefined {
  if (next) return next;
  if (!last) return undefined;
  const d = new Date(last); d.setFullYear(d.getFullYear() + (years || 0));
  return d.toISOString().slice(0, 10);
}
/** Stav termínu: po termínu / do 30 dní / v pořádku / nezadáno. */
export function dueState(due?: string, now = Date.now()): "over" | "soon" | "ok" | "none" {
  if (!due) return "none";
  // termín platí celý den: „po termínu“ až od následujícího dne (A165)
  const [y, m, d] = due.split("-").map(Number);
  const t = d ? new Date(y, m - 1, d + 1).getTime() : new Date(due).getTime();
  return t <= now ? "over" : t - now < 30 * 86400000 ? "soon" : "ok";
}
/** Jméno z cizího logu přiřazené k mému buddymu nebo lokalitě (klíč „buddy:jméno“ / „site:jméno“ v normalizované podobě). */
export interface Alias { id: string; kind: "buddy" | "site"; name: string; targetId: string; updated: number; /** odkud jméno pochází (cizí log), pro zobrazení v B&L */ from?: string }
export const aliasKey = (kind: "buddy" | "site", name: string) => `${kind}:${norm(name)}`;
/** Cizí počítač rozpoznaný podle sériového čísla v logu a jeho majitel. */
export interface Computer { id: string; model: string; buddyId?: string; primary?: boolean; /** můj počítač (cíleně přidaný, např. po výměně počítače) */ mine?: boolean;
  /** typ dýchacího přístroje (výchozí pro ponory z tohoto počítače) */ rig?: Rig; /** zásobní plyn O₂ % (polouzavřený okruh v Gauge módu – počítač plyn nezná) */ supplyO2?: number;
  /** poměr dávkování pSCR (1 : N) */ pscrRatio?: number;
  /** scrubber bez časovače v logu: ruční datum naplnění (s, místní čas) a výdrž náplně (min) */ scrubFill?: number; scrubMin?: number; /** nepojmenované vysílače AI: který je diluent (druhý = O₂) */ aiDil?: "T1" | "T2";
  /** model rebreatheru (určuje baterie v hlavě) */ ccr?: CcrModel;
  /** změny u jednotlivých ponorů */ dives?: Record<string, { rig?: Rig; supplyO2?: number }>; updated: number }

export const META_V = 39;

/** Model rebreatheru – kolik baterií má hlava, jakého typu a co napájí. */
export type CcrModel = "xccr" | "flex2" | "fx" | "jj" | "tp" | "other";
export interface HeadBat { pos: 1 | 2; role?: string; /** krátce na dlaždici */ short?: string; type?: string }
/** Scrubber výrobce: náplň (kg) a výdrž podle EN 14143 (min; 1,6 l/min CO₂, 40 l/min, 4 °C) a zdroj údaje. */
export interface ScrubSpec { kg: number; enMin: number; src: string }
export const CCR_MODELS: { id: CcrModel; label: string; bats: HeadBat[]; note?: string; scrub?: ScrubSpec }[] = [
  { id: "xccr", label: "X-CCR (iQsub)", bats: [{ pos: 1, role: "solenoid", type: "Li-Ion 3,7 V 18650" }, { pos: 2, role: "HUD a výstup pO₂", short: "HUD", type: "Li-Ion 3,7 V 18650" }], scrub: { kg: 3.3, enMin: 240, src: "manuál X-CCR 2017 (EN 14143:2013)" } },
  { id: "flex2", label: "FLEX2 (iQsub)", bats: [{ pos: 1, role: "solenoid", type: "Li-Ion 18500" }, { pos: 2, role: "HUD a výstup pO₂", short: "HUD", type: "Li-Ion 18500" }] },
  { id: "fx", label: "FX CCR (iQsub)", bats: [{ pos: 1, role: "elektronika, solenoid a HUD", short: "vše" }], note: "Bateriový kontejner na kabelu – typ baterií neznáme (?)." },
  { id: "jj", label: "JJ-CCR", bats: [{ pos: 1 }, { pos: 2 }], note: "Typ a funkce baterií neznáme (?).", scrub: { kg: 2.3, enMin: 180, src: "axiální scrubber, EN 14143:2003" } },
  { id: "tp", label: "Tres Presidentes (pSCR)", bats: [], note: "Bez elektroniky – žádné baterie v hlavě." },
  { id: "other", label: "Jiný", bats: [{ pos: 1 }, { pos: 2 }] },
];
/** Výchozí X-CCR (aplikace vznikla pro X-CCR). */
export const ccrModel = (id?: CcrModel) => CCR_MODELS.find((m) => m.id === (id || "xccr"))!;
export interface Meta { id: string; num: number; start: number; h: Header; sum: Summary; inj: number; cells: CellDive; v: number; prof?: number[]; cnum?: number; /** model počítače z názvu souboru (Petrel 2…) */ model?: string; comp?: string; /** spojený ponor: všechny záznamy (jen v zobrazení) */ parts?: Meta[]; alt?: string; warns?: { level: "warn" | "bad"; title: string; text: string }[] }

export const DEFAULT_ALL_TH = { ...DEFAULT_THRESHOLDS, ...DEFAULT_CELL_TH, headBatHours: 0, headBatMonths: 0 };
export const emptyLogbook = (): Logbook => ({
  drafts: {}, cells: {}, batteries: {}, answered: {}, sites: {}, buddies: {}, notes: {}, deleted: {},
  settings: { th: { ...DEFAULT_ALL_TH }, manualFill: null, updated: 0 },
});

function mergeMap<T extends { updated: number }>(a: Record<string, T>, b: Record<string, T>, deleted: Record<string, number>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    const v = !x ? y : !y ? x : x.updated >= y.updated ? x : y;
    if (deleted[k] && deleted[k] >= v.updated) continue;
    out[k] = v;
  }
  return out;
}

/** Záznam ponoru jen s automaticky přiřazenými on-board lahvemi – bez lokality, parťáků, poznámky, přípravy a dalších údajů.
 *  Vzniká automaticky (rozpoznání lahví po načtení ponorů) a nesmí přebít záznam s údaji, i když je novější. */
export function isStubNote(n: DiveNote | undefined): boolean {
  if (!n) return false;
  const extra = Object.entries(n).filter(([k, v]) => !["updated", "buddyIds", "note", "rb"].includes(k) && v !== undefined);
  return !extra.length && !n.buddyIds?.length && !n.note && Object.values(n.rb || {}).every((r) => !r || r.auto);
}
/** Sloučení záznamů ponorů: novější vyhrává, ale automatický záznam bez údajů (isStubNote) nikdy nepřebije záznam s údaji –
 *  pak platí záznam s údaji s časem o 1 ms novějším, aby se oprava propsala i do ostatních zařízení a Workeru. */
function mergeNotes(a: Record<string, DiveNote>, b: Record<string, DiveNote>, deleted: Record<string, number>): Record<string, DiveNote> {
  const out = mergeMap(a, b, deleted);
  for (const k of Object.keys(out)) {
    const x = a[k], y = b[k];
    if (!x || !y) continue;
    const [newer, older] = x.updated >= y.updated ? [x, y] : [y, x];
    if (isStubNote(newer) && !isStubNote(older)) out[k] = { ...older, updated: newer.updated + 1 };
  }
  return out;
}

/** Obnova ze zálohy u ponoru změněného po vytvoření zálohy: doplní do záznamu, co v něm chybí (příprava a tlaky, externí lahve,
 *  poloha, počasí, hodnocení…), automatické přiřazení on-board lahví nahradí přiřazením ze zálohy, skrytá upozornění sloučí.
 *  Co uživatel zadal mezitím, zůstane. Vrací doplněný záznam, nebo null, když není co doplnit. */
export function fillNote(cur: DiveNote, bak: DiveNote): DiveNote | null {
  const out = { ...cur } as Record<string, unknown>, c0 = cur as unknown as Record<string, unknown>;
  const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
  let ch = false;
  for (const [k, v] of Object.entries(bak)) {
    if (k === "updated" || v === undefined || v === null) continue;
    const c = c0[k];
    if (k === "buddyIds" || k === "note") { if (!(c as string | string[] | undefined)?.length && (v as string | string[]).length) { out[k] = v; ch = true; } continue; }
    if (k === "hideW") { const u = [...new Set([...((c as string[]) || []), ...(v as string[])])]; if (u.length !== ((c as string[]) || []).length) { out[k] = u; ch = true; } continue; }
    if (k === "rb") {
      const r = { ...(c as Record<string, { id: string; auto?: boolean }> | undefined) };
      for (const [role, x] of Object.entries(v as Record<string, { id: string; auto?: boolean }>)) if (x && (!r[role] || (r[role].auto && r[role].id !== x.id))) { r[role] = x; ch = true; }
      out.rb = r; continue;
    }
    if (c === undefined || c === null) { out[k] = v; ch = true; continue; }
    if (plain(c) && plain(v)) { // např. příprava: doplnit chybějící položky
      const o = { ...c };
      for (const [kk, vv] of Object.entries(v)) if (vv != null && (o[kk] === undefined || o[kk] === null || (Array.isArray(o[kk]) && !(o[kk] as unknown[]).length))) { o[kk] = vv; ch = true; }
      out[k] = o;
    }
  }
  return ch ? (out as unknown as DiveNote) : null;
}

/** Hranici pozdního setpointu bere z výchozí hodnoty, dokud ji uživatel sám nezměnil. */
const fixSettings = (x: Settings): Settings => (x.spLateSet ? x : { ...x, th: { ...x.th, spLateMin: DEFAULT_ALL_TH.spLateMin } });

/** Čas změny jednotlivých položek nastavení: změněné klíče dostanou aktuální čas (A156). */
export function stampSettings(prev: Logbook, next: Logbook, now = Date.now()): Logbook {
  const p = prev.settings as unknown as Record<string, unknown>, n = next.settings as unknown as Record<string, unknown>;
  if (p === n) return next;
  let ts: Record<string, number> | null = null;
  for (const k of new Set([...Object.keys(p), ...Object.keys(n)])) {
    if (k === "updated" || k === "ts") continue;
    if (k === "th") { // prahy po jednotlivých položkách
      const a = (p.th || {}) as Record<string, unknown>, b = (n.th || {}) as Record<string, unknown>;
      for (const x of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[x]) !== JSON.stringify(b[x])) (ts ??= { ...(next.settings.ts || {}) })["th." + x] = now;
      continue;
    }
    if (JSON.stringify(p[k]) !== JSON.stringify(n[k])) (ts ??= { ...(next.settings.ts || {}) })[k] = now;
  }
  return ts ? { ...next, settings: { ...next.settings, ts } } : next;
}
/** Nastavení se slučuje po položkách: u každé vyhraje novější změna (bez času položky čas celého nastavení). */
function mergeSettings(a: Settings, b: Settings): Settings {
  const ta = a.ts || {}, tb = b.ts || {};
  // strana s časy položek: položka bez času se od začátku sledování nezměnila (0); bez časů čas celého nastavení
  const at = (k: string) => (a.ts ? ta[k] ?? 0 : a.updated ?? 0), bt = (k: string) => (b.ts ? tb[k] ?? 0 : b.updated ?? 0);
  const out = { ...a } as unknown as Record<string, unknown>, B = b as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === "updated" || k === "ts" || k === "th") continue;
    if (bt(k) > at(k)) { if (B[k] === undefined) delete out[k]; else out[k] = B[k]; }
  }
  // prahy: po jednotlivých prazích stejně
  const th = { ...DEFAULT_ALL_TH, ...a.th } as unknown as Record<string, unknown>, bth = (b.th || {}) as unknown as Record<string, unknown>;
  for (const k of Object.keys(bth)) if (bt("th." + k) > at("th." + k)) th[k] = bth[k];
  const ts: Record<string, number> = { ...ta };
  for (const [k, v] of Object.entries(tb)) ts[k] = Math.max(ts[k] || 0, v);
  return { ...(out as unknown as Settings), th: th as unknown as Settings["th"], ts, updated: Math.max(a.updated || 0, b.updated || 0) };
}
export function mergeLogbooks(a: Logbook, b: Logbook): Logbook {
  const deleted = { ...a.deleted };
  for (const [k, t] of Object.entries(b.deleted || {})) deleted[k] = Math.max(deleted[k] || 0, t);
  return {
    drafts: mergeMap(a.drafts || {}, b.drafts || {}, deleted),
    cells: mergeMap(a.cells || {}, b.cells || {}, deleted),
    batteries: mergeMap(a.batteries || {}, b.batteries || {}, deleted),
    answered: mergeMap(a.answered || {}, b.answered || {}, deleted),
    sites: mergeMap(a.sites, b.sites || {}, deleted),
    buddies: mergeMap(a.buddies, b.buddies || {}, deleted),
    notes: mergeNotes(a.notes, b.notes || {}, deleted),
    computers: mergeMap(a.computers || {}, b.computers || {}, deleted),
    aliases: mergeMap(a.aliases || {}, b.aliases || {}, deleted),
    tanks: mergeMap(a.tanks || {}, b.tanks || {}, deleted),
    regs: mergeMap(a.regs || {}, b.regs || {}, deleted),
    deleted,
    ...(a.profile || b.profile ? { profile: (b.profile?.updated || 0) > (a.profile?.updated || 0) ? b.profile : a.profile } : {}),
    settings: fixSettings(b.settings ? mergeSettings(a.settings, b.settings) : { ...a.settings, th: { ...DEFAULT_ALL_TH, ...a.settings.th } }),
  };
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function distKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const siteCoords = (s: Site): { lat: number; lon: number } | null =>
  s.lat != null && s.lon != null ? { lat: s.lat, lon: s.lon } : s.sp?.lat != null && s.sp?.lon != null ? { lat: s.sp.lat, lon: s.sp.lon } : null;

/**
 * Úklid mého logbooku od dat z cizích logů (ponory cizích logů mají id „log:ponor“): odstraní jejich záznamy
 * a lokality / buddye, které používaly jen ony (ne ty s mým ponorem, rozpracovaným ponorem, přiřazením nebo počítačem).
 */
export function cleanForeign(lb0: Logbook, ownIds: Set<string>, now = Date.now()): { lb: Logbook; notes: number; names: string[] } {
  const lb: Logbook = { ...lb0, notes: { ...lb0.notes }, sites: { ...lb0.sites }, buddies: { ...lb0.buddies }, deleted: { ...lb0.deleted } };
  const bad = Object.keys(lb.notes).filter((id) => id.includes(":") && !ownIds.has(id));
  if (!bad.length) return { lb: lb0, notes: 0, names: [] };
  const susp = new Set<string>();
  for (const id of bad) { const n = lb.notes[id]; if (n.siteId) susp.add(n.siteId); n.buddyIds.forEach((b) => susp.add(b)); delete lb.notes[id]; lb.deleted[id] = now; }
  const used = new Set<string>();
  for (const n of Object.values(lb.notes)) { if (n.siteId) used.add(n.siteId); n.buddyIds.forEach((b) => used.add(b)); }
  for (const d of Object.values(lb.drafts || {})) { if (d.siteId) used.add(d.siteId); d.buddyIds.forEach((b) => used.add(b)); }
  for (const a of Object.values(lb.aliases || {})) used.add(a.targetId);
  for (const c of Object.values(lb.computers || {})) if (c.buddyId) used.add(c.buddyId);
  const names: string[] = [];
  for (const id of susp) {
    if (used.has(id)) continue;
    const x = lb.sites[id] || lb.buddies[id];
    if (!x) continue;
    names.push(x.name);
    delete lb.sites[id]; delete lb.buddies[id]; lb.deleted[id] = now;
  }
  return { lb, notes: bad.length, names };
}

/** Úplný reset logbooku: smaže lokality, buddye, záznamy k ponorům, rozpracované ponory, přiřazení jmen a počítače.
 *  Čidla, baterie, odpovědi a nastavení zůstanou. Smazané id se označí, aby se nevrátily synchronizací. */
export function resetLogbook(lb: Logbook, now = Date.now()): Logbook {
  const deleted = { ...lb.deleted };
  for (const m of [lb.sites, lb.buddies, lb.notes, lb.drafts || {}, lb.aliases || {}, lb.computers || {}]) for (const k of Object.keys(m)) deleted[k] = now;
  return { ...lb, sites: {}, buddies: {}, notes: {}, drafts: {}, aliases: {}, computers: {}, deleted };
}
