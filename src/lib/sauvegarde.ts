import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { download } from './print';

const COLLECTIONS = ['chantiers', 'suivi_sessions', 'suivi_gasoil', 'chantier_params', 'materiel', 'clients', 'chiffrages', 'heures', 'relances', 'notes', 'posts', 'reseaux', 'medias', 'preparations', 'coffre'];

// Copy of all the data in one file on this device. The PIN codes (config) are left out.
export async function sauvegarder(today: string): Promise<number> {
  const all = await Promise.all(COLLECTIONS.map(async c => [c, (await getDocs(collection(db, c))).docs.map(d => ({ id: d.id, ...d.data() }))] as const));
  download(`vandaele-sauvegarde-${today}.json`, JSON.stringify({ date: today, ...Object.fromEntries(all) }), 'application/json');
  return all.reduce((a, [, l]) => a + l.length, 0);
}
