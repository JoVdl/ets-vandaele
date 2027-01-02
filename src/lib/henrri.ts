// Henrri, seen from the app: link the account, send a quote as a draft, follow the quotes that exist there.
import { calculer, type Chiffrage, type StatutChiffrage } from './chiffrage';
import type { FicheClient } from './clients';
import { auth } from './connexion';

const URL_HENRRI = import.meta.env.VITE_EMULATOR ? 'http://127.0.0.1:5001/ets-vandaele/europe-west1/henrri' : 'https://europe-west1-ets-vandaele.cloudfunctions.net/henrri';
export interface EtatHenrri { relie: boolean; env?: 'production' | 'essai'; le?: string }
export interface DevisHenrri { id: number; numero: string | null; titre: string | null; clientId?: number | null; client: string | null; date: string | null; ht: number; ttc: number; finalise: boolean; accepte: boolean; modifie?: string | null }
export interface LigneHenrri { texte?: string; description?: string; unite?: string; quantite?: number; pu?: number; tva?: number }
export interface EnvoiHenrri { titre: string; sousTitre?: string; client: { nom: string; particulier?: boolean; email?: string; tel?: string; adresse?: string; cp?: string; ville?: string }; lignes: LigneHenrri[] }

export async function appelerHenrri<T>(corps: Record<string, unknown>): Promise<T> {
  let r: Response;
  try { r = await fetch(URL_HENRRI, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` }, body: JSON.stringify(corps) }); }
  catch { throw new Error('Connexion impossible. Vérifie le réseau.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error ?? 'Henrri indisponible'); return d as T;
}

// "12 rue du Moulin, 62140 Tortefontaine" → street, postcode, town
export function decouperAdresse(a?: string): { adresse?: string; cp?: string; ville?: string } {
  const t = a?.trim(); if (!t) return {}; const m = /^(.*?)[,\s]*\b(\d{5})\s+([^,\d][^,]*)/.exec(t);
  return m ? { adresse: m[1].replace(/[,\s]+$/, '') || undefined, cp: m[2], ville: m[3].trim() } : /\d/.test(t) ? { adresse: t } : { ville: t.split(',')[0].trim() };
}
// The address of the job goes in the subtitle; the customer's own address only comes from the customer card, or from the billing address given on the site.
// What the customer may read: the lines and their price, never the costs, the margin or the private notes
export function pourHenrri(c: Chiffrage, r = calculer(c), fiche?: FicheClient): EnvoiHenrri {
  const l: LigneHenrri[] = [], tva = c.tvaPct;
  c.lignes.filter(x => x.montantHT).forEach(x => l.push({ description: x.libelle || 'Frais', unite: 'forfait', quantite: 1, pu: x.montantHT, tva }));
  if (c.postes) { const g = [...new Set(c.postes.map(p => p.groupe))]; for (const n of g) { if (g.length > 1) l.push({ texte: n }); c.postes.filter(p => p.groupe === n && p.quantite && p.puHT).forEach(p => l.push({ description: p.description ? `${p.libelle}\n${p.description}` : p.libelle, unite: p.unite, quantite: p.quantite, pu: p.puHT, tva })); } }
  else if (r.prestationHT) l.push({ description: c.nom || 'Travaux', unite: 'jour', quantite: r.jours, pu: c.prixJourHT ?? 0, tva });
  l.push({ texte: c.facturation === 'prorata' ? `Facturation au prorata des heures effectives, sur la base de ${c.heuresVendues} h par journée (${r.heures} heures prévues).` : 'Prix forfaitaire et définitif pour les travaux décrits, indépendant du nombre d\'heures.' });
  return { titre: c.nom || 'Devis', sousTitre: c.adresse ? `Chantier : ${c.adresse}` : undefined, client: { nom: c.client?.trim() ?? '', particulier: c.profil === 'particulier', email: c.email ?? fiche?.email, tel: c.tel ?? fiche?.tel, ...decouperAdresse(fiche?.adresse ?? c.facturationA) }, lignes: l };
}
// What Henrri knows that the app does not yet: definitive number, sent, accepted. Never goes backwards.
export function majDepuisHenrri(c: Chiffrage, h: DevisHenrri | undefined): Partial<Chiffrage> | null {
  if (!h || !c.henrri) return null; const p: Partial<Chiffrage> = {}, ordre: StatutChiffrage[] = ['brouillon', 'envoye', 'accepte'], vise: StatutChiffrage = h.accepte ? 'accepte' : h.finalise ? 'envoye' : 'brouillon';
  if (h.finalise && h.numero && c.numero !== h.numero) p.numero = h.numero;
  if (c.statut !== 'refuse' && ordre.indexOf(vise) > ordre.indexOf(c.statut)) { p.statut = vise; if (!c.envoyeLe && h.date) p.envoyeLe = h.date; }
  return Object.keys(p).length ? p : null;
}
