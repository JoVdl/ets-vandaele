import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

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

// Latest mails in the inbox: sender, subject and date only (no bodies stored or returned)
export const dashboardMails = onRequest(
  { region: 'europe-west1', secrets: [MAIL_USER, MAIL_APP_PASSWORD, DASHBOARD_KEY], cors: [CORS_ORIGIN], timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (!authorized(req)) { res.status(403).json({ error: 'clé invalide' }); return; }
    const client = new ImapFlow({
      host: 'imap.gmail.com', port: 993, secure: true,
      // Google displays the app password in groups of four: the spaces are not part of it
      auth: { user: MAIL_USER.value().trim(), pass: MAIL_APP_PASSWORD.value().replace(/\s/g, '') }, logger: false,
    });
    try {
      await client.connect();
      await client.mailboxOpen('INBOX', { readOnly: true });
      const total = Number(client.mailbox && typeof client.mailbox === 'object' ? client.mailbox.exists ?? 0 : 0);
      const items: { from: string; subject: string; date: string; unseen: boolean }[] = [];
      if (total > 0) {
        const from = Math.max(1, total - 9);
        for await (const msg of client.fetch(`${from}:*`, { envelope: true, flags: true })) {
          const env = msg.envelope;
          if (!env) continue;
          items.push({
            from: env.from?.[0]?.name || env.from?.[0]?.address || '',
            subject: env.subject ?? '(sans objet)',
            date: env.date ? new Date(env.date).toISOString() : '',
            unseen: !(msg.flags?.has('\\Seen')),
          });
        }
      }
      items.sort((a, b) => b.date.localeCompare(a.date));
      res.json({ items: items.slice(0, 8) });
    } catch (err) {
      console.error('dashboardMails', err);
      const refused = (err as { authenticationFailed?: boolean }).authenticationFailed === true;
      res.status(503).json({ error: refused ? 'Gmail refuse la connexion : vérifier MAIL_USER et MAIL_APP_PASSWORD' : 'Boîte mail injoignable' });
    } finally {
      await client.logout().catch(() => undefined);
    }
  },
);

// Parse a private iCal feed: events between today and in seven days
function parseIcs(text: string, from: Date, to: Date): { title: string; start: string; end?: string }[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const events: { title: string; start: string; end?: string }[] = [];
  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0];
    const get = (name: string) => {
      const m = body.match(new RegExp(`^${name}[^:]*:(.*)$`, 'm'));
      return m ? m[1].trim() : undefined;
    };
    const dt = (raw?: string): Date | null => {
      if (!raw) return null;
      if (/^\d{8}$/.test(raw)) return new Date(`${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T00:00:00`);
      const m = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
      if (!m) return null;
      const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] || ''}`;
      return new Date(iso);
    };
    const start = dt(get('DTSTART'));
    if (!start || Number.isNaN(start.getTime())) continue;
    if (start < from || start > to) continue;
    const end = dt(get('DTEND'));
    events.push({
      title: (get('SUMMARY') ?? '(sans titre)').replace(/\\,/g, ',').replace(/\\n/g, ' '),
      start: start.toISOString(),
      end: end && !Number.isNaN(end.getTime()) ? end.toISOString() : undefined,
    });
  }
  return events.sort((a, b) => a.start.localeCompare(b.start));
}

// Next seven days from the private agenda feed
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
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const to = new Date(from.getTime() + 7 * 24 * 3600 * 1000);
      res.json({ items: parseIcs(ics, from, to).slice(0, 20) });
    } catch {
      // The error text can contain the private address: keep it out of the answer and the logs
      res.status(503).json({ error: 'Agenda injoignable : vérifier AGENDA_ICS_URL' });
    }
  },
);
