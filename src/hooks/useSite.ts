import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { estMienne, normaliser, reperes } from '../lib/demandesSite';
import type { Demande } from '../lib/siteVitrine';

const site = () => import('../lib/siteVitrine'); // loaded only where it is shown
interface Reglage { moi?: string[]; masquer?: boolean }
// Account of the website on this device, its requests while it is open, and which ones the patron sent himself
export function useSite() {
  const [compte, setCompte] = useState<User | null | undefined>(undefined), [toutes, setToutes] = useState<Demande[] | null>(null), [err, setErr] = useState(''), [reglage, setReglage] = useState<Reglage>({});
  useEffect(() => {
    let fini = false, stop: (() => void) | undefined, stopListe: (() => void) | undefined;
    site().then(m => { if (fini) return; stop = m.suivreCompte(u => {
      stopListe?.(); stopListe = undefined; setCompte(u); setErr(''); if (!u) { setToutes(null); return; }
      stopListe = m.suivreDemandes(setToutes, c => setErr(c === 'permission-denied' ? 'Ce compte n\'a pas le droit de lire les demandes.' : 'Lecture impossible. Vérifie la connexion.'));
    }); }).catch(() => { if (!fini) setErr('Site injoignable. Vérifie la connexion.'); });
    return () => { fini = true; stop?.(); stopListe?.(); };
  }, []);
  // Kept in the app, for every device. Until it is changed, only the address of the site account counts as his
  useEffect(() => onSnapshot(doc(db, 'config', 'site'), s => setReglage((s.data() as Reglage | undefined) ?? {}), () => undefined), []);
  const moi = useMemo(() => reglage.moi ?? [normaliser(compte?.email ?? '')].filter(Boolean), [reglage.moi, compte]), masquer = reglage.masquer ?? true;
  const clients = useMemo(() => toutes?.filter(d => !estMienne(d, moi)) ?? null, [toutes, moi]), garder = (x: Reglage) => setDoc(doc(db, 'config', 'site'), x, { merge: true });
  return {
    compte, err, moi, masquer, toutes, clients, demandes: masquer ? clients : toutes, miennes: (toutes?.length ?? 0) - (clients?.length ?? 0), mienne: (d: Demande) => estMienne(d, moi),
    regler: (m: boolean) => garder({ masquer: m }), changerMoi: (l: string[]) => garder({ moi: [...new Set(l.map(normaliser).filter(Boolean))] }),
    // Every other request with the same mail or phone follows
    marquer: (d: Demande, oui: boolean) => garder({ moi: oui ? [...new Set([...moi, ...reperes(d)])] : moi.filter(r => r !== `id:${d.id.toLowerCase()}` && !reperes(d).includes(r)) }),
  };
}
export type SiteSuivi = ReturnType<typeof useSite>;
