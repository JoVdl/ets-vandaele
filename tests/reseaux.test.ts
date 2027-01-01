import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../src/lib/reseaux/bibliotheque';
import { CATALOGUE } from '../src/lib/reseaux/catalogue';
import { choisirPassages } from '../src/lib/reseaux/montage-passages';
import { AUTEUR, avecCredit, INSTAGRAM, MUSIQUES } from '../src/lib/reseaux/musiques';
import { creneaux, programmer, propositionsDuLot, ressemblance, type Lot } from '../src/lib/reseaux/programme';
import { aFaire, avecAuteur, contenu, heureParis, type PostValide } from '../functions/src/parutions';
import { etatParution, tropJuste } from '../src/lib/reseaux/parution';
import { parTheme, PUBLIES, vues } from '../src/lib/reseaux/publies';
import { dureeMontage, texteComplet } from '../src/lib/reseaux/types';

const lot: Lot = { id: 'l1', theme: 'aspiration', lieu: 'Baie de Somme', note: '80 cm de vase', creeLe: '2027-01-02T10:00:00Z', fichiers: [
  { url: 'https://x/apres.jpg', chemin: 'posts/a', type: 'photo', moment: 'apres' }, { url: 'https://x/avant.jpg', chemin: 'posts/b', type: 'photo', moment: 'avant' },
  { url: 'https://x/film.mp4', chemin: 'posts/c', type: 'video', moment: 'pendant', duree: 20, mouvements: Array.from({ length: 20 }, (_, t) => ({ t, v: t === 12 || t === 4 ? 9 : 1 })) }] };

describe('calendrier', () => {
  it('place une ou deux publications par semaine, aux bons moments', () => {
    expect(creneaux('2027-01-01', 2, 3)).toEqual([{ date: '2027-01-03', heure: '20:00' }, { date: '2027-01-06', heure: '12:30' }, { date: '2027-01-10', heure: '20:00' }]);
    expect(creneaux('2027-01-01', 1, 2).map(c => c.date)).toEqual(['2027-01-06', '2027-01-13']);
  });
  it('laisse tranquille une semaine déjà remplie, même à un autre jour', () => {
    expect(creneaux('2027-01-04', 1, 1, ['2027-01-07'])[0].date).toBe('2027-01-13');
    expect(creneaux('2027-01-04', 2, 2, ['2027-01-07']).map(c => c.date)).toEqual(['2027-01-06', '2027-01-13']);
  });
  it('varie les sujets et respecte les saisons', () => {
    const p = programmer({ today: '2027-01-01', rythme: 2, nb: 16, posts: [] });
    expect(new Set(p.map(x => x.proposition.id)).size).toBe(p.length); expect(p.length).toBeGreaterThanOrEqual(12);
    for (const x of p) if (x.proposition.mois) expect(x.proposition.mois).toContain(Number(x.date.slice(5, 7)));
    for (let i = 1; i < 8; i++) expect(p[i].proposition.theme).not.toBe(p[i - 1].proposition.theme);
  });
  it('ne repropose ni une publication récente ni une idée écartée', () => {
    const a = programmer({ today: '2027-01-01', rythme: 2, nb: 1, posts: [] })[0].proposition.id, b = programmer({ today: '2027-01-01', rythme: 2, nb: 1, posts: [], ecartees: [a] })[0].proposition.id; expect(b).not.toBe(a);
    expect(programmer({ today: '2027-01-01', rythme: 2, nb: 16, ecartees: [b], posts: [{ proposition: a, date: '2026-12-20', creeLe: '2026-12-20T00:00:00Z' }] }).map(x => x.proposition.id)).not.toContain(a);
  });
  it('met le nouveau contenu en premier', () => { expect(programmer({ today: '2027-01-04', rythme: 2, nb: 2, posts: [], lots: propositionsDuLot(lot) })[0].proposition.lot).toBe('l1'); });
});

describe('contenu ajouté', () => {
  it('monte un avant / après et un chantier', () => {
    const [aa, ch] = propositionsDuLot(lot); expect(aa.montage.plans.filter(p => p.etiquette).map(p => [p.etiquette, p.media])).toEqual([['Avant', 'https://x/avant.jpg'], ['Après', 'https://x/apres.jpg']]);
    expect(aa.texte).toContain('Baie de Somme'); expect(aa.texte).toContain('80 cm de vase'); expect(aa.montage.plans.at(-1)?.fin).toBe(true); expect(ch.montage.plans.length).toBeGreaterThan(2);
    for (const p of [aa, ch]) { expect(dureeMontage(p.montage)).toBeGreaterThan(6); expect(dureeMontage(p.montage)).toBeLessThan(32); }
  });
  it('fonctionne avec une seule photo, et sans rien', () => {
    expect(propositionsDuLot({ ...lot, fichiers: [lot.fichiers[0]] })).toHaveLength(1); expect(propositionsDuLot({ ...lot, fichiers: [] })).toEqual([]);
  });
  it('garde les passages où ça bouge, dans la vidéo', () => {
    const p = choisirPassages(lot.fichiers[2].mouvements!, 20, 2, 3); expect(p).toHaveLength(2); for (const d of p) { expect(d).toBeGreaterThanOrEqual(0); expect(d + 3).toBeLessThanOrEqual(20); }
    expect([4, 12].every(t => p.some(d => d <= t && t <= d + 3))).toBe(true);
  });
});

describe('vidéos prêtes', () => {
  it('a ses fichiers, des plans valables et une adresse dans chaque texte', () => {
    for (const p of CATALOGUE) {
      for (const f of p.photos ?? [p.video!, p.affiche!]) expect(existsSync(`public/reseaux/${f.split('/reseaux/')[1]}`), f).toBe(true);
      expect(texteComplet(p)).toContain('curagevandaele.fr'); expect(p.format, p.id).toBeTruthy(); if (p.photos) expect(p.photos.length).toBeLessThanOrEqual(10);
      for (const pl of p.montage.plans) { for (const m of [pl.media, pl.media2]) if (m) expect(BIBLIOTHEQUE[m], m).toBeTruthy(); expect(pl.media || pl.schema || pl.ecran || pl.fin).toBeTruthy(); }
    }
    for (const m of Object.values(BIBLIOTHEQUE)) expect(existsSync(`public/reseaux/${m.fichier}`), m.fichier).toBe(true);
  });
});
describe('musique et variété', () => {
  const videos = CATALOGUE.filter(p => !p.photos);
  it('chaque vidéo a sa musique, son auteur est cité et le fichier existe', () => {
    for (const id of Object.keys(MUSIQUES)) expect(existsSync(`public/reseaux/musiques/${id}.m4a`), id).toBe(true);
    for (const p of videos) { const t = texteComplet(p); expect(t).toContain(AUTEUR); expect(t).toContain(MUSIQUES[p.montage.musique!].titre); expect(avecAuteur({ id: '', plateformes: [], statut: '', texte: p.texte, video: p.video })).toBe(avecCredit(p.texte, p.montage.musique)); }
  });
  it('change l\'auteur avec la musique, sans toucher au texte', () => {
    const a = avecCredit('Mon texte\n\n#etang', 'banjo'), b = avecCredit(a, 'funk'); expect(b).toBe(avecCredit('Mon texte\n\n#etang', 'funk')); expect(avecCredit(b)).toBe('Mon texte\n\n#etang');
  });
  it('coupe les plans sur le rythme', () => { for (const p of videos) { const bpm = MUSIQUES[p.montage.musique!].bpm; if (bpm) for (const pl of p.montage.plans) { const n = pl.duree * bpm / 60; expect(Math.abs(n - Math.round(n)), p.id).toBeLessThan(.01); } } });
  it('varie les longueurs, les styles et les voisines', () => {
    const d = videos.map(p => dureeMontage(p.montage)); expect(Math.min(...d)).toBeLessThan(8); expect(Math.max(...d)).toBeGreaterThan(35); expect(new Set(videos.map(p => p.montage.style ?? 'cartouche')).size).toBe(4);
    const l = programmer({ today: '2027-01-01', rythme: 2, nb: 16, posts: [] }).map(x => x.proposition); expect(l).toHaveLength(16);
    for (let i = 1; i < 12; i++) { expect(l[i].format, `${l[i - 1].id} puis ${l[i].id}`).not.toBe(l[i - 1].format); expect(ressemblance(l[i], l[i - 1])).toBeLessThan(30); }
  });
  it('remplace le son sur Instagram seulement, et laisse TikTok choisir pour les photos', () => {
    const p: PostValide = { id: 'a', texte: 'Bonjour', plateformes: ['Instagram', 'TikTok'], statut: 'programme', video: '/ets-vandaele/x.mp4', sonInstagram: INSTAGRAM[0].id };
    expect(contenu(p).instagramData).toEqual({ type: 'REEL', audioConfiguration: { audioId: INSTAGRAM[0].id, audioVolume: 100, videoVolume: 0 } }); expect(contenu({ ...p, sonInstagram: '' }).instagramData).toEqual({ type: 'REEL' });
    const f = contenu({ ...p, video: undefined, media: ['/ets-vandaele/a.jpg', '/ets-vandaele/b.jpg'] }); expect(f.instagramData).toEqual({ type: 'POST' }); expect(f.tiktokData).toMatchObject({ autoAddMusic: true }); expect(f.media).toHaveLength(2);
  });
});
describe('résultats', () => {
  it('classe les sujets et a toutes ses images', () => {
    expect(PUBLIES).toHaveLength(24); expect(Math.max(...PUBLIES.map(vues))).toBe(1940132 + 125657); expect(parTheme()[0].vues).toBeGreaterThanOrEqual(parTheme()[1].vues);
    const v = readdirSync('public/reseaux/vignettes'); for (const p of PUBLIES) expect(v).toContain(p.vignette.split('/').pop());
  });
});

describe('parution automatique', () => {
  const p = (x: Partial<PostValide> = {}): PostValide => ({ id: 'a', texte: 'Bonjour', plateformes: ['Facebook', 'Instagram', 'TikTok'], date: '2027-01-06', heure: '12:30', statut: 'programme', auto: true, video: '/ets-vandaele/reseaux/videos/x.mp4', ...x }), N = '2027-01-05T11:43';
  const faire = (x: Partial<PostValide>, n = N) => aFaire([p(x)], n).actions.map(a => a.action);
  it('ne laisse partir que ce qui est validé', () => {
    expect(faire({})).toEqual(['programmer']); expect(faire({ auto: undefined })).toEqual([]); expect(faire({ statut: 'a_valider' })).toEqual([]); expect(faire({ statut: 'publie' })).toEqual([]); expect(faire({ retire: true })).toEqual([]);
  });
  it('envoie la vidéo, le texte et l\'heure de Paris', () => {
    const i = aFaire([p()], N).actions[0].info!; expect(i).toMatchObject({ autoPublish: true, draft: false, text: 'Bonjour', media: ['https://jovdl.github.io/ets-vandaele/reseaux/videos/x.mp4'], publicationDate: { dateTime: '2027-01-06T12:30:00', timezone: 'Europe/Paris' }, facebookData: { type: 'REEL' }, instagramData: { type: 'REEL' } });
    expect(heureParis(new Date('2027-07-01T10:00:00Z'))).toBe('2027-07-01T12:00');
  });
  it('donne toujours un titre à TikTok, et renvoie ce qui avait été refusé sans titre', () => {
    const t = (x: Partial<PostValide>) => (contenu(p(x)).tiktokData as { title: string }).title;
    expect(t({ titre: 'La vase au ralenti' })).toBe('La vase au ralenti'); expect(t({})).toBe('Bonjour'); expect(t({ texte: '👇\n\nDeuxième ligne' })).toBe('Deuxième ligne'); expect(t({ titre: 'mot '.repeat(60) }).length).toBeLessThanOrEqual(90);
    expect(contenu(p({ plateformes: ['Facebook'] })).tiktokData).toBeUndefined();
    expect(faire({ relais: { etat: 'erreur', empreinte: 'ancienne', quand: '2027-01-06T12:30', essais: 3, le: '' } })).toEqual(['programmer']);
  });
  it('attend les trois derniers jours, et jamais une heure passée', () => { expect(faire({ date: '2027-01-20' })).toEqual([]); expect(faire({ date: '2027-01-05', heure: '11:45' })).toEqual([]); expect(faire({ date: '2027-01-04' })).toEqual([]); });
  it('suit les changements et les annulations', () => {
    const e = aFaire([p()], N).actions[0].empreinte, relais = { etat: 'programme' as const, empreinte: e, quand: '2027-01-06T12:30', uuid: 'u', le: '' };
    expect(faire({ relais })).toEqual([]); expect(faire({ relais, heure: '18:00' })).toEqual(['modifier']); expect(faire({ relais, statut: 'a_valider' })).toEqual(['retirer']); expect(faire({ relais, statut: 'publie' })).toEqual(['retirer']); expect(aFaire([p({ relais, retire: true, statut: 'a_valider' })], N).actions[0].info).toMatchObject({ draft: true, autoPublish: false });
    expect(faire({ relais }, '2027-01-06T18:43')).toEqual(['verifier']); expect(faire({ relais: { ...relais, etat: 'retire' } })).toEqual(['modifier']); expect(faire({ relais: { ...relais, etat: 'erreur', essais: 3 } })).toEqual([]);
  });
  it('refuse une adresse étrangère et une vidéo manquante', () => { expect(aFaire([p({ video: 'https://autre.fr/x.mp4' })], N).refus).toHaveLength(1); expect(aFaire([p({ video: undefined })], N).refus).toHaveLength(1); expect(faire({ video: undefined, plateformes: ['Facebook'] })).toEqual(['programmer']); });
  it('dit au patron où en est sa publication', () => {
    const now = new Date(2027, 0, 5, 9, 0), b = { id: 'a', texte: 't', plateformes: [], creeLe: '', date: '2027-01-06', heure: '12:30', statut: 'programme' as const, auto: true, valideLe: '2027-01-05T08:00:00Z' };
    expect(etatParution(b, now)).toBe('valide'); expect(etatParution({ ...b, auto: undefined }, now)).toBe('a_valider'); expect(etatParution({ ...b, date: '2027-01-04' }, now)).toBe('rate');
    const le = '2027-01-05T09:00:00Z'; expect(etatParution({ ...b, relais: { etat: 'programme', quand: '2027-01-06T12:30', le } }, now)).toBe('programme'); expect(etatParution({ ...b, relais: { etat: 'programme', quand: '2027-01-05T08:00', le } }, now)).toBe('parti'); expect(etatParution({ ...b, relais: { etat: 'erreur', le } }, now)).toBe('erreur');
    expect(tropJuste('2027-01-05T12:30', now)).toBe(false); expect(tropJuste('2027-01-05T12:00', now)).toBe(true); expect(tropJuste('2027-01-05T11:00', now)).toBe(true);
  });
});
