// Clients come from the names typed on the chantiers; a client record only adds contact details.
import type { Chantier } from '../types';
import type { LigneFacture } from './factures';
import { caDe } from './factures';

export interface FicheClient {
  id: string; nom: string; contact?: string; email?: string; tel?: string; adresse?: string; siret?: string;
  secteur?: 'public' | 'prive'; delaiJours?: number; notes?: string; prospect?: boolean;
}
export interface Client { cle: string; nom: string; fiche?: FicheClient; chantiers: Chantier[]; caSigne: number; caPotentiel: number; du: number; retard: number; dernier?: string; prochain?: string }

export const cleClient = (nom: string) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Jobs named "CEN - …" without a client belong to that client
export function nomClient(c: Chantier): string | undefined {
  if (c.client?.trim()) return c.client.trim();
  if (/^CEN\b/i.test(c.nom)) return 'CEN';
  return undefined;
}

export function regrouper(chantiers: Chantier[], fiches: FicheClient[], lignes: LigneFacture[], today: string): Client[] {
  const m = new Map<string, Client>();
  const get = (nom: string) => {
    const cle = cleClient(nom);
    let x = m.get(cle);
    if (!x) { x = { cle, nom, chantiers: [], caSigne: 0, caPotentiel: 0, du: 0, retard: 0 }; m.set(cle, x); }
    return x;
  };
  for (const f of fiches) { const x = get(f.nom); x.fiche = f; x.nom = f.nom; }
  for (const c of chantiers) {
    const nom = nomClient(c);
    if (!nom) continue;
    const x = get(nom);
    x.chantiers.push(c);
    if (c.status === 'confirme') x.caSigne += caDe(c);
    if (c.status === 'potentiel') x.caPotentiel += caDe(c);
    if (c.status === 'confirme' && c.dateFin < today && (!x.dernier || c.dateFin > x.dernier)) x.dernier = c.dateFin;
    if ((c.status === 'confirme' || c.status === 'potentiel') && c.dateDebut >= today && (!x.prochain || c.dateDebut < x.prochain)) x.prochain = c.dateDebut;
  }
  for (const l of lignes) {
    const nom = nomClient(l.chantier);
    const x = nom && m.get(cleClient(nom));
    if (x) { x.du += l.reste; if (l.statut === 'retard') x.retard += l.reste; }
  }
  for (const x of m.values()) x.chantiers.sort((a, b) => b.dateDebut.localeCompare(a.dateDebut));
  return [...m.values()].sort((a, b) => b.caSigne + b.caPotentiel - a.caSigne - a.caPotentiel || a.nom.localeCompare(b.nom));
}
