import type { SuiviSession } from '../types/suivi';

export const profondeurTotale = (s: Pick<SuiviSession, 'profondeurDragageM' | 'nbPassesParPosition'>) => Math.round((s.profondeurDragageM ?? 0) * Math.max(1, s.nbPassesParPosition ?? 1) * 100) / 100;

export interface JourIsole { session: SuiviSession; actuelle: number; attendue: number; depuis: string }
// A day set to another depth between days that all share the same one: usually a setting left unchanged by mistake.
// Only reported; the correction is always the person's decision.
export function joursIsoles(sessions: SuiviSession[]): JourIsole[] {
  const l = sessions.filter(s => profondeurTotale(s) > 0).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)), p = l.map(profondeurTotale), out: JourIsole[] = [];
  for (let i = 3; i < l.length - 1; i++) {
    const d = p[i - 1];
    if (p[i] === d || p[i - 2] !== d || p[i - 3] !== d || p[i + 1] !== d) continue;
    let k = i - 3; while (k > 0 && p[k - 1] === d) k--;
    out.push({ session: l[i], actuelle: p[i], attendue: d, depuis: l[k].dateDebut });
  }
  return out;
}
