// Sign-in with a code, checked here and never in the browser. Codes are kept hashed in "acces/codes",
// which the database rules close to everyone. Lost code: delete "acces/codes" in the Firebase console and
// set "patronPin" in "config/suivi"; the app then asks for a new code at the next sign-in.
import { onRequest, type Request } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

type Role = 'patron' | 'salarie';
const SALARIE_ACTIF = false; // salarié access is paused; set to true to restore it
export const ORIGINES = process.env.FUNCTIONS_EMULATOR ? true : ['https://jovdl.github.io'];
const ESSAIS_ADRESSE = 6, ESSAIS_TOTAL = 60, FENETRE_MS = 60 * 60 * 1000;

export class Refus extends Error { constructor(readonly statut: number, message: string) { super(message); } }
const hacher = (code: string, sel: string) => scryptSync(code, sel, 32).toString('hex');
const pareil = (a: string, b: string) => { const x = createHash('sha256').update(a).digest(), y = createHash('sha256').update(b).digest(); return timingSafeEqual(x, y); };
const db = () => admin.firestore();
const codes = () => db().doc('acces/codes');

// Counts the attempt before the code is checked, so that parallel guesses are counted too
async function compter(req: Request): Promise<() => Promise<void>> {
  const adresse = createHash('sha256').update(req.ip ?? 'inconnue').digest('hex').slice(0, 24);
  const moi = db().doc(`acces_essais/${adresse}`), tous = db().doc('acces_essais/total'), now = Date.now();
  await db().runTransaction(async t => {
    const [a, b] = await Promise.all([t.get(moi), t.get(tous)]);
    const lire = (s: admin.firestore.DocumentSnapshot) => { const d = s.data(); return d && now - d.debut < FENETRE_MS ? { debut: d.debut as number, n: d.n as number } : { debut: now, n: 0 }; };
    const x = lire(a), y = lire(b);
    if (x.n >= ESSAIS_ADRESSE || y.n >= ESSAIS_TOTAL) throw new Refus(429, 'Trop d\'essais. Réessaie dans une heure.');
    t.set(moi, { debut: x.debut, n: x.n + 1 }); t.set(tous, { debut: y.debut, n: y.n + 1 });
  });
  // A right code gives the attempt back
  return async () => { await moi.delete(); await tous.update({ n: FieldValue.increment(-1) }).catch(() => undefined); };
}

async function verifier(code: string): Promise<{ role: Role; aChanger: boolean } | null> {
  const c = (await codes().get()).data();
  if (c?.patron) {
    if (pareil(hacher(code, c.patron.sel), c.patron.h)) return { role: 'patron', aChanger: false };
    if (SALARIE_ACTIF && c.salarie && pareil(hacher(code, c.salarie.sel), c.salarie.h)) return { role: 'salarie', aChanger: false };
    return null;
  }
  const ancien = (await db().doc('config/suivi').get()).data()?.patronPin;
  return ancien && pareil(code, String(ancien)) ? { role: 'patron', aChanger: true } : null;
}

export async function exigerPatron(req: Request): Promise<void> {
  const jeton = /^Bearer (.+)$/.exec(req.get('authorization') ?? '')?.[1];
  const t = jeton ? await admin.auth().verifyIdToken(jeton).catch(() => null) : null;
  if (t?.role !== 'patron') throw new Refus(401, 'Connexion patron requise');
}

const facile = (c: string) => /^(\d)\1+$/.test(c) || '01234567890123'.includes(c) || '98765432109876'.includes(c) || /^(\d{2,3})\1+$/.test(c);

async function lienAgenda(): Promise<string> {
  const ref = db().doc('acces/agenda');
  let jeton = (await ref.get()).data()?.jeton as string | undefined;
  if (!jeton) { jeton = randomBytes(24).toString('base64url'); await ref.set({ jeton }); }
  return `https://europe-west1-ets-vandaele.cloudfunctions.net/agendaChantiers?jeton=${jeton}`;
}

export const connexion = onRequest({ region: 'europe-west1', cors: ORIGINES }, async (req, res) => {
  try {
    if (req.method === 'GET') { // health check: can sign-in tokens be created? The token itself is never returned
      await admin.auth().createCustomToken('verification');
      res.json({ ok: true }); return;
    }
    if (req.method !== 'POST') throw new Refus(405, 'Méthode refusée');
    const { action, code, qui } = (req.body ?? {}) as Record<string, unknown>;
    if (action === 'entrer') {
      if (typeof code !== 'string' || !/^\d{4,12}$/.test(code)) throw new Refus(400, 'Code incorrect');
      const rendre = await compter(req), r = await verifier(code);
      if (!r) throw new Refus(403, 'Code incorrect');
      await rendre();
      const jeton = await admin.auth().createCustomToken(r.role, { role: r.role });
      await db().doc('acces/journal').set({ [r.role]: new Date().toISOString() }, { merge: true });
      res.json({ jeton, ...r }); return;
    }
    if (action === 'changer') {
      await exigerPatron(req);
      if (typeof code !== 'string' || !/^\d{6,12}$/.test(code)) throw new Refus(400, 'Le code doit avoir de 6 à 12 chiffres');
      if (facile(code)) throw new Refus(400, 'Code trop facile à deviner');
      if (qui !== 'patron' && qui !== 'salarie') throw new Refus(400, 'Demande incomplète');
      const c = (await codes().get()).data(), autre = c?.[qui === 'patron' ? 'salarie' : 'patron'];
      if (qui === 'salarie' && !c?.patron) throw new Refus(400, 'Change d\'abord le code patron');
      if (autre && pareil(hacher(code, autre.sel), autre.h)) throw new Refus(400, 'Les deux codes doivent être différents');
      const sel = randomBytes(16).toString('hex'), lot = db().batch(), rien = FieldValue.delete();
      lot.set(codes(), { [qui]: { sel, h: hacher(code, sel), le: new Date().toISOString() } }, { merge: true });
      lot.set(db().doc('config/suivi'), { patronPin: rien, salaryPin: rien }, { merge: true }); // no code left in clear
      await lot.commit();
      res.json({ ok: true }); return;
    }
    if (action === 'agenda') { await exigerPatron(req); res.json({ lien: await lienAgenda() }); return; }
    throw new Refus(400, 'Demande inconnue');
  } catch (e) {
    if (e instanceof Refus) { res.status(e.statut).json({ error: e.message }); return; }
    console.error('connexion', e);
    res.status(500).json({ error: 'Connexion indisponible', code: (e as { code?: string }).code ?? null });
  }
});

// ── Private calendar of the confirmed jobs, for the phone (same content as the former public file) ──
const TYPES: Record<string, string> = { curage_aspiration: 'Curage aspiration', curage_mecanique: 'Curage mécanique', broyage_chenillette_sans: 'Broyage chenillette', broyage_chenillette_avec: 'Broyage chenillette', broyage_forestier: 'Broyage forestier', deboisement: 'Déboisement', terrassement: 'Terrassement', faucardage: 'Faucardage', defenses_berges: 'Défenses de berges', location: 'Location' };
const ETATS: Record<string, string> = { a_venir: 'À venir', en_cours: 'En cours', termine: 'Terminé' };
const tampon = (iso?: string) => (iso && !isNaN(Date.parse(iso)) ? new Date(iso) : new Date()).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const echapper = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lines of 75 bytes at most, never cutting a letter in two
function plier(l: string): string {
  const out: string[] = []; let cur = '', n = 0;
  for (const ch of l) { const b = Buffer.byteLength(ch); if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  return [...out, cur].join('\r\n ');
}

export function calendrier(chantiers: { id: string; [k: string]: unknown }[]): string {
  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ETS Vandaele//Plan de Charge//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:ETS Vandaele', 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const c of chantiers) {
    const s = (k: string) => (c[k] == null ? '' : String(c[k])), jour = /^\d{4}-\d{2}-\d{2}$/;
    if (s('status') !== 'confirme' || !jour.test(s('dateDebut')) || !jour.test(s('dateFin'))) continue;
    const fin = new Date(`${s('dateFin')}T12:00:00Z`); fin.setUTCDate(fin.getUTCDate() + 1); // the end day is exclusive
    const ca = Number(c.chiffreAffaire) || 0;
    const d = [s('client') && `Client : ${s('client')}`, s('type') && `Type : ${TYPES[s('type')] ?? s('type')}`, ca > 0 && `CA : ${ca.toLocaleString('fr-FR')} €`, s('nombrePersonnes') && `Personnes : ${s('nombrePersonnes')}`, ETATS[s('etat')] && `État : ${ETATS[s('etat')]}`, s('notes') && `Notes : ${s('notes')}`].filter(Boolean).join('\n');
    lignes.push('BEGIN:VEVENT', `UID:${c.id}@ets-vandaele`, `DTSTAMP:${tampon()}`, `LAST-MODIFIED:${tampon(s('updatedAt'))}`, `DTSTART;VALUE=DATE:${s('dateDebut').replace(/-/g, '')}`, `DTEND;VALUE=DATE:${fin.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${echapper(s('nom'))}`);
    if (d) lignes.push(`DESCRIPTION:${echapper(d)}`);
    if (s('adresse') || s('lieu')) lignes.push(`LOCATION:${echapper(s('adresse') || s('lieu'))}`);
    lignes.push('STATUS:CONFIRMED', 'END:VEVENT');
  }
  return [...lignes, 'END:VCALENDAR'].map(plier).join('\r\n') + '\r\n';
}

export const agendaChantiers = onRequest({ region: 'europe-west1' }, async (req, res) => {
  const attendu = (await db().doc('acces/agenda').get()).data()?.jeton as string | undefined, recu = req.query.jeton;
  if (!attendu || typeof recu !== 'string' || !pareil(attendu, recu)) { res.status(403).send('Lien invalide'); return; }
  const s = await db().collection('chantiers').get();
  res.set('Content-Type', 'text/calendar; charset=utf-8'); res.set('Cache-Control', 'private, max-age=900');
  res.send(calendrier(s.docs.map(d => ({ ...d.data(), id: d.id }))));
});
