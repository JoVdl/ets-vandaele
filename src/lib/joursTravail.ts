// Is the weather right for the work? Water jobs fear wind and frost, land jobs fear a soaked ground.
import type { ChantierType } from '../types';

export interface JourMeteo { date: string; code: number; max: number; min: number; pluie: number; vent: number }
export type Milieu = 'eau' | 'terre' | 'bois';
export const MILIEUX: Record<Milieu, string> = { eau: 'Sur l\'eau', terre: 'Pelle et broyage', bois: 'Bois' };
export const milieuDe = (t: ChantierType): Milieu => (t === 'curage_aspiration' || t === 'faucardage' ? 'eau' : t === 'broyage_forestier' || t === 'deboisement' ? 'bois' : 'terre');
export interface Verdict { niveau: 'bon' | 'moyen' | 'mauvais'; raison: string }

// `jours` starts a few days in the past: the rain already fallen counts
export function verdict(jours: JourMeteo[], date: string, m: Milieu): Verdict | null {
  const i = jours.findIndex(j => j.date === date);
  if (i < 0) return null;
  const j = jours[i], sol = jours.slice(Math.max(0, i - 2), i + 1).reduce((a, x) => a + x.pluie, 0), v: Verdict[] = [];
  const non = (raison: string) => v.push({ niveau: 'mauvais', raison }), bof = (raison: string) => v.push({ niveau: 'moyen', raison });
  if (j.code >= 95) non('Orage');
  if (m === 'eau') { if (j.vent >= 60) non(`Rafales ${Math.round(j.vent)} km/h`); else if (j.vent >= 45) bof(`Vent ${Math.round(j.vent)} km/h`); if (j.min <= -5) non(`Gel ${Math.round(j.min)}°`); else if (j.min <= -2) bof(`Gel ${Math.round(j.min)}°, vider les tuyaux`); }
  else {
    if (j.vent >= (m === 'bois' ? 55 : 80)) non(`Rafales ${Math.round(j.vent)} km/h`);
    if (sol >= 30) non(`Sol détrempé, ${Math.round(sol)} mm en 3 jours`); else if (sol >= 15) bof(`Sol mou, ${Math.round(sol)} mm en 3 jours`);
    if (j.code >= 71 && j.code <= 86 && (j.code <= 77 || j.code >= 85)) bof('Neige');
  }
  if (j.pluie >= 20) bof(`Forte pluie, ${Math.round(j.pluie)} mm`);
  return v.find(x => x.niveau === 'mauvais') ?? v[0] ?? { niveau: 'bon', raison: j.pluie >= 2 ? `Un peu de pluie, ${Math.round(j.pluie)} mm` : 'Temps favorable' };
}
