// The calendar a client asks for: one line per job, with a fallback date if the weather or a breakdown gets in the way
import type { Chantier } from '../types';
import { cleClient, nomClient } from './clients';
import { plusJours } from './factures';
import { getEffectiveEtat } from './etat';
import { CHANTIER_TYPES } from './constants';
import { isWorkingDay } from './workingDays';

export interface ClientPlanning { nom: string; chantiers: Chantier[] }
export function clientsAPrevenir(chantiers: Chantier[]): ClientPlanning[] {
  const m = new Map<string, ClientPlanning>();
  for (const c of chantiers) {
    const nom = nomClient(c);
    if (!nom || c.status !== 'confirme' || getEffectiveEtat(c) === 'termine') continue;
    const k = cleClient(nom), x = m.get(k) ?? { nom, chantiers: [] };
    x.chantiers.push(c); m.set(k, x);
  }
  return [...m.values()].map(x => ({ ...x, chantiers: x.chantiers.sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)) })).sort((a, b) => b.chantiers.length - a.chantiers.length);
}
const fr = (iso: string) => new Date(`${iso}T12:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// Next working day at least `n` days after the planned end, or after today for a job already late
export function repli(c: Pick<Chantier, 'dateFin'>, n: number, today = ''): string { let d = plusJours(c.dateFin < today ? today : c.dateFin, n); while (!isWorkingDay(new Date(`${d}T12:00:00`))) d = plusJours(d, 1); return d; }

export function textePlanning(p: ClientPlanning, delai: number, today: string): string {
  const lignes = p.chantiers.map(c => `- ${c.nom} (${(CHANTIER_TYPES[c.type]?.label ?? 'travaux').toLowerCase()}) : ${c.dateDebut < today && getEffectiveEtat(c) === 'a_venir' ? `prévu le ${fr(c.dateDebut)}, à reprogrammer` : c.dateDebut === c.dateFin ? `le ${fr(c.dateDebut)}` : `du ${fr(c.dateDebut)} au ${fr(c.dateFin)}`}. Date de repli : ${fr(repli(c, delai, today))}.`);
  return `Bonjour,\n\nVoici notre planning pour vos chantiers, avec une date de repli pour chacun en cas de mauvais temps ou de panne :\n\n${lignes.join('\n')}\n\nNous vous prévenons par écrit avant la date prévue si l'une d'elles doit bouger.\nMerci de nous confirmer que ces dates vous conviennent.\n\nCordialement,\nETS Vandaele Marcel et Fils`;
}
