// Dredging visual: one depth model shared by the 2D plan and the 3D view, plus the sheet (title, legend, scale).
import type { CurageZone } from './curageExport';

export interface CurageModel {
  lat0: number; lng0: number;                     // origin of the local metric frame (x east, y north)
  min: { x: number; y: number }; max: { x: number; y: number }; // extent of the dredged zones
  cell: number; nx: number; ny: number;
  depth: Float32Array;                            // metres below the water level, 0 = not dredged; row 0 = south
  classes: { depth: number; area: number }[];     // shallow to deep; overlaps counted once
  area: number; volume: number;                   // from the grid, overlaps counted once (deepest kept)
  polygons: { pts: { x: number; y: number }[]; depth: number }[];
  first: string; last: string;
}

const M_LAT = 110540;
const mLng = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);

function inside(p: { x: number; y: number }[], x: number, y: number): boolean {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i].y > y) !== (p[j].y > y) && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) r = !r;
  }
  return r;
}

export function buildModel(all: CurageZone[]): CurageModel | null {
  const zones = all.filter(z => z.totalDepthM > 0);
  if (zones.length === 0) return null;
  const ll = zones.flatMap(z => z.rect.polygon);
  const lat0 = (Math.min(...ll.map(p => p[0])) + Math.max(...ll.map(p => p[0]))) / 2;
  const lng0 = (Math.min(...ll.map(p => p[1])) + Math.max(...ll.map(p => p[1]))) / 2;
  const polygons = zones.map(z => ({
    depth: Math.round(z.totalDepthM * 100) / 100,
    pts: z.rect.polygon.map(([la, lo]) => ({ x: (lo - lng0) * mLng(lat0), y: (la - lat0) * M_LAT })),
  }));
  const xs = polygons.flatMap(p => p.pts.map(q => q.x)), ys = polygons.flatMap(p => p.pts.map(q => q.y));
  const cell = Math.max(0.2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 700);
  const edge = 8 * cell; // empty margin, so every zone border lies inside the grid
  const min = { x: Math.min(...xs) - edge, y: Math.min(...ys) - edge }, max = { x: Math.max(...xs) + edge, y: Math.max(...ys) + edge };
  const nx = Math.ceil((max.x - min.x) / cell), ny = Math.ceil((max.y - min.y) / cell);
  const depth = new Float32Array(nx * ny);
  for (const p of polygons) {
    const x0 = Math.min(...p.pts.map(q => q.x)), x1 = Math.max(...p.pts.map(q => q.x));
    const y0 = Math.min(...p.pts.map(q => q.y)), y1 = Math.max(...p.pts.map(q => q.y));
    for (let j = Math.max(0, Math.floor((y0 - min.y) / cell)); j < Math.min(ny, Math.ceil((y1 - min.y) / cell)); j++) {
      for (let i = Math.max(0, Math.floor((x0 - min.x) / cell)); i < Math.min(nx, Math.ceil((x1 - min.x) / cell)); i++) {
        const k = j * nx + i;
        if (p.depth > depth[k] && inside(p.pts, min.x + (i + 0.5) * cell, min.y + (j + 0.5) * cell)) depth[k] = p.depth;
      }
    }
  }
  const byDepth = new Map<number, number>();
  let volume = 0;
  for (const d of depth) if (d > 0) {
    const key = Math.round(d * 100) / 100;
    byDepth.set(key, (byDepth.get(key) ?? 0) + cell * cell);
    volume += d * cell * cell;
  }
  const classes = [...byDepth].map(([d, area]) => ({ depth: d, area })).sort((a, b) => a.depth - b.depth);
  closeGaps(depth, nx, ny, Math.max(1, Math.round(GAP_M / 2 / cell))); // drawing only: the figures above keep the raw zones
  const dates = zones.map(z => z.session.dateDebut).sort();
  return { lat0, lng0, min, max, cell, nx, ny, depth, classes, area: classes.reduce((a, c) => a + c.area, 0), volume, polygons, first: dates[0], last: dates[dates.length - 1] };
}

// Slits narrower than this between two passes are GPS noise: they are filled on the drawing
const GAP_M = 1.2;

// Morphological closing with a disc of r cells; filled cells take the depth of the nearest zone
function closeGaps(depth: Float32Array, nx: number, ny: number, r: number): void {
  const disc: [number, number][] = [];
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r + 0.5) disc.push([a, b]);
  disc.sort((p, q) => p[0] ** 2 + p[1] ** 2 - q[0] ** 2 - q[1] ** 2);
  const near = new Float32Array(depth.length); // depth of the nearest dredged cell within r, else 0
  for (let j = r; j < ny - r; j++) for (let i = r; i < nx - r; i++) {
    const k = j * nx + i;
    for (const [a, b] of disc) { const d = depth[k + b * nx + a]; if (d > 0) { near[k] = d; break; } }
  }
  for (let j = 2 * r; j < ny - 2 * r; j++) for (let i = 2 * r; i < nx - 2 * r; i++) {
    const k = j * nx + i;
    if (depth[k] === 0 && near[k] > 0 && disc.every(([a, b]) => near[k + b * nx + a] > 0)) depth[k] = -near[k];
  }
  for (let k = 0; k < depth.length; k++) if (depth[k] < 0) depth[k] = -depth[k];
}

export function depthAt(m: CurageModel, x: number, y: number): number {
  const i = Math.floor((x - m.min.x) / m.cell), j = Math.floor((y - m.min.y) / m.cell);
  return i < 0 || j < 0 || i >= m.nx || j >= m.ny ? 0 : m.depth[j * m.nx + i];
}

// Yellow (shallow) → orange → dark red (deep): readable on the blue-green water, darker = deeper
export function depthRgb(m: CurageModel, d: number): [number, number, number] {
  const lo = m.classes[0].depth, hi = m.classes[m.classes.length - 1].depth;
  const t = hi > lo ? (d - lo) / (hi - lo) : 0.5;
  const stops = [[255, 224, 102], [245, 130, 32], [160, 16, 40]];
  const s = Math.min(1, Math.floor(t * 2)), u = t * 2 - s;
  return stops[s].map((v, k) => Math.round(v + (stops[s + 1][k] - v) * u)) as [number, number, number];
}
export const depthCss = (m: CurageModel, d: number) => `rgb(${depthRgb(m, d).join(',')})`;

export interface Box { x0: number; y0: number; x1: number; y1: number } // local metres

// Box around the zones with some shore visible, at the wanted width / height ratio
export function viewBox(m: CurageModel, ratio: number, pad = 0.18): Box {
  const cx = (m.min.x + m.max.x) / 2, cy = (m.min.y + m.max.y) / 2;
  let w = (m.max.x - m.min.x) * (1 + 2 * pad), h = (m.max.y - m.min.y) * (1 + 2 * pad);
  if (w / h < ratio) w = h * ratio; else h = w / ratio;
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}

// Aerial photo (IGN) of the box, north up. Missing tiles stay plain; `ok` tells whether any was loaded.
export async function orthoCanvas(m: CurageModel, b: Box, width: number): Promise<{ canvas: HTMLCanvasElement; ok: boolean }> {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = Math.round((width * (b.y1 - b.y0)) / (b.x1 - b.x0));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7d8f8a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const lng = (x: number) => m.lng0 + x / mLng(m.lat0), lat = (y: number) => m.lat0 + y / M_LAT;
  const tx = (x: number, n: number) => ((lng(x) + 180) / 360) * n;
  const ty = (y: number, n: number) => ((1 - Math.asinh(Math.tan((lat(y) * Math.PI) / 180)) / Math.PI) / 2) * n;
  let z = 19; // deepest level of the IGN photo
  while (z > 10 && (tx(b.x1, 2 ** z) - tx(b.x0, 2 ** z) + 1) * (ty(b.y0, 2 ** z) - ty(b.y1, 2 ** z) + 1) > 80) z--;
  const n = 2 ** z;
  const L = tx(b.x0, n), R = tx(b.x1, n), T = ty(b.y1, n), B = ty(b.y0, n);
  const sx = canvas.width / (R - L), sy = canvas.height / (B - T);
  const jobs: Promise<boolean>[] = [];
  for (let c = Math.floor(L); c <= Math.floor(R); c++) for (let r = Math.floor(T); r <= Math.floor(B); r++) {
    jobs.push(new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { ctx.drawImage(img, (c - L) * sx, (r - T) * sy, sx + 1, sy + 1); resolve(true); };
      img.onerror = () => resolve(false);
      img.src = `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${r}&TILECOL=${c}`;
    }));
  }
  const res = await Promise.all(jobs);
  return { canvas, ok: res.some(Boolean) };
}

// Paints the depths over a north-up canvas covering the box
// `rim` widens the colour by that many cells, so the pit walls of the 3D view carry it too
export function paintDepths(m: CurageModel, b: Box, canvas: HTMLCanvasElement, alpha: number, rim = 0): void {
  const g = document.createElement('canvas');
  g.width = m.nx; g.height = m.ny;
  const gx = g.getContext('2d')!, im = gx.createImageData(m.nx, m.ny);
  for (let j = 0; j < m.ny; j++) for (let i = 0; i < m.nx; i++) {
    const d = m.depth[j * m.nx + i];
    if (d <= 0) continue;
    const k = ((m.ny - 1 - j) * m.nx + i) * 4, [r, v, bl] = depthRgb(m, d);
    im.data[k] = r; im.data[k + 1] = v; im.data[k + 2] = bl; im.data[k + 3] = Math.round(alpha * 255);
  }
  gx.putImageData(im, 0, 0);
  const s = canvas.width / (b.x1 - b.x0);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const at = (dx: number, dy: number) => ctx.drawImage(g, (m.min.x + dx * m.cell - b.x0) * s, (b.y1 - (m.min.y + (m.ny + dy) * m.cell)) * s, m.nx * m.cell * s, m.ny * m.cell * s);
  if (rim) for (let dx = -rim; dx <= rim; dx++) for (let dy = -rim; dy <= rim; dy++) if (dx || dy) at(dx, dy);
  at(0, 0);
  ctx.imageSmoothingEnabled = true;
}

// ── Map furniture ───────────────────────────────────────────────────────────
const FONT = "-apple-system, 'Segoe UI', Inter, Arial, sans-serif";
const nice = (max: number) => [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find(v => v <= max) ?? 0.1;
const fr = (n: number, dp = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: dp, maximumFractionDigits: dp });

function plate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

// Scale bar in the bottom-left corner. `vertical` = pixels per metre of depth, for the 3D view.
export function drawScale(ctx: CanvasRenderingContext2D, x: number, bottom: number, pxPerM: number, k: number, vertical?: { px: number; exag: number; depth: number }) {
  const len = nice((300 * k) / pxPerM), w = len * pxPerM;
  const vlen = vertical ? vertical.depth : 0, vh = vertical ? vlen * vertical.px : 0;
  const boxW = w + 64 * k + (vertical ? 190 * k : 0), boxH = Math.max(64 * k, vh + 34 * k);
  const y = bottom - boxH;
  plate(ctx, x, y, boxW, boxH, 10 * k);
  const bx = x + 18 * k, by = bottom - 20 * k;
  ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#111';
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(bx + (i * w) / 4, by - 9 * k, w / 4, 9 * k); }
  ctx.strokeRect(bx, by - 9 * k, w, 9 * k);
  ctx.fillStyle = '#111'; ctx.font = `600 ${15 * k}px ${FONT}`; ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillText('0', bx, by - 16 * k); ctx.fillText(fr(len / 2, len / 2 < 1 ? 1 : len % 2 ? 1 : 0), bx + w / 2, by - 16 * k); ctx.fillText(`${fr(len, len < 1 ? 1 : 0)} m`, bx + w, by - 16 * k);
  if (vertical) {
    const vx = bx + w + 50 * k;
    ctx.fillRect(vx, by - vh, 4 * k, vh); ctx.fillRect(vx - 5 * k, by - vh, 14 * k, 2 * k); ctx.fillRect(vx - 5 * k, by - 2 * k, 14 * k, 2 * k);
    ctx.textAlign = 'left';
    ctx.fillText(`${fr(vlen, 2)} m de profondeur`, vx + 16 * k, by - vh / 2);
    ctx.font = `400 ${13 * k}px ${FONT}`; ctx.fillText(`${vertical.exag === 1 ? 'échelle réelle' : `relief agrandi ×${vertical.exag}`}`, vx + 16 * k, by - vh / 2 + 18 * k);
  }
}

// North arrow; (dx, dy) is the screen direction of north
export function drawNorth(ctx: CanvasRenderingContext2D, cx: number, cy: number, dx: number, dy: number, k: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(cx, cy, 40 * k, 0, 7); ctx.fill();
  ctx.translate(cx, cy);
  const a = Math.atan2(dy, dx) + Math.PI / 2;
  ctx.rotate(a);
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(0, -16 * k); ctx.lineTo(10 * k, 26 * k); ctx.lineTo(0, 18 * k); ctx.lineTo(-10 * k, 26 * k); ctx.fill();
  ctx.translate(0, -26 * k); ctx.rotate(-a);
  ctx.font = `700 ${16 * k}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 0, 0);
  ctx.restore();
}

export const SHEET = { w: 2400, h: 1620, map: { x: 60, y: 170, w: 1700, h: 1390 } };

// Full sheet around a map picture: title, legend, figures, notes
export function composeSheet(m: CurageModel, picture: HTMLCanvasElement, info: { chantier: string; lieu?: string; vue: string; notes: string[] },
  furniture: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SHEET.w; c.height = SHEET.h;
  const ctx = c.getContext('2d')!, { x, y, w, h } = SHEET.map;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = '#1F3129'; ctx.font = `700 52px ${FONT}`; ctx.fillText(`${info.chantier} : ${info.vue}`, x, 88);
  ctx.fillStyle = '#56635D'; ctx.font = `400 28px ${FONT}`;
  const d = (iso: string) => new Date(iso).toLocaleDateString('fr-FR');
  ctx.fillText([info.lieu, `Curage du ${d(m.first)} au ${d(m.last)}`, 'ETS Vandaele Marcel et Fils'].filter(Boolean).join('  ·  '), x, 132);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.clip();
  ctx.drawImage(picture, x, y, w, h); furniture(ctx, x, y, w, h); ctx.restore();

  const px = x + w + 50; let py = y + 34;
  const pw = SHEET.w - px - 60;
  ctx.fillStyle = '#1F3129'; ctx.font = `700 32px ${FONT}`; ctx.fillText('Profondeur de curage', px, py);
  ctx.font = `400 22px ${FONT}`; ctx.fillStyle = '#56635D'; py += 36; ctx.fillText('et surface concernée', px, py);
  py += 34;
  for (const k of m.classes) {
    ctx.fillStyle = depthCss(m, k.depth); ctx.beginPath(); ctx.roundRect(px, py, 72, 48, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#111'; ctx.font = `600 28px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(`${fr(k.depth, 2)} m`, px + 92, py + 34);
    ctx.textAlign = 'right'; ctx.font = `400 26px ${FONT}`; ctx.fillText(`${fr(k.area)} m²`, px + pw, py + 34); ctx.textAlign = 'left';
    py += 64;
  }
  py += 26; ctx.fillStyle = '#d5ddd9'; ctx.fillRect(px, py, pw, 2); py += 52;
  const row = (l: string, v: string) => {
    ctx.fillStyle = '#56635D'; ctx.font = `400 24px ${FONT}`; ctx.fillText(l, px, py);
    ctx.fillStyle = '#111'; ctx.font = `700 40px ${FONT}`; ctx.fillText(v, px, py + 46); py += 100;
  };
  row('Surface curée', `${fr(m.area)} m²`);
  row('Volume estimé', `${fr(m.volume)} m³`);
  row('Profondeur moyenne', `${fr(m.volume / m.area, 2)} m`);
  ctx.fillStyle = '#56635D'; ctx.font = `400 20px ${FONT}`;
  const lines: string[] = [];
  for (const n of info.notes) {
    let l = '';
    for (const word of n.split(' ')) { if (ctx.measureText(`${l} ${word}`).width > pw) { lines.push(l); l = word; } else l = l ? `${l} ${word}` : word; }
    lines.push(l, '');
  }
  let ny = y + h - (lines.length - 2) * 26;
  for (const l of lines) { ctx.fillText(l, px, ny); ny += 26; }
  return c;
}

export async function planSheet(m: CurageModel, chantier: string, lieu?: string): Promise<{ sheet: HTMLCanvasElement; ok: boolean }> {
  const { w, h } = SHEET.map;
  const b = viewBox(m, w / h);
  const { canvas, ok } = await orthoCanvas(m, b, w);
  paintDepths(m, b, canvas, 0.88);
  const sheet = composeSheet(m, canvas, { chantier, lieu, vue: 'plan du curage', notes: NOTES }, (ctx, x, y, mw, mh) => {
    drawScale(ctx, x + 28, y + mh - 28, mw / (b.x1 - b.x0), 1.6);
    drawNorth(ctx, x + mw - 94, y + 94, 0, -1, 1.6);
  });
  return { sheet, ok };
}

export const NOTES = [
  'Zones issues du tracé GPS de la drague. Profondeurs saisies par session, non mesurées par bathymétrie. Les recouvrements sont comptés une seule fois, à la profondeur la plus forte. Les fentes de moins de 1,2 m entre deux passages sont comblées sur le dessin, pas dans les chiffres.',
  'Fond : photographie aérienne © IGN, Géoplateforme.',
];
