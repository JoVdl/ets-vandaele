import { useCallback, useEffect, useState } from 'react';
import type { Chiffrage } from '../lib/chiffrage';
import type { FicheClient } from '../lib/clients';
import { appelerHenrri, majDepuisHenrri, pourHenrri, type DevisHenrri, type EtatHenrri } from '../lib/henrri';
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
export function useHenrri(chiffrages?: Chiffrage[], update?: (id: string, p: Partial<Chiffrage>) => Promise<void>) {
  const [m, setM] = useState(mem), [envoi, setEnvoi] = useState(false);
  useEffect(() => { const f = () => setM(mem); abonnes.add(f); lireHenrri(); return () => { abonnes.delete(f); }; }, []);
  // What was finalised or accepted in Henrri moves the quote here too
  useEffect(() => { if (!chiffrages || !update || !m.docs.length) return; for (const c of chiffrages) { const p = majDepuisHenrri(c, m.docs.find(d => d.id === c.henrri?.id)); if (p) update(c.id, { ...p, majLe: new Date().toISOString() }).catch(() => undefined); } }, [m.docs, chiffrages, update]);
  const relier = useCallback(async (id: string, secret: string) => { try { const etat = await appelerHenrri<EtatHenrri>({ action: 'cles', id, secret }); poser({ etat, erreur: null }); toast(etat.env === 'essai' ? 'Relié au compte d\'essai' : 'Henrri est relié'); await lireHenrri(true); return true; } catch (e) { toastError(texte(e)); return false; } }, []);
  const oublier = useCallback(async () => { try { await appelerHenrri({ action: 'oublier' }); poser({ etat: { relie: false }, docs: [] }); toast('Henrri n\'est plus relié'); } catch (e) { toastError(texte(e)); } }, []);
  const envoyer = useCallback(async (c: Chiffrage, fiche?: FicheClient): Promise<{ id: number; numero: string | null; clientCree: boolean } | null> => {
    setEnvoi(true);
    try { const r = await appelerHenrri<{ id: number; numero: string | null; ttc: number | null; clientCree: boolean }>({ action: 'envoyer', devis: pourHenrri(c, undefined, fiche) }); toast(`Brouillon créé dans Henrri${r.clientCree ? ', avec la fiche du client' : ''}`); lireHenrri(true); return r; }
    catch (e) { toastError(texte(e)); return null; } finally { setEnvoi(false); }
  }, []);
  return { ...m, envoi, relier, oublier, envoyer, actualiser: () => lireHenrri(true) };
}
