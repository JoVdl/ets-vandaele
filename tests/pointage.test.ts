import { describe, expect, it } from 'vitest';
import { approchants, automatiques, avecApprochants, dejaPointees, rapprocher, resteApres, type Op } from '../src/lib/banque';
import { lignesFactures, lignesSansFacture } from '../src/lib/factures';
import type { Chantier, Facture } from '../src/types';
const op = (d: string, m: number, l = 'VIR RECU 123', x: Partial<Op> = {}): Op => ({ i: `${d}${m}`, d, l, m, k: 'C', ...x });
const ch = (id: string, client: string, montant: number, x: Partial<Facture> = {}) => ({ id, nom: `Curage ${id}`, client, status: 'confirme', etat: 'termine', dateDebut: '2030-01-01', dateFin: '2030-01-10', chiffreAffaire: montant, facturation: { factures: [{ id: 'f', date: '2030-01-15', montant, numero: `30-${id}`, ...x }] } }) as unknown as Chantier;
const tout = (C: Chantier[], ops: Op[]) => { const L = [...lignesFactures(C, '2030-04-01'), ...lignesSansFacture(C, '2030-04-01')], A = dejaPointees(ops, L), P = rapprocher(ops, L); return { L, auto: automatiques(P, ops, L, A).map(p => p.lignes[0].chantier.id), props: avecApprochants(P, ops, L, A, {}), cands: (id: string) => approchants(L.find(l => l.chantier.id === id)!, ops, L, A, {}) }; };
describe('pointage bancaire automatique', () => {
  it('montant exact et unique, même sans nom', () => expect(tout([ch('uno', 'Dupont', 1234.5)], [op('2030-02-01', 1234.5)]).auto).toEqual(['uno']));
  it('jamais si deux factures ou deux virements ont ce montant', () => { expect(tout([ch('uno', 'Dupont', 500), ch('dos', 'Martin', 500)], [op('2030-02-01', 500)]).auto).toEqual([]); expect(tout([ch('uno', 'Dupont', 500)], [op('2030-02-01', 500), op('2030-02-05', 500)]).auto).toEqual([]); });
  it('le nom départage deux factures égales', () => expect(tout([ch('uno', 'Dupont', 500), ch('dos', 'Martin', 500)], [op('2030-02-01', 500, 'VIR MARTIN')]).auto).toEqual(['dos']));
  it('jamais si le virement nomme un autre client', () => expect(tout([ch('uno', 'Dupont', 500), ch('dos', 'Martin', 800)], [op('2030-02-01', 500, 'VIR MARTIN')]).auto).toEqual([]));
  it('jamais un montant approchant, ni une facture sans numéro, ni une réponse déjà refusée', () => { expect(tout([ch('uno', 'Dupont', 500)], [op('2030-02-01', 499.5)]).auto).toEqual([]); expect(tout([ch('uno', 'Dupont', 500, { numero: undefined })], [op('2030-02-01', 500)]).auto).toEqual([]); expect(tout([ch('uno', 'Dupont', 500)], [op('2030-02-01', 500, 'VIR', { x: ['uno:f'] })]).props).toEqual([]); });
  it('payée selon Henrri : son virement est encore cherché', () => { const r = tout([ch('uno', 'Dupont', 500, { payeLe: '2030-02-15', payeEstime: true })], [op('2030-02-01', 500)]); expect(r.auto).toEqual(['uno']); expect(r.props[0].lignes[0].reste).toBe(500); });
});
describe('virements approchants', () => {
  it('propose un écart, signale la retenue de garantie', () => { const r = tout([ch('uno', 'Dupont', 10000)], [op('2030-02-01', 9500), op('2030-02-02', 7000)]); expect(r.props).toHaveLength(1); expect(r.props[0]).toMatchObject({ sur: false, op: { m: 9500 } }); expect(r.props[0].pourquoi).toContain('retenue de garantie'); expect(resteApres(r.props[0])).toBe(500); });
  it('écarte ce qui revient à un autre client', () => { expect(tout([ch('uno', 'Dupont', 1000), ch('dos', 'Martin', 970)], [op('2030-02-01', 970)]).cands('uno')).toEqual([]); expect(tout([ch('uno', 'Dupont', 1000), ch('dos', 'Martin', 5000)], [op('2030-02-01', 990, 'VIR MARTIN')]).cands('uno')).toEqual([]); });
  it('un acompte du même client, pas celui d\'un inconnu', () => { const r = tout([ch('uno', 'Dupont', 1000)], [op('2030-02-01', 300, 'VIR DUPONT'), op('2030-02-02', 310)]); expect(r.cands('uno').map(c => c.op.m)).toEqual([300]); });
  it('un virement ne sert qu\'une fois', () => { const r = tout([ch('uno', 'Dupont', 1000), ch('dos', 'Martin', 1010)], [op('2030-02-01', 1005)]); expect(r.props).toHaveLength(1); });
  it('pas un virement déjà relié ailleurs', () => expect(tout([ch('uno', 'Dupont', 1000)], [op('2030-02-01', 1000, 'VIR', { f: ['z:1'] })]).cands('uno')).toEqual([]));
});
