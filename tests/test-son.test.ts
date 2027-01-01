import { describe, expect, it } from 'vitest';
import type { Post } from '../src/hooks/usePosts';
import { aFaire, apresRefus, type PostValide } from '../functions/src/parutions';
import { INSTAGRAM } from '../src/lib/reseaux/musiques';
import { nouvelEssai, programmer, programmerCourtes } from '../src/lib/reseaux/programme';
import type { Publie } from '../src/lib/reseaux/publies';
import { bilanSon, sonsDuTest } from '../src/lib/reseaux/test-son';

const T = '2027-01-02', usuels = programmer({ today: T, rythme: 3, nb: 24, posts: [] }), courtes = programmerCourtes({ today: T, essai: nouvelEssai(T), posts: [], prevus: usuels }), prevus = [...usuels, ...courtes].sort((a, b) => a.date.localeCompare(b.date));
const post = (x: Partial<Post>): Post => ({ id: x.date ?? 'a', texte: 't', plateformes: ['Facebook', 'Instagram', 'TikTok'], statut: 'programme', creeLe: '', auto: true, video: '/v.mp4', heure: '12:30', ...x });
describe('test du son sur Instagram', () => {
  const sons = sonsDuTest(prevus, [], T), videos = usuels.filter(p => p.proposition.video && !p.proposition.photos);
  it('alterne une vidéo sur deux, avec des titres connus, jamais pour TikTok seul ni les photos', () => {
    const l = videos.map(p => sons[p.proposition.id]); l.forEach((s, i) => expect(!!s, String(i)).toBe(i % 2 === 1));
    for (const s of l) if (s) expect(INSTAGRAM.some(t => t.id === s)).toBe(true);
    expect(new Set(l.filter(Boolean)).size).toBeGreaterThan(5); expect(Object.keys(sons)).toHaveLength(videos.length);
  });
  it('tient compte de ce qui est déjà validé, et garde deux jours de marge', () => {
    const v = videos.filter(p => p.date >= '2027-01-04').slice(0, 1); expect(sonsDuTest(v, [post({})], T)[v[0].proposition.id]).not.toBe(''); expect(sonsDuTest(v, [post({}), post({ sonInstagram: '1' })], T)[v[0].proposition.id]).toBe('');
    expect(sonsDuTest([{ ...v[0], date: '2027-01-03' }], [post({})], T)[v[0].proposition.id]).toBe(''); expect(sonsDuTest(v, [post({ plateformes: ['TikTok'] })], T)[v[0].proposition.id]).toBe('');
  });
  it('repart avec la musique de la vidéo quand le titre est refusé', () => {
    const p = post({ date: '2027-01-06', sonInstagram: INSTAGRAM[0].id }) as PostValide, N = '2027-01-05T07:43', e = aFaire([p], N).actions[0].empreinte, suite = { ...p, ...apresRefus(p, 'erreur'), relais: { etat: 'erreur' as const, empreinte: e, essais: 3, le: '' } };
    expect(suite).toMatchObject({ sonInstagram: '', sonRefuse: INSTAGRAM[0].id }); const a = aFaire([suite], N).actions; expect(a.map(x => x.action)).toEqual(['programmer']); expect(a[0].info!.instagramData).toEqual({ type: 'REEL' });
    expect(apresRefus(p, 'programme')).toEqual({}); expect(apresRefus({}, 'erreur')).toEqual({});
  });
  it('compare les vues des deux côtés', () => {
    const pub = (date: string, v: number): Publie => ({ date, titre: '', theme: 'aspiration', vignette: '', instagram: { vues: v, aimes: 0, lien: '' } });
    const l = [post({ date: '2027-01-06', sonInstagram: '1', statut: 'publie' }), post({ date: '2027-01-08', statut: 'publie' }), post({ date: '2027-01-10', statut: 'publie' }), post({ date: '2027-02-10' })];
    expect(bilanSon(l, new Date(2027, 1, 1), [pub('2027-01-06', 900), pub('2027-01-08', 100), pub('2027-01-10', 300)])).toEqual({ catalogue: { nb: 1, mesures: 1, vues: 900 }, origine: { nb: 3, mesures: 2, vues: 200 } });
  });
});
