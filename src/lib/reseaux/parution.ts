// Where an approved post stands on its way out
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Post } from '../../hooks/usePosts';
export const PASSAGES = ['07:43', '11:43', '18:43']; // the scheduled Claude session, Paris time
const MARGE = 20; // minutes between a run and the publication
const deux = (n: number) => String(n).padStart(2, '0');
export const local = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`;
export function prochainPassage(now: Date): Date {
  for (let j = 0; ; j++) for (const p of PASSAGES) { const [h, m] = p.split(':').map(Number), d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + j, h, m); if (d > now) return d; }
}
const h = (x: string) => x.replace(':', ' h ').replace(' h 00', ' h');
export const quandLisible = (d?: string, heure?: string) => (d ? `${format(new Date(`${d}T12:00`), 'EEEE d MMMM', { locale: fr })}${heure ? ` à ${h(heure)}` : ''}` : '');
export const prochain = (now: Date) => { const p = new Date(prochainPassage(now).getTime() + MARGE * 60_000); return quandLisible(local(p).slice(0, 10), local(p).slice(11)); };
export const quandDe = (p: Pick<Post, 'date' | 'heure'>) => (p.date && p.heure ? `${p.date}T${p.heure}` : '');
// Too close for the next run: the post would miss its time
export const tropJuste = (quand: string, now: Date) => new Date(`${quand}:00`).getTime() < prochainPassage(now).getTime() + MARGE * 60_000;

export type Etat = 'a_valider' | 'valide' | 'programme' | 'change' | 'parti' | 'erreur' | 'rate' | 'publie';
export function etatParution(p: Post, now: Date): Etat {
  const r = p.relais, q = quandDe(p), ici = local(now);
  if (p.statut === 'publie') return 'publie';
  if (p.statut !== 'programme' || !p.auto) return 'a_valider';
  if (r?.etat === 'erreur' && (!p.valideLe || p.valideLe <= r.le)) return 'erreur';
  if (r?.etat === 'programme') return (r.quand ?? '') <= ici ? 'parti' : p.valideLe && p.valideLe > r.le ? 'change' : 'programme';
  return q <= ici ? 'rate' : 'valide';
}
