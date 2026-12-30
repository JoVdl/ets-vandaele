import { describe, expect, it } from 'vitest';
import { joursIsoles, profondeurTotale } from '../src/lib/profondeurs';
import type { SuiviSession } from '../src/types/suivi';
const s = (jour: number, prof: number, passes = 1) => ({ id: `s${jour}`, dateDebut: `2030-01-${String(jour).padStart(2, '0')}T07:00:00Z`, profondeurDragageM: prof, nbPassesParPosition: passes }) as SuiviSession;
describe('jour à une autre profondeur', () => {
  it('trouve le jour isolé, quel que soit le découpage en passes', () => {
    const r = joursIsoles([s(1, 0.5, 2), s(2, 0.5, 2), s(3, 0.5, 2), s(4, 0.75, 2), s(5, 0.75, 2), s(6, 0.5, 3), s(7, 0.5, 2), s(8, 0.5, 3)]);
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ actuelle: 1, attendue: 1.5, depuis: '2030-01-04T07:00:00Z' }); expect(r[0].session.id).toBe('s7'); expect(profondeurTotale(s(1, 0.5, 3))).toBe(1.5);
  });
  it('laisse un vrai changement de profondeur et le dernier jour', () => { expect(joursIsoles([s(1, 1), s(2, 1), s(3, 1), s(4, 1.5), s(5, 1.5)])).toEqual([]); expect(joursIsoles([s(1, 1), s(2, 1), s(3, 1), s(4, 1.5)])).toEqual([]); });
});
