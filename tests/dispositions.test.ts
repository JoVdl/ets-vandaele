import { describe, expect, it } from 'vitest';
import { DISPOSITIONS, memeDisposition } from '../src/components/Dashboard/modeles';
import { PHONE_LAYOUT } from '../src/components/Dashboard/grille';

describe('dispositions types', () => {
  it.each(DISPOSITIONS.map(d => [d.nom, d.layout] as const))('%s : toutes les tuiles, sans trou ni chevauchement', (_, l) => {
    expect(l.map(x => x.i).sort()).toEqual(PHONE_LAYOUT.map(x => x.i).sort());
    const bas = Math.max(...l.map(x => x.y + x.h)), cases = new Map<string, number>();
    for (const t of l) for (let x = t.x; x < t.x + t.w; x++) for (let y = t.y; y < t.y + t.h; y++) cases.set(`${x},${y}`, (cases.get(`${x},${y}`) ?? 0) + 1);
    expect(cases.size).toBe(24 * bas); expect(Math.max(...cases.values())).toBe(1);
    // Nothing straddles the bottom of the first screen
    for (const t of l) expect(t.y < 24 && t.y + t.h > 24).toBe(false);
  });
  it('reconnaît celle qui est en place', () => { expect(memeDisposition([...DISPOSITIONS[0].layout].reverse(), DISPOSITIONS[0].layout)).toBe(true); expect(memeDisposition(DISPOSITIONS[1].layout, DISPOSITIONS[0].layout)).toBe(false); });
});
