import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../src/lib/reseaux/bibliotheque';
import { CATALOGUE } from '../src/lib/reseaux/catalogue';
import { choisirPassages } from '../src/lib/reseaux/montage-passages';
import { creneaux, programmer, propositionsDuLot, type Lot } from '../src/lib/reseaux/programme';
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
      expect(existsSync(`public/reseaux/videos/${p.id}.mp4`), p.id).toBe(true); expect(existsSync(`public/reseaux/videos/${p.id}.jpg`), p.id).toBe(true); expect(texteComplet(p)).toContain('curagevandaele.fr'); 
      expect(dureeMontage(p.montage)).toBeGreaterThan(10); for (const pl of p.montage.plans) { if (pl.media) expect(BIBLIOTHEQUE[pl.media], pl.media).toBeTruthy(); expect(pl.media || pl.schema || pl.ecran || pl.fin).toBeTruthy(); }
    }
    for (const m of Object.values(BIBLIOTHEQUE)) expect(existsSync(`public/reseaux/${m.fichier}`), m.fichier).toBe(true);
  });
});
describe('résultats', () => {
  it('classe les sujets et a toutes ses images', () => {
    expect(PUBLIES).toHaveLength(24); expect(Math.max(...PUBLIES.map(vues))).toBe(1940132 + 125657); expect(parTheme()[0].vues).toBeGreaterThanOrEqual(parTheme()[1].vues);
    const v = readdirSync('public/reseaux/vignettes'); for (const p of PUBLIES) expect(v).toContain(p.vignette.split('/').pop());
  });
});
