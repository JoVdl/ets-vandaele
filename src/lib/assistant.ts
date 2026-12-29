// Reads a note and works out what has to be prepared. Rules only: nothing leaves the app, nothing is sent.
import type { Chantier, ChantierType } from '../types';
import type { Materiel } from '../types/materiel';
import type { Methode } from './chiffrage';
import { cleClient, nomClient, type Client } from './clients';
import { plusJours } from './factures';

export type Intention = 'facture' | 'paiement' | 'devis' | 'rappel' | 'reparation' | 'achat' | 'post' | 'conge' | 'suivi';
export interface Quantites { surfaceM2?: number; epaisseurM?: number; lineaireM?: number; jours?: number; montant?: number }
export interface Analyse {
  intentions: Intention[];
  chantier?: Chantier; client?: Client; engin?: Materiel;
  qui?: string;             // name as written, when it matches nothing known
  date?: string;            // yyyy-MM-dd
  quantites: Quantites;
  type?: ChantierType; methode?: Methode;
}

// Order matters: "commander" must not be read as "commande client", "relance devis" is a call-back
const REGLES: [Intention, RegExp][] = [
  ['paiement', /\b(relancer?|impaye|reglement|virement|pas paye|non paye|toujours pas paye)\b.*\b(facture|paiement|impaye|reglement|paye)|\bimpaye|\bpas paye/],
  ['facture', /\bfactur(e|er|es|ation)\b|\bacompte\b|\bsolde\b/],
  ['devis', /\bdevis\b|\bchiffr(er|age)\b|\bestimation\b|\bprix pour\b/],
  ['achat', /\b(commander|acheter|racheter|trouver un|trouver une|commande (de|du|des|piece))\b/],
  ['reparation', /\b(repar\w*|panne|casse\w*|fuite|vidange\w*|graiss\w*|changer (le|la|les|un|une)|pneu\w*|entretien|reviser|revision|souder)\b/],
  ['post', /\b(post|poster|publier|publication|facebook|instagram|tiktok|linkedin|video)\b/],
  ['conge', /\b(conge|conges|repos|absent|absence|maladie|arret maladie)\b/],
  ['suivi', /\b(emprise|gps|carte|visuel|plan 2d|3d|rapport|volume|cubature|profondeur)\b/],
  ['rappel', /\b(appel\w*|rappel\w*|telephon\w*|contacter|recontacter|relanc\w*|voir avec|message|mail\w*|ecrire|repondre|rdv|rendez vous|rencontrer|visite|demander|envoyer)\b/],
];
const VIDES = new Set('le la les l de du des d un une a au aux en et ou pour par sur avec chez faire refaire prevoir penser facture facturer factures devis chiffrer appeler rappeler relancer envoyer mail message laisse laissee commander acheter reparer panne lac etang curage broyage faucardage chantier mairie commune demain lundi mardi mercredi jeudi vendredi samedi dimanche semaine prochaine moteur pneu fuite vidange cen'.split(' '));
const mots = (t: string) => cleClient(t).split(' ').filter(m => m.length > 1 && !VIDES.has(m));

// Best match on the distinctive words of the name; every word found counts, one typing slip is allowed
function proche(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
function meilleur<T>(texte: string, liste: T[], nom: (x: T) => string, prio: (x: T) => string = () => ''): T | undefined {
  const t = mots(texte);
  let best: T | undefined, score = 0;
  for (const x of liste) {
    const m = [...new Set(mots(nom(x)))], n = m.filter(w => t.some(y => proche(w, y))).length;
    if (!n) continue;
    const s = n + n / m.length;
    if (s > score || (s === score && best && prio(x) > prio(best))) { best = x; score = s; }
  }
  return best;
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
export function dateDans(texte: string, today: string): string | undefined {
  const t = cleClient(texte.replace(/(\d)\/(\d)/g, '$1 slash $2')), jour = new Date(`${today}T12:00:00Z`).getUTCDay();
  const iso = (d: number, m: number, a?: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
    const y = a ? (a < 100 ? 2000 + a : a) : Number(today.slice(0, 4)), f = (yy: number) => `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return a || f(y) >= today ? f(y) : f(y + 1);
  };
  if (/\bapres demain\b/.test(t)) return plusJours(today, 2);
  if (/\bdemain\b/.test(t)) return plusJours(today, 1);
  if (/\baujourd hui\b|\bce soir\b/.test(t)) return today;
  let m = t.match(/\bdans (\d+) (jour|semaine|mois)/);
  if (m) return plusJours(today, Number(m[1]) * (m[2] === 'jour' ? 1 : m[2] === 'semaine' ? 7 : 30));
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:er)? (${MOIS.join('|')})(?: (20\\d\\d))?\\b`));
  if (m) return iso(Number(m[1]), MOIS.indexOf(m[2]) + 1, m[3] ? Number(m[3]) : undefined);
  m = t.match(/\b(\d{1,2}) slash (\d{1,2})(?: slash (\d{2,4}))?\b/);
  if (m) return iso(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined);
  const k = JOURS.findIndex(j => new RegExp(`\\b${j}\\b`).test(t));
  if (k >= 0) return plusJours(today, ((k - jour + 7) % 7) || 7);
  if (/\bsemaine prochaine\b/.test(t)) return plusJours(today, ((1 - jour + 7) % 7) || 7);
  return undefined;
}

const nb = (s: string) => Number(s.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
export function quantitesDans(texte: string): Quantites {
  const t = texte.toLowerCase(), N = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+(?:[.,]\\d+)?)\\s*';
  const f = (r: string) => { const m = t.match(new RegExp(N + r)); return m ? nb(m[1]) : undefined; };
  const ha = f('(?:ha|hectares?)\\b'), cm = f('cm\\b');
  const surfaceM2 = f('(?:m2|m²)') ?? (ha != null ? ha * 10000 : undefined);
  const metres = [...t.matchAll(new RegExp(`${N}(?:m|mètres?|metres?|ml)(?![\\wé²³])`, 'g'))].map(m => nb(m[1]));
  const petit = metres.find(x => x <= 5), grand = metres.find(x => x > 5);
  return { surfaceM2, epaisseurM: cm != null ? cm / 100 : petit, lineaireM: surfaceM2 ? undefined : grand, jours: f('(?:jours?|journées?|journees?|j)\\b'), montant: f('(?:€|euros?)') };
}

const TYPES: [RegExp, ChantierType, Methode][] = [
  [/\b(drague|aspiration|curage|curer|vase|etang|lac)\b/, 'curage_aspiration', 'volume'], [/\b(fosse|pelle|mecanique)\b/, 'curage_mecanique', 'volume'], [/\bfaucard/, 'faucardage', 'surface'],
  [/\b(broyage|broyer)\b/, 'broyage_chenillette_sans', 'surface'], [/\b(berge|berges|enrochement|tressage)\b/, 'defenses_berges', 'lineaire'], [/\b(terrassement|terrasser)\b/, 'terrassement', 'volume'], [/\b(deboisement|deboiser|abattage)\b/, 'deboisement', 'surface'], [/\b(location|louer)\b/, 'location', 'temps'],
];

export function analyser(texte: string, ctx: { chantiers: Chantier[]; clients: Client[]; materiel: Materiel[]; today: string }): Analyse {
  const t = cleClient(texte);
  let intentions = REGLES.filter(([, r]) => r.test(t)).map(([i]) => i);
  const a = (i: Intention) => intentions.includes(i), sans = (i: Intention) => { intentions = intentions.filter(x => x !== i); };
  if (a('paiement')) { sans('facture'); sans('rappel'); }
  // "relancer le devis", "envoyer la facture": the verb is part of the job, except a real phone call
  if (a('devis') && /\brelanc|\breponse/.test(t)) sans('devis');
  else if ((a('devis') || a('facture') || a('achat') || a('post')) && !/\b(appel|rappel|telephon)/.test(t)) sans('rappel');
  if (a('achat')) sans('reparation');
  const actifs = ctx.chantiers.filter(c => c.status !== 'annule' && c.status !== 'refuse');
  const engin = meilleur(texte, ctx.materiel, m => m.nom);
  const chantier = meilleur(texte, actifs, c => `${c.nom} ${c.lieu ?? ''}`, c => c.dateDebut);
  const nomme = meilleur(texte, ctx.clients, c => c.nom) ?? (/\bcen\b/.test(t) ? ctx.clients.find(c => c.cle === 'cen') : undefined);
  const nc = chantier && nomClient(chantier);
  const type = TYPES.find(([r]) => r.test(t));
  const qui = texte.match(/(?:appeler|rappeler|relancer|contacter|recontacter|devis (?:pour|à|a)|facture (?:de|pour|à)|voir avec|répondre à|mail à|chez)\s+(?:(?:le|la|les|l'|l’|au|aux|monsieur|madame|m\.|mme)\s*)?([^\n,;.:(+]{2,50})/i)?.[1]
    ?.replace(/\s+(?:demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|pour|dans|le \d).*$/i, '').trim();
  return {
    intentions, chantier, client: nomme ?? (nc ? ctx.clients.find(c => c.cle === cleClient(nc)) : undefined),
    engin: a('achat') || a('reparation') || !chantier ? engin : undefined,
    qui, date: dateDans(texte, ctx.today), quantites: quantitesDans(texte), type: type?.[1], methode: type?.[2],
  };
}
