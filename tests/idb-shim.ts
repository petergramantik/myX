// Minimální IndexedDB v paměti pro testy úložiště v Bunu (jen to, co používá src/app/db.ts).
type Rec = Map<string, unknown>;
interface Store { keyPath: string | null; data: Rec }
const dbs = new Map<string, { ver: number; stores: Map<string, Store> }>();
const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
const key = (k: unknown) => JSON.stringify(k);

function request<T>(fn: () => T) {
  const r: { result?: T; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
  queueMicrotask(() => { try { r.result = fn(); r.onsuccess?.(); } catch (e) { r.error = e; r.onerror?.(); } });
  return r;
}

function objectStore(s: Store, tx: { pending: number; done: () => void }) {
  const wrap = <T>(fn: () => T) => { tx.pending++; const r = request(fn); setTimeout(() => { if (--tx.pending === 0) tx.done(); }, 0); return r; };
  return {
    keyPath: s.keyPath,
    get: (k: unknown) => wrap(() => clone(s.data.get(key(k)))),
    getAll: () => wrap(() => [...s.data.values()].map(clone)),
    count: (k?: unknown) => wrap(() => (k === undefined ? s.data.size : s.data.has(key(k)) ? 1 : 0)),
    put: (v: unknown, k?: unknown) => wrap(() => { const kk = s.keyPath ? (v as Record<string, unknown>)[s.keyPath] : k; s.data.set(key(kk), clone(v)); return kk; }),
    delete: (k: unknown) => wrap(() => { s.data.delete(key(k)); }),
    clear: () => wrap(() => { s.data.clear(); }),
    openCursor: () => {
      const entries = [...s.data.entries()];
      let i = 0;
      const r: { result: unknown; onsuccess?: () => void; onerror?: () => void } = { result: null };
      const step = () => queueMicrotask(() => {
        r.result = i < entries.length ? { key: JSON.parse(entries[i][0]), value: clone(entries[i][1]), continue: () => { i++; step(); } } : null;
        r.onsuccess?.();
      });
      step();
      return r;
    },
  };
}

function database(name: string) {
  const d = dbs.get(name)!;
  return {
    objectStoreNames: { contains: (n: string) => d.stores.has(n) },
    createObjectStore: (n: string, o?: { keyPath?: string }) => { d.stores.set(n, { keyPath: o?.keyPath ?? null, data: new Map() }); },
    deleteObjectStore: (n: string) => { d.stores.delete(n); },
    transaction: (n: string) => {
      const tx = { pending: 0, oncomplete: undefined as undefined | (() => void), onerror: undefined, done: () => queueMicrotask(() => tx.oncomplete?.()), objectStore: (x: string) => objectStore(d.stores.get(x)!, tx) };
      return tx;
    },
  };
}

(globalThis as Record<string, unknown>).indexedDB = {
  open(name: string, ver: number) {
    const r: { result?: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void } = {};
    queueMicrotask(() => {
      let d = dbs.get(name);
      const fresh = !d || d.ver < ver;
      if (!d) { d = { ver, stores: new Map() }; dbs.set(name, d); }
      r.result = database(name);
      if (fresh) { d.ver = ver; r.onupgradeneeded?.(); }
      r.onsuccess?.();
    });
    return r;
  },
  deleteDatabase(name: string) { dbs.delete(name); return request(() => undefined); },
};
