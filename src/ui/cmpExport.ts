// Srovnání ponorů jako samostatná statická stránka HTML (bez skriptů, bez ID počítačů a surových dat) ke sdílení.
import { appUrl } from "../app/appurl";
import { LANG, tr } from "../app/i18n";
import { chartTips } from "./Chart";
import { toast } from "../app/store";
import { choose } from "../app/dialog";

const APP_URL = appUrl();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Styly aplikace (jen pravidla, která stránka použije, + proměnné). */
function cssFor(root: Element): string {
  const out: string[] = [];
  for (const sh of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sh.cssRules; } catch { continue; }
    for (const r of Array.from(rules)) {
      if (r instanceof CSSStyleRule) {
        const sel = r.selectorText;
        if (/^(:root|html|body|\*)/.test(sel)) { out.push(r.cssText); continue; }
        try { if (root.querySelector(sel.replace(/::?(before|after|hover|active|focus|first-child|last-child|first-of-type)\b/g, "")) ) out.push(r.cssText); } catch { /* neplatný selektor */ }
      } else if (r instanceof CSSMediaRule) out.push(r.cssText);
    }
  }
  return out.join("\n");
}

const wrapOf = (c: HTMLElement) => { const w = document.createElement("div"); w.appendChild(c.cloneNode(true)); return w; };

/** Vytvoří HTML ze zobrazeného srovnání (prvek .screen). */
const TIP_HINT = () => tr("Táhni: hodnoty · Dvojklep: zrušit");
/** A189: posuvník v uložené stránce – svislá čára a hodnoty v čase pod prstem, dvojklep zruší. */
const TIP_JS = `document.querySelectorAll(".ch-d").forEach(function(j){var d=JSON.parse(j.textContent),plot=j.parentNode,svg=plot.querySelector("svg"),info=plot.closest(".chart").querySelector(".chart-info");if(!svg||!info)return;var hint=info.innerHTML,ln=null,last=0;svg.style.touchAction="pan-y";
function clear(){if(ln){ln.remove();ln=null}info.className="chart-info empty";info.innerHTML=hint}
function at(e){var r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*d.W,b=0,bd=1e9;for(var i=0;i<d.x.length;i++){var q=Math.abs(d.x[i]-px);if(q<bd){bd=q;b=i}}
if(!ln){ln=document.createElementNS("http://www.w3.org/2000/svg","line");ln.setAttribute("class","ref");ln.setAttribute("y1",d.top);ln.setAttribute("y2",d.bot);svg.appendChild(ln)}ln.setAttribute("x1",d.x[b]);ln.setAttribute("x2",d.x[b]);
var h='<div class="ci-r"><b>'+d.h[b]+'</b></div><div class="ci-v">';d.s.forEach(function(s){var v=s.v[b];if(v==null)return;if(typeof v==="string")v=[v,s.u||""];h+='<span>'+(s.c?'<i style="background:'+s.c+'"></i>':'')+s.l+' <b>'+v[0]+'</b>'+v[1]+'</span>'});info.className="chart-info";info.innerHTML=h+'</div>'}
svg.addEventListener("pointerdown",function(e){var n=Date.now();if(n-last<300){last=0;clear();return}last=n;at(e)});svg.addEventListener("pointermove",function(e){if(e.pointerType!=="mouse"||e.buttons||ln)at(e)})})`;

export function compareHtml(screen: HTMLElement, title: string, when: string, me?: string): string {
  const c = screen.cloneNode(true) as HTMLElement;
  const meName = (x: string) => (me ? x.replace(/(^|[^\p{L}])Já(?!\p{L})/gu, `$1${me}`) : x);
  // A189: data posuvníku z grafů na obrazovce (stejné pořadí v kopii)
  const orig = [...screen.querySelectorAll(".chart-plot")], copy = [...c.querySelectorAll(".chart-plot")];
  copy.forEach((el, i) => {
    const info = el.closest(".chart")?.querySelector(".chart-info");
    const d = orig[i] && chartTips.get(orig[i])?.();
    if (info) { info.className = "chart-info empty"; info.innerHTML = d ? `<span class="ci-hint">${esc(TIP_HINT())}</span>` : ""; }
    if (!d) return;
    const j = document.createElement("script");
    j.type = "application/json"; j.className = "ch-d";
    const tx = (x: string) => esc(meName(tr(x)));
    // jednotka řady jen jednou, když je všude stejná (menší soubor)
    const dd = { ...d, h: d.h.map(tx), s: d.s.map((r) => {
      const us = new Set(r.v.filter(Boolean).map((v) => v![1]));
      if (us.size <= 1) return { c: esc(r.c), l: tx(r.l), u: esc([...us][0] || ""), v: r.v.map((v) => (v ? tx(v[0]) : null)) };
      return { c: esc(r.c), l: tx(r.l), v: r.v.map((v) => (v ? [tx(v[0]), esc(v[1])] : null)) };
    }) };
    j.textContent = JSON.stringify(dd).replace(/</g, "\\u003c");
    el.appendChild(j);
  });
  // posuvník zobrazený při exportu (svislá čára) pryč
  c.querySelectorAll(".chart-plot line.ref, .chart-plot line.ref-pulse").forEach((l) => { if (l.getAttribute("x1") === l.getAttribute("x2")) l.remove(); });
  // „Já“ je u příjemce odesílatel → jeho jméno
  if (me) { const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = n.nodeValue!.replace(/(^|[^\p{L}])Já(?!\p{L})/gu, `$1${me}`); }
  // A190: objemy on-board lahví – zadané hodnoty jako text, bez žádné hodnoty celý blok pryč
  const vOrig = [...screen.querySelectorAll(".volcol input")] as HTMLInputElement[];
  [...c.querySelectorAll(".volcol input")].forEach((inp, i) => { const v = vOrig[i]?.value.trim(); const b = document.createElement("b"); b.textContent = v || "–"; if (!v) b.dataset.empty = "1"; inp.replaceWith(b); });
  c.querySelectorAll(".volcol").forEach((col) => { if (!col.querySelector(".volrow b:not([data-empty])")) col.remove(); });
  c.querySelectorAll(".volrow b[data-empty]").forEach((b) => { b.removeAttribute("data-empty"); b.nextElementSibling?.remove(); });
  // ovládací prvky pryč: přepínače, tlačítka, odkazy do aplikace
  c.querySelectorAll("button, .cmp-align, .cmp-share, input, .cmp-mine-link").forEach((e) => e.remove());
  c.querySelectorAll("a").forEach((a) => a.replaceWith(document.createTextNode(a.textContent || "")));
  c.querySelectorAll("label.chip").forEach((l) => { const s = document.createElement("span"); s.className = l.className; s.setAttribute("style", l.getAttribute("style") || ""); s.innerHTML = l.innerHTML; l.replaceWith(s); });
  // grafy: pevná šířka → přizpůsobit šířce stránky
  c.querySelectorAll("svg:not(.lg-ico)").forEach((s) => {
    const w = s.getAttribute("width"), h = s.getAttribute("height");
    if (w && h && !s.getAttribute("viewBox")) s.setAttribute("viewBox", `0 0 ${w} ${h}`);
    s.removeAttribute("width"); s.removeAttribute("height");
    s.setAttribute("style", "width:100%;height:auto;display:block");
  });
  // křivky: nejvýš jeden bod na ~1,5 px šířky (menší soubor)
  c.querySelectorAll("path[d]").forEach((p) => {
    const d = p.getAttribute("d")!;
    if (!/^M[\d.,-]+(L[\d.,-]+)+$/.test(d)) return;
    const pts = d.slice(1).split("L").map((x) => x.split(",").map(Number));
    const keep: number[][] = [pts[0]];
    for (let i = 1; i < pts.length; i++) if (pts[i][0] - keep[keep.length - 1][0] >= 1.5 || i === pts.length - 1) keep.push(pts[i]);
    p.setAttribute("d", "M" + keep.map(([x, y]) => `${Math.round(x)},${Math.round(y * 2) / 2}`).join("L"));
  });
  c.querySelectorAll(".cmpb-h").forEach((e) => ((e as HTMLElement).style.position = "static"));
  c.classList.remove("from-left", "from-right");
  const link = `<a href="${APP_URL}">reLog</a>`;
  const en = LANG === "en";
  return `<!DOCTYPE html>
<html lang="${en ? "en" : "cs"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} – ${en ? "dive comparison" : "srovnání ponorů"} (reLog)</title>
<style>${cssFor(wrapOf(c))}
body{max-width:760px;margin:0 auto;padding:0 0 24px}.share-top{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line);font-size:14px}
.chart .ref{stroke:#6f86a8;stroke-dasharray:3 3}.chart-info{position:relative;min-height:3.4em;margin:4px 0 2px;padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:rgba(10,20,36,.55);font-size:12px;line-height:1.45}.chart-info.empty{display:flex;align-items:center;justify-content:center}.ci-r{font-size:13px}.ci-v{display:flex;flex-wrap:wrap;column-gap:12px}.ci-v span{white-space:nowrap}.chart-info i{display:inline-block;width:9px;height:3px;margin-right:4px;vertical-align:middle;border-radius:2px}
.share-top b{font-size:16px}.share-foot{text-align:center;color:var(--muted);font-size:13px;padding:18px 14px 6px}.share-foot a,.share-top a{color:var(--accent);font-weight:700}</style></head>
<body><div class="share-top"><span><b>${en ? "Dive comparison" : "Srovnání ponorů"}</b><br><span style="color:var(--muted)">${esc(when)}</span></span><span>${en ? "created in" : "vytvořeno v"} ${link}</span></div>
${c.outerHTML}
<script>${TIP_JS}</script>
<p class="share-foot">${en ? `Created in ${link} – a logbook for X-CCR.<br>Open it on your phone and add it to the home screen:` : `Vytvořeno v ${link} – logbook pro X-CCR.<br>Otevři v telefonu a přidej na plochu:`} <a href="${APP_URL}">${APP_URL.replace("https://", "")}</a></p>
</body></html>`;
}

/** Sdílí stránku přes systémové sdílení; když to nejde, nabídne uložení. */
export async function shareHtml(html: string, name: string, title: string) {
  const f = new File([html], name, { type: "text/html" });
  try {
    if (!navigator.canShare?.({ files: [f] })) throw new Error("prohlížeč neumí sdílet soubory");
    await navigator.share({ files: [f], title, text: tr(`${title} – srovnání ponorů z reLogu`) });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    if (await choose(`Sdílení se nepovedlo (${(e as Error).message}). Uložit stránku do telefonu?`, [{ key: "save", label: "Uložit .html", primary: true }])) {
      const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast(`Uloženo: ${name}`);
    }
  }
}
