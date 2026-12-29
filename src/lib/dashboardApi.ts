// Cloud Functions in europe-west1 (see functions/src/dashboard.ts). The patron key is typed once and kept on this device.
const BASE = 'https://europe-west1-ets-vandaele.cloudfunctions.net';
const KEY_NAME = 'dashboard_key';

export function getDashboardKey(): string {
  try { return localStorage.getItem(KEY_NAME) ?? ''; } catch { return ''; }
}
export function setDashboardKey(k: string): void {
  try { localStorage.setItem(KEY_NAME, k.trim()); } catch { /* storage unavailable */ }
}

export interface MailItem { uid?: number; from: string; address?: string; subject: string; date: string; unseen: boolean }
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
export const fetchAgenda = () => json<{ items: AgendaItem[] }>('dashboardAgenda');
export async function fetchPiece(uid: number, f: { piece: number; name: string; type: string }): Promise<File> {
  return new File([await (await request('dashboardMails', { uid, piece: f.piece })).arrayBuffer()], f.name, { type: f.type });
}
