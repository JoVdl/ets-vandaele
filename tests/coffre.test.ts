import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/lib/firebase', () => ({ db: {} }));
import { cleValide, ouvrir, sceller } from '../src/lib/coffre';

const cle = Buffer.from(Uint8Array.from({ length: 32 }, (_, i) => i)).toString('base64url');
describe('documents scellés', () => {
  it('se rouvrent avec la même clé et le même nom, et pas autrement', async () => {
    expect(cleValide(cle)).toBe(true);
    const s = await sceller(cle, 'plan', { texte: 'été 12 €', n: 3 });
    expect(JSON.stringify(s)).not.toContain('été');
    expect(await ouvrir(cle, 'plan', s)).toEqual({ texte: 'été 12 €', n: 3 });
    await expect(ouvrir(cle, 'veille', s)).rejects.toThrow();
    await expect(ouvrir(cle.replace(/^./, 'z'), 'plan', s)).rejects.toThrow();
  });
});
