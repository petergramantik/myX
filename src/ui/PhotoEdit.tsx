// N16a: editor výřezu fotky – posun prstem, zvětšení sevřením prstů / posuvníkem / kolečkem myši.
// Maska: kolečko (profil) nebo obdélník se zaoblenými rohy v poměru platební karty (certifikace).
import { useEffect, useRef, useState } from "react";
type RPE = { clientX: number; clientY: number; pointerId: number };
type RWE = { clientX: number; clientY: number; deltaY: number };
import type { Crop } from "../app/model";
import { CARD_RATIO, cropClamp, cropScale, cropZMin, drawCrop, imgOf, type CropShape } from "../app/photo";
import { useBackLayer } from "./common";

interface Req { src: string; crop?: Crop; shape: CropShape; done: (c: Crop | null) => void }
let cur: Req | null = null;
const subs = new Set<() => void>();
/** Otevře editor výřezu; vrátí výřez, nebo null (zrušeno). */
export function editCrop(src: string, shape: CropShape, crop?: Crop): Promise<Crop | null> {
  return new Promise((res) => { cur = { src, shape, crop, done: (c) => { cur = null; subs.forEach((f) => f()); res(c); } }; subs.forEach((f) => f()); });
}

export function PhotoEditHost() {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return cur ? <Editor key={cur.src + cur.shape} req={cur} /> : null;
}

const PAD = 28;

function Editor({ req }: { req: Req }) {
  useBackLayer(true, () => req.done(null));
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [c, setC] = useState<Crop>(req.crop || { cx: 0.5, cy: 0.5, z: 1 });
  const vw = Math.min(window.innerWidth - 64, 420);
  const fw = req.shape === "circle" ? Math.min(vw - 2 * PAD, 300) : vw - 2 * PAD;
  const fh = req.shape === "circle" ? fw : Math.round(fw / CARD_RATIO);
  const cw = fw + 2 * PAD, ch = fh + 2 * PAD;
  useEffect(() => { imgOf(req.src).then(setImg); }, [req.src]);
  const zMin = img ? cropZMin(img.naturalWidth, img.naturalHeight, fw, fh) : 1, zMax = 6;
  const fix = (x: Crop) => (img ? cropClamp({ ...x, z: Math.min(zMax, Math.max(zMin, x.z)) }, img.naturalWidth, img.naturalHeight, fw, fh) : x);
  useEffect(() => { if (img) setC((x) => fix(x)); }, [img]);

  // kreslení: obrázek, ztmavení mimo masku, obrys masky
  useEffect(() => {
    const cv = ref.current; if (!cv || !img) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = cw * dpr; cv.height = ch * dpr;
    const g = cv.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0b1626"; g.fillRect(0, 0, cw, ch);
    g.fillStyle = "#ffffff"; g.fillRect(PAD, PAD, fw, fh);
    drawCrop(g, img, c, PAD, PAD, fw, fh);
    const shape = (p: Path2D) => {
      if (req.shape === "circle") p.arc(PAD + fw / 2, PAD + fh / 2, fw / 2, 0, Math.PI * 2);
      else p.roundRect(PAD, PAD, fw, fh, fw * 0.045);
    };
    const mask = new Path2D(); mask.rect(0, 0, cw, ch); shape(mask);
    g.fillStyle = "rgba(11,22,38,0.72)"; g.fill(mask, "evenodd");
    const line = new Path2D(); shape(line);
    g.strokeStyle = "#4fc3f7"; g.lineWidth = 2; g.stroke(line);
  }, [img, c, cw, ch]);

  // ovládání prsty / myší
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const zoomAt = (x: Crop, k: number, px: number, py: number): Crop => {
    if (!img) return x;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const s0 = cropScale(iw, ih, fw, fh, x.z), z = Math.min(zMax, Math.max(zMin, x.z * k)), s1 = cropScale(iw, ih, fw, fh, z);
    const dx = px - PAD - fw / 2, dy = py - PAD - fh / 2;
    const sx = x.cx + dx / (iw * s0), sy = x.cy + dy / (ih * s0);
    return fix({ z, cx: sx - dx / (iw * s1), cy: sy - dy / (ih * s1) });
  };
  const pos = (e: RPE | RWE) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onDown = (e: RPE) => { ref.current!.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, pos(e)); };
  const onUp = (e: RPE) => { pts.current.delete(e.pointerId); };
  const onMove = (e: RPE) => {
    const m = pts.current; if (!m.has(e.pointerId) || !img) return;
    const prev = [...m.values()].map((p) => ({ ...p }));
    m.set(e.pointerId, pos(e));
    const now = [...m.values()];
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (now.length === 1) {
      const d = { x: now[0].x - prev[0].x, y: now[0].y - prev[0].y };
      setC((x) => { const s = cropScale(iw, ih, fw, fh, x.z); return fix({ ...x, cx: x.cx - d.x / (iw * s), cy: x.cy - d.y / (ih * s) }); });
    } else if (now.length >= 2) {
      const dist = (a: { x: number; y: number }[]) => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      const mid = (a: { x: number; y: number }[]) => ({ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 });
      const k = dist(now) / dist(prev), m0 = mid(prev), m1 = mid(now);
      setC((x) => { const s = cropScale(iw, ih, fw, fh, x.z); const panned = fix({ ...x, cx: x.cx - (m1.x - m0.x) / (iw * s), cy: x.cy - (m1.y - m0.y) / (ih * s) }); return zoomAt(panned, k, m1.x, m1.y); });
    }
  };
  const onWheel = (e: RWE) => { const p = pos(e); setC((x) => zoomAt(x, e.deltaY < 0 ? 1.1 : 1 / 1.1, p.x, p.y)); };
  const lz = (z: number) => Math.log(z);
  return (
    <div className="pe-back">
      <div className="pe">
        <h3>{req.shape === "circle" ? "Profilová fotka" : "Fotka karty"}</h3>
        <p className="note">Posuň fotku prstem, zvětšení sevřením prstů nebo posuvníkem.</p>
        <canvas ref={ref} className="pe-cv" style={{ width: cw, height: ch }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel} />
        <div className="pe-z">
          <span>−</span>
          <input type="range" min={lz(zMin)} max={lz(zMax)} step={0.01} value={lz(c.z)} onChange={(e) => setC((x) => zoomAt(x, Math.exp(+e.target.value) / x.z, PAD + fw / 2, PAD + fh / 2))} />
          <span>+</span>
        </div>
        <div className="row pe-btns">
          <button className="btn ghost" onClick={() => setC(fix({ cx: 0.5, cy: 0.5, z: 1 }))}>Na střed</button>
          <button className="btn ghost" onClick={() => req.done(null)}>Zrušit</button>
          <button className="btn primary" disabled={!img} onClick={() => req.done(c)}>Hotovo</button>
        </div>
      </div>
    </div>
  );
}
