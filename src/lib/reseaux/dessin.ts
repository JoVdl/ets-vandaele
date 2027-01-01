// Everything that is painted on the 1080 × 1920 image: pictures, captions, phone, closing card
import type { Plan, Style } from './types';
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

// ── Other looks ──
const ENCRE = '#14231C', JAUNE = '#FFD23F', PAPIER = '#EAF0E6', VERT = '#1F5039';
// Bare white text, set low on the left
function discret(c: Ctx, p: Plan, a: number) {
  ombre(c, H, 760, .78); c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 22; let y = 1480;
  const ecrire = (texte: string, corps: number, graisse: number, k: number) => { c.font = `${graisse} ${corps}px ${POLICE}`; c.fillStyle = '#fff'; c.globalAlpha = doux(k); const l = couper(c, texte, 850); [...l].reverse().forEach((x, i) => c.fillText(x, 84 - 26 * (1 - doux(k)), y - i * corps * 1.16)); y -= l.length * corps * 1.16 + 22; };
  if (p.texte) ecrire(p.texte, p.titre ? 56 : 72, p.titre ? 600 : 800, a - (p.titre ? .8 : 0));
  if (p.titre) ecrire(p.titre, 104, 800, a);
  if (p.etiquette) { c.globalAlpha = doux(a); c.font = `800 46px ${POLICE}`; c.fillStyle = JAUNE; c.fillText(p.etiquette, 84, y); }
  c.restore();
}
// Huge outlined capitals, the words arriving one by one
function capitales(c: Ctx, texte: string, milieu: number, t: number, fige: boolean, couleur = '#fff') {
  const mots = texte.replace(/ ([?!:;%»])/g, '\u00a0$1').toLocaleUpperCase('fr'); c.save(); c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  let corps = mots.length <= 6 ? 330 : mots.length <= 14 ? 168 : 116; const police = () => { c.font = `800 ${corps}px ${POLICE}`; }; police(); while (corps > 70 && (couper(c, mots, 920).some(l => c.measureText(l).width > 940) || couper(c, mots, 920).length > 4)) { corps -= 6; police(); }
  const lignes = couper(c, mots, 920), hl = corps * 1.1, e = c.measureText(' ').width; let n = 0;
  lignes.forEach((l, i) => { const ms = l.split(' '); let x = (L - c.measureText(l).width) / 2; const y = milieu + (i - (lignes.length - 1) / 2) * hl;
    for (const m of ms) { const w = c.measureText(m).width, k = fige ? 1 : (t - n * .09) * 6; n++; if (k > 0) { const z = .7 + .3 * rebond(k); c.save(); c.globalAlpha = doux(k * 2); c.translate(x + w / 2, y); c.scale(z, z); c.strokeStyle = '#0B1410'; c.lineWidth = corps * .17; c.strokeText(m, -w / 2, 0); c.fillStyle = couleur; c.fillText(m, -w / 2, 0); c.restore(); } x += w + e; } });
  c.restore();
}
function rebours(c: Ctx, p: Plan, t: number) {
  const reste = Math.max(0, p.duree - t), x = L / 2, y = p.titre ? 1190 : 1360, r = 128; c.save(); c.fillStyle = 'rgba(11,20,16,.8)'; c.beginPath(); c.arc(x, y, r + 22, 0, 7); c.fill(); c.strokeStyle = JAUNE; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reste / p.duree); c.stroke();
  c.fillStyle = '#fff'; c.font = `800 150px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(1, Math.ceil(reste * 3 / p.duree))), x, y + 8); c.restore();
}
function paragraphe(c: Ctx, texte: string, x: number, y: number, corps: number, graisse: number, encre: string, max: number): number { c.font = `${graisse} ${corps}px ${POLICE}`; c.fillStyle = encre; c.textAlign = 'left'; c.textBaseline = 'top'; const l = couper(c, texte, max); l.forEach((v, i) => c.fillText(v, x, y + i * corps * 1.18)); return y + l.length * corps * 1.18; }
// A picture set on paper, the words below it
function carnet(c: Ctx, i: Image2D | null, p: Plan, z: number, a: number) {
  c.fillStyle = PAPIER; c.fillRect(0, 0, L, H); c.save(); c.beginPath(); c.roundRect(60, 262, 960, 900, 44); c.clip(); c.fillStyle = VERT; c.fillRect(60, 262, 960, 900); if (i) couvrir(c, i, 60, 262, 960, 900, p.cadre ?? [.5, .5], z); c.restore();
  c.fillStyle = VERT; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `600 36px ${POLICE}`; c.fillText('ETS Vandaele', 64, 224); c.textAlign = 'right'; c.fillText('curagevandaele.fr', 1016, 224);
  c.save(); c.globalAlpha = doux(a); let y = 1204; if (p.etiquette) y = paragraphe(c, p.etiquette, 64, y, 44, 800, '#8A5A00', 860) + 6; if (p.titre) y = paragraphe(c, p.titre, 64, y, 88, 800, ENCRE, 860) + 12; if (p.texte) paragraphe(c, p.texte, 64, y, p.titre ? 52 : 66, p.titre ? 600 : 800, p.titre ? '#3C5146' : ENCRE, 860); c.restore();
}
function finale(c: Ctx, s: Sources, p: Plan, t: number, style: Style) {
  const a = doux(t * 3), titre = p.titre ?? 'Un étang à remettre en état ?';
  if (style === 'affiche') { c.fillStyle = JAUNE; c.fillRect(0, 0, L, H); c.globalAlpha = a; let y = paragraphe(c, titre, 90, 560, 124, 800, '#0B1410', 900) + 60; c.fillStyle = '#0B1410'; c.beginPath(); c.roundRect(84, y, 830, 132, 30); c.fill(); paragraphe(c, 'curagevandaele.fr', 124, y + 30, 76, 800, JAUNE, 860); y += 180; paragraphe(c, `06 32 44 11 17\n${p.texte ?? 'Estimation gratuite en ligne'}`, 90, y, 60, 600, '#0B1410', 860); return; }
  if (style === 'epure' && s.image) { petit ??= Object.assign(document.createElement('canvas'), { width: 36, height: 64 }); couvrir(petit.getContext('2d')!, s.image, 0, 0, 36, 64, [.5, .5]); c.imageSmoothingQuality = 'high'; c.drawImage(petit, 0, 0, L, H); c.fillStyle = 'rgba(8,22,16,.55)'; c.fillRect(0, 0, L, H); }
  else if (style === 'carnet') { c.fillStyle = PAPIER; c.fillRect(0, 0, L, H); }
  const clair = style === 'carnet', e = clair ? ENCRE : '#fff'; c.globalAlpha = a; const y = paragraphe(c, titre, 84, 700, 104, 800, e, 880) + 50; paragraphe(c, `curagevandaele.fr\n06 32 44 11 17\n${p.texte ?? 'Estimation gratuite en ligne'}`, 84, y, 60, 600, clair ? VERT : '#E3F1E9', 880);
}

export interface Sources { image: Image2D | null; image2?: Image2D | null; logo: Image2D | null }
// One image of the video: shot `p`, `t` seconds after it starts. `fige`: still picture, texts already in place.
export function peindre(c: Ctx, p: Plan, t: number, s: Sources, fige = false, style: Style = 'cartouche') {
  c.save(); c.globalAlpha = 1; c.fillStyle = '#10291F'; c.fillRect(0, 0, L, H);
  const k = p.duree ? t / p.duree : 0, a = fige ? 1 : t * 3.6, z = p.zoom ? p.zoom[0] + (p.zoom[1] - p.zoom[0]) * k : 1;
  if (p.fin) { if (style === 'cartouche') carteFin(c, s.logo, p, fige ? 2 : t); else finale(c, s, p, fige ? 2 : t, style); c.restore(); return; }
  if (p.media2) { // two pictures at once, the words on the line between them
    if (s.image) couvrir(c, s.image, 0, 0, L, 954, p.cadre ?? [.5, .5], z); if (s.image2) couvrir(c, s.image2, 0, 966, L, 954, [.5, .55]); c.fillStyle = '#fff'; c.fillRect(0, 954, L, 12); ombre(c, 0, 330, .5); adresse(c);
    const mot = p.titre ?? p.texte; if (mot) { c.font = `800 74px ${POLICE}`; const h = couper(c, mot, 820).length * Math.round(74 * 1.34); bloc(c, mot, { y: 960 - h / 2, corps: 74, fond: '#fff', encre: ENCRE, ancre: 'haut', a }); }
    c.restore(); return;
  }
  const dessin = !!p.schema || !!p.ecran; // drawings and the phone keep the boxes: they have their own background
  if (style === 'carnet' && !dessin) { carnet(c, s.image, p, z, a); c.restore(); return; }
  if (p.ecran) telephone(c, s.image, p.ecran.touche, t);
  else if (p.schema) schema(c, p.schema, k, t);
  else if (s.image) image(c, s.image, p.cadre, z);
  if (!dessin && style !== 'cartouche') {
    ombre(c, 0, 420, .45); adresse(c);
    if (style === 'epure') discret(c, p, a);
    else { if (p.etiquette) capitales(c, p.etiquette, 400, t, fige, JAUNE); if (p.titre) capitales(c, p.titre, p.etiquette ? 660 : 560, t, fige); if (p.texte) capitales(c, p.texte, p.titre ? 1240 : p.compte ? 900 : 1180, t - (p.titre ? .5 : 0), fige, p.titre ? JAUNE : '#fff'); }
    if (p.compte) rebours(c, p, t);
    c.restore(); return;
  }
  if (!p.schema && !p.ecran) { ombre(c, 0, 760, .5); if (p.place === 'bas') ombre(c, H, 1000, .55); }
  adresse(c);
  // The networks cover the top 250 px and the bottom 400 px: texts stay between them
  let haut = p.place === 'bas' && p.etiquette ? 560 : 268;
  const gros = p.place === 'bas' && !!p.etiquette;
  if (p.etiquette) { c.save(); if (gros) { c.translate(L / 2, haut); c.scale(1.9, 1.9); c.translate(-L / 2, -haut); } c.font = `800 54px ${POLICE}`; const w = c.measureText(p.etiquette).width + 64; c.fillStyle = '#F2B632'; c.beginPath(); c.roundRect((L - w) / 2, haut, w, 86, 43); c.fill(); c.fillStyle = '#1B1B12'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.etiquette, L / 2, haut + 46); c.restore(); haut += 112; }
  if (p.titre) haut += bloc(c, p.titre, { y: haut, corps: 92, fond: '#fff', encre: '#14231C', ancre: 'haut', a }) + 24;
  if (p.texte) { if (p.place === 'bas') bloc(c, p.texte, { y: gros ? 1730 : 1470, corps: gros ? 84 : 60, fond: 'rgba(16,41,31,.94)', encre: '#fff', ancre: 'bas', a: a - (p.titre ? .8 : 0) }); else bloc(c, p.texte, { y: haut, corps: 60, fond: 'rgba(16,41,31,.94)', encre: '#fff', ancre: 'haut', a: a - (p.titre ? .8 : 0) }); }
  if (p.compte) rebours(c, p, t);
  c.restore();
}

// Picture of a photo post, 1080 × 1350: the first one asks, the next ones answer, the last one gives the contact
export const HP = 1350;
export function peindrePhoto(c: Ctx, p: Plan, s: Sources, i: number, n: number) {
  c.save(); c.fillStyle = PAPIER; c.fillRect(0, 0, L, HP);
  if (p.fin) { c.fillStyle = VERT; c.fillRect(0, 0, L, HP); if (s.logo) { const [w, h] = taille(s.logo), l = 520; c.drawImage(s.logo, 80, 150, l, l * h / w); } const y = paragraphe(c, p.titre ?? 'Un étang à remettre en état ?', 84, 560, 100, 800, '#fff', 900) + 46; paragraphe(c, `curagevandaele.fr\n06 32 44 11 17\n${p.texte ?? 'Estimation gratuite en ligne'}`, 84, y, 56, 600, '#DDEEE5', 900); c.restore(); return; }
  if (i === 0) { if (s.image) couvrir(c, s.image, 0, 0, L, HP, p.cadre ?? [.5, .5]); ombre(c, HP, 420, .88); c.font = `800 112px ${POLICE}`; const l = couper(c, p.titre ?? '', 920).length; paragraphe(c, p.titre ?? '', 76, 1180 - l * 132, 112, 800, '#fff', 920); paragraphe(c, p.texte ?? 'Faites défiler', 76, 1206, 50, 600, JAUNE, 900); }
  else { if (s.image) couvrir(c, s.image, 0, 0, L, 940, p.cadre ?? [.5, .5]); c.fillStyle = JAUNE; c.beginPath(); c.arc(130, 940, 74, 0, 7); c.fill(); c.fillStyle = ENCRE; c.font = `800 84px ${POLICE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i), 130, 946); const y = paragraphe(c, p.titre ?? '', 76, 1040, 72, 800, ENCRE, 930) + 8; if (p.texte) paragraphe(c, p.texte, 76, y, 46, 600, '#3C5146', 930); }
  c.font = `600 32px ${POLICE}`; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillStyle = i === 0 ? '#fff' : '#3C5146'; if (i > 0) c.fillText(`${i + 1}/${n}`, 1010, 1316); c.restore();
}
