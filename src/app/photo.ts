// N16: výběr fotky z galerie a zmenšení do JPEG (data URL) – profil, buddy, karty certifikací.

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
