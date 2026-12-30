// The company's yearly plan: structure of the sealed documents and every calculation. No private figure here:
// they all come from the sealed plan, from the jobs entered in the app, or from what the patron types.
import type { Chantier } from '../types';
import { caDe, plusJours } from './factures';
import { getEffectiveEtat } from './etat';

export type Scenario = 'prudent' | 'central' | 'ambitieux';
export const SCENARIOS: Record<Scenario, string> = { prudent: 'Prudent', central: 'Central', ambitieux: 'Ambitieux' };
type Trois = Record<Scenario, number>;

export interface Point { id: string; urgence: 0 | 1 | 2; titre: string; detail: string; quoiFaire: string; source: string; montant?: number; echeance?: string; lien?: string; lienTexte?: string; remplace?: string[]; mail?: { a: string; objet: string; texte: string } }
export interface Veille { maj: string; points: Point[]; resume?: string }

export type Domaine = 'argent' | 'clients' | 'robot' | 'materiel' | 'equipe';
export const DOMAINES: Record<Domaine, { label: string; tone: 'blue' | 'orange' | 'green' | 'gray' | 'red' }> = {
  argent: { label: 'Argent', tone: 'blue' }, clients: { label: 'Clients', tone: 'green' }, robot: { label: 'Robot', tone: 'orange' }, materiel: { label: 'Matériel', tone: 'gray' }, equipe: { label: 'Équipe', tone: 'red' },
};
export interface Etape { id: string; date: string; domaine: Domaine; titre: string; pourquoi: string; critere?: string; lien?: string; perso?: boolean }
export interface Piste { id: string; nom: string; ht: number; chances: Trois }
export interface Contact { id: string; nom: string; ville: string; quoi: string; pourquoi: string }
export interface Phase { id: string; nom: string; debut: string; fin: string; but: string; criteres: { id: string; texte: string }[]; sinon: string }
export interface Texte { titre: string; points: string[] }
export interface Plan {
  annee: number; ecritLe: string; phrase: string;
  constats: { valeur: string; texte: string }[];
  decisions: { titre: string; pourquoi: string }[];
  base: { fixes: number; varPct: number; varGrosPct: number; grosHT: number; robot: number; renfort: number; joursAn: number; prixJour: number; joursVendus: Trois; clientCle: string; chancesClientCle: Trois; dettes: { mois: number; montant: number }[]; corrections?: Record<string, number> };
  exercices: { nom: string; ca: number; resultat: number }[];
  pistes: Piste[];
  etapes: Etape[];
  robot: { etat: string; phases: Phase[]; seuilM3h: number; prixM3: number; surveillanceJour: number; energieJour: number; heuresJour: number; budget: { poste: string; montant: number }[]; lecon: string; joursVises: { an: number; robots: number; jours: number; invest: number }[] };
  marche: { resume: string; plansEau: { zone: string; petits: number; grands: number }[]; blocs: Texte[]; contacts: Contact[]; aides: { nom: string; quoi: string; faire: string }[]; sources: string[] };
  invest: { quand: string; quoi: string; pourquoi: string }[];
  economies: { titre: string; texte: string }[];
  regles: { titre: string; texte: string }[];
  vendredi: { id: string; texte: string; lien: string }[];
  horizon: { an: string; texte: string }[];
  inconnues: string[];
}

export interface Essai { id: string; date: string; volume: number; heures: number; note?: string }
export interface Reglages { fixes?: number; prixJour?: number; jours?: number; solde?: number; soldeLe?: string; scenario?: Scenario; chances?: Record<string, number> }
// What the patron does with the plan; kept apart so that an updated plan never erases it
export interface Suivi {
  faits: Record<string, string>; reports: Record<string, string>; reglages: Reglages; perso: Etape[]; essais: Essai[];
  contacts: Record<string, { le: string; etat: 'contacte' | 'interesse' | 'non'; note?: string }>; vendredis: Record<string, string[]>; mois: Record<string, { encaisse?: number; jours?: number; note?: string }>;
  marches: Record<string, { etat: 'etudier' | 'repondu' | 'ecarte'; le: string; objet: string; acheteur: string; limite: string; url: string }>;
}
export const SUIVI_VIDE: Suivi = { faits: {}, reports: {}, reglages: {}, perso: [], essais: [], contacts: {}, vendredis: {}, mois: {}, marches: {} };
export const suiviDe = (s: Suivi | null): Suivi => ({ ...SUIVI_VIDE, ...(s ?? {}) });

const TVA = 1.2;
const jours = (a: string, b: string) => Math.max(0, Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / 864e5) + 1);
// Share of a job that falls inside the year, by calendar days
export function partAnnee(c: Pick<Chantier, 'dateDebut' | 'dateFin'>, an: number): number {
  const total = jours(c.dateDebut, c.dateFin);
  if (!total) return c.dateDebut.startsWith(String(an)) ? 1 : 0;
  const d = c.dateDebut > `${an}-01-01` ? c.dateDebut : `${an}-01-01`, f = c.dateFin < `${an}-12-31` ? c.dateFin : `${an}-12-31`;
  return d > f ? 0 : jours(d, f) / total;
}

export type Nature = 'fait' | 'signe' | 'piste' | 'developper';
export interface LigneCarnet { id: string; nom: string; nature: Nature; ht: number; chance: number; gros: boolean; fin?: string; chantierId?: string; reglable: boolean }

const normal = (s?: string) => (s ?? '').trim().toLowerCase();
export function carnet(plan: Plan, chantiers: Chantier[], s: Scenario, r: Reglages = {}): LigneCarnet[] {
  const b = plan.base, out: LigneCarnet[] = [];
  for (const c of chantiers) {
    if (c.status !== 'confirme' && c.status !== 'potentiel') continue;
    const ht = (caDe(c) / TVA) * partAnnee(c, plan.annee);
    if (ht < 1) continue;
    const gros = caDe(c) / TVA >= b.grosHT, fait = c.status === 'confirme' && getEffectiveEtat(c) === 'termine';
    const defaut = fait ? 1 : c.status === 'confirme' ? (normal(c.client) === normal(b.clientCle) ? b.chancesClientCle[s] : { prudent: 0.9, central: 1, ambitieux: 1 }[s])
      : gros ? { prudent: 0, central: 0, ambitieux: 0.5 }[s] : { prudent: 0.2, central: 0.55, ambitieux: 0.85 }[s];
    const fin = c.dateFin > `${plan.annee}-12-31` ? `${plan.annee}-12-31` : c.dateFin;
    out.push({ id: c.id, nom: c.nom, nature: fait ? 'fait' : c.status === 'confirme' ? 'signe' : 'piste', ht, chance: fait ? 1 : r.chances?.[c.id] ?? defaut, gros, fin, chantierId: c.id, reglable: !fait });
  }
  for (const p of plan.pistes) out.push({ id: p.id, nom: p.nom, nature: 'developper', ht: p.ht, chance: r.chances?.[p.id] ?? p.chances[s], gros: false, reglable: true });
  return out;
}

export interface Resultat {
  ca: number; fait: number; signe: number; pistes: number; developper: number; journees: number; gros: number;
  variables: number; fixes: number; robot: number; renfort: number; resultat: number; seuil: number; manque: number; plancher: number; joursManquants: number; prixJour: number; jours: number;
  partCle: number; // share of the signed work held by the key client
}
export function simuler(plan: Plan, lignes: LigneCarnet[], s: Scenario, r: Reglages = {}): Resultat {
  const b = plan.base, fixes = r.fixes ?? b.fixes, prixJour = r.prixJour ?? b.prixJour, jv = r.jours ?? b.joursVendus[s];
  const som = (f: (l: LigneCarnet) => boolean) => lignes.filter(f).reduce((a, l) => a + l.ht * l.chance, 0);
  const fait = som(l => l.nature === 'fait'), signe = som(l => l.nature === 'signe'), pistes = som(l => l.nature === 'piste'), developper = som(l => l.nature === 'developper'), gros = som(l => l.gros);
  const journees = jv * prixJour, ca = fait + signe + pistes + developper + journees;
  const robot = b.robot * (s === 'prudent' ? 0.4 : 1), renfort = gros > b.grosHT * 2 ? b.renfort : 0;
  const variables = (ca - gros) * b.varPct + gros * b.varGrosPct;
  const seuil = (fixes + b.robot) / (1 - b.varPct), resultat = ca - variables - fixes - robot - renfort, manque = Math.max(0, seuil - ca);
  return { ca, fait, signe, pistes, developper, journees, gros, variables, fixes, robot, renfort, resultat, seuil, manque, prixJour, jours: jv, plancher: seuil / b.joursAn, joursManquants: prixJour > 0 ? Math.ceil(manque / prixJour) : 0, partCle: 0 };
}
export function partClient(chantiers: Chantier[], plan: Plan): number {
  let total = 0, cle = 0;
  for (const c of chantiers) if (c.status === 'confirme') { const v = caDe(c) * partAnnee(c, plan.annee); total += v; if (normal(c.client) === normal(plan.base.clientCle)) cle += v; }
  return total ? cle / total : 0;
}

// Money in the bank at the end of each month (tax included, simplified): work is paid 45 days after its end
export interface MoisTreso { mois: number; entrees: number; sorties: number; solde: number }
export function tresorerie(plan: Plan, lignes: LigneCarnet[], res: Resultat, solde: number, dus: { date: string; montant: number }[] = []): MoisTreso[] {
  const an = plan.annee, ent = Array<number>(12).fill(0);
  const verser = (date: string, m: number) => { if (date.startsWith(String(an))) ent[Number(date.slice(5, 7)) - 1] += m; else if (date < `${an}`) ent[0] += m; };
  for (const l of lignes) {
    const m = l.ht * l.chance * TVA;
    if (l.fin && l.nature !== 'fait') verser(plusJours(l.fin, 45), m); else if (!l.fin) for (let i = 3; i < 12; i++) ent[i] += m / 9;
  }
  for (let i = 2; i < 12; i++) ent[i] += (res.journees * TVA) / 10;
  for (const d of dus) verser(d.date, d.montant);
  const charges = (res.fixes * 1.08 + res.variables * TVA + (res.robot + res.renfort) * TVA) / 12;
  let s = solde;
  return ent.map((e, i) => {
    const sorties = charges + (e / TVA) * 0.12 + plan.base.dettes.filter(d => d.mois === i + 1).reduce((a, d) => a + d.montant, 0);
    s += e - sorties;
    return { mois: i, entrees: e, sorties, solde: s };
  });
}

// ── Robot ──
export const debitEssais = (e: Essai[]) => { const h = e.reduce((a, x) => a + x.heures, 0); return h > 0 ? e.reduce((a, x) => a + x.volume, 0) / h : null; };
export function gainRobotJour(plan: Plan, m3h: number, heures = plan.robot.heuresJour, prix = plan.robot.prixM3): number {
  return m3h * heures * prix - plan.robot.surveillanceJour - plan.robot.energieJour;
}
export function planRobot(plan: Plan, m3h: number, heures?: number, prix?: number): { an: number; robots: number; resultat: number; cumul: number }[] {
  const g = gainRobotJour(plan, m3h, heures, prix); let cumul = 0;
  return plan.robot.joursVises.map(j => { const r = j.robots * j.jours * g - j.invest; cumul += r; return { an: j.an, robots: j.robots, resultat: r, cumul }; });
}
export type EtatPhase = 'reussie' | 'en_cours' | 'en_retard' | 'a_venir';
export function etatPhases(plan: Plan, s: Suivi, today: string): (Phase & { faits: number; statut: EtatPhase })[] {
  let ouverte = false;
  return plan.robot.phases.map(p => {
    const faits = p.criteres.filter(c => s.faits[c.id]).length, reussie = faits === p.criteres.length;
    const statut: EtatPhase = reussie ? 'reussie' : ouverte ? 'a_venir' : p.fin < today ? 'en_retard' : 'en_cours';
    if (!reussie) ouverte = true;
    return { ...p, faits, statut };
  });
}

// ── Steps ──
export interface EtapeSuivie extends Etape { faitLe?: string; retard: number; quand: string }
export function etapes(plan: Plan, s: Suivi, today: string): EtapeSuivie[] {
  return [...plan.etapes, ...s.perso].map(e => {
    const quand = s.reports[e.id] ?? e.date, faitLe = s.faits[e.id];
    return { ...e, quand, faitLe, retard: !faitLe && quand < today ? jours(quand, today) - 1 : 0 };
  }).sort((a, b) => a.quand.localeCompare(b.quand));
}
// ISO week of a day, "2027-W01": the Friday routine is ticked week by week
export function semaine(iso: string): string {
  const d = new Date(`${iso}T12:00Z`); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const an = d.getUTCFullYear();
  return `${an}-W${String(Math.floor((d.getTime() - Date.UTC(an, 0, 1)) / 864e5 / 7) + 1).padStart(2, '0')}`;
}
export function serieVendredis(s: Suivi, total: number, today: string): number {
  let n = 0;
  for (let i = 0, d = today; i < 60; i++, d = plusJours(d, -7)) { const ok = (s.vendredis[semaine(d)]?.length ?? 0) >= total; if (ok) n++; else if (i > 0) break; }
  return n;
}
export function pointsOuverts(v: Veille | null, s: Suivi, today: string): Point[] {
  return (v?.points ?? []).filter(p => !s.faits[p.id] && !(s.reports[p.id] > today)).sort((a, b) => a.urgence - b.urgence || (a.echeance ?? '9').localeCompare(b.echeance ?? '9') || (b.montant ?? 0) - (a.montant ?? 0));
}
