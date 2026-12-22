// Regresní testy k auditu reLogu 1.51.3 (commit 5bb2cef). Popisují OČEKÁVANÉ chování – na 1.51.3 mají selhat.
// Spuštění: TZ=Europe/Prague bun tests/audit.test.ts (IndexedDB v paměti: tests/idb-shim.ts)
// Všechna data jsou syntetická (žádné skutečné ponory).
import "./idb-shim";
import { gzipSync } from "zlib";

const mem = new Map<string, string>(), g = globalThis as any;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, String(v)); }, removeItem: (k: string) => { mem.delete(k); }, key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
g.location = { pathname: "/", hostname: "relog.test", origin: "https://relog.test", href: "https://relog.test/", search: "", protocol: "https:" };
g.window = { MYX_WORKER: "https://w.test", addEventListener() {}, scrollTo() {} };
Object.defineProperty(g, "navigator", { value: { onLine: true, language: "cs" }, configurable: true });
g.fetch = async () => { throw new Error("bez sítě"); };

let bad = 0;
const ok = (v: boolean, name: string, got?: unknown) => { if (!v) bad++; console.log(`${v ? "✓" : "✗"} ${name}${v || got === undefined ? "" : "  → " + JSON.stringify(got)}`); };
const T = (s: string) => Date.parse(s + "Z") / 1000; // místní čas počítače jako „UTC“ sekundy (jako v logu)
const be16 = (v: number) => [(v >> 8) & 255, v & 255], be32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const rec = (t: number, parts: [number, number[]][]) => { const r = new Uint8Array(32); r[0] = t; for (const [o, b] of parts) r.set(b, o); return r; };

interface O { start: number; num?: number; serial?: number; min?: number; units?: number; temp?: number; scrub?: [number, number, number]; depth?: (t: number) => number; po2?: (t: number) => number; st?: (t: number) => number; o2?: (t: number) => number; mv?: [number, number, number] }
/** Syntetický log Shearwater (vzorek po 5 s) v obalu Shearwater Cloud. */
function raw(o: O, id: string) {
  const min = o.min ?? 40, n = min * 12, D = o.depth ?? ((t: number) => Math.min(20, t / 10, Math.max(0, (min * 60 - t) / 10))), [tot, s0, s1] = o.scrub ?? [240, 240, 200], ser = o.serial ?? 0x306e13c5, mv = o.mv ?? [60, 62, 61];
  let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, D(i * 5));
  const R = [
    rec(0x10, [[2, be16(o.num ?? 1)], [4, [45, 85]], [6, be16(120)], [8, [o.units ?? 0]], [12, be32(o.start)], [17, [50, 130]], [20, [99, 21, 0, 0, 0, 21]]]),
    rec(0x11, [[16, be16(1013)]]), rec(0x12, []), rec(0x13, [[3, be16(1000)]]), rec(0x14, [[5, be16(360)], [8, [100]], [9, [4]], [11, be16(318)], [13, be16(304)]]),
    rec(0x15, [[23, be16(5000)]]), rec(0x16, [[1, be16(tot * 60)], [3, be16(s0 * 60)]]),
  ];
  for (let t = 0; t < n * 5; t += 5) R.push(rec(1, [[1, be16(Math.round(D(t) * 10))], [7, [Math.round((o.po2?.(t) ?? 1) * 100)]], [8, [o.o2?.(t) ?? 21]], [12, [o.st?.(t) ?? 0]], [13, [mv[0]]], [14, [o.temp ?? 10]], [15, [mv[1], mv[2]]], [17, be16(360)], [19, [100]], [20, be16(0xffff)], [25, [255]], [28, be16(0xffff)]]));
  R.push(rec(0x20, [[4, be16(Math.round(mx * 10))], [6, [0, ...be16(min * 60)]], [10, be16(10)], [12, be32(o.start + min * 60)]]), rec(0x21, [[16, be16(1013)]]), rec(0x24, [[5, be16(359)], [8, [100]]]), rec(0x26, [[3, be16(s1 * 60)]]), rec(0xff, [[2, be32(ser)]]));
  const nat = new Uint8Array(R.length * 32); R.forEach((r, i) => nat.set(r, i * 32));
  const z = gzipSync(nat), blob = new Uint8Array(4 + z.length); new DataView(blob.buffer).setUint32(0, nat.length, true); blob.set(z, 4);
  return { id, num: o.num ?? 1, start: o.start, blob, fn: `Petrel 2[${ser.toString(16).toUpperCase()}]#${o.num ?? 1} x` };
}

const B = await import("../src/core/bailout"), Sc = await import("../src/core/scrubber"), So = await import("../src/core/sorb"), A = await import("../src/core/adapters"), An = await import("../src/core/analysis");
const C = await import("../src/core/cells"), G = await import("../src/app/gearSync"), M = await import("../src/app/model"), OS = await import("../src/core/ocswitch"), CW = await import("../src/core/compwarn");

// ---------- čisté funkce
{
  const p = B.bailoutPlan({ t: [0], z: [60], tts: [20], stop: [6] }, [{ mix: "50/20", liters: 6000 }], { sac: 20, airMax: 40, ttsMul: 1.5 });
  ok((p.worst?.short ?? 0) > 0, "B01 TMX 50/20 se v 60 m (pO₂ 3,45) nesmí počítat jako dýchatelný", p.worst);
  ok(B.boOrder(["50/20", "18/45"], 60, 40)[0] === "18/45", "B01 v 60 m má přednost 18/45 před 50/20", B.boOrder(["50/20", "18/45"], 60, 40));
}
{ // B03: ranní ponor na staré náplni, výměna až po něm (čas výměny = po ponoru), další den ponor s resetovaným časovačem
  const d = (id: string, s: string, a: number, b: number) => ({ id, start: T(s), diveS: 3600, total: 240, leftStart: a, leftEnd: b });
  const dv = [d("a", "2026-12-20T10:00:00", 240, 180), d("b", "2026-12-22T09:00:00", 180, 120), d("c", "2026-12-23T10:00:00", 240, 180)];
  const bs = Sc.scrubBatches(dv, [T("2026-12-22T18:00:00")]);
  const st = So.sorbStock([{ at: T("2026-12-21T12:00:00"), kg: 20, kind: "set", ref: T("2026-12-20T10:00:00") }], bs.map((b) => b.from).filter((x): x is number => x != null), 3.3);
  ok(st?.kg === 16.7, "B03 (kontrola jádra – prochází) s časem výměny po ponoru se odečte jedna náplň", st);
  const mid = Sc.scrubBatches(dv, [T("2026-12-22T00:00:00")]);
  console.log("  B03 informace: s půlnocí, kterou dnes ukládá Scrub.tsx, vznikne náplní", mid.length, "místo", bs.length);
}
{
  const x = await A.decodeAny(raw({ start: T("2026-12-22T09:00:00"), units: 1, depth: (t) => Math.min(100, t / 2), temp: 50 }, "i"));
  ok(Math.abs(x.h.maxDepth - 30.48) < 0.1 && Math.abs(x.s.temp[5] - 10) < 0.6, "B09 log v ft / °F se převede do m / °C", { max: x.h.maxDepth, temp: x.s.temp[5] });
}
{
  const D = (t: number) => Math.min(40, t / 6, Math.max(0, (3600 - t) / 8));
  const x = await A.decodeAny(raw({ start: T("2026-12-22T09:00:00"), min: 60, depth: D, po2: (t) => (t > 1500 ? 0.5 * (1.013 + 0.0981 * D(t)) : 1.2), o2: (t) => (t > 1500 ? 50 : 21), st: (t) => (t > 1500 ? 16 : 0) }, "oc"));
  const v = C.cellsOfDive(x).mvBar[0];
  ok(v != null && Math.abs(v - 50) < 1, "B10 citlivost čidla se z úseku na OC nepočítá (60 mV při 1,2 bar = 50 mV/bar)", v);
}
{
  const day = 86400, t0 = T("2026-06-01T10:00:00"), s = [0, 10, 20, 30, 40, 50, 60, 70].map((k) => ({ start: t0 + k * day, cells: { mvBar: [56, 52, 54], lin: [1, 1, 1], early: [] } }));
  console.log("  B16 informace: nové čidlo 47 mV/bar po starém 56 →", C.cellDiveWarnings([...s, { start: t0 + 80 * day, cells: { mvBar: [47, 52, 54], lin: [1, 1, 1], early: [] } }], 8, C.DEFAULT_CELL_TH).map((w) => w.text));
}
{
  const lb = M.emptyLogbook();
  lb.tanks = { k: { id: "k", kind: "S80", vol: 11.1, mix: "AIR", updated: 1, checks: [{ at: new Date(2026, 6, 10, 12, 30).getTime(), bar: 200, fill: true }] } };
  lb.notes = { d: { buddyIds: [], note: "", updated: 1, prep: { tanks: [{ id: "q", role: "bo", name: "S80", gas: "AIR", gearId: "k", bar: 200, end: 60 }] } } };
  G.gearRecompute(lb, [{ id: "d", start: T("2026-07-10T10:00:00"), h: { diveTimeS: 3600 }, sum: { gases: [] } }] as any);
  ok(lb.tanks.k.bar === 200, "B08 ponor 10–11 h, plnění na 200 bar ve 12:30 → lahev má 200 bar (běžet v pásmu východně od UTC)", lb.tanks.k.bar);
}
{
  const x = await A.decodeAny(raw({ start: T("2026-12-22T09:00:00"), scrub: [0, 0, 0] }, "n"));
  const i = An.scrubberInfo([x.h], T("2026-12-22T18:00:00"), An.DEFAULT_THRESHOLDS, null);
  ok(!i || !i.alerts.length, "B17 CC log bez časovače scrubberu nehlásí vyčerpaný scrubber", i?.alerts.map((a) => a.text));
}
{
  const x = await A.decodeAny(raw({ start: T("2026-12-22T09:00:00"), st: (t) => (t >= 60 && t <= 300 ? 16 : 0), po2: (t) => (t >= 60 && t <= 300 ? 1.9 : 1.1) }, "q"));
  const e = (t: number, kind: string) => ({ t, kind, label: "", payload: "00 00 00 02 00 00 00 10" });
  const y = OS.applyOcMistake({ ...x, events: [e(100, "0"), e(110, "1"), e(110, "2"), e(2000, "0"), e(2050, "1")] }, OS.ocSegments(x));
  ok(CW.computerWarnings(y).length === 1, "B23 skutečné varování vysokého pO₂ mimo OC úsek zůstane", CW.computerWarnings(y).length);
}

// ---------- úložiště a párování
const S = await import("../src/app/store"), db = await import("../src/app/db"), W = await import("../src/core/sqlitew");
const plan = () => ({ mine: true, known: new Set<number>(), limit: Infinity, label: "test" });
const now = Date.now, at = (s: string) => { const t = new Date(s).getTime(); Date.now = () => t; };
const reset = async () => { Date.now = now; await S.wipeLocal(); await S.init(); };
const L = () => S.getState().lb;
const cloud = (id: string, o: O) => { const r = raw(o, id); return new File([W.writeSqlite([
  { name: "log_data", sql: "CREATE TABLE log_data (log_id TEXT, file_name TEXT, data_bytes_1 BLOB)", rows: [[id, r.fn, r.blob]] },
  { name: "dive_details", sql: "CREATE TABLE dive_details (DiveId TEXT, DiveNumber INTEGER, Site TEXT, Buddy TEXT, Notes TEXT)", rows: [[id, 756, "Lom", "Radek", "z Cloudu"]] },
]) as BlobPart], "x.db"); };
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const backup = (lb: unknown, dives: unknown[] = []) => new File([JSON.stringify({ app: "myX", v: 2, lb, dives })], "b.json");
await S.init();

at("2026-12-22T11:00:00"); await S.saveDownloaded(plan(), [raw({ start: T("2026-12-22T10:00:00") }, "d1")]);
at("2026-12-22T12:30:00"); { const id = await S.createDraft(); await S.updateDraft(id, { note: "druhý ponor" }); await S.init(); ok(!!L().drafts[id] && L().notes.d1?.note !== "druhý ponor", "B02a rozpracovaný 2. ponor se po restartu nespáruje s už staženým 1. ponorem", L().notes.d1?.note); }
await reset();
at("2026-12-22T09:00:00"); { const id = await S.createDraft(); await S.updateDraft(id, { note: "ranní" }); at("2026-12-22T17:00:00");
  for (const x of [raw({ start: T("2026-12-22T14:00:00"), num: 2 }, "d2"), raw({ start: T("2026-12-22T10:00:00"), num: 1 }, "d1")]) await S.saveDownloaded(plan(), [x]);
  ok(L().notes.d2?.note !== "ranní", "B02b stahování od nejnovějšího nepřiřadí ranní přípravu odpolednímu ponoru", Object.fromEntries(Object.entries(L().notes).map(([k, v]) => [k, v.note]))); }
await reset();
await S.saveDownloaded(plan(), [raw({ start: T("2026-12-20T10:00:00") }, "d1"), raw({ start: T("2026-12-20T14:00:00") }, "d2")]);
await S.setNote("d1", { hideW: ["c:CO₂"], co2: "fault", rb: { o2: { id: "T1" } } }); { const id = await S.createDraft(); await S.linkDraft(id, "d1"); const n = L().notes.d1; ok(n.co2 === "fault" && !!n.hideW && !!n.rb?.o2, "B14 spárování zachová hideW, co2 a rb ponoru", n); }
await reset();
const o1: O = { start: T("2026-12-20T10:00:00") };
await S.saveDownloaded(plan(), [raw(o1, "ble-306e13c5-1")]); await S.importAny(cloud("cloud1", o1));
ok(!!L().notes["ble-306e13c5-1"]?.siteId && !L().notes.cloud1, "B12a údaje z Cloudu se připíšou ponoru staženému přes Bluetooth", Object.keys(L().notes));
await S.importBackup(backup(M.emptyLogbook(), [{ ...raw(o1, "cloud1"), blob: b64(raw(o1, "cloud1").blob) }]));
ok(S.getState().metas.length === 1, "B12b obnova nevytvoří duplicitu téhož ponoru s jiným id", S.getState().metas.map((m) => m.id));
await reset();
{ const lb = M.emptyLogbook(); lb.tanks = { t: { id: "t", kind: "S80", vol: 11, mix: "AIR", updated: 5 } }; lb.cells = { c: { id: "c", pos: 1, maker: "x", installed: "2026-01-01", lifeM: 12, updated: 5 } }; lb.sites = { s: { id: "s", name: "Lom", updated: 5 } };
  await S.importBackup(backup(lb)); await S.deleteTank("t"); await S.deleteCell("c"); await S.importBackup(backup(lb));
  ok(!!L().tanks?.t && !!L().cells.c, "B06 obnova vrátí i smazané lahve a čidla", { lahve: Object.keys(L().tanks || {}), cidla: Object.keys(L().cells) });
  await reset();
  let err = ""; try { await S.importBackup(backup(lb, [{ id: "vadny", num: 1, start: 1, blob: b64(new Uint8Array(60)) }, { ...raw(o1, "ok"), blob: b64(raw(o1, "ok").blob) }])); } catch (e) { err = (e as Error).message; }
  ok(!err && !!L().sites.s && S.getState().metas.length === 1, "B05 jeden vadný ponor nezastaví obnovu", { err, lokality: Object.keys(L().sites), ponoru: S.getState().metas.length }); }
await reset();
await S.saveDownloaded(plan(), [raw({ start: T("2026-12-20T10:00:00"), min: 20, depth: (t) => Math.min(6, t / 10), po2: () => 0.7, scrub: [240, 240, 220] }, "p1"), raw({ start: T("2026-12-20T10:30:00"), min: 60, depth: (t) => Math.min(40, t / 10), po2: () => 1.7, temp: 4, scrub: [240, 220, 160] }, "p2")]);
{ const v = S.viewMetas()[0]; ok(v.sum.ppo2Max === 1.7 && v.sum.tempMin === 4 && v.h.scrub?.leftEndMin === 160, "B11a souhrn spojeného ponoru zahrnuje všechny části", { ppo2Max: v.sum.ppo2Max, tempMin: v.sum.tempMin, scrub: v.h.scrub?.leftEndMin }); ok(S.diveTotals().n === 1, "B11b spojený ponor je v počtu ponorů jeden", S.diveTotals().n); }
await reset();
await S.saveDownloaded(plan(), [raw(o1, "m1")]); await S.upsertSite({ name: "MOJE" });
{ const r = await S.importAny(cloud("b1", { start: T("2026-12-19T10:00:00"), serial: 0xb94f4935 })); await S.openGuest(r.guests[0]);
  const j = JSON.parse(await (await S.exportBackup(true)).text()); ok(Object.values(j.lb.sites as Record<string, { name: string }>).some((s) => s.name === "MOJE"), "B04 záloha při otevřeném cizím logu obsahuje MŮJ logbook", Object.values(j.lb.sites).map((s: any) => s.name)); S.closeGuest(); }
await S.wipeLocal(); ok((await S.guestLogs()).length === 0, "B24 „Smazat všechna data v tomto telefonu“ smaže i logy ostatních", (await S.guestLogs()).length);
await reset();
{ await S.saveDownloaded(plan(), [raw(o1, "m1")]); const s = await S.upsertSite({ name: "Heřmanice" }); await S.adoptForeign("site", "Lom H", s.id); await S.remove("site", s.id); await S.applySuggestion("m1", "site", "Lom H"); const id = L().notes.m1?.siteId; ok(!!id && !!L().sites[id], "B22 návrh od buddyho nepřiřadí smazanou lokalitu", id); }
await db.get("kv", "lb");
console.log(bad ? `\nSelhalo ${bad} testů` : "\nVše v pořádku");
process.exit(bad ? 1 : 0);
