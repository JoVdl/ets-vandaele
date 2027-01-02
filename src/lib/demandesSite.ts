// What a customer wrote on the site, ready to read
import { depuisSimulateur, PROFILS, TRAVAUX } from './devisAuto';
import type { Demande } from './siteVitrine';

export const STATUTS = { nouveau: 'Nouvelle', a_traiter: 'À traiter', contacte: 'Contacté', devis_envoye: 'Devis envoyé', chantier_gagne: 'Chantier gagné', sans_suite: 'Sans suite' } as const;
export type Statut = keyof typeof STATUTS;
export const statutDe = (d: Demande): Statut => { const s = String(d.donnees.statut ?? ''); return s in STATUTS ? (s as Statut) : 'nouveau'; };
export const archivee = (d: Demande) => d.donnees.archived === true;
export const aFaire = (d: Demande) => !archivee(d) && ['nouveau', 'a_traiter'].includes(statutDe(d));
const mot = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export function lireDemande(d: Demande) {
  const x = d.donnees, v = depuisSimulateur(x), estimation = x.type === 'estimation';
  const personne = [mot(x.prenom), mot(x.nom)].filter(Boolean).join(' '), org = mot(x.organisation), surface = v.surfaceM2 ? `${v.surfaceM2.toLocaleString('fr-FR')} m²` : '';
  const travaux = v.travaux.map(t => TRAVAUX[t]), lieu = mot(x.adresse), tel = mot(x.telephone), mail = mot(x.email), lat = v.lat, lng = v.lng;
  const faits: [string, string][] = ([['Organisation', org], ['Type de client', estimation ? PROFILS[v.profil] : ''], ['Travaux', travaux.join(', ')], ['Lieu', lieu], ['Surface', surface], ['Épaisseur de vase', v.epaisseurCm ? `${v.epaisseurCm} cm` : ''], ['Longueur de berge', v.lineaireM ? `${v.lineaireM} m` : ''], ['Délai souhaité', mot(x.delai)], ['Prix vu par le client', mot(x.estimation_text)], ['Veut être rappelé', x.recontact === true ? 'Oui' : x.recontact === false ? 'Non' : '']] as [string, string][]).filter(([, t]) => t);
  return { nom: personne || org || 'Sans nom', origine: estimation ? 'Outil d\'estimation' : x.source === 'diagnostic' ? 'Demande de diagnostic' : 'Formulaire de contact', message: mot(x.message) || mot(x.infos_sup), tel, mail, faits, resume: mot(x.message) || [travaux.join(', '), surface, lieu].filter(Boolean).join(', '),
    carte: lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : lieu ? `https://www.google.com/maps?q=${encodeURIComponent(lieu)}` : '', chiffrable: v.travaux.length > 0 };
}

// ── Requests the patron sent himself, to try the tool or to measure a pond ──
// A reference is a mail, the last nine digits of a phone, or the request itself when it has neither
const chiffres = (t: string) => t.replace(/\D/g, '').slice(-9);
export const normaliser = (t: string) => { const x = t.trim().toLowerCase(); return x.includes('@') || x.startsWith('id:') ? x : chiffres(x).length === 9 ? chiffres(x) : ''; };
export const reperes = (d: Demande): string[] => { const l = [mot(d.donnees.email), mot(d.donnees.telephone)].map(normaliser).filter(Boolean); return l.length ? l : [`id:${d.id.toLowerCase()}`]; };
export const estMienne = (d: Demande, moi: string[]) => moi.includes(`id:${d.id.toLowerCase()}`) || reperes(d).some(r => moi.includes(r));
