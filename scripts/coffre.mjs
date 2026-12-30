/**
 * Reads or writes a sealed document (see src/lib/coffre.ts). The key comes from COFFRE_CLE and is never printed.
 *   node scripts/coffre.mjs lire veille > veille.json
 *   node scripts/coffre.mjs ecrire veille veille.json
 * Behind a proxy, run with NODE_USE_ENV_PROXY=1.
 */
import { readFileSync } from 'fs';
import { createHmac, webcrypto as c } from 'crypto';

const [, , action, nom, fichier] = process.argv, cle = process.env.COFFRE_CLE ?? '';
const URL = process.env.COFFRE_URL ?? 'https://europe-west1-ets-vandaele.cloudfunctions.net/coffre';
if (!/^[A-Za-z0-9_-]{43}$/.test(cle) || !['lire', 'ecrire'].includes(action) || !['plan', 'veille', 'etat', 'banque'].includes(nom)) { console.error('usage: COFFRE_CLE=… node scripts/coffre.mjs lire|ecrire plan|veille|etat [fichier]'); process.exit(2); }
const brut = Buffer.from(cle, 'base64url'), k = await c.subtle.importKey('raw', brut, 'AES-GCM', false, ['encrypt', 'decrypt']);
const headers = { 'content-type': 'application/json', 'x-coffre': createHmac('sha256', brut).update('coffre').digest('base64url') };
const p = iv => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(nom) });
if (action === 'lire') {
  const r = await fetch(`${URL}?nom=${nom}`, { headers });
  if (!r.ok) { console.error('erreur', r.status, await r.text()); process.exit(1); }
  const d = await r.json();
  console.log(JSON.stringify(JSON.parse(new TextDecoder().decode(await c.subtle.decrypt(p(Buffer.from(d.iv, 'base64')), k, Buffer.from(d.data, 'base64')))), null, 1));
} else {
  const v = JSON.stringify(JSON.parse(readFileSync(fichier, 'utf8'))), iv = c.getRandomValues(new Uint8Array(12));
  const data = Buffer.from(await c.subtle.encrypt(p(iv), k, new TextEncoder().encode(v))).toString('base64');
  const r = await fetch(`${URL}?nom=${nom}`, { method: 'POST', headers, body: JSON.stringify({ iv: Buffer.from(iv).toString('base64'), data }) });
  console.log(r.status, await r.text()); if (!r.ok) process.exit(1);
}
