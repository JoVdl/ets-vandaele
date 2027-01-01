import { describe, expect, it } from 'vitest';
import type { Post } from '../src/hooks/usePosts';
import { bilan, court, evenements, lundi, mois, plus, semaine } from '../src/lib/reseaux/calendrier';
import { nouvelEssai, programmer, programmerCourtes } from '../src/lib/reseaux/programme';
import type { Publie } from '../src/lib/reseaux/publies';

const now = new Date(2027, 0, 6, 9), today = '2027-01-06', post = (id: string, p: Partial<Post>): Post => ({ id, texte: id, plateformes: ['Facebook'], statut: 'programme', auto: true, creeLe: '2027-01-01T08:00:00Z', heure: '12:30', ...p });
const publies: Publie[] = [{ date: '2027-01-04', titre: 'Mesurée', theme: 'aspiration', vignette: 'v.jpg', facebook: { vues: 1200, aimes: 3, lien: 'x' } }, { date: '2026-12-02', titre: 'Ancienne', theme: 'pelle', vignette: 'w.jpg' }];

describe('calendrier des publications', () => {
  it('rattache les chiffres à la publication du même jour, sans doublon', () => {
    const l = evenements([post('a', { date: '2027-01-04', statut: 'publie' }), post('b', { date: '2027-01-08' }), post('c', {})], [], now, publies);
    expect(l.map(e => [e.date, e.etat, !!e.publie])).toEqual([['2026-12-02', 'publie', true], ['2027-01-04', 'publie', true], ['2027-01-08', 'valide', false]]);
  });
  it('ne colle pas des chiffres à un post pas encore sorti', () => { expect(evenements([post('a', { date: '2027-01-04', auto: false })], [], now, publies).filter(e => e.date === '2027-01-04')).toHaveLength(2); });
  it('signale un trou tant que les posts ne sont pas validés', () => {
    const prevus = programmer({ today, rythme: 2, nb: 4, posts: [] }), vide = semaine('2027-01-11', evenements([], prevus, now, []), 2, today);
    expect(vide).toMatchObject({ aValider: 2, manque: 2 }); expect(bilan(vide, today)).toEqual({ mot: '2 à valider', alerte: true });
    const plein = semaine('2027-01-11', evenements([post('a', { date: '2027-01-13' }), post('b', { date: '2027-01-17' })], [], now, []), 2, today);
    expect(bilan(plein, today)).toEqual({ mot: '2 validés', alerte: false });
    expect(bilan(semaine('2026-12-21', [], 2, today), today)).toEqual({ mot: 'Rien publié', alerte: false });
  });
  it('couvre le mois entier, du lundi au dimanche', () => {
    const m = mois('2027-01', [], 2, today); expect(m[0].debut).toBe('2026-12-28'); expect(m.at(-1)!.jours[6].date).toBe('2027-01-31'); expect(m).toHaveLength(5); expect(mois('2027-03', [], 2, today).at(-1)!.jours[2].date).toBe('2027-03-31');
    expect(lundi('2027-01-03')).toBe('2026-12-28');
  });
  it.each([2, 3] as const)('propose toujours quelque chose, toute l\'année, à %i par semaine', rythme => {
    const posts: { date: string; proposition: string; creeLe: string }[] = []; let reprises = 0;
    for (let w = 0; w < 52; w++) { const t = plus('2027-01-04', w * 7), p = programmer({ today: t, rythme, nb: rythme, posts }).filter(x => x.date <= plus(t, 6)); expect(p.length, t).toBe(rythme); for (const x of p) { if (x.reprise) { reprises++; expect(x.date >= plus(x.reprise, 60)).toBe(true); } posts.push({ date: x.date, proposition: x.proposition.id, creeLe: t }); } }
    expect(reprises).toBeGreaterThan(0);
  });
  it('écrit les vues en court', () => { expect([744, 3573, 2000, 52069, 2065789].map(court)).toEqual(['744', '3,6 k', '2 k', '52 k', '2,1 M']); });
});
describe('essai TikTok', () => {
  const essai = nouvelEssai('2027-01-03'), usuels = programmer({ today: '2027-01-03', rythme: 3, nb: 24, posts: [] }), courtes = programmerCourtes({ today: '2027-01-03', essai, posts: [], prevus: usuels });
  const post = (p: typeof courtes[number]) => ({ id: p.date, texte: 't', plateformes: p.proposition.tiktok ? ['TikTok'] : ['Facebook', 'Instagram', 'TikTok'], date: p.date, heure: p.heure, proposition: p.proposition.id, creeLe: p.date, statut: 'programme' as const, auto: true });
  it('donne une vidéo TikTok par jour pendant 28 jours, sans répéter', () => {
    const jours = [...usuels, ...courtes].map(p => p.date).filter(d => d >= essai.debut && d <= essai.fin); expect(new Set(jours).size).toBe(28); expect(jours).toHaveLength(28);
    expect(courtes).toHaveLength(16); expect(new Set(courtes.map(c => c.proposition.id)).size).toBe(16); expect(courtes.every(c => c.proposition.tiktok)).toBe(true); expect(usuels.some(c => c.proposition.tiktok)).toBe(false);
  });
  it('ne change pas le programme habituel quand on valide les courtes, et inversement', () => {
    const p = courtes.slice(0, 4).map(post); expect(programmer({ today: '2027-01-03', rythme: 3, nb: 24, posts: p })).toEqual(usuels);
    expect(programmerCourtes({ today: '2027-01-03', essai, posts: p, prevus: usuels })).toEqual(courtes.slice(4));
  });
  it('ne réclame que les jours qui restent', () => { expect(semaine('2026-12-28', [], 3, '2027-01-02').manque).toBe(1); expect(semaine('2026-12-28', evenements([{ id: 'd', texte: 't', plateformes: ['Facebook', 'Instagram', 'TikTok'], date: '2027-01-03', heure: '20:00', creeLe: '', statut: 'programme', auto: true }], [], new Date(2027, 0, 2, 8), []), 3, '2027-01-02').manque).toBe(0); expect(semaine('2027-01-04', [], 3, '2027-01-04').manque).toBe(3); });
  it('compte ce qui manque dans la semaine, et rien sans essai', () => {
    const t = '2027-01-04', now = new Date(2027, 0, 4, 8), sans = evenements([], [...usuels, ...courtes], now, []), avec = evenements([...usuels.slice(0, 4), ...courtes.slice(0, 4)].map(post), [], now, []);
    expect(semaine(t, sans, 3, t, essai).manque).toBe(7); expect(semaine(t, avec, 3, t, essai).manque).toBe(0); expect(semaine(t, sans, 3, t).manque).toBe(3); expect(programmerCourtes({ today: t, essai: null, posts: [], prevus: usuels })).toEqual([]);
  });
});
