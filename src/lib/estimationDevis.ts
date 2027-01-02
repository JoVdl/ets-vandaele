// The price range of the site next to the quote, for the patron only: nothing here goes into what the client receives
import { calculer, totalPoste, type Chiffrage } from './chiffrage';
import { lireLigne, type LigneSite, type Releve } from './outilSite';
import type { Demande } from './siteVitrine';

// client: what the customer saw on the site. outil: worked out with the tool while making the quote
export interface Estimation { source: 'client' | 'outil'; le?: string; min: number; max: number; ttc: boolean; lignes: LigneSite[]; jour?: { min: number; max: number } } // jour: same request, at the prices of the day of the quote
export const GROUPES: Record<string, string> = { hydro: 'Curage par aspiration', curage: 'Curage mécanique', faucardage: 'Faucardage', berges: 'Défense de berges', forestier: 'Broyage forestier', roseaux: 'Broyage de roseaux', diagnostic: 'Diagnostic' };
const somme = (l: LigneSite[]) => ({ min: Math.round(l.reduce((a, x) => a + x.min, 0)), max: Math.round(l.reduce((a, x) => a + x.max, 0)) }), nb = (x: unknown) => (typeof x === 'number' && x > 0 ? x : undefined);

export function estimationOutil(r: Releve, le: string): Estimation | undefined { const s = somme(r.lignes); return s.max > 0 ? { source: 'outil', le, ...s, ttc: r.profil === 'particulier', lignes: r.lignes } : undefined; }
export function estimationClient(d: Demande): Estimation | undefined {
  const x = d.donnees, lignes = ((x.estimation_lines ?? []) as Parameters<typeof lireLigne>[0][]).map(lireLigne), s = somme(lignes), min = nb(x.estimation_min) ?? s.min, max = nb(x.estimation_max) ?? s.max;
  return max > 0 ? { source: 'client', le: d.date?.toISOString(), min, max, ttc: (x.type_client ?? (x.details as { typeClient?: string } | undefined)?.typeClient ?? 'particulier') === 'particulier', lignes } : undefined;
}
// The customer's own figures first; those of the day only when the prices have moved since
export function avecPrixDuJour(client: Estimation | undefined, outil: Estimation | undefined): Estimation | undefined {
  if (!client || !outil) return client ?? outil; const loin = (a: number, b: number) => Math.abs(a - b) > Math.max(a, b) * .01;
  return client.ttc === outil.ttc && (loin(client.min, outil.min) || loin(client.max, outil.max)) ? { ...client, jour: { min: outil.min, max: outil.max } } : client;
}
// Quotes made before the estimate was kept: the range is still written in their lines
export function estimationDe(c: Chiffrage): Estimation | undefined {
  if (c.estimation) return c.estimation; const p = (c.postes ?? []).filter(x => x.puMin !== undefined && x.puMax !== undefined); if (!p.some(x => x.puMax! > x.puMin!)) return undefined;
  const lignes = p.map(x => ({ groupe: x.groupe, label: x.libelle, min: x.quantite * x.puMin!, max: x.quantite * x.puMax! })); return { source: 'outil', ...somme(lignes), ttc: false, lignes };
}

// What weighs in the price of the site, for the patron. vase: where the customer sends the mud
export interface Part { nom: string; min: number; max: number; note?: string }
export function partsDuPrix(d: Demande, e: Estimation): Part[] {
  const g: Record<string, LigneSite[]> = {}; for (const l of e.lignes) { const n = /^déplacement|km de route/i.test(l.label) ? 'Kilomètres' : /^hébergement/i.test(l.label) ? 'Hôtel et repas' : /^mobilisation/i.test(l.label) ? 'Mobilisation du matériel' : /^(transport|évacuation|valorisation|dépôt)/i.test(l.label) ? 'Transport et évacuation' : 'Travaux'; (g[n] ??= []).push(l); }
  const c = (d.donnees.details as { curage?: { destination_vase?: string } } | undefined)?.curage, km = g['Kilomètres']?.[0]?.label.match(/≈\s*([\d\s\u00a0\u202f]+)km/)?.[1].trim(), t = g['Transport et évacuation'], m3 = (l?: LigneSite[]) => l?.some(x => x.special === 'devis');
  // Requests received before the site told the transport apart: it was inside the line of the dredging
  const fondu = !t && g.Travaux?.some(l => /méthode choisie/i.test(l.label)) && (c?.destination_vase === 'valorisation' || c?.destination_vase === 'evacuation');
  const note: Record<string, string | undefined> = {
    Travaux: g.Travaux?.some(l => /bassin avec une pelle louée/i.test(l.label)) ? 'Bassin creusé avec une pelle louée sur place compris, côté aspiration' : fondu ? (c?.destination_vase === 'valorisation' ? 'Transport de la vase compris, mais dans le prix haut seulement : c\'est lui qui écarte la fourchette' : 'Transport et évacuation de la vase compris') : undefined,
    'Kilomètres': km ? `Environ ${km} km de route, un aller-retour` : undefined,
    'Hôtel et repas': g['Hôtel et repas']?.length === 1 ? g['Hôtel et repas'][0].label.match(/≈\s*([^)]+)\)/)?.[1] : undefined,
    'Transport et évacuation': m3(t) ? 'Gros volume : à chiffrer après visite' : t && somme(t).min === 0 && somme(t).max > 0 ? 'Compté dans le prix haut seulement : c\'est lui qui écarte la fourchette' : undefined,
  };
  return ['Travaux', 'Transport et évacuation', 'Kilomètres', 'Hôtel et repas', 'Mobilisation du matériel'].filter(n => g[n]).map(n => ({ nom: n, ...somme(g[n]), note: note[n] }));
}

export type Place = 'dessous' | 'dedans' | 'dessus';
export interface Comparaison { total: number; place: Place; ecart: number; ecartPct: number } // ecart: distance to the nearest end of the range
export function comparer(c: Chiffrage, e: Estimation): Comparaison | undefined {
  const r = calculer(c), total = e.ttc ? r.totalTTC : r.totalHT; if (!(total > 0)) return undefined;
  const marge = e.max * .005, place: Place = total < e.min - marge ? 'dessous' : total > e.max + marge ? 'dessus' : 'dedans', borne = place === 'dessous' ? e.min : e.max, ecart = place === 'dedans' ? 0 : Math.abs(total - borne);
  return { total, place, ecart, ecartPct: borne ? ecart / borne * 100 : 0 };
}
// Work by work: what the site had said, what the quote asks. Same side of the VAT for both
export function parGroupe(c: Chiffrage, e: Estimation) {
  const k = e.ttc ? 1 + c.tvaPct / 100 : 1, nom = (l: LigneSite) => (/^hébergement|déplacement|km de route/i.test(l.label) ? 'Déplacement' : GROUPES[l.groupe] ?? (l.groupe === 'autre' ? 'Travaux' : l.groupe)), noms = [...new Set([...e.lignes.map(nom), ...(c.postes ?? []).map(p => p.groupe)])];
  return noms.map(n => { const l = e.lignes.filter(x => nom(x) === n), p = (c.postes ?? []).filter(x => x.groupe === n); return { nom: n, ...somme(l), lignes: l, aFixer: l.some(x => x.special === 'devis'), devis: p.length ? p.reduce((a, x) => a + totalPoste(x), 0) * k : undefined }; });
}
