import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { avecReponses, estMienne, estPub, nomDe, normaliser, repereNom, reperes } from '../lib/demandesSite';
import type { Demande } from '../lib/siteVitrine';

const site = () => import('../lib/siteVitrine'); // loaded only where it is shown
interface Reglage { moi?: string[]; masquer?: boolean; pasMoi?: string[]; pub?: string[]; pasPub?: string[] }
// Account of the website on this device, its requests while it is open, and which ones the patron sent himself
export function useSite() {
  const [compte, setCompte] = useState<User | null | undefined>(undefined), [lues, setToutes] = useState<Demande[] | null>(null), [reponses, setReponses] = useState<Map<string, boolean>>(new Map()), [err, setErr] = useState(''), [reglage, setReglage] = useState<Reglage>({});
  useEffect(() => {
    let fini = false, stop: (() => void) | undefined, stopListe: (() => void) | undefined, stopReponses: (() => void) | undefined;
    site().then(m => { if (fini) return; stop = m.suivreCompte(u => {
      stopListe?.(); stopReponses?.(); stopListe = stopReponses = undefined; setCompte(u); setErr(''); if (!u) { setToutes(null); return; }
      stopReponses = m.suivreReponses(setReponses);
      stopListe = m.suivreDemandes(setToutes, c => setErr(c === 'permission-denied' ? 'Ce compte n\'a pas le droit de lire les demandes.' : 'Lecture impossible. Vérifie la connexion.'));
    }); }).catch(() => { if (!fini) setErr('Site injoignable. Vérifie la connexion.'); });
    return () => { fini = true; stop?.(); stopListe?.(); stopReponses?.(); };
  }, []);
  const toutes = useMemo(() => lues && avecReponses(lues, reponses), [lues, reponses]);
  // Kept in the app, for every device. Until it is changed, only the address of the site account counts as his
  useEffect(() => onSnapshot(doc(db, 'config', 'site'), s => setReglage((s.data() as Reglage | undefined) ?? {}), () => undefined), []);
  const moi = useMemo(() => reglage.moi ?? [normaliser(compte?.email ?? '')].filter(Boolean), [reglage.moi, compte]), masquer = reglage.masquer ?? true;
  const mail = compte?.email ?? '', { pasMoi, pub, pasPub } = reglage;
  // Advertising is set apart; what is left is sorted between him and the customers
  const { vraies, pubs, clients, moiAussi } = useMemo(() => {
    if (!toutes) return { vraies: null, pubs: [], clients: null, moiAussi: null };
    const p = (d: Demande) => !!pub?.includes(d.id) || (!pasPub?.includes(d.id) && estPub(d)), vraies = toutes.filter(d => !p(d)), clients = vraies.filter(d => !estMienne(d, moi, mail, pasMoi)), n = new Map<string, number>();
    clients.forEach(d => { const k = nomDe(d); if (k && !pasMoi?.includes(k)) n.set(k, (n.get(k) ?? 0) + 1); }); const [k, fois] = [...n].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    return { vraies, pubs: toutes.filter(p), clients, moiAussi: fois >= 3 ? { cle: k, fois, nom: [clients.find(d => nomDe(d) === k)!].map(d => [d.donnees.prenom, d.donnees.nom].filter(Boolean).join(' '))[0] } : null };
  }, [toutes, moi, mail, pasMoi, pub, pasPub]), garder = (x: Reglage) => setDoc(doc(db, 'config', 'site'), x, { merge: true });
  return {
    compte, err, moi, masquer, toutes, clients, pubs, moiAussi, demandes: masquer ? clients : vraies, miennes: (vraies?.length ?? 0) - (clients?.length ?? 0), mienne: (d: Demande) => estMienne(d, moi, mail, pasMoi),
    regler: (m: boolean) => garder({ masquer: m }), changerMoi: (l: string[]) => garder({ moi: [...new Set(l.map(x => normaliser(x) || repereNom(x)).filter(Boolean))] }),
    nomEstMoi: (cle: string, oui: boolean) => garder(oui ? { moi: [...new Set([...moi, cle])] } : { pasMoi: [...new Set([...(pasMoi ?? []), cle])] }),
    marquerPub: (d: Demande, oui: boolean) => garder({ pub: oui ? [...new Set([...(pub ?? []), d.id])] : (pub ?? []).filter(x => x !== d.id), pasPub: oui ? (pasPub ?? []).filter(x => x !== d.id) : [...new Set([...(pasPub ?? []), d.id])] }),
    // Every other request with the same mail, phone or full name follows
    marquer: (d: Demande, oui: boolean) => { const id = `id:${d.id.toLowerCase()}`, r = [id, nomDe(d), ...reperes(d)].filter(Boolean); return garder(oui ? { moi: [...new Set([...moi, ...r.filter(x => x !== id || r.length === 1 || reperes(d).includes(id))])], pasMoi: (pasMoi ?? []).filter(x => !r.includes(x)) } : { moi: moi.filter(x => !r.includes(x)), pasMoi: [...new Set([...(pasMoi ?? []), id, ...(nomDe(d) ? [nomDe(d)] : [])])] }); },
  };
}
export type SiteSuivi = ReturnType<typeof useSite>;
