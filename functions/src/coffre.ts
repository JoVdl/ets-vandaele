// Sealed documents (plan, watch list): encrypted on the device that writes them and decrypted on the device that
// reads them. The server only ever stores unreadable text. Writers prove they own the key with a token derived
// from it; the first token presented is the one kept.
import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { createHash, timingSafeEqual } from 'crypto';

const NOMS = ['plan', 'veille', 'etat', 'banque'];
const h = (s: string) => createHash('sha256').update(s).digest();

export const coffre = onRequest({ region: 'europe-west1', timeoutSeconds: 30 }, async (req, res) => {
  const jeton = req.get('x-coffre') ?? '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(jeton)) { res.status(403).json({ error: 'refusé' }); return; }
  const db = admin.firestore(), garde = db.doc('acces/coffre');
  const connu = await db.runTransaction(async t => {
    const s = (await t.get(garde)).data()?.h as string | undefined;
    if (!s && req.method === 'POST') t.set(garde, { h: h(jeton).toString('hex') });
    return s;
  });
  if (connu ? !timingSafeEqual(Buffer.from(connu, 'hex'), h(jeton)) : req.method !== 'POST') { res.status(403).json({ error: 'refusé' }); return; }
  const nom = String(req.query.nom ?? '');
  if (!NOMS.includes(nom)) { res.status(400).json({ error: 'document inconnu' }); return; }
  const ref = db.doc(`coffre/${nom}`);
  if (req.method === 'GET') { const d = (await ref.get()).data(); res.status(d ? 200 : 404).json(d ?? { error: 'vide' }); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'méthode refusée' }); return; }
  const { iv, data } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof iv !== 'string' || typeof data !== 'string' || iv.length > 40 || data.length > 1000000) { res.status(400).json({ error: 'contenu invalide' }); return; }
  await ref.set({ iv, data, maj: new Date().toISOString() });
  res.json({ ok: true });
});
