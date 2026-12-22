// N16: výběr fotky z galerie a zmenšení do JPEG (data URL) – profil, buddy, karty certifikací.
import type { Crop } from "./model";

/** Otevře výběr obrázku; null = zrušeno. */
export function pickImage(): Promise<File | null> {
  return new Promise((res) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.onchange = () => res(inp.files?.[0] || null);
    // zrušení výběru nevyvolá change – po návratu do okna vrátit null
    const onFocus = () => setTimeout(() => { if (!inp.files?.length) res(null); window.removeEventListener("focus", onFocus); }, 800);
    window.addEventListener("focus", onFocus);
    inp.click();
  });
}

function loadImg(file: Blob): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Obrázek se nepodařilo načíst")); };
    img.src = url;
  });
}

/** Čtvercový výřez ze středu (profilová fotka), strana `size` px. */
export async function squareJpeg(file: Blob, size = 256, q = 0.85): Promise<string> {
  const img = await loadImg(file);
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", q);
}

/** Zmenšení se zachováním poměru stran (delší strana nejvýš `max` px) – fotka karty certifikace. */
export async function fitJpeg(file: Blob, max = 900, q = 0.8): Promise<string> {
  const img = await loadImg(file);
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", q);
}

/** Data URL → obrázek (pro kreslení do canvasu). */
export function imgOf(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

// ---------- výřez (N16a): fotka profilu do kolečka, fotka karty do obdélníku v poměru platební karty
export type CropShape = "circle" | "card";
export const CARD_RATIO = 85.6 / 54;
/** Velikost výstupu pro tvar. */
export const cropOut = (shape: CropShape) => (shape === "circle" ? { w: 320, h: 320 } : { w: 900, h: Math.round(900 / CARD_RATIO) });
/** Měřítko obrázku v rámečku fw×fh pro výřez (z = 1 → obrázek právě vyplní rámeček). */
export const cropScale = (iw: number, ih: number, fw: number, fh: number, z: number) => Math.max(fw / iw, fh / ih) * z;
/** Nejmenší zvětšení: celý obrázek se vejde do rámečku. */
export const cropZMin = (iw: number, ih: number, fw: number, fh: number) => Math.min(1, Math.min(fw / iw, fh / ih) / Math.max(fw / iw, fh / ih));
/** Omezí střed výřezu, aby obrázek nevyjel z rámečku (menší rozměr se vycentruje). */
export function cropClamp(c: Crop, iw: number, ih: number, fw: number, fh: number): Crop {
  const s = cropScale(iw, ih, fw, fh, c.z);
  const lim = (v: number, img: number, f: number) => (img * s <= f ? 0.5 : Math.min(1 - f / (2 * img * s), Math.max(f / (2 * img * s), v)));
  return { z: c.z, cx: lim(c.cx, iw, fw), cy: lim(c.cy, ih, fh) };
}
/** Nakreslí obrázek s výřezem do rámečku (x, y, fw, fh) kontextu g. */
export function drawCrop(g: CanvasRenderingContext2D, img: HTMLImageElement, c: Crop, x: number, y: number, fw: number, fh: number) {
  const iw = img.naturalWidth, ih = img.naturalHeight, s = cropScale(iw, ih, fw, fh, c.z);
  g.drawImage(img, x + fw / 2 - c.cx * iw * s, y + fh / 2 - c.cy * ih * s, iw * s, ih * s);
}
/** Výsledná fotka (JPEG data URL) z originálu a výřezu. */
export async function cropJpeg(src: string, c: Crop, shape: CropShape): Promise<string> {
  const img = await imgOf(src);
  if (!img) throw new Error("Obrázek se nepodařilo načíst");
  const { w, h } = cropOut(shape);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = "high";
  drawCrop(g, img, cropClamp(c, img.naturalWidth, img.naturalHeight, w, h), 0, 0, w, h);
  return cv.toDataURL("image/jpeg", shape === "circle" ? 0.85 : 0.82);
}
