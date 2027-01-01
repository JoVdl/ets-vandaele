// Everything that is painted on the 1080 × 1920 image: pictures, captions, phone, closing card
import type { Plan } from './types';
import { schema } from './schemas';

export const L = 1080, H = 1920;
export type Image2D = HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
type Ctx = CanvasRenderingContext2D;
const POLICE = 'ArchivoV, "Archivo", "Helvetica Neue", Arial, sans-serif';
const taille = (i: Image2D): [number, number] => ('naturalWidth' in i ? [i.naturalWidth, i.naturalHeight] : [i.width, i.height]);
export const doux = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
const rebond = (x: number) => { const v = Math.min(1, Math.max(0, x)); return 1 + 1.9 * (v - 1) ** 3 + .9 * (v - 1) ** 2; };

function couvrir(c: Ctx, i: Image2D, x: number, y: number, l: number, h: number, cadre: [number, number], z = 1) {
  const [w, hh] = taille(i); if (!w || !hh) return;
  const e = Math.max(l / w, h / hh) * z, sl = l / e, sh = h / e;
  c.drawImage(i, Math.max(0, Math.min(w - sl, w * cadre[0] - sl / 2)), Math.max(0, Math.min(hh - sh, hh * cadre[1] - sh / 2)), sl, sh, x, y, l, h);
}
let petit: HTMLCanvasElement | null = null;
// Upright pictures fill the screen. Wide ones keep a readable frame over a blurred copy of themselves.
export function image(c: Ctx, i: Image2D, cadre: [number, number] = [.5, .5], z = 1) {
  const [w, h] = taille(i);
  if (w / h <= .95) { couvrir(c, i, 0, 0, L, H, cadre, z); return; }
  petit ??= Object.assign(document.createElement('canvas'), { width: 36, height: 64 });
  const p = petit.getContext('2d')!; couvrir(p, i, 0, 0, 36, 64, cadre);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(petit, 0, 0, L, H);
  c.fillStyle = 'rgba(8,22,16,.5)'; c.fillRect(0, 0, L, H);
  couvrir(c, i, 0, 400, L, 1120, cadre, z);
}
function lignesDe(c: Ctx, texte: string, max: number): string[] {
  return texte.replace(/ ([?!:;%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split('\n').flatMap(par => { const l: string[] = []; let cours = ''; for (const m of par.split(' ')) { const essai = cours ? `${cours} ${m}` : m; if (cours && c.measureText(essai).width > max) { l.push(cours); cours = m; } else cours = essai; } return [...l, cours]; });
}
// Lines of even length: no single word left alone on the last one
export function couper(c: Ctx, texte: string, max: number): string[] {
  const base = lignesDe(c, texte, max); if (base.length < 2) return base;
  let mieux = base; for (let m = max - 30; m > max * .45; m -= 30) { const l = lignesDe(c, texte, m); if (l.length > base.length) break; mieux = l; }
  return mieux;
}
// Text on solid blocks, one per line: readable without sound, over any picture
function bloc(c: Ctx, texte: string, { y, corps, fond, encre, ancre, a }: { y: number; corps: number; fond: string; encre: string; ancre: 'haut' | 'bas'; a: number }): number {
  c.save(); c.font = `800 ${corps}px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const lignes = couper(c, texte, 820), hl = Math.round(corps * 1.34), total = hl * lignes.length, haut = ancre === 'haut' ? y : y - total, e = .86 + .14 * rebond(a);
  c.globalAlpha = doux(a * 2); c.translate(L / 2, haut + total / 2); c.scale(e, e); c.translate(-L / 2, -(haut + total / 2));
  c.fillStyle = fond;
  lignes.forEach((l, i) => { const w = c.measureText(l).width + corps * .8; c.beginPath(); c.roundRect((L - w) / 2, haut + i * hl - 2, w, hl + 4, corps * .28); c.fill(); });
  c.fillStyle = encre; lignes.forEach((l, i) => c.fillText(l, L / 2, haut + i * hl + hl * .53));
  c.restore(); return total;
}
function ombre(c: Ctx, y0: number, y1: number, a: number) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(4,16,11,${a})`); g.addColorStop(1, 'rgba(4,16,11,0)'); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), L, Math.abs(y1 - y0)); }
function adresse(c: Ctx) { c.save(); c.font = `600 36px ${POLICE}`; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.95)'; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 14; c.fillText('curagevandaele.fr', L / 2, 196); c.restore(); }

function telephone(c: Ctx, i: Image2D | null, touche: [number, number] | undefined, t: number) {
  const g = c.createLinearGradient(0, 0, L, H); g.addColorStop(0, '#2B6B4E'); g.addColorStop(1, '#0F2C20'); c.fillStyle = g; c.fillRect(0, 0, L, H);
  const l = 600, h = 1200, x = (L - l) / 2, y = 560 + 40 * (1 - doux(t * 3));
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 60; c.shadowOffsetY = 24; c.fillStyle = '#0B1210'; c.beginPath(); c.roundRect(x - 18, y - 18, l + 36, h + 36, 84); c.fill(); c.restore();
  c.save(); c.beginPath(); c.roundRect(x, y, l, h, 68); c.clip(); c.fillStyle = '#fff'; c.fillRect(x, y, l, h); if (i) couvrir(c, i, x, y, l, h, [.5, 0]); c.restore();
  if (touche && t > .7) { const px = x + touche[0] * l, py = y + touche[1] * h, k = Math.min(1, (t - .7) / .5); c.fillStyle = 'rgba(10,108,255,.35)'; c.beginPath(); c.arc(px, py, 34, 0, 7); c.fill(); c.strokeStyle = `rgba(10,108,255,${1 - k})`; c.lineWidth = 8; c.beginPath(); c.arc(px, py, 34 + 60 * k, 0, 7); c.stroke(); }
}
function carteFin(c: Ctx, logo: Image2D | null, p: Plan, t: number) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2B6B4E'); g.addColorStop(1, '#10291F'); c.fillStyle = g; c.fillRect(0, 0, L, H);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (logo) { const [w, h] = taille(logo), l = 620; c.globalAlpha = doux(t * 3); c.drawImage(logo, (L - l) / 2, 430, l, l * h / w); c.globalAlpha = 1; }
  c.fillStyle = '#fff'; c.font = `800 82px ${POLICE}`; couper(c, p.titre ?? 'Un étang à remettre en état ?', 860).forEach((l, i) => c.fillText(l, L / 2, 860 + i * 100));
  bloc(c, 'curagevandaele.fr', { y: 1120, corps: 72, fond: '#fff', encre: '#1F5039', ancre: 'haut', a: Math.max(0, (t - .25) * 3) });
  c.fillStyle = '#DDEEE5'; c.font = `600 52px ${POLICE}`; c.fillText(p.texte ?? 'Estimation gratuite en ligne', L / 2, 1310); c.fillText('06 32 44 11 17', L / 2, 1390);
}

export interface Sources { image: Image2D | null; logo: Image2D | null }
// One image of the video: shot `p`, `t` seconds after it starts. `fige`: still picture, texts already in place.
export function peindre(c: Ctx, p: Plan, t: number, s: Sources, fige = false) {
  c.save(); c.globalAlpha = 1; c.fillStyle = '#10291F'; c.fillRect(0, 0, L, H);
  const k = p.duree ? t / p.duree : 0, a = fige ? 1 : t * 3.6;
  if (p.fin) { carteFin(c, s.logo, p, fige ? 2 : t); c.restore(); return; }
  if (p.ecran) telephone(c, s.image, p.ecran.touche, t);
  else if (p.schema) schema(c, p.schema, k, t);
  else if (s.image) image(c, s.image, p.cadre, p.zoom ? p.zoom[0] + (p.zoom[1] - p.zoom[0]) * k : 1);
  if (!p.schema && !p.ecran) { ombre(c, 0, 760, .5); if (p.place === 'bas') ombre(c, H, 1000, .55); }
  adresse(c);
  // The networks cover the top 250 px and the bottom 400 px: texts stay between them
  let haut = p.place === 'bas' && p.etiquette ? 560 : 268;
  const gros = p.place === 'bas' && !!p.etiquette;
  if (p.etiquette) { c.save(); if (gros) { c.translate(L / 2, haut); c.scale(1.9, 1.9); c.translate(-L / 2, -haut); } c.font = `800 54px ${POLICE}`; const w = c.measureText(p.etiquette).width + 64; c.fillStyle = '#F2B632'; c.beginPath(); c.roundRect((L - w) / 2, haut, w, 86, 43); c.fill(); c.fillStyle = '#1B1B12'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.etiquette, L / 2, haut + 46); c.restore(); haut += 112; }
  if (p.titre) haut += bloc(c, p.titre, { y: haut, corps: 92, fond: '#fff', encre: '#14231C', ancre: 'haut', a }) + 24;
  if (p.texte) { if (p.place === 'bas') bloc(c, p.texte, { y: gros ? 1730 : 1470, corps: gros ? 84 : 60, fond: 'rgba(16,41,31,.94)', encre: '#fff', ancre: 'bas', a: a - (p.titre ? .8 : 0) }); else bloc(c, p.texte, { y: haut, corps: 60, fond: 'rgba(16,41,31,.94)', encre: '#fff', ancre: 'haut', a: a - (p.titre ? .8 : 0) }); }
  c.restore();
}
