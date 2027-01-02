import type { Croquis } from './chiffrageAuto';
import type { Estimation } from './estimationDevis';
import type { LienHenrri } from './henrriRetour';

// Quote estimate that keeps its reasoning: quantity → output per day → days sold → hours, days on site, price and margin
export type Methode = 'volume' | 'surface' | 'lineaire' | 'temps';
export type StatutChiffrage = 'brouillon' | 'envoye' | 'accepte' | 'refuse';

export interface LigneFixe { id: string; libelle: string; montantHT: number }
// Itemised quote: each line sold to the client, with what it costs underneath (internal)
export interface LignePoste { id: string; genre: 'main' | 'carburant' | 'materiau' | 'transport' | 'traitement' | 'autre'; libelle: string; unite: string; quantite: number; prixHT?: number }
export interface Poste { id: string; groupe: string; libelle: string; unite: string; quantite: number; puHT: number; puMin?: number; puMax?: number; jours: number; details: LignePoste[]; calcul?: string; description?: string } // description: shown to the client under the line

export type Partie = 'plan' | 'vue3d' | 'coupe' | 'etapes' | 'prix';
export interface Presentation { intro?: string; sans?: Partie[]; images?: { id: string; url: string; storagePath: string; legende?: string }[] }

export interface Chiffrage {
  postes?: Poste[];             // when present, they replace the price per day
  aVerifier?: string[];
  adresse?: string;
  id: string;
  nom: string;
  client?: string;
  type: string;                 // ChantierType
  statut: StatutChiffrage;
  creeLe: string;               // ISO
  majLe: string;                // ISO
  envoyeLe?: string;            // yyyy-MM-dd
  numero?: string;              // quote number in Henrri
  chantierId?: string;
  note?: string;
  email?: string; tel?: string; profil?: string; lat?: number; lng?: number;
  siret?: string; facturationA?: string; // billing address, when it is not the job
  croquis?: Croquis;            // what the drawings are made from
  presentation?: Presentation;  // client file: words, parts left out, pictures
  demandeId?: string;           // request received through the website
  estimation?: Estimation;      // price range of the site, for the patron only
  henrri?: LienHenrri;          // draft created there, and what came back from it
  relances?: string[];          // yyyy-MM-dd
  // quantity
  methode: Methode;
  surfaceM2?: number; epaisseurM?: number; lineaireM?: number; joursDirects?: number;
  rendement?: number;           // m³, m² or m per day sold
  imprevusPct?: number;
  // time and price
  heuresVendues: number;        // hours in one day sold (7)
  heuresReelles: number;        // hours really worked per day on site (9,5)
  prixJourHT?: number;
  lignes: LigneFixe[];
  tvaPct: number;
  facturation: 'prorata' | 'forfait';
  // costs
  personnes?: number; coutHeure?: number; carburantLh?: number; prixLitre?: number; coutTransport?: number; coutHebergementJour?: number; autresCouts?: number;
}

export interface ResultatChiffrage {
  quantite?: number; unite: string;
  joursCalcules?: number;       // before rounding
  jours: number;                // days sold, rounded up to the half day
  heures: number;               // hours sold = the budget of the chantier
  joursSite: number;            // calendar days on site at the real rhythm
  prestationHT: number; fixesHT: number; totalHT: number; tva: number; totalTTC: number;
  prixUnitaire?: number;        // € HT per m³ / m² / m
  couts: number; marge: number; margePct?: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const totalPoste = (p: Poste) => r2((p.quantite || 0) * (p.puHT || 0));
export const coutPoste = (p: Poste) => r2(p.details.reduce((a, d) => a + (d.quantite || 0) * (d.prixHT ?? 0), 0));

export function calculer(c: Chiffrage): ResultatChiffrage {
  const unite = { volume: 'm³', surface: 'm²', lineaire: 'm', temps: 'jour' }[c.methode];
  const quantite = c.methode === 'volume' ? (c.surfaceM2 && c.epaisseurM ? c.surfaceM2 * c.epaisseurM : undefined)
    : c.methode === 'surface' ? c.surfaceM2 : c.methode === 'lineaire' ? c.lineaireM : undefined;
  const detail = c.postes;
  const base = detail ? detail.reduce((a, p) => a + (p.jours || 0), 0) : c.methode === 'temps' ? c.joursDirects : quantite && c.rendement ? quantite / c.rendement : undefined;
  const joursCalcules = base != null ? base * (1 + (c.imprevusPct ?? 0) / 100) : undefined;
  const jours = joursCalcules ? Math.ceil(joursCalcules * 2 - 1e-6) / 2 : 0;
  const heures = r2(jours * c.heuresVendues);
  const joursSite = c.heuresReelles > 0 ? Math.ceil(heures / c.heuresReelles - 1e-6) : 0;
  const prestationHT = detail ? r2(detail.reduce((a, p) => a + totalPoste(p), 0)) : r2(jours * (c.prixJourHT ?? 0));
  const fixesHT = r2(c.lignes.reduce((a, l) => a + (l.montantHT || 0), 0));
  const totalHT = r2(prestationHT + fixesHT);
  const tva = r2((totalHT * c.tvaPct) / 100);
  const couts = r2(
    (detail ? detail.reduce((a, p) => a + coutPoste(p), 0) : heures * (c.personnes ?? 0) * (c.coutHeure ?? 0) + heures * (c.carburantLh ?? 0) * (c.prixLitre ?? 0))
    + (c.coutTransport ?? 0) + joursSite * (c.coutHebergementJour ?? 0) + (c.autresCouts ?? 0));
  const marge = r2(totalHT - couts);
  return {
    quantite, unite, joursCalcules, jours, heures, joursSite, prestationHT, fixesHT, totalHT, tva, totalTTC: r2(totalHT + tva),
    prixUnitaire: quantite ? totalHT / quantite : undefined, couts, marge, margePct: totalHT > 0 && couts > 0 ? (marge / totalHT) * 100 : undefined,
  };
}

const n = (x: number, dp = 2) => x.toLocaleString('fr-FR', { maximumFractionDigits: dp }).replace(/\u202f/g, ' ');

// The reasoning in plain words, saved with the chantier: months later, nobody has to guess where the hours came from
export function noteDeCalcul(c: Chiffrage, r = calculer(c)): string {
  const l: string[] = [];
  c.postes?.forEach(p => l.push(`${p.libelle} : ${n(p.quantite)} ${p.unite} × ${n(p.puHT)} € = ${n(totalPoste(p))} € HT${p.calcul ? ` (${p.calcul})` : ''}`));
  if (c.methode === 'volume' && r.quantite) l.push(`Volume : ${n(c.surfaceM2!)} m² × ${n(c.epaisseurM!)} m = ${n(r.quantite, 0)} m³`);
  if (c.methode === 'surface' && r.quantite) l.push(`Surface : ${n(r.quantite, 0)} m²`);
  if (c.methode === 'lineaire' && r.quantite) l.push(`Linéaire : ${n(r.quantite, 0)} m`);
  if (r.quantite && c.rendement) l.push(`Rendement prévu : ${n(c.rendement)} ${r.unite} par journée de ${n(c.heuresVendues)} h`);
  if (r.joursCalcules != null) l.push(`Durée : ${n(r.joursCalcules)} journées${c.imprevusPct ? ` (dont ${n(c.imprevusPct)} % d'imprévus)` : ''}, arrondies à ${n(r.jours)}`);
  l.push(`Vendu : ${n(r.jours)} journées × ${n(c.heuresVendues)} h = ${n(r.heures)} heures`);
  l.push(`Sur place : environ ${r.joursSite} jours à ${n(c.heuresReelles)} h par jour`);
  if (c.prixJourHT) l.push(`Prix : ${n(r.jours)} × ${n(c.prixJourHT)} € + ${n(r.fixesHT)} € de frais fixes = ${n(r.totalHT)} € HT, ${n(r.totalTTC)} € TTC`);
  l.push(c.facturation === 'prorata'
    ? `Facturation au prorata des heures faites : il faut faire ${n(r.heures)} heures pour facturer le total`
    : 'Prix au forfait : dû en entier quel que soit le nombre d\'heures');
  if (c.note) l.push(c.note);
  return l.join('\n');
}

// Ready to paste in Henrri, line by line
export function texteDevis(c: Chiffrage, r = calculer(c)): string {
  const l = c.lignes.filter(x => x.montantHT).map(x => `${x.libelle} | 1 | ${n(x.montantHT)} € HT`);
  c.postes?.forEach(p => l.push(`${p.libelle} | ${n(p.quantite)} ${p.unite} | ${n(p.puHT)} € HT | ${n(totalPoste(p))} € HT${p.description ? `\n${p.description}` : ''}`));
  if (r.prestationHT && !c.postes) l.push(`${c.nom} | ${n(r.jours)} journées de ${n(c.heuresVendues)} h | ${n(c.prixJourHT ?? 0)} € HT | ${n(r.prestationHT)} € HT`);
  l.push('', `Total HT : ${n(r.totalHT)} €`, `TVA ${n(c.tvaPct)} % : ${n(r.tva)} €`, `Total TTC : ${n(r.totalTTC)} €`, '',
    c.facturation === 'prorata'
      ? `Facturation au prorata des heures effectives, sur la base de ${n(c.heuresVendues)} h par journée (${n(r.heures)} heures prévues).`
      : 'Prix forfaitaire et définitif pour les travaux décrits, indépendant du nombre d\'heures.');
  return l.join('\n');
}
