// Metricool counts what is published in a calendar month, once per network. The free plan stops at 20.
import { addMonths, format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Evenement } from './calendrier';
import { RESEAUX } from './types';

export const GRATUIT = 20;
export interface Quota { mois: string; parties: number; validees: number; proposees: number; total: number; max: number | null; depasse?: string; certain: boolean }
const poids = (e: Evenement) => (e.post ? e.post.plateformes.filter(x => (RESEAUX as string[]).includes(x)).length : e.tiktok ? 1 : RESEAUX.length);
export const moisSuivant = (ym: string) => format(addMonths(parseISO(`${ym}-01`), 1), 'yyyy-MM');
// depasse: day of the first publication over the limit. certain: what is approved is already enough to pass it.
export function quota(ym: string, liste: Evenement[], max: number | null): Quota {
  const q: Quota = { mois: ym, parties: 0, validees: 0, proposees: 0, total: 0, max, certain: false }, l = liste.filter(e => e.date.startsWith(ym)), suite: Evenement[] = [];
  for (const e of l) {
    const n = poids(e), r = e.post?.relais?.etat;
    if (e.etat === 'parti' || e.etat === 'publie') { if (r === 'programme' || r === 'publie') q.parties += n; } // published by hand: not Metricool
    else if (e.etat === 'rate') continue;
    else { if (e.etat === 'a_valider') q.proposees += n; else q.validees += n; suite.push(e); }
  }
  q.total = q.parties + q.validees + q.proposees; if (max == null) return q;
  q.certain = q.parties + q.validees > max;
  let n = q.parties; for (const e of suite) { if (q.certain && e.etat === 'a_valider') continue; n += poids(e); if (n > max) { q.depasse = e.date; break; } }
  return q;
}
// Left in a month once the usual publications are out
export const placesRestantes = (liste: Evenement[], max: number | null) => (max == null ? undefined : (ym: string) => max - quota(ym, liste, null).total);
export function motQuota(q: Quota): { mot: string; ton: 'ok' | 'attention' | 'alerte' } {
  const jour = q.depasse && format(parseISO(q.depasse), 'EEEE d', { locale: fr });
  if (q.max == null) return { mot: 'Pas de limite de formule notée.', ton: 'ok' };
  if (q.certain) return { mot: `Trop de validées : ${q.parties + q.validees} pour ${q.max}. Ça bloque le ${jour}.`, ton: 'alerte' };
  if (q.depasse) return { mot: `Si tu valides tout, ça fait ${q.total} : tu dépasses le ${jour}.`, ton: 'attention' };
  return { mot: `Ça passe, même en validant tout (${q.total}).`, ton: 'ok' };
}
