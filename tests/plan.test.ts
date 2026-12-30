import { describe, expect, it } from 'vitest';
import type { Chantier } from '../src/types';
import { carnet, debitEssais, etapes, etatPhases, gainRobotJour, partAnnee, partClient, planRobot, pointsOuverts, semaine, serieVendredis, simuler, SUIVI_VIDE, tresorerie, type Plan } from '../src/lib/plan';

const trois = (a: number, b: number, c: number) => ({ prudent: a, central: b, ambitieux: c });
const plan = {
  annee: 2030, base: { fixes: 80000, varPct: 0.2, varGrosPct: 0.3, grosHT: 50000, robot: 4000, renfort: 10000, joursAn: 100, prixJour: 1000, joursVendus: trois(5, 20, 40), clientCle: 'Client A', chancesClientCle: trois(0.5, 0.8, 1), dettes: [{ mois: 1, montant: 500 }] },
  pistes: [{ id: 'p1', nom: 'Nouveaux', ht: 10000, chances: trois(0.1, 0.5, 0.9) }],
  etapes: [{ id: 'e1', date: '2030-01-10', domaine: 'argent', titre: 'A', pourquoi: '' }, { id: 'e2', date: '2030-03-01', domaine: 'robot', titre: 'B', pourquoi: '' }],
  robot: { phases: [{ id: 'f1', nom: '1', debut: '2030-01-01', fin: '2030-03-31', but: '', criteres: [{ id: 'c1', texte: '' }], sinon: '' }, { id: 'f2', nom: '2', debut: '2030-04-01', fin: '2030-06-30', but: '', criteres: [{ id: 'c2', texte: '' }], sinon: '' }], prixM3: 10, surveillanceJour: 100, energieJour: 50, heuresJour: 10, joursVises: [{ an: 2030, robots: 1, jours: 10, invest: 1000 }, { an: 2031, robots: 2, jours: 50, invest: 0 }] },
} as unknown as Plan;
const c = (o: Partial<Chantier>) => ({ id: 'x', nom: 'X', type: 'curage_aspiration', status: 'confirme', dateDebut: '2030-02-01', dateFin: '2030-02-10', chiffreAffaire: 12000, etat: 'a_venir', ...o }) as Chantier;

describe('plan', () => {
  it('coupe un chantier à cheval sur deux années', () => {
    expect(partAnnee({ dateDebut: '2030-12-22', dateFin: '2031-01-10' }, 2030)).toBeCloseTo(0.5);
    expect(partAnnee({ dateDebut: '2029-01-01', dateFin: '2029-02-01' }, 2030)).toBe(0);
  });
  it('pondère signé, client principal, pistes et gros chantiers', () => {
    const cs = [c({ id: 'a', client: ' client a ' }), c({ id: 'b' }), c({ id: 'd', status: 'potentiel' }), c({ id: 'e', status: 'potentiel', chiffreAffaire: 120000 }), c({ id: 'f', status: 'refuse' }), c({ id: 'g', etat: 'termine' })];
    const l = carnet(plan, cs, 'central');
    expect(Object.fromEntries(l.map(x => [x.id, [x.nature, x.chance]]))).toEqual({ a: ['signe', 0.8], b: ['signe', 1], d: ['piste', 0.55], e: ['piste', 0], g: ['fait', 1], p1: ['developper', 0.5] });
    expect(carnet(plan, cs, 'central', { chances: { e: 1, g: 0 } }).find(x => x.id === 'e')?.chance).toBe(1);
    expect(partClient(cs, plan)).toBeCloseTo(1 / 3);
  });
  it('seuil, manque et résultat', () => {
    const r = simuler(plan, carnet(plan, [c({ id: 'b', chiffreAffaire: 24000 })], 'central'), 'central'); // 20 000 HT
    expect(r.ca).toBeCloseTo(20000 + 5000 + 20000); expect(r.seuil).toBeCloseTo(105000); expect(r.plancher).toBeCloseTo(1050); expect(r.joursManquants).toBe(60);
    // large jobs cost more: break-even moves up with them, and never contradicts the result
    const g = simuler(plan, carnet(plan, [c({ id: 'b', chiffreAffaire: 99000 })], 'central'), 'central');
    expect(g.ca).toBeGreaterThan(105000); expect(g.resultat).toBeLessThan(0); expect(g.manque).toBeGreaterThan(0); expect(g.seuil).toBeGreaterThan(g.ca);
  });
  it('trésorerie : part du jour où le solde est noté, sans compter deux fois', () => {
    const l = carnet(plan, [c({ id: 'b' })], 'central'), r = simuler(plan, l, 'central'), somme = (x: { entrees: number }[]) => x.reduce((a, m) => a + m.entrees, 0);
    const t = tresorerie(plan, l, r, 1000, { le: '2029-12-30', dus: [{ date: '2029-12-01', montant: 700 }] });
    expect(t).toHaveLength(12); expect(t[0].entrees).toBe(700); expect(t[2].entrees).toBeCloseTo(12000 + r.journees * 1.2 / 10);
    expect(t[11].solde).toBeCloseTo(1000 + t.reduce((a, m) => a + m.entrees - m.sorties, 0));
    const juin = tresorerie(plan, l, r, 1000, { le: '2030-06-16' });
    expect(juin.map(m => m.mois)).toEqual([5, 6, 7, 8, 9, 10, 11]); expect(juin[0].sorties).toBeLessThan(juin[1].sorties);
    expect(somme(tresorerie(plan, l, r, 0, { le: '2030-01-01', factures: { b: 5000 }, dus: [{ date: '2030-02-20', montant: 5000 }] }))).toBeCloseTo(somme(tresorerie(plan, l, r, 0, { le: '2030-01-01' })));
    const fini = carnet(plan, [c({ id: 'b', etat: 'termine' })], 'central');
    expect(somme(tresorerie(plan, fini, simuler(plan, fini, 'central'), 0, { le: '2030-03-01', dus: [{ date: '2030-04-10', montant: 12000 }] }))).toBeGreaterThan(12000);
    expect(tresorerie(plan, l, r, 0, { le: '2031-02-01' })).toEqual([]);
  });
  it('robot : débit mesuré, gain et phases dans l\'ordre', () => {
    expect(debitEssais([])).toBeNull(); expect(debitEssais([{ id: '1', date: '', volume: 10, heures: 4 }, { id: '2', date: '', volume: 5, heures: 1 }])).toBe(3);
    expect(gainRobotJour(plan, 3)).toBe(150); expect(planRobot(plan, 3).at(-1)?.cumul).toBe(500 + 15000);
    expect(etatPhases(plan, SUIVI_VIDE, '2030-05-01').map(p => p.statut)).toEqual(['en_retard', 'a_venir']);
    expect(etatPhases(plan, { ...SUIVI_VIDE, faits: { c1: '2030-02-01' } }, '2030-05-01').map(p => p.statut)).toEqual(['reussie', 'en_cours']);
  });
  it('étapes reportées, faites, en retard', () => {
    const e = etapes(plan, { ...SUIVI_VIDE, reports: { e1: '2030-04-01' }, faits: { e2: '2030-02-01' } }, '2030-04-03');
    expect(e.map(x => [x.id, x.retard, !!x.faitLe])).toEqual([['e2', 0, true], ['e1', 2, false]]);
  });
  it('semaines ISO et série de vendredis', () => {
    expect(semaine('2027-01-01')).toBe('2026-W53'); expect(semaine('2027-01-04')).toBe('2027-W01');
    const s = { ...SUIVI_VIDE, vendredis: { [semaine('2030-03-01')]: ['a', 'b'], [semaine('2030-02-22')]: ['a', 'b'], [semaine('2030-02-15')]: ['a'] } };
    expect(serieVendredis(s, 2, '2030-03-01')).toBe(2); expect(serieVendredis(s, 2, '2030-03-06')).toBe(2);
  });
  it('points de veille : faits et reportés disparaissent, le plus urgent en premier', () => {
    const p = (id: string, urgence: 0 | 1 | 2) => ({ id, urgence, titre: id, detail: '', quoiFaire: '', source: '' });
    expect(pointsOuverts({ maj: '', points: [p('a', 2), p('b', 0), p('d', 1), p('e', 1)] }, { ...SUIVI_VIDE, faits: { d: 'x' }, reports: { e: '2030-02-01' } }, '2030-01-15').map(x => x.id)).toEqual(['b', 'a']);
  });
});
