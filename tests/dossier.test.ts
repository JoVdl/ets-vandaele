import { describe, expect, it, vi } from 'vitest';
import { strToU8, zipSync } from 'fflate';
vi.mock('../src/lib/connexion', () => ({ auth: {} }));
import { chercher, deballer, famille, ranger, trier } from '../src/lib/dossier';
import { champs, plat } from '../functions/src/dossier';

const P = (nom: string) => ({ nom, type: /pdf$/.test(nom) ? 'pdf' as const : 'autre' as const, octets: new Uint8Array() });
describe('dossier de marché', () => {
  it('reconnaît les pièces à leur nom', () => {
    expect(famille('CCTP_travaux_v2.pdf').titre).toContain('CCTP'); expect(famille('2030-17_RC.pdf').titre).toContain('Règlement'); expect(famille('Lot1_AE.docx').titre).toContain('engagement');
    expect(famille('2030-17_RC_Annexe 1.pdf').titre).toBe('Annexe'); expect(famille('photo.jpg').titre).toBe('Autre pièce'); expect(famille('arrêté.pdf').titre).toBe('Autre pièce');
  });
  it('met le CCTP en premier et sépare ce qui est à remplir', () => {
    const l = trier(['AE.pdf', 'BPU.doc', 'BPU.pdf', 'RC.pdf', 'CCTP.pdf', 'DQE.xls'].map(P)); expect(l[0].nom).toBe('CCTP.pdf');
    const r = ranger(l); expect(r.remplir.map(x => x.nom).sort()).toEqual(['BPU.doc', 'DQE.xls']); expect(r.lire.map(x => x.nom)).toEqual(['CCTP.pdf', 'RC.pdf', 'BPU.pdf', 'AE.pdf']);
  });
  it('ouvre un zip, même imbriqué, sans les fichiers cachés', async () => {
    const z = zipSync({ 'DCE/': new Uint8Array(), 'DCE/CCTP.pdf': strToU8('a'), '__MACOSX/x.pdf': strToU8('b'), 'plans.zip': zipSync({ 'plan 1.pdf': strToU8('c') }) });
    expect((await deballer('d.zip', z)).map(x => x.nom).sort()).toEqual(['CCTP.pdf', 'plan 1.pdf']);
    await expect(deballer('d.zip', strToU8('pas un zip'))).rejects.toThrow('abîmé');
  });
  it('cherche sans tenir compte des accents et ignore les sommaires', () => {
    const t = [{ piece: 'RC.pdf', page: 1, texte: `Pénalités ${'.'.repeat(20)} 4 Visite ${'.'.repeat(20)} 5` }, { piece: 'RC.pdf', page: 4, texte: 'Une pénalité de retard de 100 € par jour.' }];
    const r = chercher(t, 'penalit'); expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ page: 4, mot: 'pénalit' }); expect(chercher(t, '(')).toEqual([]);
  });
});
describe('formulaire du site des marchés', () => {
  it('renvoie les champs comme un navigateur', () => {
    const h = '<form><input name="x"></form><form action="a"><input type="hidden" name="s" value="a&amp;b"><input type="radio" name="r" value="1"><input type="radio" name="r" value="2" checked="checked"><input type="checkbox" name="c" value="on"><input type="submit" name="v" value="Valider"><input type="text" style="display:none" name="PAGESTATE" value="zz"></form>';
    expect(Object.fromEntries(champs(h, 'PAGESTATE'))).toEqual({ s: 'a&b', r: '2', PAGESTATE: 'zz' }); expect([...champs(h, 'absent')]).toEqual([]);
  });
  it('compare les titres sans accents ni ponctuation', () => expect(plat('Curage de fossés, lot n°1')).toBe(plat('CURAGE DE FOSSES  lot n 1'))); 
});
