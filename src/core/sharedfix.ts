// A187: oprava databáze přijaté přes sdílení (WhatsApp → Chrome), kde soubor mohl přijít jako text.
const SIG = "SQLite format 3\0";
const sig = new TextEncoder().encode(SIG);
const at = (b: Uint8Array, o: number) => { for (let i = 0; i < sig.length; i++) if (b[o + i] !== sig[i]) return false; return true; };

/** Platná databáze (případně opravená), nebo null. Vrací stejné pole, když oprava není potřeba. */
export function fixSqlite(buf: Uint8Array): Uint8Array | null {
  if (at(buf, 0)) return sqliteLost(buf) ? null : buf;
  // pár bajtů navíc na začátku (BOM, hlavička)
  for (let o = 1; o < Math.min(buf.length - sig.length, 4096); o++) if (at(buf, o)) return buf.slice(o);
  // UTF-16LE (každý druhý bajt 0) – vezmou se nižší bajty
  if (buf.length > 64 && buf[0] === 0x53 && buf[1] === 0 && buf[2] === 0x51 && buf[3] === 0) {
    const out = new Uint8Array(buf.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = buf[i * 2];
    if (at(out, 0)) return out;
  }
  // base64, případně data URL
  const txt = new TextDecoder().decode(buf.subarray(0, Math.min(buf.length, 200))).trim();
  const m = /^(?:data:[^,]*;base64,)?(U1FMaXRlIGZvcm1hdCAz)/.exec(txt);
  if (m) {
    try {
      const all = new TextDecoder().decode(buf).trim().replace(/^data:[^,]*;base64,/, "").replace(/\s+/g, "");
      const bin = atob(all), out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      if (at(out, 0)) return out;
    } catch { /* není base64 */ }
  }
  return null;
}

/** Databáze nevratně poškozená převodem na text: v souboru víc náhradních znaků U+FFFD (ve skutečné databázi prakticky nejsou). */
export function sqliteLost(buf: Uint8Array): boolean {
  let rep = 0;
  for (let i = 0; i + 2 < buf.length; i++) if (buf[i] === 0xef && buf[i + 1] === 0xbf && buf[i + 2] === 0xbd) rep++;
  return rep > 16;
}
