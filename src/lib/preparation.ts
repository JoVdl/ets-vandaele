// Is a job ready to start? What the app can check by itself, then what only a person can tick.
import type { Chantier } from '../types';
import type { FamilleMateriel, Materiel } from '../types/materiel';
import type { FicheClient } from './clients';
import { cleClient, nomClient } from './clients';
import { DEPOT_LAT, DEPOT_LON } from './constants';
import { etatEffectif } from './materielStats';

export interface Controle { id: string; label: string; ok: boolean; detail?: string; href?: string; manuel?: boolean }

// Machine families a job relies on
export function familles(c: Chantier): FamilleMateriel[] {
  const f = new Set<FamilleMateriel>();
  if (c.drague || c.type === 'curage_aspiration') f.add('drague');
  if (c.pelles?.length || c.type === 'curage_mecanique' || c.type === 'terrassement') f.add('pelle');
  if (c.rouleaux) f.add('compactage');
  return [...f];
}
const NOMS: Record<FamilleMateriel, string> = { pelle: 'Pelle', transport: 'Transport', compactage: 'Rouleau', drague: 'Drague', autre: 'Engin' };

// Straight line × 1.3, close enough to say "far from the depot"
export function kmDepot(c: Pick<Chantier, 'latitude' | 'longitude'>): number | null {
  if (c.latitude == null || c.longitude == null) return null;
  const r = Math.PI / 180, a = Math.sin(((c.latitude - DEPOT_LAT) * r) / 2) ** 2 + Math.cos(DEPOT_LAT * r) * Math.cos(c.latitude * r) * Math.sin(((c.longitude - DEPOT_LON) * r) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 1.3);
}

export function controles(c: Chantier, materiel: Materiel[], fiches: FicheClient[], coches: Record<string, string> = {}): Controle[] {
  const out: Controle[] = [], nom = nomClient(c), fiche = nom ? fiches.find(f => cleClient(f.nom) === cleClient(nom)) : undefined, km = kmDepot(c);
  for (const f of familles(c)) {
    const ms = materiel.filter(m => m.famille === f), prets = ms.filter(m => etatEffectif(m) === 'operationnel');
    if (ms.length) out.push({ id: `engin-${f}`, label: `${NOMS[f]} en état`, ok: prets.length > 0, href: '#materiel', detail: prets.length ? prets.slice(0, 2).map(m => m.nom).join(', ') : `À réparer : ${ms.slice(0, 2).map(m => m.nom).join(', ')}` });
  }
  out.push({ id: 'lieu', label: 'Lieu sur la carte', ok: c.latitude != null, detail: km != null ? `environ ${km} km du dépôt` : 'adresse à ajouter', href: `#planning/${c.id}` });
  out.push({ id: 'contact', label: 'Client joignable', ok: !!(fiche?.tel || fiche?.email), detail: fiche?.tel || fiche?.email || (nom ? 'téléphone ou mail à ajouter' : 'client à renseigner'), href: '#clients' });
  out.push({ id: 'prix', label: 'Prix et devis signé', ok: c.chiffreAffaire > 0 && c.devisSigne, detail: c.chiffreAffaire > 0 ? (c.devisSigne ? undefined : 'devis pas noté signé') : 'prix à renseigner', href: `#planning/${c.id}` });
  const main = [['prevenu', 'Client prévenu de la date'], ['transport', 'Transport organisé'], ['acces', 'Accès vérifié'], ['carburant', 'Gasoil et pièces prêts'], ...(km != null && km > 120 ? [['logement', 'Logement réservé']] : [])];
  for (const [id, label] of main) out.push({ id, label, ok: !!coches[id], manuel: true });
  return out;
}
export const pret = (cs: Controle[]) => Math.round((cs.filter(c => c.ok).length / Math.max(1, cs.length)) * 100);
