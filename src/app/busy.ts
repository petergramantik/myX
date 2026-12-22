// Rozdělaná práce (stahování, import, obnova, synchronizace): během ní se aplikace nesmí znovu načíst (A141).
let n = 0;
const subs = new Set<() => void>();
export const isBusy = () => n > 0;
export function onIdle(f: () => void) { subs.add(f); return () => subs.delete(f); }
/** Spustí práci a po dobu jejího běhu drží aplikaci „zaneprázdněnou“. */
export async function busy<T>(f: () => Promise<T>): Promise<T> {
  n++;
  try { return await f(); } finally { n--; if (!n) subs.forEach((s) => s()); }
}
/** Rozepsané pole: ukládá se při opuštění (blur) – vyvolat před odchodem z obrazovky nebo skrytím aplikace. */
export function flushInput() {
  const a = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
  if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT")) a.blur();
}
/** Má fokus textové pole (uživatel právě píše)? */
export const editing = () => { const a = typeof document !== "undefined" ? document.activeElement : null; return !!a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !/^(checkbox|radio|range|button|file)$/.test((a as HTMLInputElement).type))); };
