import { describe, expect, it } from 'vitest';
import type { Post } from '../src/hooks/usePosts';
import { evenements } from '../src/lib/reseaux/calendrier';
import { nouvelEssai, programmer, programmerCourtes } from '../src/lib/reseaux/programme';
import { moisSuivant, motQuota, placesRestantes, quota } from '../src/lib/reseaux/quota';

const now = new Date(2027, 0, 10, 9), post = (date: string, x: Partial<Post> = {}): Post => ({ id: date, texte: 't', plateformes: ['Facebook', 'Instagram', 'TikTok'], statut: 'programme', auto: true, creeLe: '', date, heure: '12:30', ...x }), relais = (date: string) => ({ etat: 'programme' as const, quand: `${date}T12:30`, le: '' });
const q = (p: Post[], max: number | null = 20, prevus = programmer({ today: '2027-01-10', rythme: 3, nb: 0, posts: [] })) => quota('2027-01', evenements(p, prevus, now, []), max);
describe('quota Metricool', () => {
  it('compte une fois par réseau, et seulement ce qui passe par Metricool', () => {
    expect(q([post('2027-01-06', { relais: relais('2027-01-06') }), post('2027-01-07', { statut: 'publie', relais: { ...relais('2027-01-07'), etat: 'publie' }, plateformes: ['TikTok'] }), post('2027-01-08', { statut: 'publie' }), post('2027-01-05'), post('2027-01-13'), post('2026-12-30', { relais: relais('2026-12-30') })])).toMatchObject({ parties: 4, validees: 3, proposees: 0, total: 7, certain: false });
  });
  it('donne le jour où ça dépasse, selon ce qui est validé ou seulement proposé', () => {
    const v = ['11', '12', '13', '14', '15', '16', '17'].map(d => post(`2027-01-${d}`)); const r = q(v); expect(r).toMatchObject({ validees: 21, certain: true, depasse: '2027-01-17' }); expect(motQuota(r)).toEqual({ mot: 'Trop de validées : 21 pour 20. Ça bloque le dimanche 17.', ton: 'alerte' });
    const p = programmer({ today: '2027-01-02', rythme: 3, nb: 20, posts: [] }), s = quota('2027-01', evenements([], p, new Date(2027, 0, 2, 1), []), 20); expect(s.proposees).toBe(39); expect(s.depasse).toBe('2027-01-17'); expect(motQuota(s).ton).toBe('attention');
    expect(motQuota(q(v.slice(0, 6))).ton).toBe('ok'); expect(motQuota(q(v, null)).ton).toBe('ok'); expect(moisSuivant('2027-12')).toBe('2028-01');
  });
});
describe('essai TikTok en formule gratuite', () => {
  const T = '2027-01-02', n = new Date(2027, 0, 2, 9), essai = nouvelEssai(T), dim = post('2027-01-03', { heure: '20:00' });
  const faire = (rythme: 1 | 2 | 3, posts: Post[]) => { const usuels = programmer({ today: T, rythme, nb: rythme * 10, posts }), courtes = programmerCourtes({ today: T, essai, posts, prevus: usuels, reste: placesRestantes(evenements(posts, usuels, n, []), 20) }); return { courtes, q: quota('2027-01', evenements(posts, [...usuels, ...courtes], n, []), 20) }; };
  it('remplit le quota sans jamais le dépasser, bien réparti', () => {
    const { courtes, q: r } = faire(1, [dim]); expect(r.total).toBe(20); expect(r.depasse).toBeUndefined(); expect(courtes).toHaveLength(5);
    const j = courtes.map(c => Number(c.date.slice(8))); for (let i = 1; i < j.length; i++) expect(j[i] - j[i - 1]).toBeGreaterThan(1); expect(courtes.every(c => c.proposition.tiktok)).toBe(true);
  });
  it('reste à 20 quand on valide, et ne propose rien si le quota est plein', () => {
    const v = faire(1, [dim]).courtes.slice(0, 2).map(c => post(c.date, { heure: c.heure, plateformes: ['TikTok'], proposition: c.proposition.id })), r = faire(1, [dim, ...v]); expect(r.q.total).toBe(20); expect(r.courtes).toHaveLength(3);
    expect(faire(3, [dim]).courtes).toEqual([]);
  });
});
