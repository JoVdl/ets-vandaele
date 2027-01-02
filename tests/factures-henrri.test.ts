import { describe, expect, it } from 'vitest';
import { aCreer, proposerDevis, facturesAvec, listeClients, probables, proposer, type FactureHenrri } from '../src/lib/facturesHenrri';
import { chantiersAFacturer, resteDe } from '../src/lib/factures';
import type { Chantier } from '../src/types';
const T = '2026-03-01', ch = (id: string, nom: string, ca: number, x: Partial<Chantier> = {}): Chantier => ({ id, nom, type: 'curage_aspiration', status: 'confirme', etat: 'termine', dateDebut: '2026-01-05', dateFin: '2026-01-15', chiffreAffaire: ca, devisSigne: true, acomptePaye: false, createdAt: '', updatedAt: '', ...x });
const fa = (id: number, client: string, ttc: number, x: Partial<FactureHenrri> = {}): FactureHenrri => ({ id, numero: `26-01-${id}`, titre: null, clientId: id * 10, client, date: '2026-01-20', ht: Math.round(ttc / 0.012) / 100, ttc, payee: false, ...x });
const r = (c: Chantier) => resteDe(c, T);
describe('rapprochement avec les factures Henrri', () => {
  it('retrouve par le montant quand les noms sont différents', () => {
    const c = ch('a', 'Curage Villetest', 6420), p = proposer(r(c), [fa(1, 'M. Exemple', 6420), fa(2, 'Mme Autre', 900)], [c]);
    expect(p).toHaveLength(1); expect(p[0]).toMatchObject({ probable: true, f: { id: 1 } }); expect(p[0].pourquoi).toBe('Même montant, dates qui collent');
  });
  it('montant noté hors taxes, nom dans le titre', () => { const c = ch('a', 'Curage Villetest', 5000), p = proposer(r(c), [fa(1, 'M. Exemple', 6000, { titre: 'Mare de Villetest' })], [c]); expect(p[0].pourquoi).toContain('hors taxes, nom qui correspond'); });
  it('deux factures du même montant : la personne choisit', () => { const c = ch('a', 'Curage Villetest', 1200); expect(proposer(r(c), [fa(1, 'A', 1200), fa(2, 'B', 1200)], [c]).map(x => x.probable)).toEqual([false, false]); });
  it('jamais une facture déjà notée, trop ancienne, ni deux fois la même', () => {
    const c = ch('a', 'Curage Villetest', 1200), d = ch('d', 'Autre lieu', 1200, { dateFin: '2026-01-16' });
    expect(proposer(r(c), [fa(1, 'A', 1200)], [c, ch('b', 'X', 1, { facturation: { factures: [{ id: 'z', date: T, montant: 1, numero: '26 01 1' }] } })])).toEqual([]);
    expect(proposer(r(c), [fa(1, 'A', 1200, { date: '2025-06-01' })], [c])).toEqual([]);
    expect(probables([r(c), r(d)], [fa(1, 'A', 1200)], [c, d]).size).toBe(1);
  });
  it('se souvient du client choisi', () => {
    const c = ch('a', 'Curage Villetest', 2000, { client: 'Ferme test' }), b = ch('b', 'Ancien', 1, { client: 'Ferme test', facturation: { factures: [{ id: 'z', date: T, montant: 1, henrri: { id: 99, clientId: 10 } }] } });
    expect(proposer(r(c), [fa(1, 'GAEC Exemple', 700)], [c, b])[0]?.pourquoi).toContain('Client déjà associé');
  });
  it('liste tous les clients, cherche sans accent', () => { const l = listeClients([{ id: 10, nom: 'Élan Vert' }, { id: 5, nom: 'Abc' }], [fa(1, 'Élan Vert', 1), fa(3, 'Seul', 1)], ''); expect(l.map(x => [x.nom, x.n])).toEqual([['Élan Vert', 1], ['Seul', 1], ['Abc', 0]]); expect(listeClients([{ id: 10, nom: 'Élan Vert' }], [], 'vert ela')).toHaveLength(1); });
  const dv = (id: number, client: string, ttc: number, x = {}) => ({ id, numero: `D-${id}`, titre: null, clientId: id * 10, client, date: '2025-11-20', ht: ttc / 1.2, ttc, finalise: true, accepte: false, ...x });
  it('devis sans facture : propose de la faire', () => {
    const c = ch('a', 'Curage Villetest', 7310), m = aCreer([r(c)], [dv(1, 'M. Exemple', 7310), dv(2, 'Autre', 50)], [], [c], new Map()); expect(m.get('a')?.d.id).toBe(1);
    expect(proposerDevis(r(c), [dv(1, 'M. Exemple', 7310)], [fa(1, 'M. Exemple', 7310)], [c])).toEqual([]);
    expect(proposerDevis(r(c), [dv(1, 'A', 7310), dv(2, 'B', 7310)], [], [c]).some(x => x.probable)).toBe(false);
    expect(proposerDevis(r(c), [dv(1, 'A', 7310, { date: '2023-01-01' })], [], [c])).toEqual([]);
  });
  it('un brouillon n\'est pas une facture, celui créé ici est reconnu une fois finalisé', () => { const c = ch('a', 'Curage Villetest', 7310, { facturation: { brouillon: { id: 5, le: T } } }); expect(proposer(r(c), [fa(5, 'X', 1, { brouillon: true })], [c])).toEqual([]); expect(proposer(r(c), [fa(5, 'X', 7777, { date: '2026-06-01' })], [c])[0]).toMatchObject({ probable: true, points: 20 }); });
  it('argent déjà reçu : jamais compté deux fois', () => {
    const f = { id: '9', date: T, montant: 1000 }, somme = (l: { montant: number }[]) => l.reduce((a, x) => a + x.montant, 0);
    const paye = facturesAvec(ch('a', 'X', 1000, { montantPaye: 1000, datePaiement: '2026-02-02' }), 1000, f, '9'); expect(paye).toHaveLength(1); expect(paye[0].payeLe).toBe('2026-02-02');
    expect(somme(facturesAvec(ch('a', 'X', 1000, { montantPaye: 300 }), 1000, f, '9'))).toBe(1000);
    expect(somme(facturesAvec(ch('a', 'X', 1000, { montantPaye: 300 }), 1000, { ...f, montant: 700 }, '9'))).toBe(1000);
  });
  it('chantier soldé pour moins que prévu : plus à facturer', () => { const x = { factures: [{ id: 'z', date: T, montant: 900 }] }; expect(chantiersAFacturer([ch('a', 'X', 1000, { facturation: x })], T)).toHaveLength(1); expect(chantiersAFacturer([ch('a', 'X', 1000, { facturation: { ...x, soldee: true } })], T)).toHaveLength(0); });
});
