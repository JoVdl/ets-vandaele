// Link with curagevandaele.fr: the requests of its forms and its audience (reserved to the admin account).
// The password goes straight to the login service of the site: it is neither kept nor sent anywhere else.
import { initializeApp } from 'firebase/app';
import { collection, deleteDoc, doc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';

import type { SessionOutil, Visite } from './statsSite';

// Public identifiers, already visible in the pages of the site
const site = initializeApp({ apiKey: 'AIzaSyCedrdegva_01oxW1zqhMX-qrRdn_Xczjc', authDomain: 'curage-vandaele.firebaseapp.com', projectId: 'curage-vandaele' }, 'site');
const base = getFirestore(site), auth = getAuth(site);

export interface Demande { id: string; date?: Date; donnees: Record<string, unknown> }
export const suivreCompte = (f: (u: User | null) => void) => onAuthStateChanged(auth, f);
export const connecter = (mail: string, mdp: string) => signInWithEmailAndPassword(auth, mail.trim(), mdp);
export const deconnecter = () => signOut(auth);
// New requests appear on their own
export const suivreDemandes = (f: (l: Demande[]) => void, erreur: (code: string) => void) => onSnapshot(query(collection(base, 'demandes'), orderBy('created_at', 'desc'), limit(300)),
  s => f(s.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, date: x.created_at?.toDate?.(), donnees: x }; })), e => erreur(e.code));
// "Do you wish to be contacted?": visitors cannot change a request once sent, so the answer is kept with their session
export const suivreReponses = (f: (m: Map<string, boolean>) => void) => onSnapshot(query(collection(base, 'abandons'), where('recontact', 'in', [true, false]), limit(2000)),
  s => f(new Map(s.docs.map(d => [String(d.data().demande_id), d.data().recontact === true]))), () => undefined);
export const supprimerDemande = (id: string) => deleteDoc(doc(base, 'demandes', id));
// Same fields as the administration of the site, which stays in step
export const changerDemande = (id: string, x: Record<string, unknown>) => updateDoc(doc(base, 'demandes', id), { ...x, updated_at: serverTimestamp() });
const MAX = 10000;
export async function lireVisites(depuis: Date): Promise<Visite[]> {
  const s = await getDocs(query(collection(base, 'visites'), where('ts', '>=', depuis), orderBy('ts'), limit(MAX)));
  return s.docs.flatMap(d => { const x = d.data(), t = x.ts?.toDate?.() as Date | undefined; return t ? [{ ...x, t } as Visite] : []; });
}
export async function lireSessions(depuis: Date): Promise<SessionOutil[]> {
  return (await getDocs(query(collection(base, 'abandons'), where('created_at', '>=', depuis), orderBy('created_at', 'desc'), limit(1000)))).docs.map(d => d.data() as SessionOutil);
}
