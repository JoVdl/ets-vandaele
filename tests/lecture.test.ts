import { describe, expect, it } from 'vitest';
import { essentiel, reperer, structurer, type Morceau } from '../src/lib/lecture';
const L = (y: number, s: string, x = 50, h = 10, gras = false): Morceau => ({ x, y, s, h, gras, l: s.length * h * 0.5 });
const long = 'Le titulaire doit effectuer la coupe avant le 28 février 2030 sur une surface de 4 500 m² et une pénalité de';
const page = (n: number, corps: Morceau[]) => [L(800, 'Commune de Test, CCTP'), ...corps, L(20, `Page ${n} sur 3`)];
describe('lecture facile', () => {
  const b = structurer([page(1, [L(700, '1. Objet du marché', 50, 14, true), L(670, long), L(657, '100 € par jour sera appliquée.'), L(630, '• Coupe à 20 cm'), L(610, '• Interdiction de couper au ras du sol')]), page(2, [L(700, '2. Prix', 50, 14, true), L(670, 'Poste'), L(670, 'Prix', 300), L(655, 'Fauche'), L(655, '10 €', 300), L(640, 'Transport'), L(640, '20 €', 300)]), page(3, [L(700, 'Fin du document, sans rien de plus.')])]);
  it('titres, phrases recollées, listes, sans en-têtes ni pieds de page', () => {
    expect(b.filter(x => x.t === 'h').map(x => 'texte' in x && x.texte)).toEqual(['1. Objet du marché', '2. Prix']); expect(b[1]).toMatchObject({ t: 'p', texte: `${long} 100 € par jour sera appliquée.` }); expect(b.filter(x => x.t === 'li')).toHaveLength(2); expect(JSON.stringify(b)).not.toMatch(/Commune de Test|Page 1/);
  });
  it('un tableau de PDF reste une image de la page', () => expect(b.find(x => x.t === 'zone')).toMatchObject({ page: 2, rangs: [['Poste', 'Prix'], ['Fauche', '10 €'], ['Transport', '20 €']] }));
  it('repère argent, dates, mesures et obligations sans rien perdre', () => { const r = reperer(long + ' 100 € HT'); expect(r.map(x => x.s).join('')).toBe(`${long} 100 € HT`); expect(r.filter(x => x.g).map(x => [x.g, x.s])).toEqual([['date', '28 février 2030'], ['mesure', '4 500 m²'], ['alerte', 'pénalité'], ['argent', '100 € HT']]); expect(reperer('Visite non obligatoire').some(x => x.g)).toBe(false); });
  it('points clés pris dans le texte', () => expect(essentiel(b).map(e => e.cle)).toContain('Quantité'));
});
