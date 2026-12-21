// Adaptéry výrobců (A85). Každý pozná svůj soubor, přečte z něj surové ponory a ty převede na společný model
// ponoru (../dive.ts) – zbytek aplikace (analýzy, grafy, srovnání, UI) na výrobci nezávisí.
// Nový výrobce = nový soubor v této složce a řádek v ADAPTERS. Co ponor obsahuje, říká Dive.caps;
// typ ponoru (CC, OC, Gauge…) určuje mód v hlavičce (viz rig.ts).
import type { DecodeOpts, Dive, RawDive } from "../dive";
import { decodeDive as swDecode, readShearwaterDb } from "./shearwater";

export interface Adapter {
  id: string; vendor: string;
  /** Pozná svůj soubor (export z aplikace výrobce). */
  detect: (buf: Uint8Array) => boolean;
  /** Surové ponory ze souboru. */
  read: (buf: Uint8Array) => RawDive[];
  /** Normalizovaný ponor. */
  decode: (raw: RawDive, opts?: DecodeOpts) => Promise<Dive>;
}

const SQLITE = "SQLite format 3";
const isSqlite = (b: Uint8Array) => b.length > 16 && String.fromCharCode(...b.subarray(0, 15)) === SQLITE;

export const ADAPTERS: Adapter[] = [
  { id: "shearwater", vendor: "Shearwater", detect: isSqlite, read: readShearwaterDb, decode: swDecode },
  // další výrobci: { id: "…", vendor: "…", detect, read, decode }
];

/** Adaptér pro soubor (null = neznámý formát). */
export const adapterFor = (buf: Uint8Array): Adapter | null => ADAPTERS.find((x) => x.detect(buf)) ?? null;
/** Surové ponory ze souboru libovolného podporovaného výrobce. */
export function readAny(buf: Uint8Array): RawDive[] {
  const dec = adapterFor(buf);
  if (!dec) throw new Error("Neznámý formát souboru – zatím umím jen export ze Shearwater Cloud");
  return dec.read(buf).map((r) => ({ ...r, vendor: r.vendor ?? dec.id }));
}
/** Normalizovaný ponor podle výrobce surového záznamu (starší záznamy bez výrobce = Shearwater). */
export function decodeAny(raw: RawDive, opts?: DecodeOpts): Promise<Dive> {
  return (ADAPTERS.find((x) => x.id === (raw.vendor ?? "shearwater")) ?? ADAPTERS[0]).decode(raw, opts);
}
