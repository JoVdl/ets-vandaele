import { describe, expect, it } from 'vitest';
import { delaiReponse, dureeCourte, heuresOuvrees, limite } from '../src/lib/delaiReponse';

const d = (s: string) => new Date(s);
describe('48 h ouvrées pour répondre', () => {
  it('saute les week-ends et les jours fériés', () => {
    expect(limite(d('2027-01-05T10:00'))).toEqual(d('2027-01-07T10:00')); expect(limite(d('2027-01-08T10:00'))).toEqual(d('2027-01-12T10:00')); expect(limite(d('2027-01-02T09:00'))).toEqual(d('2027-01-06T00:00')); expect(limite(d('2026-12-31T10:00'))).toEqual(d('2027-01-05T10:00'));
    expect(heuresOuvrees(d('2027-01-08T10:00'), d('2027-01-11T10:00'))).toBe(24); expect(heuresOuvrees(d('2027-01-09T10:00'), d('2027-01-10T10:00'))).toBe(0);
  });
  it('donne le reste, la pause et le retard', () => {
    expect(delaiReponse(d('2027-01-05T10:00'), d('2027-01-05T10:00'))).toMatchObject({ reste: 48, part: 1, ton: 'bon', pause: false }); expect(delaiReponse(d('2027-01-05T10:00'), d('2027-01-07T04:00'))).toMatchObject({ reste: 6, ton: 'court' });
    expect(delaiReponse(d('2027-01-08T10:00'), d('2027-01-09T15:00'))).toMatchObject({ reste: 34, pause: true }); expect(delaiReponse(d('2027-01-08T10:00'), d('2027-01-12T13:00'))).toMatchObject({ reste: -3, part: 0, ton: 'retard' });
  });
  it('s\'écrit court', () => { expect([.5, 31.7, 48, -75].map(dureeCourte)).toEqual(['30 min', '31 h', '48 h', '3 j']); });
});
