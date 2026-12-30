import { describe, expect, it } from 'vitest';
import { coutJour, coutPieces, debitRobot, type CalculRobot } from '../src/lib/robotCalcul';
const c: CalculRobot = { cellule: 0.4, descente: 0.08, montee: 0.08, placer: 6, vitesse: 0.2, marge: 1, pause: 1, lmin: 500, part: 0.384, charge: 1, kw: { pompe: 2, jets: 1, malaxeur: 1, divers: 0 }, kwh: { secteur: 0.2, groupe: 0.5 }, usureH: 1, surveillanceJour: 100, heuresJour: 20, epaisseur: 0.4, eau: 1 };
describe('rendement du robot', () => {
  // Load (%) and output (m³/h) given by the robot's own app on a 900-cell test pond: mud, water, mode, load, output
  it.each([[0.1, 1, 0, 15, 1.37], [0.2, 1, 0, 23, 2.73], [0.2, 1, 1, 46, 5.41], [0.2, 1, 2, 63, 7.36], [0.4, 1, 0, 38, 4.38], [0.4, 1, 1, 63, 7.26], [0.4, 1, 2, 77, 8.9], [0.8, 1, 1, 76, 8.73], [0.8, 1, 2, 86, 9.93], [0.4, 2, 0, 25, 2.92], [0.4, 2, 1, 56, 6.44], [0.4, 2, 2, 72, 8.26]] as const)('comme l\'appli du robot : %d m de vase, %d m d\'eau, mode %d', (e, w, m, charge, m3h) => {
    const d = debitRobot(c, m, 0.384, e, w); expect(Math.abs(d.charge * 100 - charge)).toBeLessThan(1.5); expect(Math.abs(d.m3h / m3h - 1)).toBeLessThan(0.03);
  });
  it('débit = pompe × charge × part de vase', () => { const d = debitRobot({ ...c, marge: 1.15, pause: 1.1 }, 1, 0.3, 0.5, 1); expect(d.m3h).toBeCloseTo(30 * d.charge * 0.3 * d.net, 5); expect(debitRobot(c, 0, 0.3, 0.02, 1).m3h).toBe(0); });
  it('frais d\'une journée et pièces', () => { expect(coutJour(c, 20, 0.5, 'secteur')).toMatchObject({ kwh: 70, energie: 14, usure: 20, total: 134 }); expect(coutPieces([{ nom: 'a', prix: 10, achete: true }, { nom: 'b', prix: 5, achete: false }, { nom: 'c', achete: true }])).toMatchObject({ total: 15, achete: 10, sansPrix: 1 }); });
});
