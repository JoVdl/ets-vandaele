// A few metres of bank cut open, in 3D, with its numbered parts: what is hidden behind the finished work.
// x runs along the bank, y goes from the land to the water, z is the height (metres). Principle drawing, never a survey.
import { ecrire, nomBerge } from './zones';

type V = [number, number, number];
const TERRE = '#B58A5A', TERRE2 = '#9C754A', HERBE = '#7DB065', FOND = '#8C6B49', EAU = '#6FBBE3';
const L = 5, YM = 6.2, ZB = -2.5, ZF = -1.5, ZE = -0.42, K = 58, CX = 338, CY = 128; // length shown, far water side, underside, pond bed, water level
const pr = ([x, y, z]: V): [number, number] => [CX + (x - y) * 0.82 * K, CY + (x + y) * 0.42 * K - z * K * 0.95], g = (n: number) => n.toFixed(1), pt = (v: V) => pr(v).map(g).join(',');
const face = (p: V[], c: string, o: { s?: string; l?: number; op?: number; d?: string } = {}) => `<polygon points="${p.map(pt).join(' ')}" fill="${c}" stroke="${o.s ?? c}" stroke-width="${o.l ?? 0.8}" stroke-linejoin="round"${o.op ? ` fill-opacity="${o.op}"` : ''}${o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`;
const trait = (p: V[], c: string, l = 2, d = '') => `<polyline points="${p.map(pt).join(' ')}" fill="none" stroke="${c}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
// The three faces seen from the water: top, front (towards the water) and end (where the bank is cut)
const boite = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: [string, string, string], s?: string) => face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c[0], { s }) + face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c[1], { s }) + face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c[2], { s });
const hasard = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function pierre(v: V, r: number, n: number): string {
  const [x, y] = pr(v), R = r * K, N = 7, p = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 + hasard(n) * 0.9, q = R * (0.82 + hasard(n * 9 + i) * 0.34); return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.82]; }), c = [x - R * 0.12 + hasard(n + 3) * 4, y - R * 0.16], ton = Math.floor(hasard(n + 5) * 3);
  return p.map((a, i) => { const b = p[(i + 1) % N], my = (a[1] + b[1]) / 2 - y, mx = (a[0] + b[0]) / 2 - x, lum = Math.round(168 - my * 1.9 - mx * 0.9 + ton * 9 - 9), q = Math.max(96, Math.min(214, lum)); return `<polygon points="${g(a[0])},${g(a[1])} ${g(b[0])},${g(b[1])} ${g(c[0])},${g(c[1])}" fill="rgb(${q},${q + 3},${q + 2})" stroke="rgb(${q},${q + 3},${q + 2})" stroke-width=".6"/>`; }).join('') + `<polygon points="${p.map(a => a.map(g).join(',')).join(' ')}" fill="none" stroke="#5B6568" stroke-width="1"/>`;
}
const pieu = (x: number, y: number, r: number, z0: number, z1: number) => boite(x - r, x + r, y - r, y + r, z0, z1, ['#D9B27C', '#A87945', '#8A6136'], '#6B4A28');

interface Ouvrage { profil: [number, number][]; bord: number; avant?: string; corps: string; tranche: string; reperes: [V, string][]; herbe: number }
function ouvrage(type: string): Ouvrage | null {
  let corps = '', tranche = ''; const geo = (p: [number, number][]) => trait(p.map(([y, z]): V => [L, y, z]), '#1C1C1E', 3, '7 4');
  if (type === 'enrochement') {
    const pente = (t: number): [number, number] => [2 + t * 2.3, 0.02 - t * 1.52];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) { const [y, z] = pente(i / 7), d = i % 2 ? 0.28 : 0; corps += pierre([Math.min(L - 0.22, 0.25 + j * 0.56 + d), y + 0.12, z + 0.16], 0.33 + hasard(i * 11 + j) * 0.05, i * 31 + j); }
    for (let j = 0; j < 7; j++) corps += pierre([0.35 + j * 0.72, 4.62, ZF + 0.05], 0.43, 400 + j);
    return { profil: [[0, 0], [2, 0], [4.3, ZF], [YM, ZF]], bord: 2.7, herbe: 2, corps, tranche: geo([[1.5, -0.02], [1.9, -0.1], [4.35, -1.66], [5, -1.66]]), reperes: [[[3.2, 3.1, -0.35], 'Blocs de pierre posés à la pelle, imbriqués les uns dans les autres'], [[L, 2.9, -0.78], 'Géotextile : retient la terre, laisse passer l\'eau'], [[2.2, 4.75, ZF + 0.1], 'Gros blocs au pied, qui bloquent l\'ensemble'], [[1.6, 0.8, 0], 'Haut de berge remis en état']] };
  }
  if (type === 'palplanche') {
    const y = 2.6; for (let i = 0; i < 7; i++) { const z0 = ZF + i * 0.235; corps += boite(0, L, y, y + 0.09, z0, z0 + 0.225, ['#E0BC88', i % 2 ? '#C89B63' : '#BC8E56', '#9C7140'], '#7A5630'); }
    for (let i = 0; i < 6; i++) corps += pieu(0.3 + i * 0.86, y + 0.2, 0.1, ZF, 0.3);
    tranche = face([[L, y, ZB + 0.15], [L, y + 0.1, ZB + 0.15], [L, y + 0.1, 0.13], [L, y, 0.13]], '#BC8E56', { s: '#7A5630' }) + face([[L, y + 0.11, ZB + 0.1], [L, y + 0.3, ZB + 0.1], [L, y + 0.3, 0.3], [L, y + 0.11, 0.3]], '#A87945', { s: '#6B4A28', op: 0.9 }) + geo([[y - 0.06, -0.02], [y - 0.06, -1.85]]) + trait([[L, 1.35, 0], [L, 1.9, -0.5], [L, 2.15, -1.1], [L, y, ZF]], '#6B4A2F', 2, '3 4');
    return { profil: [[0, 0], [y, 0], [y, ZF], [YM, ZF]], bord: y + 0.1, herbe: y, corps, tranche, reperes: [[[2.05, y + 0.1, -0.3], 'Paroi en planches de bois, qui fait le nouveau bord'], [[1.16, y + 0.3, 0.15], 'Pieux battus dans le fond : ils tiennent la paroi'], [[L, y - 0.06, -1.1], 'Géotextile derrière : la terre ne passe pas'], [[L, 1.95, -0.25], 'Terre remise derrière la paroi']] };
  }
  if (type === 'gabion') {
    const cage = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number) => { let o = boite(x0, x1, y0, y1, z0, z1, ['#C3C9CA', '#9BA4A7', '#838D90'], '#3C474A'); const r = 0.11; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { o += pierre([x0 + 0.15 + (i * (x1 - x0 - 0.3)) / 3, y1, z0 + 0.1 + (j * (z1 - z0 - 0.2)) / 2], r, n * 50 + i * 3 + j); if (j < 2) o += pierre([x0 + 0.15 + (i * (x1 - x0 - 0.3)) / 3, y0 + 0.2 + j * 0.35, z1], r * 0.95, n * 70 + i * 3 + j); } for (let i = 1; i < 5; i++) { const x = x0 + (i * (x1 - x0)) / 5; o += trait([[x, y0, z1], [x, y1, z1], [x, y1, z0]], '#3C474A', 0.9); } for (let j = 1; j < 3; j++) { const z = z0 + (j * (z1 - z0)) / 3; o += trait([[x0, y1, z], [x1, y1, z]], '#3C474A', 0.9); } return o; };
    const rang: [number, number, number, number][] = [[2.9, 4, ZF, -0.93], [2.5, 3.5, -0.93, -0.36], [2.1, 3, -0.36, 0.2]]; rang.forEach(([a, b, z0, z1], r) => { for (let i = 0; i < 4; i++) corps += cage(i * 1.25, (i + 1) * 1.25, a, b, z0, z1, r * 10 + i); });
    rang.forEach(([a, b, z0, z1], r) => { tranche += face([[L, a, z0], [L, b, z0], [L, b, z1], [L, a, z1]], '#8E979A', { s: '#3C474A', l: 2 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) tranche += pierre([L, a + 0.15 + (i * (b - a - 0.3)) / 3, z0 + 0.15 + j * 0.27], 0.12, r * 99 + i * 7 + j); });
    return { profil: [[0, 0], [2.1, 0], [2.1, -0.36], [2.5, -0.36], [2.5, -0.93], [2.9, -0.93], [2.9, ZF], [YM, ZF]], bord: 3.5, herbe: 2.1, corps, tranche: tranche + geo([[2.02, 0], [2.02, -0.42], [2.42, -0.42], [2.42, -0.99], [2.82, -0.99], [2.82, ZF]]), reperes: [[[2, 3, 0], 'Cages métalliques remplies de pierres'], [[1.9, 3.5, -0.6], 'Rangs posés en retrait, pour la stabilité'], [[L, 2.42, -0.7], 'Géotextile entre les cages et la terre'], [[1.2, 0.8, 0], 'Haut de berge remis en état']] };
  }
  if (type === 'vegetal') {
    const ya = 2.55, yb = 3.25; for (let i = 0; i < 7; i++) corps += pieu(0.3 + i * 0.73, ya, 0.06, ZF, 0.12);
    const fagot = (y: number, z: number, n: number) => { const r = 0.17; let o = face([[0, y - r, z], [L, y - r, z], [L, y, z + r], [0, y, z + r]], '#A9C46C') + face([[0, y, z + r], [L, y, z + r], [L, y + r, z], [0, y + r, z]], '#93B158') + face([[0, y + r, z], [L, y + r, z], [L, y, z - r], [0, y, z - r]], '#6F8C3E'); for (let i = 0; i < 16; i++) { const x = hasard(n * 40 + i) * (L - 0.8), d = hasard(n * 60 + i) * 0.2 - 0.1; o += trait([[x, y + 0.08 + d, z + 0.08 - d], [x + 0.75, y + 0.06 + d, z + 0.06 - d]], '#5C7A34', 1); } return o + [0.35, 1.5, 2.7, 3.9].map(x => trait([[x, y - r, z], [x, y, z + r], [x, y + r, z], [x, y, z - r]], '#7A5A35', 1.6)).join(''); };
    [[-1.33, 0], [-0.98, 1], [-0.63, 2], [-0.28, 3]].forEach(([z, n]) => { corps += fagot(2.9, z, n); });
    for (let i = 0; i < 17; i++) { const x = 0.15 + i * 0.29, h = 0.5 + hasard(i) * 0.5, d = hasard(i + 50) * 0.3 - 0.15; corps += trait([[x, 2.9, -0.1], [x + d / 2, 2.9 + d, h * 0.6], [x + d, 2.9 + d * 1.6, h]], '#5C8A34', 2); for (let k = 0; k < 4; k++) { const t = 0.35 + k * 0.2, [a, b] = pr([x + d * t, 2.9 + d * 1.5 * t, h * t]); corps += `<ellipse cx="${g(a + (k % 2 ? 6 : -6))}" cy="${g(b)}" rx="6.5" ry="2.4" fill="#8CBF52" transform="rotate(${k % 2 ? -35 : 35} ${g(a + (k % 2 ? 6 : -6))} ${g(b)})"/>`; } }
    for (let i = 0; i < 7; i++) corps += pieu(0.3 + i * 0.73, yb, 0.06, ZF, 0.1);
    for (const y of [ya, yb]) tranche += face([[L, y - 0.06, ZB + 0.2], [L, y + 0.06, ZB + 0.2], [L, y + 0.06, 0.12], [L, y - 0.06, 0.12]], '#A87945', { s: '#6B4A28' });
    for (const z of [-1.33, -0.98, -0.63, -0.28]) { const [x, y] = pr([L, 2.9, z]); tranche += `<ellipse cx="${g(x)}" cy="${g(y)}" rx="8.5" ry="11" fill="#8FAE5B" stroke="#5C7A34" stroke-width="1.5"/><circle cx="${g(x - 2)}" cy="${g(y - 3)}" r="2" fill="#D8C79A"/><circle cx="${g(x + 2.5)}" cy="${g(y + 3)}" r="2" fill="#D8C79A"/>`; }
    return { profil: [[0, 0], [2.45, 0], [2.45, ZF], [YM, ZF]], bord: 3.35, herbe: 2.45, corps, tranche, reperes: [[[3.3, 3.05, -0.25], 'Fagots de saule vivant, serrés et liés'], [[1, yb, 0.05], 'Deux rangées de pieux enfoncés dans le fond'], [[2.1, 2.95, 0.6], 'Le saule repousse : ses racines tiennent la berge'], [[1.2, 0.9, 0], 'Terre remise derrière et ensemencée']] };
  }
  if (type === 'retalutage') {
    for (let i = 0; i < 46; i++) { const x = hasard(i) * L, t = hasard(i + 99) * 0.5, y = 1 + t * 4.2, z = -t * 1.5; corps += trait([[x, y, z], [x + 0.02, y, z + 0.13]], '#4F8A45', 1.8); }
    return { profil: [[0, 0], [1, 0], [3, -0.72], [5.2, ZF], [YM, ZF]], bord: 2.2, herbe: 3, corps, tranche: trait([[L, 1, 0], [L, 2.7, 0], [L, 3, -0.75], [L, 3.25, ZF]], '#E0231C', 3, '8 5'), reperes: [[[2.5, 2, -0.36], 'Pente adoucie à la pelle : la berge ne s\'effondre plus'], [[L, 2.75, -0.1], 'En rouge, l\'ancien bord, trop raide'], [[1.5, 1.4, -0.1], 'Terre végétale et herbe en surface'], [[3.6, 4.5, -1.25], 'Pied de talus en pente douce sous l\'eau']] };
  }
  return null;
}

export const LEGENDE_BERGE = (type?: string) => ouvrage(type ?? '')?.reperes.map(r => r[1]) ?? [];
export function berge3dSvg(type: string | undefined, longueurM = 0, hauteurM?: number): string | null {
  const o = ouvrage(type ?? ''); if (!o) return null; const W = 900, H = 560;
  let s = `<defs><linearGradient id="b3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6F2F9"/><stop offset="1" stop-color="#F4F7F2"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#b3)"/>`;
  const q = o.profil; for (let i = 0; i < q.length - 1; i++) { const [ya, za] = q[i], [yb, zb] = q[i + 1]; s += face([[0, ya, za], [L, ya, za], [L, yb, zb], [0, yb, zb]], yb <= o.herbe + 0.01 ? HERBE : za === ZF && zb === ZF ? FOND : TERRE); }
  for (let i = 0; i < 26; i++) { const x = hasard(i + 7) * (L - 0.2), y = hasard(i + 31) * (q[1][0] - 0.25); s += trait([[x, y, 0], [x + 0.03, y, 0.1]], '#5E9549', 1.5); }
  s += o.corps;
  // Water: seen through, in front of the work
  s += face([[0, o.bord, ZE], [L, o.bord, ZE], [L, YM, ZE], [0, YM, ZE]], EAU, { s: '#CFEAF7', op: 0.5 }) + [1.1, 2.6, 3.9].map((x, i) => trait([[x, 5 + i * 0.3, ZE], [x + 0.6, 5 + i * 0.3, ZE]], '#fff', 2)).join('');
  s += face([[0, YM, ZB], [L, YM, ZB], [L, YM, ZF], [0, YM, ZF]], TERRE2) + face([[0, YM, ZF], [L, YM, ZF], [L, YM, ZE], [0, YM, ZE]], '#5AAAD6', { op: 0.6 });
  s += face([...q.map(([y, z]): V => [L, y, z]), [L, YM, ZB], [L, 0, ZB]], TERRE) + face([[L, 0, 0], [L, Math.min(o.herbe, q[1][0]), 0], [L, Math.min(o.herbe, q[1][0]), -0.14], [L, 0, -0.14]], '#5E9549');
  // The water end follows the ground, then the work is drawn over it
  const sous = q.filter(([y, z]) => z < ZE && y >= o.bord - 0.9), eau: V[] = [[L, o.bord, ZE], ...sous.map(([y, z]): V => [L, y, z]), [L, YM, ZE]]; s += face(eau, '#5AAAD6', { op: 0.55 }) + o.tranche;
  const T = (x: number, y: number, t: string, z = 14, b = 600, c = '#1C1C1E', a = 'start') => `<text x="${g(x)}" y="${g(y)}" font-family="system-ui,-apple-system,Segoe UI,Arial,sans-serif" font-size="${z}" font-weight="${b}" fill="${c}" text-anchor="${a}">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
  const puce = (x: number, y: number, n: number) => `<circle cx="${g(x)}" cy="${g(y)}" r="13" fill="#1F3129" stroke="#fff" stroke-width="2.5"/>${T(x, y + 5, String(n), 14, 700, '#fff', 'middle')}`;
  o.reperes.forEach(([v], i) => { const [x, y] = pr(v); s += puce(x, y, i + 1); });
  const [ex, ey] = pr([2.4, 5.6, ZE]); s += T(ex, ey + 5, 'Eau', 15, 700, '#0B4A6B', 'middle');
  s += T(28, 40, nomBerge(type), 21, 700) + T(28, 62, [longueurM ? `${ecrire(longueurM)} mètres de berge` : '', hauteurM ? `environ ${ecrire(hauteurM, 1)} m de haut` : ''].filter(Boolean).join(', '), 15, 500, '#47544E');
  let y = 190; o.reperes.forEach(([, t], i) => { const mots = t.split(' '), l: string[] = ['']; mots.forEach(m => { if ((l[l.length - 1] + m).length > 29) l.push(''); l[l.length - 1] += (l[l.length - 1] ? ' ' : '') + m; }); s += puce(636, y, i + 1) + l.map((x, k) => T(660, y + 5 + k * 19, x, 14.5, 500)).join(''); y += 30 + l.length * 19; });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Détail en 3D : ${nomBerge(type)}" style="display:block;border-radius:14px">${s}${T(W - 18, H - 14, 'Dessin de principe', 12, 400, '#47544E', 'end')}</svg>`;
}
