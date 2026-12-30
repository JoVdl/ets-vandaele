// Cloud Functions in europe-west1 (see functions/src/dashboard.ts). The patron key is typed once and kept on this device.
const BASE = 'https://europe-west1-ets-vandaele.cloudfunctions.net';
const KEY_NAME = 'dashboard_key';

export function getDashboardKey(): string {
  try { return localStorage.getItem(KEY_NAME) ?? ''; } catch { return ''; }
}
export function setDashboardKey(k: string): void {
  try { localStorage.setItem(KEY_NAME, k.trim()); } catch { /* storage unavailable */ }
}

export interface MailItem { uid?: number; from: string; address?: string; subject: string; date: string; unseen: boolean; auto?: true; rep?: true } // auto: sent by a machine or to a list; rep: answer within a conversation
export interface MailComplet { from: string; address: string; subject: string; date: string; text: string; files: { piece: number; name: string; type: string; size: number }[] }
export interface AgendaItem { title: string; start: string; end?: string }

async function request(fn: string, params: Record<string, string | number> = {}): Promise<Response> {
  const key = getDashboardKey();
  if (!key) throw new Error('clé non saisie');
  const q = new URLSearchParams({ key, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  let r: Response;
  try { r = await fetch(`${BASE}/${fn}?${q}`); } catch { throw new Error('Connexion impossible. Vérifie ton réseau.'); }
  if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.error ?? `erreur ${r.status}`); }
  return r;
}
const json = async <T>(fn: string, params?: Record<string, string | number>) => (await request(fn, params)).json() as Promise<T>;

export const fetchMails = (limit = 8) => json<{ items: MailItem[] }>('dashboardMails', { limit });
export const fetchMail = (uid: number) => json<MailComplet>('dashboardMails', { uid });
export const fetchAgenda = (jours = 45) => json<{ items: AgendaItem[] }>('dashboardAgenda', { jours, passe: 31 });
export interface NouveauRdv { id: string; titre: string; date: string; heure?: string; duree: number; lieu?: string; note?: string }
// `reglage` tells that Google still has to be allowed to write in the calendar
export async function ajouterRdv(r: NouveauRdv): Promise<{ ok: true } | { ok: false; reglage: 'api' | 'partage'; compte: string }> {
  const key = getDashboardKey();
  if (!key) throw new Error('clé non saisie');
  let x: Response;
  try { x = await fetch(`${BASE}/agendaAjouter`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-dashboard-key': key }, body: JSON.stringify(r) }); } catch { throw new Error('Connexion impossible. Vérifie ton réseau.'); }
  const b = await x.json().catch(() => ({}));
  if (x.status === 409 && b.reglage) return { ok: false, reglage: b.reglage, compte: b.compte };
  if (!x.ok) throw new Error(b.error ?? `erreur ${x.status}`);
  return { ok: true };
}
// Google Calendar opened with everything filled in: one tap on "Enregistrer" is left
export function lienGoogle(r: Omit<NouveauRdv, 'id'>): string {
  const c = (d: string) => d.replace(/[-:]/g, ''), jour = (d: string, n: number) => { const x = new Date(`${d}T12:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const fin = r.heure ? new Date(Date.parse(`${r.date}T${r.heure}:00Z`) + r.duree * 60000).toISOString().slice(0, 19) : '';
  const dates = r.heure ? `${c(`${r.date}T${r.heure}:00`)}/${c(fin)}` : `${c(r.date)}/${c(jour(r.date, 1))}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: r.titre, dates, ctz: 'Europe/Paris', ...(r.lieu ? { location: r.lieu } : {}), ...(r.note ? { details: r.note } : {}) })}`;
}
export async function fetchPiece(uid: number, f: { piece: number; name: string; type: string }): Promise<File> {
  return new File([await (await request('dashboardMails', { uid, piece: f.piece })).arrayBuffer()], f.name, { type: f.type });
}
