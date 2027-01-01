// What was traced on the map, turned into numbered zones: the same numbers go on the plan, on the 3D view and in the list read by the customer
import { BERGE, type Croquis } from './chiffrageAuto';
import type { Poste } from './chiffrage';
import { areaM2 } from './geo';
import { longueurM, type Forme } from './outilSite';

export interface Zone { i: number; code: string; t: Forme['t']; titre: string; court: string; mesure: string; travaux: string; m2: number; m: number; vaseCm?: number; volumeM3?: number }
export const ecrire = (n: number, dp = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: dp }).replace(/\u202f/g, '\u00a0');
export const surface = (a: number) => (a >= 10000 ? `${ecrire(a / 10000, 2)} ha` : `${ecrire(Math.round(a))} m²`);
const LETTRE: Record<Forme['t'], string> = { etang: 'É', travail: 'Z', depot: 'D', berge: 'B', fosse: 'F' }, NOM: Record<Forme['t'], string> = { etang: 'Étang', travail: 'Zone de travail', depot: 'Dépôt', berge: 'Berge', fosse: 'Fossé' };
const DU_SITE: Record<string, [string, string]> = { faucardage: ['Zone à faucarder', 'Végétation coupée'], forestier: ['Zone à broyer', 'Arbres et broussailles broyés'], roseaux: ['Roselière', 'Roseaux broyés'], vase: ['Stockage de la vase', 'La vase s\'y dépose et y sèche'], 'faucardage-depot': ['Dépôt des végétaux', 'Végétaux coupés mis en tas'], 'roseaux-depot': ['Dépôt des roseaux', 'Roseaux mis en tas'] };
export const nomBerge = (type?: string) => (BERGE[type ?? 'conseil'] ?? BERGE.conseil).replace(/, fourniture et pose$/, '');

export function zonesDe(c: Croquis): Zone[] {
  const vues = c.formes.map((f, i) => ({ f, i })).filter(x => !x.f.cache), total = new Map<string, number>(), rang = new Map<string, number>(); vues.forEach(({ f }) => total.set(f.t, (total.get(f.t) ?? 0) + 1));
  const etangs = vues.filter(x => x.f.t === 'etang'), m2Etangs = etangs.reduce((a, x) => a + areaM2(x.f.p), 0), propres = etangs.some(x => x.f.prof !== undefined);
  return vues.map(({ f, i }) => {
    const n = (rang.get(f.t) ?? 0) + 1; rang.set(f.t, n); const seul = total.get(f.t) === 1, du = DU_SITE[f.nom ?? ''], ligne = f.t === 'berge' || f.t === 'fosse', m2 = ligne ? 0 : areaM2(f.p), m = ligne ? f.m ?? longueurM(f.p) : 0;
    let travaux = du?.[1] ?? (f.t === 'depot' ? 'Zone de dépôt' : f.t === 'travail' ? 'Travaux' : 'Plan d\'eau concerné'), vaseCm: number | undefined, volumeM3: number | undefined;
    if (f.t === 'etang' && c.vaseCm) { // the volume of the quote is kept as it is, shared by surface, unless a depth was given pond by pond
      vaseCm = f.prof ?? c.vaseCm; volumeM3 = !propres && c.volumeM3 && m2Etangs ? (c.volumeM3 * m2) / m2Etangs : (m2 * vaseCm) / 100;
      travaux = vaseCm > 0 ? `Curé sur ${ecrire(vaseCm)} cm en moyenne, soit environ ${ecrire(Math.round(volumeM3))} m³ de vase retirés` : 'Non curé';
    } else if (f.t === 'etang' && c.vegetaux === 'faucardage') travaux = 'Végétation aquatique coupée';
    else if (f.t === 'berge') travaux = nomBerge(c.berge?.type);
    const titre = f.titre?.trim() || (du?.[0] ?? NOM[f.t]) + (seul ? '' : ` ${n}`);
    return { i, code: `${LETTRE[f.t]}${n}`, t: f.t, titre, court: titre.length > 22 ? `${titre.slice(0, 21)}…` : titre, mesure: ligne ? `${ecrire(Math.round(m))} m` : surface(m2), travaux, m2, m, vaseCm, volumeM3 };
  });
}
export const totalBerges = (c: Croquis) => Math.round(zonesDe(c).filter(z => z.t === 'berge').reduce((a, z) => a + z.m, 0));
export const totalVase = (c: Croquis) => Math.round(zonesDe(c).reduce((a, z) => a + (z.volumeM3 ?? 0), 0));

// A new map replaces the outlines; what was chosen in the quote (technique, depths) is kept when the map does not say it
export function avecCarte(ancien: Croquis | undefined, neuf: Croquis): Croquis {
  const c: Croquis = JSON.parse(JSON.stringify({ ...ancien, ...neuf })); if (ancien?.berge && (!neuf.berge || neuf.berge.type === 'conseil')) c.berge = JSON.parse(JSON.stringify({ ...neuf.berge, type: ancien.berge.type, longueurM: neuf.berge?.longueurM || ancien.berge.longueurM, hauteurM: ancien.berge.hauteurM })); return c;
}
export const ajuster = (p: Poste, q: number): Poste => { const k = p.quantite > 0 ? q / p.quantite : 1, r = (n: number) => Math.round(n * k * 100) / 100; return { ...p, quantite: q, jours: r(p.jours), details: p.details.map(d => ({ ...d, quantite: r(d.quantite) })) }; };
