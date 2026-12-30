// The robot's database will only answer to known accounts. This app creates its own read-only one, once, and keeps it
// in the sealed vault; until the database is closed, everything also works without it.
export interface AccesRobot { mail: string; mdp: string; uid: string }
const API = 'https://identitytoolkit.googleapis.com/v1/accounts:', hasard = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
async function compte(cle: string, quoi: 'signUp' | 'signInWithPassword', mail: string, mdp: string): Promise<{ idToken: string; localId: string } | null> {
  const r = await fetch(`${API}${quoi}?key=${encodeURIComponent(cle)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: mail, password: mdp, returnSecureToken: true }), signal: AbortSignal.timeout(12000) });
  return r.ok ? r.json() : null;
}
let garde: { uid: string; jeton: string; fin: number } | null = null, prochain = 0;
// A token for reading, or null when accounts are not switched on yet. `garder` stores a new account before it is used.
export async function jetonRobot(cle: string | undefined, acces: AccesRobot | undefined, garder: (a: AccesRobot) => Promise<boolean>): Promise<string | null> {
  if (!cle) return null;
  if (garde && garde.fin > Date.now() && (!acces || garde.uid === acces.uid)) return garde.jeton;
  if (Date.now() < prochain) return null;
  prochain = Date.now() + 10 * 60000;
  try {
    const neuf = acces ? null : { mail: `lecteur-${hasard(12)}@example.com`, mdp: hasard(32) }, r = await compte(cle, neuf ? 'signUp' : 'signInWithPassword', neuf?.mail ?? acces!.mail, neuf?.mdp ?? acces!.mdp);
    if (!r?.idToken) return null;
    if (neuf && !await garder({ ...neuf, uid: r.localId })) return null;
    garde = { uid: r.localId, jeton: r.idToken, fin: Date.now() + 50 * 60000 }; prochain = 0; return r.idToken;
  } catch { return null; }
}
