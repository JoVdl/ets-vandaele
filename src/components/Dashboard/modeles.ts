// Ready-made arrangements of the dashboard. Widths repeat and tiles end on shared lines: that is what keeps the screen calm.
// 24 columns; the first 24 rows fill one screen (see useRowHeight).
import type { Layout } from 'react-grid-layout';

type Colonne = [x: number, w: number, tuiles: [id: string, h: number][]];
const bande = (y: number, colonnes: Colonne[]): Layout[] => colonnes.flatMap(([x, w, tuiles]) => { let haut = y; return tuiles.map(([i, h]) => { const l = { i, x, y: haut, w, h }; haut += h; return l; }); });

export interface Disposition { id: string; nom: string; pour: string; layout: Layout[] }
export const DISPOSITIONS: Disposition[] = [
  { id: 'colonnes', nom: 'Trois colonnes', pour: 'Équilibrée. Ce qui presse à gauche, les chantiers au milieu, l\'argent et les clients à droite.', layout: [
    ...bande(0, [[0, 8, [['actions', 16], ['notes', 8]]], [8, 8, [['agenda', 8], ['chantiers', 8], ['meteo', 8]]], [16, 8, [['compta', 8], ['mails', 8], ['marches', 8]]]]),
    ...bande(24, [[0, 8, [['devis', 10], ['robot', 10]]], [8, 8, [['reseaux', 10], ['site', 10]]], [16, 8, [['cap', 8], ['materiel', 6], ['live', 6]]]]),
  ] },
  { id: 'essentiel', nom: 'L\'essentiel d\'abord', pour: 'Six grandes tuiles seulement au premier écran. Le reste est juste en dessous.', layout: [
    ...bande(0, [[0, 10, [['actions', 24]]], [10, 14, [['chantiers', 8]]], [10, 7, [['', 8], ['agenda', 8], ['compta', 8]]], [17, 7, [['', 8], ['meteo', 8], ['notes', 8]]]]).filter(l => l.i),
    ...bande(24, [[0, 6, [['mails', 10], ['cap', 10]]], [6, 6, [['marches', 10], ['robot', 10]]], [12, 6, [['devis', 10], ['site', 10]]], [18, 6, [['reseaux', 10], ['materiel', 5], ['live', 5]]]]),
  ] },
  { id: 'metier', nom: 'Une colonne par sujet', pour: 'De gauche à droite : ta journée, tes chantiers, ton argent, tes clients.', layout: bande(0, [
    [0, 6, [['actions', 15], ['agenda', 9], ['notes', 8], ['robot', 7]]], [6, 6, [['chantiers', 15], ['meteo', 9], ['materiel', 8], ['live', 7]]], [12, 6, [['compta', 7], ['devis', 17], ['cap', 15]]], [18, 6, [['mails', 8], ['site', 8], ['marches', 8], ['reseaux', 15]]],
  ]) },
  { id: 'ecran', nom: 'Tout sur un écran', pour: 'Les quinze tuiles d\'un coup d\'œil, sans faire défiler. Plus petites, pour un grand écran.', layout: bande(0, [
    [0, 6, [['actions', 12], ['agenda', 6], ['notes', 6]]], [6, 6, [['chantiers', 6], ['meteo', 6], ['compta', 6], ['robot', 6]]], [12, 6, [['mails', 6], ['marches', 6], ['devis', 6], ['cap', 6]]], [18, 6, [['site', 8], ['reseaux', 8], ['materiel', 4], ['live', 4]]],
  ]) },
];
export const memeDisposition = (a: Layout[], b: Layout[]) => b.every(l => { const o = a.find(x => x.i === l.i); return !!o && o.x === l.x && o.y === l.y && o.w === l.w && o.h === l.h; });
