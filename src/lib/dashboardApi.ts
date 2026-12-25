// Cloud Functions in europe-west1 (see functions/src/dashboard.ts). The patron key is typed once and kept on this device.
const BASE = 'https://europe-west1-ets-vandaele.cloudfunctions.net';
const KEY_NAME = 'dashboard_key';

export function getDashboardKey(): string {
  try { return localStorage.getItem(KEY_NAME) ?? ''; } catch { return ''; }
}
export function setDashboardKey(k: string): void {
  try { localStorage.setItem(KEY_NAME, k.trim()); } catch { /* storage unavailable */ }
}

export interface MailItem { from: string; subject: string; date: string; unseen: boolean }
export interface AgendaItem { title: string; start: string; end?: string }

async function call<T>(fn: string): Promise<T> {
  const key = getDashboardKey();
  if (!key) throw new Error('clé non saisie');
  const r = await fetch(`${BASE}/${fn}?key=${encodeURIComponent(key)}`);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error ?? `erreur ${r.status}`);
  return body as T;
}

// Sends a prepared post to the Metricool planner (validation happens in the Metricool app)
export async function scheduleOnMetricool(post: { texte: string; plateformes: string[]; date: string; media?: string[] }): Promise<{ id: string | null; plannerUrl: string | null }> {
  const key = getDashboardKey();
  if (!key) throw new Error('clé non saisie');
  const r = await fetch(`${BASE}/metricoolSchedule?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error ?? `erreur ${r.status}`);
  return body;
}

export const fetchMails = () => call<{ items: MailItem[] }>('dashboardMails');
export const fetchAgenda = () => call<{ items: AgendaItem[] }>('dashboardAgenda');
