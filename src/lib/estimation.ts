// What a tender could bring: official figures read from the notice, never a guess presented as a fact.
import type { DetailAvis } from './marches';

export type Base = 'estime' | 'plafond' | 'fourchette';
export interface LotEstime { nom: string; min?: number; max: number }
export interface Estimation { base: Base; lots: LotEstime[]; mois?: number } // amounts excluding tax, over the whole duration

const NB: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
const nombre = (s: string) => NB[s.toLowerCase()] ?? Number(s);
const euros = (s: string) => Number(s.replace(/[\s\u00a0\u202f.](?=\d{3})/g, '').replace(',', '.'));
const SOMME = '(\\d{1,3}(?:[\\s\\u00a0\\u202f.]\\d{3})+(?:,\\d{1,2})?|\\d{4,9}(?:,\\d{1,2})?)\\s*(?:€|euros?|EUR)';

// Whole duration, renewals included
export function dureeTotale(mois: number | undefined, texte: string, reconductions = 0): number | undefined {
  const t = texte.replace(/\s+/g, ' '), max = /(\d+|deux|trois|quatre|cinq)(?: ?\(\d+\))? ans? maximum|exc[ée]der (\d+|deux|trois|quatre|cinq) ?(?:\(\d+\) ?)?ans/i.exec(t);
  const fois = /(?:reconduct|reconduit)[^.]{0,60}?(\d|une|deux|trois|quatre) ?(?:\(\d\) ?)?fois|(\d|une|deux|trois|quatre) ?(?:\(\d\) ?)?reconductions/i.exec(t), r = Math.max(reconductions, fois ? nombre(fois[1] ?? fois[2]) : 0);
  const total = Math.max(mois ?? 0, max ? nombre(max[1] ?? max[2]) * 12 : 0, mois && mois <= 12 ? mois * (1 + r) : 0);
  return total && total <= 144 ? total : undefined;
}

export interface Bornes { min?: number; max?: number; parAn: boolean }
// "Montant maximum annuel : 150 000 € HT", "minimum 200 000 euro(s) HT pour 4 ans"
export function bornes(texte: string): Bornes[] {
  const t = texte.replace(/\s+/g, ' '), out: Bornes[] = [], re = new RegExp(`(minimum|maximum|maximal|plafond)([^.€]{0,70}?)${SOMME}(?:\\(s\\))?([^.;:/]{0,45})`, 'gi');
  for (const m of t.matchAll(re)) {
    const v = euros(m[3]), min = /min/i.test(m[1]); if (!(v >= 1000 && v < 1e8) || /p[ée]nalit|garantie|assurance|chiffre d.affaires/i.test(m[2])) continue;
    // a new pair starts at each minimum, or at a maximum when the last pair already has one
    let b = out[out.length - 1]; if (!b || (min ? b.max !== undefined || b.min !== undefined : b.max !== undefined)) { b = { parAn: false }; out.push(b); }
    if (min) b.min = v; else b.max = v;
    if (/annuel|par an\b|par p[ée]riode|chaque (p[ée]riode|ann[ée]e)/i.test(m[2] + m[4])) b.parAn = true;
  }
  // "Pour chaque période ... le montant maximum ... est fixé à :"
  if (out.length && /(pour|par) chaque p[ée]riode[^€]{0,160}maximum/i.test(t)) out.forEach(b => { b.parAn = true; });
  return out;
}

export function estimer(d: Pick<DetailAvis, 'textes' | 'lots' | 'montant' | 'plafond' | 'mois'> & { reconductions?: number; bas?: number; haut?: number }): Estimation | undefined {
  const texte = d.textes.join(' '), mois = dureeTotale(d.mois, texte, d.reconductions), ans = Math.max(1, (mois ?? 12) / 12), dits = bornes(texte).filter(b => b.max);
  const lots = d.lots.filter(l => l.montant).map((l, i): LotEstime => ({ nom: l.nom || `Lot ${i + 1}`, max: l.montant! }));
  if (lots.length) {
    // The notice text gives each lot its guaranteed minimum
    lots.forEach((l, i) => { const b = dits.length === lots.length ? dits[i] : dits.length === 1 ? dits[0] : undefined; if (b?.min && b.max && Math.abs(b.max * (b.parAn ? ans : 1) - l.max) < l.max * 0.02) l.min = b.min * (b.parAn ? ans : 1); });
    return { base: d.plafond || dits.length ? 'plafond' : 'estime', lots, mois };
  }
  if (d.haut) return { base: 'fourchette', lots: [{ nom: '', min: d.bas, max: d.haut }], mois };
  if (d.plafond) return { base: 'plafond', lots: [{ nom: '', max: d.plafond, min: dits[0]?.min }], mois };
  if (d.montant) return { base: dits.length ? 'plafond' : 'estime', lots: [{ nom: '', max: d.montant, min: dits[0]?.min }], mois };
  if (dits.length) return { base: 'plafond', lots: dits.slice(0, 12).map((b, i) => ({ nom: dits.length > 1 ? `Lot ${i + 1}` : '', max: b.max! * (b.parAn ? ans : 1), min: b.min && b.min * (b.parAn ? ans : 1) })), mois };
  return undefined;
}

// Short figure for the list: one lot, one year
export function parAn(e: Estimation): { bas: number; haut: number; lots: number } {
  const ans = Math.max(1, (e.mois ?? 12) / 12), v = e.lots.map(l => l.max / ans);
  return { bas: Math.min(...v), haut: Math.max(...v), lots: e.lots.length };
}
export const court = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')} M€` : n >= 1000 ? `${Math.round(n / 1000)} 000 €` : `${Math.round(n)} €`);
export const enAns = (mois: number) => (mois >= 12 && mois % 12 === 0 ? `${mois / 12} an${mois > 12 ? 's' : ''}` : `${mois} mois`);

// ── Trades, to filter the list ──
export type Categorie = 'curage' | 'faucardage' | 'berges' | 'riviere' | 'broyage';
export const CATEGORIES: Record<Categorie, { nom: string; test: RegExp }> = {
  curage: { nom: 'Curage', test: /curage|curer|drag(age|uer)|d[ée]s?envas|d[ée]vas|watergang|wateringue|foss[ée]s/i },
  faucardage: { nom: 'Faucardage', test: /faucard|roseau|roseli/i },
  berges: { nom: 'Berges', test: /berge|tunage|fascin|enrochement/i },
  riviere: { nom: 'Rivières et zones humides', test: /cours d.eau|rivi[èe]re|ripisylve|zones? humides?|marais|[ée]tang|plans? d.eau|mares?\b/i },
  broyage: { nom: 'Broyage et végétation', test: /broyage|d[ée]broussaill|d[ée]bois|fauchage|[ée]lagage|espaces verts|v[ée]g[ée]tation/i },
};
export const categoriesDe = (texte: string): Categorie[] => (Object.keys(CATEGORIES) as Categorie[]).filter(c => CATEGORIES[c].test.test(texte));
