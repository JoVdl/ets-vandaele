import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export interface SuiviConfig {
  salaryPin:    string;
  patronPin:    string;
  salarieName?: string;  // prénom affiché à la place de "Salarié"
}

const DEFAULTS: SuiviConfig = { salaryPin: '1234', patronPin: '2001', salarieName: 'Hugo' };
const SESSION_KEY = 'suivi_pin_role';

export async function loadSuiviConfig(): Promise<SuiviConfig> {
  try {
    const snap = await getDoc(doc(db, 'config', 'suivi'));
    if (snap.exists()) return { ...DEFAULTS, ...(snap.data() as Partial<SuiviConfig>) };
  } catch { /* offline — use defaults */ }
  return DEFAULTS;
}

export async function saveSuiviConfig(cfg: SuiviConfig): Promise<void> {
  await setDoc(doc(db, 'config', 'suivi'), cfg, { merge: true });
}

// Salarié access is paused: new logins with the salarié code are refused. Sessions already open on a
// device keep working until they expire, so a session in progress is not cut. Set to true to restore.
export const SALARIE_ACCESS_ENABLED = false;

export function checkPin(entered: string, cfg: SuiviConfig): 'patron' | 'salarie' | null {
  if (entered === cfg.patronPin) return 'patron';
  if (SALARIE_ACCESS_ENABLED && entered === cfg.salaryPin) return 'salarie';
  return null;
}

// ── Session storage (so PIN isn't re-entered on every open) ─────────────────

interface PinSession { role: 'patron' | 'salarie'; expiresAt: number; }

export function saveSession(role: 'patron' | 'salarie'): void {
  // Patron stays signed in for 30 days; the salarié for 24 hours
  const days = role === 'patron' ? 30 : 1;
  const s: PinSession = { role, expiresAt: Date.now() + days * 24 * 60 * 60 * 1000 };
  localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

export function loadSession(): 'patron' | 'salarie' | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s: PinSession = JSON.parse(raw);
    if (Date.now() > s.expiresAt) { localStorage.removeItem(SESSION_KEY); return null; }
    return s.role;
  } catch { return null; }
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

// ── Planning session (PIN patron, 24 h) ─────────────────────────────────────

const PLANNING_KEY = 'ets_planning_session';

export function savePlanningSession(): void {
  localStorage.setItem(PLANNING_KEY, JSON.stringify({ expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }));
}

export function loadPlanningSession(): boolean {
  try {
    const raw = localStorage.getItem(PLANNING_KEY);
    if (!raw) return false;
    const { expiresAt } = JSON.parse(raw);
    if (Date.now() > expiresAt) { localStorage.removeItem(PLANNING_KEY); return false; }
    return true;
  } catch { return false; }
}

export function clearPlanningSession(): void {
  localStorage.removeItem(PLANNING_KEY);
}
