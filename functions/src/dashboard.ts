import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { parseIcs } from './ics';
import { evenement, idAgenda } from './agenda';

// Secrets: set once with `firebase functions:secrets:set <NAME>` (never in the code).
const MAIL_USER = defineSecret('MAIL_USER');              // the patron's Gmail address
const MAIL_APP_PASSWORD = defineSecret('MAIL_APP_PASSWORD'); // Gmail app password for that address
const AGENDA_ICS_URL = defineSecret('AGENDA_ICS_URL');    // "secret address in iCal format" from Google Calendar
const DASHBOARD_KEY = defineSecret('DASHBOARD_KEY');      // shared key the patron types once in the app

const CORS_ORIGIN = 'https://jovdl.github.io';

// Agenda times without a zone are French local times; the servers run in UTC
process.env.TZ = 'Europe/Paris';

function authorized(req: { query: Record<string, unknown>; headers: Record<string, unknown> }): boolean {
  const key = String(req.query.key ?? req.headers['x-dashboard-key'] ?? '').trim();
  // trim: a secret pasted in GitHub may carry a space or a line break
  return key.length > 0 && key === DASHBOARD_KEY.value().trim();
}

// Sent by a machine or to a list: newsletters, alerts, notifications. Read from the headers, whatever the subject says.
export const automatique = (entetes: string) => /^(list-unsubscribe|list-id|feedback-id|x-csa-complaints|x-mailgun-|x-sg-eid|x-mj-|x-sib-id|x-mc-user)/im.test(entetes) || /^precedence:\s*(bulk|list|junk)/im.test(entetes) || /^auto-submitted:\s*(?!no\b)\S/im.test(entetes);

// Inbox, read only: nothing is stored, marked as read, moved or sent.
//   (no parameter)      latest mails: sender, subject, date
//   ?limit=40           longer list (50 at most)
//   ?uid=123            one mail: text and names of its attachments
//   ?uid=123&piece=0    one attachment, as a file
export const dashboardMails = onRequest(
  { region: 'europe-west1', secrets: [MAIL_USER, MAIL_APP_PASSWORD, DASHBOARD_KEY], cors: [CORS_ORIGIN], timeoutSeconds: 60, memory: '512MiB' },
  async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (!authorized(req)) { res.status(403).json({ error: 'clé invalide' }); return; }
    const uid = Number(req.query.uid) || 0;
    const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit) || 8)));
    const client = new ImapFlow({
      host: 'imap.gmail.com', port: 993, secure: true,
      // Google displays the app password in groups of four: the spaces are not part of it
      auth: { user: MAIL_USER.value().trim(), pass: MAIL_APP_PASSWORD.value().replace(/\s/g, '') }, logger: false,
    });
    client.on('error', err => console.error('imap', err)); // a dropped connection must not crash the instance
    try {
      await client.connect();
      await client.mailboxOpen('INBOX', { readOnly: true });
      if (uid > 0) {
        const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
        if (!msg || !msg.source) { res.status(404).json({ error: 'Mail introuvable (déplacé ou supprimé)' }); return; }
        const mail = await simpleParser(msg.source as Buffer);
        const files = mail.attachments.filter(x => !x.related);
        if (req.query.piece !== undefined) {
          const f = files[Number(req.query.piece)];
          if (!f) { res.status(404).json({ error: 'Pièce jointe introuvable' }); return; }
          // never rendered as a page from this address
          res.set('Content-Type', 'application/octet-stream');
          res.set('X-Content-Type-Options', 'nosniff');
          res.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.filename ?? 'piece-jointe')}`);
          res.send(f.content);
          return;
        }
        const from = mail.from?.value[0];
        res.json({
          from: from?.name || from?.address || '', address: from?.address ?? '', subject: mail.subject ?? '(sans objet)',
          date: mail.date?.toISOString() ?? '', text: (mail.text ?? '').trim().slice(0, 30000),
          files: files.map((f, i) => ({ piece: i, name: f.filename ?? `pièce ${i + 1}`, type: f.contentType, size: f.size })),
        });
        return;
      }
      const total = Number(client.mailbox && typeof client.mailbox === 'object' ? client.mailbox.exists ?? 0 : 0);
      const items: { uid: number; from: string; address: string; subject: string; date: string; unseen: boolean; auto?: true; rep?: true }[] = [];
      // Gmail already sets advertising apart: ask it. Without an answer, the headers are enough.
      const promos = new Set<number>((total > 0 && await client.search({ gmraw: 'in:inbox {category:promotions category:social category:forums} newer_than:60d' }, { uid: true }).catch(() => [])) || []);
      if (total > 0) {
        for await (const msg of client.fetch(`${Math.max(1, total - limit - 1)}:*`, { envelope: true, flags: true, headers: true })) {
          const env = msg.envelope;
          if (!env) continue;
          items.push({
            uid: msg.uid,
            from: env.from?.[0]?.name || env.from?.[0]?.address || '',
            address: env.from?.[0]?.address ?? '',
            subject: env.subject ?? '(sans objet)',
            date: env.date ? new Date(env.date).toISOString() : '',
            unseen: !(msg.flags?.has('\\Seen')),
            ...(automatique(String(msg.headers ?? '')) || promos.has(msg.uid) ? { auto: true as const } : {}), ...(env.inReplyTo ? { rep: true as const } : {}),
          });
        }
      }
      items.sort((a, b) => b.date.localeCompare(a.date));
      res.json({ items: items.slice(0, limit) });
    } catch (err) {
      console.error('dashboardMails', err);
      const { authenticationFailed, responseText } = err as { authenticationFailed?: boolean; responseText?: string };
      // responseText is Gmail's own reason (e.g. "Invalid credentials"); it holds no secret
      const reason = responseText ? ` (réponse de Gmail : ${responseText.slice(0, 160)})` : '';
      res.status(503).json({ error: authenticationFailed ? `Gmail refuse la connexion : vérifier MAIL_USER et MAIL_APP_PASSWORD${reason}` : 'Boîte mail injoignable' });
    } finally {
      await client.logout().catch(() => undefined);
    }
  },
);

// Next seven days from the private agenda feed; ?jours=45 for a longer window (62 at most), ?passe=31 to start earlier
export const dashboardAgenda = onRequest(
  { region: 'europe-west1', secrets: [AGENDA_ICS_URL, DASHBOARD_KEY], cors: [CORS_ORIGIN], timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (!authorized(req)) { res.status(403).json({ error: 'clé invalide' }); return; }
    try {
      const r = await fetch(AGENDA_ICS_URL.value().trim().replace(/^webcal:/i, 'https:'));
      if (!r.ok) { res.status(503).json({ error: `Agenda refusé (${r.status}) : vérifier AGENDA_ICS_URL` }); return; }
      const ics = await r.text();
      if (!ics.includes('BEGIN:VCALENDAR')) { res.status(503).json({ error: "AGENDA_ICS_URL n'est pas une adresse iCal" }); return; }
      const n = (v: unknown, d: number, max: number) => Math.min(max, Math.max(0, Math.floor(Number(v ?? d)) || 0)) || d;
      const jours = n(req.query.jours, 7, 62), passe = n(req.query.passe, 0, 31);
      const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - passe);
      const to = new Date(from); to.setDate(to.getDate() + passe + jours);
      res.json({ items: parseIcs(ics, from, to).slice(0, jours > 7 ? 200 : 20) });
    } catch {
      // The error text can contain the private address: keep it out of the answer and the logs
      res.status(503).json({ error: 'Agenda injoignable : vérifier AGENDA_ICS_URL' });
    }
  },
);

// Adds one appointment to the patron's Google calendar. The patron must have shared that calendar, with the right
// to make changes, with the account this function runs as. Nothing can be read, moved or deleted from here.
const META = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default';
const meta = async (chemin: string) => {
  const r = await fetch(`${META}/${chemin}`, { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error(`metadata ${r.status}`);
  return r.text();
};
export const agendaAjouter = onRequest(
  { region: 'europe-west1', secrets: [AGENDA_ICS_URL, DASHBOARD_KEY], cors: [CORS_ORIGIN], timeoutSeconds: 30 },
  async (req, res) => {
    if (!authorized(req)) { res.status(403).json({ error: 'clé invalide' }); return; }
    if (req.method !== 'POST') { res.status(405).json({ error: 'Méthode refusée' }); return; }
    const ev = evenement(req.body ?? {});
    if (typeof ev === 'string') { res.status(400).json({ error: ev }); return; }
    const agenda = idAgenda(AGENDA_ICS_URL.value());
    if (!agenda) { res.status(503).json({ error: "AGENDA_ICS_URL n'est pas une adresse Google Agenda" }); return; }
    try {
      const jeton = JSON.parse(await meta('token?scopes=https://www.googleapis.com/auth/calendar.events')).access_token as string;
      const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(agenda)}/events`, { method: 'POST', headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' }, body: JSON.stringify(ev) });
      if (r.ok || r.status === 409) { res.json({ ok: true }); return; } // 409: already added by a first try
      const t = await r.text();
      console.error('agenda', r.status, t.match(/"reason":\s*"([^"]+)"/)?.[1]);
      if (r.status === 403 || r.status === 404) { res.status(409).json({ error: 'Agenda pas encore partagé', reglage: /accessNotConfigured|SERVICE_DISABLED/.test(t) ? 'api' : 'partage', compte: await meta('email') }); return; }
      res.status(502).json({ error: `Google Agenda a refusé (${r.status})` });
    } catch (e) { console.error('agenda', e instanceof Error ? e.message : ''); res.status(503).json({ error: 'Google Agenda injoignable' }); }
  },
);
