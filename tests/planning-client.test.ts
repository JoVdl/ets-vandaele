import { describe, expect, it } from 'vitest';
import type { Chantier } from '../src/types';
import { clientsAPrevenir, repli, textePlanning } from '../src/lib/planningClient';
const c = (o: Partial<Chantier>) => ({ id: 'a', nom: 'Étang A', client: 'Mairie Test', type: 'curage_mecanique', status: 'confirme', etat: 'a_venir', dateDebut: '2030-02-04', dateFin: '2030-02-06', ...o }) as Chantier;
describe('planning envoyé au client', () => {
  it('regroupe par client, sans les chantiers finis ou non signés', () => {
    const r = clientsAPrevenir([c({ id: '2', nom: 'B', client: 'MAIRIE test', dateDebut: '2030-01-10' }), c({}), c({ status: 'potentiel' }), c({ etat: 'termine' }), c({ client: 'Autre' })]);
    expect(r.map(x => [x.nom, x.chantiers.map(y => y.nom)])).toEqual([['MAIRIE test', ['B', 'Étang A']], ['Autre', ['Étang A']]]);
  });
  it('le repli tombe un jour ouvré', () => { expect(repli({ dateFin: '2030-02-02' }, 7)).toBe('2030-02-11'); expect(repli({ dateFin: '2030-02-06' }, 7)).toBe('2030-02-13');
    expect(repli({ dateFin: '2026-12-25' }, 7)).toBe('2027-01-04'); expect(repli({ dateFin: '2027-04-29' }, 7)).toBe('2027-05-07'); expect(repli({ dateFin: '2030-01-02' }, 7, '2030-02-04')).toBe('2030-02-11'); });
  it('dit quand une date est déjà passée', () => {
    const t = textePlanning({ nom: 'x', chantiers: [c({}), c({ nom: 'Vieux', dateDebut: '2030-01-02', dateFin: '2030-01-02' })] }, 7, '2030-01-20');
    expect(t).toContain('Étang A (curage mécanique) : du 4 février 2030 au 6 février 2030. Date de repli : 13 février 2030.'); expect(t).toContain('prévu le 2 janvier 2030, à reprogrammer');
  });
});
