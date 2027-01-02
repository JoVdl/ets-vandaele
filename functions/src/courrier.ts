// Mail with customers: send one message at a time, and read what was exchanged with one address. Patron only.
// Two boxes: the professional one, linked once from the app, and the Gmail box the dashboard already reads.
// Passwords stay in "acces/courrier" (closed to everyone by the database rules) or in the function secrets.
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import * as admin from 'firebase-admin';
import { ImapFlow, type SearchObject } from 'imapflow';
import { simpleParser } from 'mailparser';
import * as nodemailer from 'nodemailer';
import { exigerPatron, ORIGINES, Refus } from './acces';

const MAIL_USER = defineSecret('MAIL_USER'), MAIL_APP_PASSWORD = defineSecret('MAIL_APP_PASSWORD');
interface Boite { cle: 'pro' | 'gmail'; adresse: string; secret: string; smtp: string; imap: string }
const SERVEURS: [RegExp, string, string][] = [[/@(orange|wanadoo)\.fr$/, 'smtp.orange.fr', 'imap.orange.fr'], [/@(gmail|googlemail)\.com$/, 'smtp.gmail.com', 'imap.gmail.com'], [/@(free)\.fr$/, 'smtp.free.fr', 'imap.free.fr'], [/@(sfr|neuf)\.fr$/, 'smtp.sfr.fr', 'imap.sfr.fr'], [/@laposte\.net$/, 'smtp.laposte.net', 'imap.laposte.net']];
export const serveurs = (a: string) => { const s = SERVEURS.find(([r]) => r.test(a)); return s ? { smtp: s[1], imap: s[2] } : { smtp: 'ssl0.ovh.net', imap: 'ssl0.ovh.net' }; };
export const adresse = (v: unknown): string => { const a = typeof v === 'string' ? v.trim().toLowerCase() : ''; if (a.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(a)) throw new Refus(400, 'Adresse mail incorrecte'); return a; };
const ligne = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '');
const doc = () => admin.firestore().doc('acces/courrier');

async function boites(): Promise<Boite[]> {
  const p = (await doc().get()).data() as { adresse: string; secret: string } | undefined, g = MAIL_USER.value().trim().toLowerCase(), out: Boite[] = [];
  if (p) out.push({ cle: 'pro', adresse: p.adresse, secret: p.secret, ...serveurs(p.adresse) });
  if (g && g !== p?.adresse) out.push({ cle: 'gmail', adresse: g, secret: MAIL_APP_PASSWORD.value().replace(/\s/g, ''), smtp: 'smtp.gmail.com', imap: 'imap.gmail.com' });
  return out;
}
const essai = process.env.COURRIER_TEST ? { secure: false, port: Number(process.env.COURRIER_TEST), ignoreTLS: true } : { secure: true, port: 465 };
const facteur = (b: Pick<Boite, 'adresse' | 'secret' | 'smtp'>) => nodemailer.createTransport({ host: process.env.COURRIER_TEST ? '127.0.0.1' : b.smtp, ...essai, auth: { user: b.adresse, pass: b.secret }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
async function ouvrir<T>(b: Boite, f: (c: ImapFlow) => Promise<T>): Promise<T> {
  const c = new ImapFlow({ host: b.imap, port: 993, secure: true, auth: { user: b.adresse, pass: b.secret }, logger: false, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 40000 });
  c.on('error', e => console.error('imap', b.cle, (e as Error).message?.slice(0, 120))); // a dropped connection must not stop the instance
  try { await c.connect(); return await f(c); } finally { await c.logout().catch(() => undefined); }
}
const dossier = async (c: ImapFlow, usage: string, nom: RegExp) => { const l = await c.list(); return (l.find(x => x.specialUse === usage) ?? l.find(x => nom.test(x.path)))?.path; };
// Gmail keeps everything in one place; elsewhere, what came in and what went out
async function lieux(c: ImapFlow, b: Boite): Promise<string[]> { const tout = b.cle === 'gmail' ? await dossier(c, '\\All', /^\[Gmail\]\/(Tous les messages|All Mail)$/i) : undefined; return tout ? [tout] : ['INBOX', await dossier(c, '\\Sent', /(sent|envoy)/i)].filter((x): x is string => !!x); }

export interface Echange { id: string; le: string; sens: 'recu' | 'envoye'; objet: string; texte: string; boite: string; pieces: string[]; messageId?: string }
async function echanges(bs: Boite[], a: string): Promise<{ items: Echange[]; manque: string[] }> {
  const moi = bs.map(b => b.adresse), manque: string[] = [];
  const l = await Promise.all(bs.map(b => ouvrir(b, async c => {
    const out: Echange[] = [];
    for (const d of await lieux(c, b)) {
      await c.mailboxOpen(d, { readOnly: true }); const q: SearchObject = b.cle === 'gmail' && c.capabilities.has('X-GM-EXT-1') ? { gmraw: `{from:${a} to:${a}}` } : { or: [{ from: a }, { to: a }] };
      const uids = ((await c.search(q, { uid: true })) || []).slice(-40); if (!uids.length) continue;
      for await (const m of c.fetch(uids, { envelope: true, source: { start: 0, maxLength: 80000 } }, { uid: true })) {
        const de = m.envelope?.from?.[0]?.address?.toLowerCase() ?? '', p = m.source ? await simpleParser(m.source as Buffer, { skipImageLinks: true }).catch(() => null) : null; if (!m.envelope?.date) continue;
        out.push({ id: `${b.cle}-${d.length}-${m.uid}`, le: new Date(m.envelope.date).toISOString(), sens: moi.includes(de) ? 'envoye' : 'recu', objet: m.envelope.subject ?? '(sans objet)', texte: (p?.text ?? '').trim().slice(0, 8000), boite: b.adresse, pieces: p?.attachments.filter(x => !x.related).map(x => x.filename ?? 'pièce jointe').slice(0, 10) ?? [], messageId: m.envelope.messageId });
      }
    }
    return out;
  }).catch(e => { console.error('echanges', b.cle, (e as Error).message?.slice(0, 120)); manque.push(b.adresse); return [] as Echange[]; })));
  const vus = new Set<string>(); return { items: l.flat().filter(x => { const k = x.messageId ?? x.id; if (vus.has(k)) return false; vus.add(k); return true; }).sort((x, y) => x.le.localeCompare(y.le)), manque };
}

// Last message received from and sent to each address, without reading any content
async function activite(bs: Boite[], as: string[]): Promise<Record<string, { recu?: string; envoye?: string }>> {
  const out: Record<string, { recu?: string; envoye?: string }> = {}, moi = bs.map(b => b.adresse), voulus = new Set(as), noter = (a: string, k: 'recu' | 'envoye', d: string) => { const x = (out[a] ??= {}); if (!x[k] || d > x[k]!) x[k] = d; };
  await Promise.all(bs.map(b => ouvrir(b, async c => {
    for (const d of await lieux(c, b)) {
      await c.mailboxOpen(d, { readOnly: true }); const gm = b.cle === 'gmail' && c.capabilities.has('X-GM-EXT-1');
      const uids = ((await c.search(gm ? { gmraw: `newer_than:180d {${as.map(a => `from:${a} to:${a}`).join(' ')}}` } : { since: new Date(Date.now() - 180 * 864e5) }, { uid: true })) || []).slice(-500); if (!uids.length) continue;
      for await (const m of c.fetch(uids, { envelope: true }, { uid: true })) { const e = m.envelope; if (!e?.date) continue; const le = new Date(e.date).toISOString(), de = e.from?.[0]?.address?.toLowerCase() ?? ''; if (voulus.has(de)) noter(de, 'recu', le); else if (moi.includes(de)) e.to?.forEach(t => { const x = t.address?.toLowerCase(); if (x && voulus.has(x)) noter(x, 'envoye', le); }); }
    }
  }).catch(e => console.error('activite', b.cle, (e as Error).message?.slice(0, 120)))));
  return out;
}

export interface Lettre { a: string; objet: string; texte: string; cle: string; nom?: string; reponseA?: string }
export function verifierLettre(x: Record<string, unknown>): Lettre {
  const objet = ligne(x.objet, 200), texte = typeof x.texte === 'string' ? x.texte.trim() : '', cle = String(x.cle ?? ''), r = ligne(x.reponseA, 300); if (!objet) throw new Refus(400, 'Il manque l\'objet du mail'); if (texte.length < 5) throw new Refus(400, 'Le mail est vide'); if (texte.length > 20000) throw new Refus(400, 'Le mail est trop long'); if (!/^[\w-]{20,60}$/.test(cle)) throw new Refus(400, 'Envoi refusé, recharge la page');
  return { a: adresse(x.a), objet, texte, cle, nom: ligne(x.nom, 80) || undefined, reponseA: /^<[^<>\s]+>$/.test(r) ? r : undefined };
}
// The very bytes that leave are also filed in "Sent"
export async function expedier(b: Boite, l: Lettre): Promise<{ messageId: string; brut: Buffer }> {
  const m = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' }).sendMail({ from: l.nom ? { name: l.nom, address: b.adresse } : b.adresse, to: l.a, subject: l.objet, text: l.texte, ...(l.reponseA ? { inReplyTo: l.reponseA, references: l.reponseA } : {}) }), brut = m.message as Buffer;
  await facteur(b).sendMail({ envelope: { from: b.adresse, to: [l.a] }, raw: brut }); return { messageId: m.messageId, brut };
}
async function envoyer(b: Boite, l: Lettre) {
  const ref = admin.firestore().doc(`courrier_envois/${l.cle}`), le = new Date().toISOString();
  // The same message asked twice (double tap, network retry) leaves once
  try { await ref.create({ a: l.a, objet: l.objet, texte: l.texte, de: b.adresse, le, etat: 'en_cours' }); } catch { const d = (await ref.get()).data(); if (d?.etat === 'envoye') return { ok: true, le: d.le, de: d.de }; throw new Refus(409, 'Cet envoi est déjà en cours. Regarde tes messages envoyés avant de recommencer.'); }
  let r: { messageId: string; brut: Buffer };
  try { r = await expedier(b, l); } catch (e) {
    const c = (e as { code?: string; responseCode?: number }).code, n = (e as { responseCode?: number }).responseCode ?? 0;
    if (c === 'EAUTH') { await ref.delete(); throw new Refus(409, `La boîte ${b.adresse} refuse la connexion. Relie-la de nouveau avec son mot de passe.`); }
    if (n >= 400 || c === 'EENVELOPE' || c === 'ECONNECTION' || c === 'EDNS') { await ref.delete(); throw new Refus(502, n ? `Mail refusé par le serveur (${n}). Vérifie l'adresse du client.` : 'Le serveur de mail ne répond pas. Le mail n\'est pas parti.'); }
    throw new Refus(502, 'Connexion coupée pendant l\'envoi. Regarde tes messages envoyés avant de recommencer.');
  }
  await ref.update({ etat: 'envoye', messageId: r.messageId });
  // Gmail files it by itself
  if (!b.smtp.includes('gmail')) await ouvrir(b, async c => { const d = await dossier(c, '\\Sent', /(sent|envoy)/i); if (d) await c.append(d, r.brut, ['\\Seen']); }).catch(e => console.error('copie', (e as Error).message?.slice(0, 120)));
  return { ok: true, le, de: b.adresse };
}

export const courrier = onRequest({ region: 'europe-west1', cors: ORIGINES, secrets: [MAIL_USER, MAIL_APP_PASSWORD], timeoutSeconds: 120, memory: '512MiB' }, async (req, res) => {
  try {
    if (req.method !== 'POST') throw new Refus(405, 'Méthode refusée');
    await exigerPatron(req);
    const x = (req.body ?? {}) as Record<string, unknown>, { action } = x;
    if (action === 'relier') {
      const a = adresse(x.adresse), secret = typeof x.secret === 'string' ? x.secret.slice(0, 200) : ''; if (!secret) throw new Refus(400, 'Il manque le mot de passe');
      const pass = /@(gmail|googlemail)\.com$/.test(a) ? secret.replace(/\s/g, '') : secret;
      try { await facteur({ adresse: a, secret: pass, ...serveurs(a) }).verify(); } catch (e) { throw (e as { code?: string }).code === 'EAUTH' ? new Refus(400, 'Adresse ou mot de passe refusé. Vérifie aussi que l\'accès aux logiciels de messagerie (IMAP/POP) est activé dans les réglages de ta boîte.') : new Refus(502, 'Le serveur de cette boîte ne répond pas. Réessaie dans quelques minutes.'); }
      await doc().set({ adresse: a, secret: pass, le: new Date().toISOString() }); res.json({ pro: a }); return;
    }
    if (action === 'oublier') { await doc().delete(); res.json({ pro: null }); return; }
    const bs = await boites();
    if (action === 'etat') { res.json({ pro: bs.find(b => b.cle === 'pro')?.adresse ?? null, gmail: bs.find(b => b.cle === 'gmail')?.adresse ?? null }); return; }
    if (action === 'echanges') { res.json(await echanges(bs, adresse(x.adresse))); return; }
    if (action === 'activite') { const as = (Array.isArray(x.adresses) ? x.adresses : []).slice(0, 60).flatMap(a => { try { return [adresse(a)]; } catch { return []; } }); res.json({ activite: as.length ? await activite(bs, [...new Set(as)]) : {} }); return; }
    if (action === 'envoyer') { const b = bs.find(y => y.cle === x.boite); if (!b) throw new Refus(409, 'Cette boîte mail n\'est pas reliée'); res.json(await envoyer(b, verifierLettre(x))); return; }
    throw new Refus(400, 'Demande inconnue');
  } catch (e) {
    if (e instanceof Refus) { res.status(e.statut).json({ error: e.message }); return; }
    console.error('courrier', (e as Error)?.name, (e as Error)?.message?.slice(0, 200)); res.status(502).json({ error: 'Messagerie indisponible' });
  }
});
