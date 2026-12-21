// Společný model ponoru (A85). Adaptéry výrobců (src/core/adapters/) převádějí svůj formát logu na tento model;
// analýzy, grafy a UI pracují jen s ním a na výrobci nezávisí. Co ponor obsahuje, říkají schopnosti (caps) –
// analýza, které chybí potřebný kanál, se vynechá. Jednotky modelu: hloubka m, čas s, tlak lahví bar,
// okolní tlak mbar (surfP), teplota °C, pO₂ bar, ppCO₂ mbar, napětí V.

/** Surový ponor tak, jak ho uloží import (data výrobce beze změny + údaje pro párování a synchronizaci). */
export interface RawDive {
  id: string;          // jednoznačné ID (Shearwater: log_id z databáze Shearwater Cloud)
  vendor?: string;     // adaptér (výrobce), chybí = Shearwater (starší záznamy)
  num: number;         // číslo ponoru v počítači
  start: number;       // místní čas počítače jako „UTC“ sekundy
  blob: Uint8Array;    // původní data výrobce
  fn?: string;         // název souboru u výrobce (Shearwater: „Petrel 3[B94F4935]#138 …“ – model a sériové číslo)
  cnum?: number;       // číslo ponoru v aplikaci výrobce (uživatel ho může přepsat – stejné číslo = jeden ponor)
}

/** Druh baterie počítače (nezávisle na kódu výrobce). */
export type BatKind = "alk" | "lith" | "nimh" | "saft" | "liion" | "other";
/** Baterie počítače – jen když ji log obsahuje. */
export interface ComputerBattery {
  type: string; kind: BatKind; code: number;
  vStart: number; vEnd: number; pctStart: number; pctEnd: number; warn: number; crit: number;
  /** procenta v logu nejsou spolehlivá (počítač zapisuje stále 100 %) – hodnotit podle napětí */ noPct: boolean;
}
/** Časovač scrubberu v počítači – jen když ho log obsahuje. */
export interface ScrubTimer { totalMin: number; leftStartMin: number; leftEndMin: number }
/** Údaje specifické pro Shearwater (zobrazují se jen v technickém detailu). */
export interface ShearwaterInfo { onTimeH: number; logVersion: number; autoInc: number; /** tlaky z vysílačů AI bez pojmenování (T1/T2) – roli určuje uživatel u počítače */ aiUnnamed?: boolean }

export interface Header {
  vendor: string;
  num: number; start: number; end: number; diveTimeS: number; maxDepth: number; siMin: number | null;
  /** CCR, SCR, OC, Gauge, Freedive, pO₂ displej */ mode: string;
  gfLo: number; gfHi: number; spLo: number; spHi: number;
  ocGases: string[]; ccGases: string[]; cnsStart: number; cnsEnd: number;
  /** okolní tlak na hladině (mbar) */ surfP: number; surfPEnd: number; /** hustota vody kg/m³ (1000 sladká) */ salinity: number;
  /** interval vzorkování (s) */ rateS: number; serial: number;
  bat?: ComputerBattery;
  scrub?: ScrubTimer;
  sw?: ShearwaterInfo;
}

export interface Tissue { t: number; n2: number[]; he: number[] }
export interface DiveEvent { t: number; kind: string; label: string; payload: string }
/** Stisk tlačítka na počítači: čas od začátku ponoru. */
export interface Button { t: number; btn: number; from: number; to: number; clock: string }
/** Alarm z počítače: začátek a konec (s od začátku ponoru). */
export interface Alarm { kind: "co2" | "po2low" | "po2high" | "other"; label: string; start: number; end: number }

/** Vzorky – stejná délka všech polí. Kanál, který log nemá (caps = false), obsahuje neutrální hodnoty (0 / null). */
export interface Samples {
  t: number[]; depth: number[];
  /** strop (m), hloubka a doba deko zastávky, TTS, @+5 (min) */ ceil: number[]; stop: number[]; stopt: number[]; tts: number[]; at5: number[];
  /** pO₂ (průměr / volené) a mV čidel 1–3 */ ppo2: number[]; mv1: number[]; mv2: number[]; mv3: number[];
  sp: number[]; temp: number[]; cns: number[]; gf99: (number | null)[];
  /** aktivní plyn O₂/He (%) a stavové příznaky počítače */ o2: number[]; he: number[]; st: number[];
  /** napětí baterie počítače (V) a stav v % */ bv: number[]; bp: number[];
  /** tlak lahví diluent / O₂ (bar) */ dil: (number | null)[]; o2p: (number | null)[];
  /** CO₂: surová hodnota výrobce a ppCO₂ (mbar) */ co2raw: (number | null)[]; co2: (number | null)[];
}

/** Kanály a části logu, které ponor obsahuje. */
export interface Caps {
  /** pO₂ z čidel (mV jednotlivých čidel) */ cellsMv: boolean;
  /** setpoint */ sp: boolean;
  /** dekompresní údaje počítače (strop, zastávky, TTS) */ deco: boolean;
  gf99: boolean; cns: boolean; temp: boolean;
  /** tlaky lahví (DiveCAN / AI) */ tankP: boolean;
  co2: boolean; tissues: boolean; buttons: boolean; alarms: boolean;
  /** napětí baterie ve vzorcích */ batSamples: boolean;
}
export interface Dive {
  id: string; h: Header; s: Samples; tissues: Tissue[]; events: DiveEvent[]; alarms: Alarm[]; buttons: Button[];
  caps: Caps;
  /** přepnutí na OC (bailout) a odpověď potápěče – doplňuje aplikace */ oc?: import("./ocswitch").OcInfo;
}

/** Prázdné vzorky (pro adaptéry a testy). */
export const emptySamples = (): Samples => ({ t: [], depth: [], ceil: [], stop: [], stopt: [], tts: [], at5: [], ppo2: [], mv1: [], mv2: [], mv3: [], sp: [], temp: [], cns: [], gf99: [], o2: [], he: [], st: [], bv: [], bp: [], dil: [], o2p: [], co2raw: [], co2: [] });

/** Volby dekódování (Shearwater: který nepojmenovaný vysílač je diluent – podle sériového čísla počítače). */
export interface DecodeOpts { aiDil?: (serial: number) => "T1" | "T2" | undefined }

/** Má ponor kanál? Chybějící caps (starší kód, testy) = ano. */
export const has = (d: { caps?: Partial<Caps> }, k: keyof Caps): boolean => d.caps?.[k] !== false;
