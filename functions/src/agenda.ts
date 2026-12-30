// Pure helpers of the calendar function (tested in tests/agenda.test.ts)

// The private iCal address carries the calendar's id: .../calendar/ical/<id>/private-xxx/basic.ics
export function idAgenda(url: string): string | null {
  const m = /calendar\/ical\/([^/]+)\//.exec(url.trim());
  try { return m ? decodeURIComponent(m[1]) : null; } catch { return null; }
}

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const jourSuivant = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const vraiJour = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

// Google event, or a sentence saying what is wrong. Local wall-clock times: Google applies the French time zone.
export function evenement(b: Record<string, unknown>): Record<string, unknown> | string {
  const titre = texte(b.titre, 200), date = texte(b.date, 10), heure = texte(b.heure, 5), duree = Number(b.duree) || 60;
  if (!titre) return 'Il manque le titre';
  if (!vraiJour(date)) return 'Date invalide';
  if (heure && !/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) return 'Heure invalide';
  if (duree < 5 || duree > 24 * 60) return 'Durée invalide';
  const id = /^[a-f0-9]{16,40}$/.test(String(b.id)) ? { id: String(b.id) } : {};
  const commun = { ...id, summary: titre, location: texte(b.lieu, 300) || undefined, description: texte(b.note, 2000) || undefined };
  if (!heure) return { ...commun, start: { date }, end: { date: jourSuivant(date) } };
  const fin = new Date(new Date(`${date}T${heure}:00Z`).getTime() + duree * 60000).toISOString().slice(0, 19);
  return { ...commun, start: { dateTime: `${date}T${heure}:00`, timeZone: 'Europe/Paris' }, end: { dateTime: fin, timeZone: 'Europe/Paris' } };
}
