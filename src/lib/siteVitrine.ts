// Link with curagevandaele.fr: the requests of its estimation tool (reserved to the admin account).
// The password goes straight to the login service of the site: it is neither kept nor sent anywhere else.
import { initializeApp } from 'firebase/app';
import { collection, getDocs, getFirestore, limit, orderBy, query } from 'firebase/firestore';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';

// Public identifiers, already visible in the pages of the site
const site = initializeApp({ apiKey: 'AIzaSyCedrdegva_01oxW1zqhMX-qrRdn_Xczjc', authDomain: 'curage-vandaele.firebaseapp.com', projectId: 'curage-vandaele' }, 'site');
const base = getFirestore(site), auth = getAuth(site);

export interface Demande { id: string; date?: Date; donnees: Record<string, unknown> }
export const suivreCompte = (f: (u: User | null) => void) => onAuthStateChanged(auth, f);
export const connecter = (mail: string, mdp: string) => signInWithEmailAndPassword(auth, mail.trim(), mdp);
export const deconnecter = () => signOut(auth);
export async function lireDemandes(): Promise<Demande[]> {
  const s = await getDocs(query(collection(base, 'demandes'), orderBy('created_at', 'desc'), limit(40)));
  return s.docs.map(d => { const x = d.data(); return { id: d.id, date: x.created_at?.toDate?.(), donnees: x }; });
}
