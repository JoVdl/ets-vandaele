// Day-by-day statement of the hours done on a chantier, to attach to an invoice
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Chantier } from '../types';
import type { SuiviSession } from '../types/suivi';
import { esc } from './print';

export interface JourReleve { date: Date; debut: Date; fin: Date; heures: number; arrets: number; volume: number }
export function joursReleve(sessions: SuiviSession[], volumeOf: (s: SuiviSession) => number = () => 0): JourReleve[] {
  const m = new Map<string, JourReleve>();
  for (const s of [...sessions].sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))) {
    const d = new Date(s.dateDebut), k = format(d, 'yyyy-MM-dd');
    const fin = s.dateFin ? new Date(s.dateFin) : new Date(d.getTime() + s.dureeMinutes * 60000);
    const j = m.get(k) ?? { date: d, debut: d, fin, heures: 0, arrets: 0, volume: 0 };
    j.fin = fin > j.fin ? fin : j.fin; j.heures += s.dureeMinutes / 60; j.volume += volumeOf(s);
    j.arrets += (s.incidents?.reduce((a, i) => a + i.dureeMinutes, 0) ?? 0) / 60;
    m.set(k, j);
  }
  return [...m.values()];
}

const n = (x: number, dp = 2) => x.toLocaleString('fr-FR', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export function releveHtml(c: Chantier, sessions: SuiviSession[], heuresJour: number, volumeOf?: (s: SuiviSession) => number): string {
  const js = joursReleve(sessions, volumeOf);
  const t = js.reduce((a, j) => ({ h: a.h + j.heures, x: a.x + j.arrets, v: a.v + j.volume }), { h: 0, x: 0, v: 0 });
  const vol = t.v > 0;
  return `<p>Client : <b>${esc(c.client || 'à compléter')}</b>${c.adresse ? ` · Lieu : ${esc(c.adresse)}` : ''}</p>
<p class="m">Heures relevées par GPS au démarrage et à l'arrêt de chaque session.</p>
<table><thead><tr><th>Jour</th><th>Début</th><th>Fin</th><th class="r">Heures</th><th class="r">Dont arrêts</th><th class="r">Journées de ${n(heuresJour, heuresJour % 1 ? 1 : 0)} h</th>${vol ? '<th class="r">Volume estimé</th>' : ''}</tr></thead><tbody>
${js.map(j => `<tr><td>${esc(format(j.date, 'EEEE d MMMM yyyy', { locale: fr }))}</td><td>${format(j.debut, 'HH:mm')}</td><td>${format(j.fin, 'HH:mm')}</td><td class="r">${n(j.heures)}</td><td class="r">${j.arrets ? n(j.arrets) : ''}</td><td class="r">${n(j.heures / heuresJour)}</td>${vol ? `<td class="r">${n(j.volume, 0)} m³</td>` : ''}</tr>`).join('')}
</tbody><tfoot><tr><td colspan="3">${js.length} jour${js.length > 1 ? 's' : ''} sur place</td><td class="r">${n(t.h)}</td><td class="r">${n(t.x)}</td><td class="r">${n(t.h / heuresJour)}</td>${vol ? `<td class="r">${n(t.v, 0)} m³</td>` : ''}</tr></tfoot></table>
<div class="sig"><div>Pour l'entreprise</div><div>Pour le client</div></div>`;
}
