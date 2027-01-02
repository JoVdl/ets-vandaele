import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Chiffrage } from '../lib/chiffrage';
import type { FicheClient } from '../lib/clients';
import { appelerHenrri, majDepuisHenrri, pourHenrri, type DevisHenrri, type EtatHenrri } from '../lib/henrri';
import type { ClientHenrri, FactureHenrri } from '../lib/facturesHenrri';
import { decider, signature, type DevisLu } from '../lib/henrriRetour';
import { toast, toastError } from '../components/ui/kit';

// Read once for all the screens, then every ten minutes at most
interface Memoire { etat: EtatHenrri | null; docs: DevisHenrri[]; lu: number; erreur: string | null }
let mem: Memoire = { etat: null, docs: [], lu: 0, erreur: null }, encours: Promise<void> | null = null; const abonnes = new Set<() => void>();
const poser = (p: Partial<Memoire>) => { mem = { ...mem, ...p }; abonnes.forEach(f => f()); };
const texte = (e: unknown) => (e instanceof Error ? e.message : 'Henrri indisponible');
export function lireHenrri(force = false): Promise<void> {
  if (encours) return encours; if (!force && Date.now() - mem.lu < 600000) return Promise.resolve();
  encours = (async () => { try { const etat = await appelerHenrri<EtatHenrri>({ action: 'etat' }); poser({ etat, lu: Date.now(), erreur: null }); if (etat.relie) poser({ docs: (await appelerHenrri<{ devis: DevisHenrri[] }>({ action: 'liste' })).devis }); } catch (e) { poser({ erreur: texte(e), lu: Date.now() - 540000 }); } finally { encours = null; } })();
  return encours;
}
export const lireDevis = (doc: number) => appelerHenrri<DevisLu>({ action: 'lire', doc });
// Invoices and customers, one hour at a time: each reading counts in the monthly allowance of the Henrri account
const HEURE = 3600000; interface Lu<T> { l: T[]; lu: number; charge: boolean; erreur: string | null }
function magasin<T>(action: 'factures' | 'clients') {
  let m: Lu<T> = { l: [], lu: 0, charge: false, erreur: null }; const suivent = new Set<() => void>(), mettre = (p: Partial<Lu<T>>) => { m = { ...m, ...p }; suivent.forEach(f => f()); };
  const lire = async (force = false) => {
    if (m.charge || (!force && Date.now() - m.lu < HEURE)) return; mettre({ charge: true });
    try { await lireHenrri(); if (mem.etat?.relie) mettre({ l: (await appelerHenrri<Record<string, T[]>>({ action }))[action] ?? [], erreur: null, lu: Date.now() }); mettre({ charge: false }); }
    catch (e) { mettre({ erreur: texte(e), lu: Date.now() - HEURE + 300000, charge: false }); }
  };
  return { lire, vider: () => mettre({ l: [], lu: 0 }), etat: () => m, abonner: (f: () => void) => { suivent.add(f); return () => { suivent.delete(f); }; } };
}
const mFactures = magasin<FactureHenrri>('factures'), mClients = magasin<ClientHenrri>('clients');
const abonnerMem = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, lireMem = () => mem;
// On an explicit tap: a draft invoice in Henrri, made from the quote
export async function creerFacture(doc: number) { const r = await appelerHenrri<{ id: number; numero: string | null }>({ action: 'facturer', doc }); mFactures.lire(true); return r; }
export function useFacturesHenrri(actif: boolean, avecClients = false) {
  const f = useSyncExternalStore(mFactures.abonner, mFactures.etat), c = useSyncExternalStore(mClients.abonner, mClients.etat);
  useEffect(() => { if (actif) mFactures.lire(); if (actif && avecClients) mClients.lire(); }, [actif, avecClients]);
  const { docs, etat, erreur } = useSyncExternalStore(abonnerMem, lireMem);
  return { devis: docs, factures: f.l, clients: c.l, charge: f.charge || (avecClients && c.charge), erreur: f.erreur ?? erreur, relie: etat?.relie, relire: () => { lireHenrri(true); mFactures.lire(true); if (avecClients) mClients.lire(true); } };
}
// Quotes changed in Henrri since the last look, read one after the other, once per change
const vus = new Set<string>(); let releve = false;
async function relever(l: Chiffrage[], docs: DevisHenrri[], update: (id: string, p: Partial<Chiffrage>) => Promise<void>) {
  if (releve) return; releve = true;
  try {
    for (const c of l) {
      const h = docs.find(d => d.id === c.henrri?.id); if (!h || c.statut === 'refuse' || c.henrri!.sig === signature(h)) continue;
      const k = `${c.id}|${signature(h)}`; if (vus.has(k)) continue; vus.add(k);
      const x = decider(c, await lireDevis(h.id)); if (x.patch) await update(c.id, { ...x.patch, ...(x.etat === 'pris' ? { majLe: new Date().toISOString() } : {}) });
      if (x.etat === 'pris') toast(`${c.nom || 'Devis'} : mis à jour depuis Henrri`);
    }
  } catch { /* next look in ten minutes */ } finally { releve = false; }
}
export function useHenrri(chiffrages?: Chiffrage[], update?: (id: string, p: Partial<Chiffrage>) => Promise<void>) {
  const [m, setM] = useState(mem), [envoi, setEnvoi] = useState(false);
  useEffect(() => { const f = () => setM(mem); abonnes.add(f); lireHenrri(); return () => { abonnes.delete(f); }; }, []);
  // What was finalised or accepted in Henrri moves the quote here too
  useEffect(() => { if (!chiffrages || !update || !m.docs.length) return; for (const c of chiffrages) { const p = majDepuisHenrri(c, m.docs.find(d => d.id === c.henrri?.id)); if (p) update(c.id, { ...p, majLe: new Date().toISOString() }).catch(() => undefined); } relever(chiffrages, m.docs, update); }, [m.docs, chiffrages, update]);
  const relier = useCallback(async (id: string, secret: string) => { try { const etat = await appelerHenrri<EtatHenrri>({ action: 'cles', id, secret }); poser({ etat, erreur: null }); toast(etat.env === 'essai' ? 'Relié au compte d\'essai' : 'Henrri est relié'); mFactures.vider(); mClients.vider(); await lireHenrri(true); return true; } catch (e) { toastError(texte(e)); return false; } }, []);
  const oublier = useCallback(async () => { try { await appelerHenrri({ action: 'oublier' }); poser({ etat: { relie: false }, docs: [] }); mFactures.vider(); mClients.vider(); toast('Henrri n\'est plus relié'); } catch (e) { toastError(texte(e)); } }, []);
  const envoyer = useCallback(async (c: Chiffrage, fiche?: FicheClient): Promise<{ id: number; numero: string | null; clientCree: boolean } | null> => {
    setEnvoi(true);
    try { const r = await appelerHenrri<{ id: number; numero: string | null; ttc: number | null; clientCree: boolean }>({ action: 'envoyer', devis: pourHenrri(c, undefined, fiche) }); toast(`Brouillon créé dans Henrri${r.clientCree ? ', avec la fiche du client' : ''}`); lireHenrri(true); return r; }
    catch (e) { toastError(texte(e)); return null; } finally { setEnvoi(false); }
  }, []);
  return { ...m, envoi, relier, oublier, envoyer, actualiser: () => lireHenrri(true) };
}
