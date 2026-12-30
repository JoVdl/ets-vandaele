// Sign-in: the code is checked by the server (functions/src/acces.ts), which returns a token carrying the role.
// The database rules rely on that role. The browser never sees the codes.
import { connectAuthEmulator, getAuth, signInWithCustomToken, signOut } from 'firebase/auth';
import { app } from './firebase';
import { clearPlanningSession, clearSession, savePlanningSession, saveSession } from './suiviConfig';
import type { PinRole } from '../types/suivi';

const EMU = !!import.meta.env.VITE_EMULATOR;
const URL_CONNEXION = EMU ? 'http://127.0.0.1:5001/ets-vandaele/europe-west1/connexion' : 'https://europe-west1-ets-vandaele.cloudfunctions.net/connexion';
export const auth = getAuth(app);
if (EMU) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

const A_CHANGER = 'code_a_changer';
export const codeAChanger = () => { try { return localStorage.getItem(A_CHANGER) === '1'; } catch { return false; } };

async function appeler<T>(corps: Record<string, string>, avecCompte = false): Promise<T> {
  let r: Response;
  try {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (avecCompte) h.Authorization = `Bearer ${await auth.currentUser?.getIdToken()}`;
    r = await fetch(URL_CONNEXION, { method: 'POST', headers: h, body: JSON.stringify(corps) });
  } catch { throw new Error('Connexion impossible. Vérifie le réseau.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? 'Connexion indisponible');
  return d as T;
}

export async function entrer(code: string): Promise<PinRole> {
  const { jeton, role, aChanger } = await appeler<{ jeton: string; role: PinRole; aChanger: boolean }>({ action: 'entrer', code });
  // before the sign-in: the screens read these as soon as the account changes
  saveSession(role);
  if (role === 'patron') savePlanningSession(); else clearPlanningSession();
  try { if (aChanger) localStorage.setItem(A_CHANGER, '1'); else localStorage.removeItem(A_CHANGER); } catch { /* storage unavailable */ }
  await signInWithCustomToken(auth, jeton);
  return role;
}
export async function changerCode(qui: PinRole, code: string): Promise<void> {
  await appeler({ action: 'changer', qui, code }, true);
  if (qui === 'patron') try { localStorage.removeItem(A_CHANGER); } catch { /* storage unavailable */ }
}
export const lienCalendrier = async () => (await appeler<{ lien: string }>({ action: 'agenda' }, true)).lien;
export async function sortir(): Promise<void> { clearSession(); clearPlanningSession(); await signOut(auth); }
