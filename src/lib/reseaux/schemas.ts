// Animated cross-section of a pond: silt building up, dredge, settling basin, weed cutting, measuring
import type { NomSchema } from './types';
type Ctx = CanvasRenderingContext2D;
const L = 1080, H = 1920, EAU = 1010, FOND = 1500;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const borne = (x: number) => Math.min(1, Math.max(0, x));
const doux = (x: number) => { const v = borne(x); return v * v * (3 - 2 * v); };
const teinte = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], k))).join(',')})`;
// Repeatable random: the same image comes out each time the video is made
const al = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

interface Etat {
  vase: number; trouble: number; plantes?: number; feuilles?: boolean; poissons?: number;  // poissons: 0 near the surface, 1 at ease
  bassin?: number; plein?: number; decante?: number; drague?: number; debit?: boolean; retour?: boolean; bateau?: number; perche?: number; sec?: number;
}
function etang(c: Ctx, e: Etat, t: number) {
  const bassin = e.bassin ?? 0, g = mix(40, 30, bassin), d = mix(1040, 690, bassin), m = (g + d) / 2, prof = FOND - EAU;
  const fond = (x: number) => { const k = borne((x - g) / (d - g)); return EAU + prof * Math.min(1, Math.sin(Math.PI * k) ** .55); };
  const vase = (x: number) => { const f = fond(x); return Math.max(EAU + 46, f - e.vase * prof * .84 * Math.sin(Math.PI * borne((x - g) / (d - g))) ** .7 + Math.sin(x / 47) * 7); };
  const sky = c.createLinearGradient(0, 0, 0, EAU); sky.addColorStop(0, '#8CC4E8'); sky.addColorStop(1, '#E4F3F4'); c.fillStyle = sky; c.fillRect(0, 0, L, H);
  c.fillStyle = '#9CC7A4'; c.beginPath(); c.moveTo(0, EAU); for (let x = 0; x <= L; x += 20) c.lineTo(x, 850 - 46 * Math.sin(x / 210 + .6) - 16 * Math.sin(x / 61)); c.lineTo(L, EAU); c.fill();
  const arbre = (x: number, y: number, r: number) => { c.fillStyle = '#6E5138'; c.fillRect(x - r * .12, y - r, r * .24, r * 1.1); c.fillStyle = '#4C8F62'; for (const [dx, dy, k] of [[0, -1.7, .8], [-.55, -1.2, .62], [.55, -1.2, .62]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, k * r, 0, 7); c.fill(); } };
  arbre(110, 950, 92); if (!bassin) arbre(960, 956, 78);
  // ground
  c.fillStyle = '#5FA35F'; c.fillRect(0, EAU - 62, L, 70); c.fillStyle = '#9B7650'; c.fillRect(0, EAU - 30, L, H - EAU + 30); c.fillStyle = '#85623F'; c.fillRect(0, 1640, L, H - 1640);
  c.fillStyle = 'rgba(60,40,22,.25)'; for (let i = 0; i < 46; i++) { c.beginPath(); c.ellipse(al(i) * L, 1560 + al(i + 90) * 340, 6 + al(i + 5) * 15, 5 + al(i + 7) * 8, 0, 0, 7); c.fill(); }
  const contour = (haut: (x: number) => number) => { c.beginPath(); c.moveTo(g, haut(g)); for (let x = g; x <= d; x += 10) c.lineTo(x, haut(x)); for (let x = d; x >= g; x -= 10) c.lineTo(x, fond(x) + 1); c.closePath(); };
  c.fillStyle = sky; c.beginPath(); c.moveTo(g - 6, EAU - 64); c.lineTo(d + 6, EAU - 64); c.lineTo(d, EAU + 4); c.lineTo(g, EAU + 4); c.fill();
  const w = c.createLinearGradient(0, EAU, 0, FOND); w.addColorStop(0, teinte([92, 178, 205], [140, 150, 98], e.trouble)); w.addColorStop(1, teinte([38, 108, 150], [96, 96, 58], e.trouble)); c.fillStyle = w; contour(x => Math.min(fond(x), EAU + Math.sin(x / 42 + t * 2.4) * 4)); c.fill();
  c.fillStyle = 'rgba(80,70,35,.5)'; for (let i = 0; i < 46 * e.trouble; i++) { const x = mix(g + 50, d - 50, al(i + 3)), y = EAU + 24 + al(i + 31) * 330; if (y < vase(x) - 8) { c.beginPath(); c.arc(x + Math.sin(t + i) * 12, y, 3.5, 0, 7); c.fill(); } }
  c.fillStyle = '#3B2D20'; contour(x => Math.min(fond(x), vase(x))); c.fill();
  c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 60; i++) { const x = mix(g + 40, d - 40, al(i + 200)), y = mix(vase(x), fond(x), .15 + .8 * al(i + 300)); if (fond(x) - vase(x) > 24) { c.beginPath(); c.arc(x, y, 3 + al(i) * 5, 0, 7); c.fill(); } }
  // water plants
  const pl = e.plantes ?? 0; if (pl > 0) for (let i = 0; i < 24; i++) { const x = mix(g + 80, d - 80, (i + .5) / 24), b = vase(x), coupe = e.bateau != null && x < e.bateau - 70, h = (b - EAU - 8) * pl * (coupe ? .12 : .72 + .28 * al(i)); c.strokeStyle = i % 2 ? '#3F8A3C' : '#62A544'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, b + 6); c.bezierCurveTo(x - 20, b - h * .35, x + 24 + Math.sin(t * 1.6 + i) * 12, b - h * .7, x + Math.sin(t * 1.6 + i) * 20, b - h); c.stroke(); if (!coupe && pl > .6 && i % 3 === 0) { c.fillStyle = '#56A04A'; c.beginPath(); c.ellipse(x, EAU, 40, 9, 0, 0, 7); c.fill(); } }
  // fish
  if (e.poissons != null) for (let i = 0; i < 3; i++) { const sens = i % 2 ? -1 : 1, x = m + sens * Math.sin(t * .5 + i * 2.1) * (d - g) * .26, plafond = EAU + 48 + i * 15, y = Math.min(vase(x) - 26, mix(plafond, EAU + 120 + i * 72, e.poissons)), dir = Math.cos(t * .5 + i * 2.1) * sens > 0 ? 1 : -1; c.fillStyle = ['#F08A3C', '#E8E2CF', '#D9633A'][i]; c.beginPath(); c.ellipse(x, y, 36, 15, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - dir * 30, y); c.lineTo(x - dir * 58, y - 17); c.lineTo(x - dir * 58, y + 17); c.fill(); c.fillStyle = '#20252A'; c.beginPath(); c.arc(x + dir * 21, y - 3, 3.5, 0, 7); c.fill(); }
  if (e.feuilles) for (let i = 0; i < 16; i++) { const k = (t * .22 + al(i)) % 1, x = mix(g + 40, d - 40, al(i + 50)) + Math.sin(k * 9 + i) * 30, y = mix(760, vase(x), k); c.fillStyle = ['#D08A32', '#B5612A', '#C9A53C'][i % 3]; c.save(); c.translate(x, y); c.rotate(k * 7 + i); c.beginPath(); c.ellipse(0, 0, 17, 8, 0, 0, 7); c.fill(); c.restore(); }
  // settling basin on the bank
  const bx = 770, bl = 270, bh = 250, by = EAU - 40;
  if (bassin > 0) {
    c.save(); c.globalAlpha = doux(bassin * 1.4);
    c.fillStyle = '#7A5A3A'; c.beginPath(); c.moveTo(bx - 50, by + 12); c.lineTo(bx - 12, by - 70); c.lineTo(bx + 14, by - 70); c.lineTo(bx + 14, by + 12); c.moveTo(bx + bl + 50, by + 12); c.lineTo(bx + bl + 12, by - 70); c.lineTo(bx + bl - 14, by - 70); c.lineTo(bx + bl - 14, by + 12); c.fill();
    c.fillStyle = '#DDEBE6'; c.fillRect(bx, by - 20, bl, bh);
    const sec = e.sec ?? 0, plein = (e.plein ?? 0) * (bh + 10), dec = e.decante ?? 0, hv = plein * mix(1, .58, dec) * (1 - .7 * sec), bas = by - 20 + bh;
    if (dec > 0 && sec === 0) { c.fillStyle = '#6FB6CC'; c.fillRect(bx, bas - plein, bl, plein); }
    c.fillStyle = sec ? teinte([66, 50, 34], [176, 140, 92], sec) : '#4A3927'; c.fillRect(bx, bas - hv, bl, hv);
    if (sec > .5) { c.strokeStyle = 'rgba(70,48,28,.8)'; c.lineWidth = 4; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(bx + 20 + i * 38, bas - hv); c.lineTo(bx + 30 + i * 38 + al(i) * 14, bas - hv * .45); c.stroke(); } }
    if (sec > 0) { c.setLineDash([16, 12]); c.strokeStyle = '#3B2D20'; c.lineWidth = 5; c.beginPath(); c.moveTo(bx, bas - plein); c.lineTo(bx + bl, bas - plein); c.stroke(); c.setLineDash([]); }
    if (e.retour) { c.strokeStyle = '#51616B'; c.lineWidth = 22; c.lineJoin = 'round'; c.beginPath(); c.moveTo(bx + 6, by + 24); c.lineTo(d + 4, by + 24); c.lineTo(d - 34, EAU + 2); c.stroke(); c.fillStyle = '#7FD0EA'; for (let i = 0; i < 9; i++) { const k = (t * .9 + i / 9) % 1; c.beginPath(); c.arc(mix(d - 34, d - 110, k), EAU + 2 + 60 * k * k, 10, 0, 7); c.fill(); } }
    c.restore();
  }
  // dredge: raft, suction arm in the silt, pipe to the basin
  if (e.drague != null) {
    const x = e.drague, y = EAU + Math.sin(t * 2.4) * 4, tx = x - 90, ty = vase(tx) + 26, chemin: [number, number][] = [[tx, ty], [x - 6, y - 52], [x + 70, y - 40], [d - 30, EAU - 90], [d + 30, EAU - 150], [bx + 64, by - 150], [bx + 78, by - 96]];
    const courbe = () => { c.beginPath(); c.moveTo(...chemin[0]); for (let i = 1; i < chemin.length; i++) c.lineTo(...chemin[i]); };
    c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#2E373C'; c.lineWidth = 30; courbe(); c.stroke(); c.strokeStyle = '#75838A'; c.lineWidth = 20; courbe(); c.stroke();
    if (e.debit) { c.strokeStyle = '#3B2D20'; c.lineWidth = 12; c.setLineDash([26, 30]); c.lineDashOffset = -t * 260; courbe(); c.stroke(); c.setLineDash([]); c.fillStyle = '#3B2D20'; for (let i = 0; i < 12; i++) { const k = (t * 1.5 + i / 12) % 1; c.beginPath(); c.arc(bx + 80 + 74 * k + al(i) * 14, by - 92 + 150 * k * k, 11 - 4 * al(i), 0, 7); c.fill(); } for (let i = 0; i < 14; i++) { const k = 1 - (t * 1.1 + al(i)) % 1, an = al(i + 9) * 6.3; c.fillStyle = `rgba(59,45,32,${1 - k * .8})`; c.beginPath(); c.arc(tx + Math.cos(an) * 74 * k, ty + Math.sin(an) * 34 * k - 8, 7, 0, 7); c.fill(); } }
    c.fillStyle = '#22292D'; c.beginPath(); c.moveTo(tx - 42, ty + 18); c.lineTo(tx + 42, ty + 18); c.lineTo(tx + 20, ty - 26); c.lineTo(tx - 20, ty - 26); c.fill();
    c.fillStyle = '#3F8F5F'; c.beginPath(); c.roundRect(x - 96, y - 26, 192, 46, 16); c.fill(); c.fillStyle = '#2B6B4E'; c.fillRect(x - 24, y - 120, 92, 94); c.fillStyle = '#BFE2EE'; c.fillRect(x - 12, y - 108, 68, 44); c.fillStyle = '#1F5039'; c.fillRect(x - 36, y - 134, 116, 18);
  }
  // weed-cutting boat with its conveyor
  if (e.bateau != null) {
    const x = e.bateau, y = EAU + Math.sin(t * 2.4) * 4; c.fillStyle = '#1F8FD0'; c.beginPath(); c.moveTo(x - 190, y - 46); c.lineTo(x + 96, y - 46); c.lineTo(x + 66, y + 24); c.lineTo(x - 168, y + 24); c.fill();
    c.fillStyle = '#4F9A3E'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(x - 150 + (i % 8) * 24, y - 54 - (i > 7 ? 24 : 0) - al(i) * 12, 25, 15, al(i) * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#145F8C'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 40, y - 84); c.lineTo(x + 158, y + 96); c.stroke(); c.fillStyle = '#62A544'; for (let i = 0; i < 6; i++) { const k = (t * .8 + i / 6) % 1; c.beginPath(); c.ellipse(mix(x + 158, x + 40, k), mix(y + 84, y - 100, k), 20, 11, 1, 0, 7); c.fill(); }
    c.strokeStyle = '#E8EEF0'; c.lineWidth = 9; c.beginPath(); c.moveTo(x + 128, y + 104 + Math.sin(t * 20) * 3); c.lineTo(x + 206, y + 104 + Math.sin(t * 20) * 3); c.stroke(); c.fillStyle = '#0F4E74'; c.fillRect(x - 30, y - 128, 60, 82);
  }
  // measuring stick: stops on the silt, then goes down to the hard bottom
  if (e.perche != null) {
    const x = m, hv = vase(x), hf = fond(x), bout = e.perche < .5 ? mix(EAU - 60, hv, doux(e.perche / .32)) : mix(hv, hf, doux((e.perche - .5) / .25)), haut = bout - 720;
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#fff' : '#E0453A'; c.fillRect(x - 13, haut + i * 80, 26, 80); }
    const cote = (y0: number, y1: number, tx: number, s: string) => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(tx, y0); c.lineTo(tx, y1); c.moveTo(tx - 24, y0); c.lineTo(tx + 24, y0); c.moveTo(tx - 24, y1); c.lineTo(tx + 24, y1); c.stroke(); c.font = '800 54px ArchivoV, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = c.measureText(s).width + 40; c.fillStyle = '#F2B632'; c.beginPath(); c.roundRect(tx - l / 2, (y0 + y1) / 2 - 42, l, 84, 20); c.fill(); c.fillStyle = '#1B1B12'; c.fillText(s, tx, (y0 + y1) / 2 + 3); };
    if (e.perche > .34) cote(EAU, hv, x - 230, '1'); if (e.perche > .78) { cote(EAU, hf, x + 110, '2'); cote(hv, hf, x + 290, 'vase'); }
  }
  // clear water line
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 5; c.beginPath(); for (let x = g + 14; x <= d - 14; x += 10) { const y = EAU + Math.sin(x / 42 + t * 2.4) * 4; if (x === g + 14) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
}

export function schema(c: Ctx, nom: NomSchema, k: number, t: number) {
  const s = doux(k);
  if (nom === 'envasement') etang(c, { vase: mix(.05, .78, s), trouble: mix(.05, .8, s), feuilles: true, poissons: 1 - s, plantes: Math.max(0, s - .35) }, t);
  else if (nom === 'envase') etang(c, { vase: .78, trouble: .85, poissons: 0, plantes: .7 }, t);
  else if (nom === 'aspiration') etang(c, { bassin: 1, vase: mix(.72, .3, k), trouble: .7, drague: mix(230, 500, .5 - .5 * Math.cos(k * 6)), debit: true, plein: mix(.25, .9, k) }, t);
  else if (nom === 'retour') etang(c, { bassin: 1, vase: mix(.3, .08, k), trouble: mix(.7, .25, k), drague: mix(450, 250, s), debit: k < .7, plein: .95, decante: doux(k * 1.6), retour: true }, t);
  else if (nom === 'sechage') etang(c, { bassin: 1, vase: .05, trouble: .1, poissons: 1, plein: .95, decante: 1, sec: Math.max(.001, doux((k - .15) * 1.5)) }, t);
  else if (nom === 'faucardage') etang(c, { vase: .22, trouble: .25, plantes: .97, bateau: mix(70, 820, k) }, t);
  else if (nom === 'mesure') etang(c, { vase: .62, trouble: .2, perche: k }, t);
  else etang(c, { vase: .05, trouble: 0, poissons: 1, plantes: .22 }, t);
}
