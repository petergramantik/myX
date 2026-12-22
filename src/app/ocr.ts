// N16e: rozpoznání textu z fotky karty přímo v telefonu (Tesseract.js). Knihovna a jazyková data se stáhnou
// až při prvním použití (pak je drží mezipaměť prohlížeče); fotka ani text nikam neodcházejí.
import { parseCertText, type CertGuess } from "../core/certocr";

const LIB = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
interface TWorker { recognize(img: HTMLCanvasElement): Promise<{ data: { text: string } }>; terminate(): Promise<void> }
interface TLib { createWorker(langs: string[], oem?: number, o?: { logger?: (m: { status: string; progress: number }) => void }): Promise<TWorker> }
declare global { interface Window { Tesseract?: TLib } }

let loading: Promise<TLib> | null = null;
function lib(): Promise<TLib> {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!loading) loading = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = LIB; s.async = true; s.crossOrigin = "anonymous";
    s.onload = () => (window.Tesseract ? res(window.Tesseract) : rej(new Error("Rozpoznávač textu se nenačetl")));
    s.onerror = () => { loading = null; rej(new Error("Rozpoznávač textu se nepodařilo stáhnout – zkontroluj připojení")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Příprava obrázku: odstíny šedi, kratší strana aspoň 1100 px (malé písmo na kartě). */
async function prep(src: Blob | string): Promise<HTMLCanvasElement> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Obrázek se nepodařilo načíst")); i.src = url; });
  if (typeof src !== "string") URL.revokeObjectURL(url);
  const k = Math.min(3, Math.max(1, 1100 / Math.min(img.naturalWidth, img.naturalHeight)), 2600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext("2d")!;
  g.filter = "grayscale(1) contrast(1.25)";
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Rozpozná text na fotce karty a vrátí odhad údajů certifikace. */
export async function readCert(src: Blob | string, progress?: (pct: number, what: string) => void): Promise<CertGuess & { text: string }> {
  const T = await lib();
  const w = await T.createWorker(["eng"], 1, { logger: (m) => progress?.(Math.round((m.progress || 0) * 100), m.status) });
  try {
    const { data } = await w.recognize(await prep(src));
    return { ...parseCertText(data.text), text: data.text };
  } finally { await w.terminate(); }
}
