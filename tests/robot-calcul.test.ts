import { describe, expect, it } from 'vitest';
import { coutJour, coutPieces, debitRobot, type CalculRobot } from '../src/lib/robotCalcul';
const c: CalculRobot = { cellule: 0.4, descente: 0.08, montee: 0.08, placer: 6, vitesse: 0.2, marge: 1, pause: 1, pompes: [], kw: { pompe: 2, jets: 1, malaxeur: 1, divers: 0 }, kwh: { secteur: 0.2, groupe: 0.5 }, usureH: 1, surveillanceJour: 100, heuresJour: 20, epaisseur: 0.4, eau: 1 };
describe('rendement du robot', () => {
  it('une case, étape par étape', () => { const d = debitRobot(c, { lmin: 500, part: 0.384 }, 0.4, 1); // 0.0608 m³ in 19 s, 7.5 s of them while crossing; 1.1 m down and up; 8 s to move
    expect(d.volume).toBeCloseTo(0.0608); expect(d.secondes).toBeCloseTo(27.5 + 11.5 + 8, 1); expect(d.m3h).toBeCloseTo((0.0608 / 47) * 3600, 1); });
  it('plus épais, pompe plus forte ou gardée basse : plus vite', () => { const f = (e: number, l = 350, b = false) => debitRobot(c, { lmin: l, part: 0.3 }, e, 1.5, b).m3h; expect(f(0.1)).toBeLessThan(f(0.3)); expect(f(0.3)).toBeLessThan(f(0.8)); expect(f(0.4)).toBeLessThan(f(0.4, 500)); expect(f(0.4)).toBeLessThan(f(0.4, 350, true)); expect(f(0.02)).toBe(0); });
  it('frais d\'une journée et pièces', () => { expect(coutJour(c, 20, 0.5, 'secteur')).toMatchObject({ kwh: 70, energie: 14, usure: 20, total: 134 }); expect(coutPieces([{ nom: 'a', prix: 10, achete: true }, { nom: 'b', prix: 5, achete: false }, { nom: 'c', achete: true }])).toMatchObject({ total: 15, achete: 10, sansPrix: 1 }); });
});
