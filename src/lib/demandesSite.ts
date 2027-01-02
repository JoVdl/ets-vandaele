// What a customer wrote on the site, ready to read
import { depuisSimulateur, PROFILS, TRAVAUX } from './devisAuto';
import type { Demande } from './siteVitrine';

export const STATUTS = { nouveau: 'Nouvelle', a_traiter: 'À traiter', contacte: 'Contacté', devis_envoye: 'Devis envoyé', chantier_gagne: 'Chantier gagné', sans_suite: 'Sans suite' } as const;
export type Statut = keyof typeof STATUTS;
export const statutDe = (d: Demande): Statut => { const s = String(d.donnees.statut ?? ''); return s in STATUTS ? (s as Statut) : 'nouveau'; };
export const archivee = (d: Demande) => d.donnees.archived === true;
export const aFaire = (d: Demande) => !archivee(d) && ['nouveau', 'a_traiter'].includes(statutDe(d));
const mot = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const DELAIS: Record<string, string> = { urgent: 'Urgent', '3mois': 'Dans 3 mois', '6mois': 'Dans 6 mois', '1an': 'Dans l\'année', indefini: 'Délai non défini' };
// The answer given at the end of the estimation joins its request, unless the patron already noted it
export const avecReponses = (l: Demande[], m: Map<string, boolean>): Demande[] => l.map(d => (d.donnees.type === 'estimation' && typeof d.donnees.recontact !== 'boolean' && m.has(d.id) ? { ...d, donnees: { ...d.donnees, recontact: m.get(d.id) } } : d));
export function lireDemande(d: Demande) {
  const x = d.donnees, v = depuisSimulateur(x), estimation = x.type === 'estimation';
  const personne = [mot(x.prenom), mot(x.nom)].filter(Boolean).join(' '), org = mot(x.organisation), surface = v.surfaceM2 ? `${v.surfaceM2.toLocaleString('fr-FR')} m²` : '';
  const travaux = v.travaux.map(t => TRAVAUX[t]), lieu = mot(x.adresse), tel = mot(x.telephone), mail = mot(x.email), lat = v.lat, lng = v.lng;
  const faits: [string, string][] = ([['Organisation', org], ['Type de client', estimation ? PROFILS[v.profil] : ''], ['Travaux', travaux.join(', ')], ['Lieu', lieu], ['Surface', surface], ['Épaisseur de vase', v.epaisseurCm ? `${v.epaisseurCm} cm` : ''], ['Longueur de berge', v.lineaireM ? `${v.lineaireM} m` : ''], ['Délai souhaité', DELAIS[mot(x.delai)] ?? mot(x.delai)], ['Prix vu par le client', mot(x.estimation_text)], ['Veut être recontacté', !estimation ? '' : x.recontact === true ? 'Oui' : x.recontact === false ? 'Non, juste une estimation' : 'Réponse inconnue']] as [string, string][]).filter(([, t]) => t);
  return { nom: personne || org || 'Sans nom', origine: estimation ? 'Outil d\'estimation' : x.source === 'diagnostic' ? 'Demande de diagnostic' : 'Formulaire de contact', message: mot(x.message) || mot(x.infos_sup), tel, mail, faits, resume: mot(x.message) || [travaux.join(', '), surface, lieu].filter(Boolean).join(', '),
    surface, travaux, lieu, lat, lng, vase: v.epaisseurCm, berge: v.lineaireM, profil: estimation ? PROFILS[v.profil] : '', delai: mot(x.delai), recontact: (!estimation ? undefined : x.recontact === true ? 'oui' : x.recontact === false ? 'non' : 'inconnu') as 'oui' | 'non' | 'inconnu' | undefined,
    carte: lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : lieu ? `https://www.google.com/maps?q=${encodeURIComponent(lieu)}` : '', chiffrable: v.travaux.length > 0 };
}

// ── Requests the patron sent himself, to try the tool or to measure a pond ──
// A reference is a mail, the last nine digits of a phone, or the request itself when it has neither
const chiffres = (t: string) => t.replace(/\D/g, '').slice(-9);
export const normaliser = (t: string) => { const x = t.trim().toLowerCase(); return x.includes('@') || /^(id|nom):/.test(x) ? x : chiffres(x).length === 9 ? chiffres(x) : ''; };
export const reperes = (d: Demande): string[] => { const l = [mot(d.donnees.email), mot(d.donnees.telephone)].map(normaliser).filter(Boolean); return l.length ? l : [`id:${d.id.toLowerCase()}`]; };
// First and last name, whatever the order, the case or the accents
const clair = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function repereNom(t: string): string { const m = clair(t).match(/[a-z]{2,}/g) ?? []; return m.length >= 2 && m.join('').length >= 7 && !/[@\d]/.test(t) ? `nom:${[...m].sort().join(' ')}` : ''; }
export const nomDe = (d: Demande) => repereNom([mot(d.donnees.prenom), mot(d.donnees.nom)].filter(Boolean).join(' '));
// mail: address of the site account. A request whose full name is written in it is his too. pas: what he said is not his
export function estMienne(d: Demande, moi: string[], mail = '', pas: string[] = []): boolean {
  const id = `id:${d.id.toLowerCase()}`, nom = nomDe(d), local = clair(mail.split('@')[0]); if (pas.includes(id)) return false;
  return moi.includes(id) || reperes(d).some(r => moi.includes(r)) || (!!nom && !pas.includes(nom) && (moi.includes(nom) || nom.slice(4).split(' ').every(m => m.length > 2 && local.includes(m))));
}

// ── Advertising sent through the form ──
const VENTE = [/\bseo\b|referencement|backlink|\brank/, /avis (google|negatif|defavorable|facebook|trustpilot)|trustpilot|\bgmb\b|google (maps|ads|my business)/, /creation de (sites?|comptes?)|site(s)? (web|internet)|\bwebsite|web ?design/, /\btraffic\b|trafic|generation d.appels|\bleads?\b|prospects qualifies/, /crypto|bitcoin|casino|\bforex\b/, /marketing|publicite en ligne|reseaux sociaux/];
export function estPub(d: Demande): boolean {
  if (d.donnees.type === 'estimation') return false; const t = clair([d.donnees.message, d.donnees.infos_sup].map(mot).join(' '));
  if (/\betang|curage|\bcurer|\bfosse|riviere|\bberge|\bvase\b|\bmare\b|faucard|roseau|envas|plan d.eau|broyage/.test(t)) return false;
  const n = VENTE.filter(r => r.test(t)).length, contact = /https?:|www\.|whatsapp|wa\.me|telegram/.test(t) || /(^|\s)(\+|00)(?!33|32|352|41)\d{2,}/.test(`${t} ${mot(d.donnees.telephone)}`); return n >= 3 || (n >= 1 && contact);
}

// ── One card per customer: the latest request, with the earlier ones behind it ──
export function parClient(l: Demande[]): { d: Demande; autres: Demande[] }[] {
  const g = new Map<string, { d: Demande; autres: Demande[] }>(), cle = new Map<string, string>();
  for (const d of l) { const r = reperes(d), k = r.map(x => cle.get(x)).find(Boolean) ?? r[0]; r.forEach(x => cle.set(x, k)); const e = g.get(k); if (e) e.autres.push(d); else g.set(k, { d, autres: [] }); }
  return [...g.values()];
}
export const contient = (d: Demande, q: string) => { const l = lireDemande(d), t = clair([l.nom, l.tel, l.mail, l.message, ...l.faits.map(f => f[1])].join(' ')); return clair(q).split(/\s+/).every(m => t.includes(m)); };
// Straight line from the yard, in km
export const distanceKm = (lat: number, lng: number) => { const r = Math.PI / 180, a = Math.sin((lat - 50.327) * r / 2) ** 2 + Math.cos(50.327 * r) * Math.cos(lat * r) * Math.sin((lng - 1.921) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(a))); };
