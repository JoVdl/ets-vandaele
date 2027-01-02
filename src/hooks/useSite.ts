import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Demande } from '../lib/siteVitrine';

const site = () => import('../lib/siteVitrine'); // loaded only where it is shown
// Account of the website on this device, and its requests while it is open
export function useSite() {
  const [compte, setCompte] = useState<User | null | undefined>(undefined), [demandes, setDemandes] = useState<Demande[] | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    let fini = false, stop: (() => void) | undefined, stopListe: (() => void) | undefined;
    site().then(m => { if (fini) return; stop = m.suivreCompte(u => {
      stopListe?.(); stopListe = undefined; setCompte(u); setErr(''); if (!u) { setDemandes(null); return; }
      stopListe = m.suivreDemandes(setDemandes, c => setErr(c === 'permission-denied' ? 'Ce compte n\'a pas le droit de lire les demandes.' : 'Lecture impossible. Vérifie la connexion.'));
    }); }).catch(() => { if (!fini) setErr('Site injoignable. Vérifie la connexion.'); });
    return () => { fini = true; stop?.(); stopListe?.(); };
  }, []);
  return { compte, demandes, err };
}
