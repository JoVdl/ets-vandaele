// Planned maintenance: due after a number of hours, a number of months, or whichever comes first
import type { Entretien, Materiel } from '../types/materiel';
import { heuresCompteur } from './materielStats';

export interface EtatEntretien { entretien: Entretien; etat: 'ok' | 'bientot' | 'du'; texte: string; resteH?: number; date?: string }

export function plusMois(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
const fr = (iso: string) => iso.split('-').reverse().join('/');

export function entretiensDus(m: Materiel, today: string): EtatEntretien[] {
  const h = heuresCompteur(m);
  return (m.entretiens ?? []).map(x => {
    const resteH = x.toutesLesH ? x.dernierH + x.toutesLesH - h : undefined;
    const date = x.tousLesMois ? plusMois(x.dernierLe, x.tousLesMois) : undefined;
    const jours = date ? Math.round((Date.parse(date) - Date.parse(today)) / 86400000) : undefined;
    const du = (resteH != null && resteH <= 0) || (jours != null && jours <= 0);
    const bientot = (resteH != null && resteH <= Math.min(30, x.toutesLesH! * 0.15)) || (jours != null && jours <= 30);
    const parts = [
      resteH != null ? (resteH <= 0 ? `dépassé de ${Math.round(-resteH)} h` : `dans ${Math.round(resteH)} h`) : '',
      date ? (jours! <= 0 ? `prévu le ${fr(date)}` : `avant le ${fr(date)}`) : '',
    ].filter(Boolean);
    return { entretien: x, etat: du ? 'du' : bientot ? 'bientot' : 'ok', texte: parts.join(', ') || 'sans échéance', resteH, date };
  });
}
