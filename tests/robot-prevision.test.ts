import { describe, expect, it } from 'vitest';
import type { CalculRobot } from '../src/lib/robotCalcul';
import { rythme, anneeFlotte, construire, debitMini, debitTuyau, flottes, hypotheses, meilleureFlotte, meilleurN, MIX, sensibilite, simulerChantier, simulerVague, simultane, STOCKAGES, TYPES, valeurs, volumeMini } from '../src/lib/robotPrevision';
const c: CalculRobot = { cellule: 0.4, descente: 0.08, montee: 0.08, placer: 6, vitesse: 0.2, marge: 1.15, pause: 1.08, lmin: 500, part: 0.3, charge: 1, kw: { pompe: 2, jets: 0.5, malaxeur: 0, divers: 0.1 }, kwh: { secteur: 0.2, groupe: 0.5 }, usureH: 0.7, surveillanceJour: 100, heuresJour: 20, epaisseur: 0.4, eau: 1 };
const H = hypotheses(c), V = valeurs(H, 'central'), k = { c }, commune = TYPES.find(t => t.id === 'commune')!, somme = (l: { v: number }[]) => l.reduce((a, x) => a + x.v, 0);

describe('prévision du robot', () => {
  it('tuyau : le débit baisse avec la longueur et le petit diamètre', () => {
    const a = debitTuyau(30, 12, 40, 80, 1), b = debitTuyau(30, 12, 120, 80, 1), p = debitTuyau(30, 12, 40, 50, 1);
    expect(a).toBeLessThan(30); expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(p); expect(debitTuyau(30, 12, 40, 80, 12)).toBe(0);
  });
  it('chaque type et chaque stockage : totaux justes, volume pompé en entier', () => {
    for (const t of TYPES) for (const stock of t.possibles) { const s = simulerChantier({ ...t, stock }, 2, V, c); expect(STOCKAGES[stock]).toBeDefined(); expect(somme(s.lignes)).toBeCloseTo(s.cout, 4); expect(somme(s.heures)).toBeCloseTo(s.heuresTotal, 6); expect(s.vente - s.cout).toBeCloseTo(s.marge, 4); expect(s.m3j * s.n * s.joursPompe).toBeGreaterThanOrEqual(s.volume - 0.01); expect(s.lignes.every(l => l.v >= 0 && Number.isFinite(l.v))).toBe(true); expect(simulerChantier({ ...t, stock, prix: s.prixMini }, 2, V, c).marge).toBeCloseTo(0, 4); }
  });
  it('stockage : bassin plus grand que la vase, tubes selon la vase égouttée', () => {
    expect(simulerChantier(commune, 1, V, c).stock.bassinM3!).toBeGreaterThan(1350 * 1.3); expect(simulerChantier({ ...commune, stock: 'tubes' }, 1, V, c).stock.tubes).toBe(Math.ceil(675 / 55));
  });
  it('débit minimum : juste en dessous on perd, juste au-dessus on gagne', () => { const m = debitMini(commune, 1, V, k)!; expect(simulerChantier(commune, 1, V, c, { mesure: m * 0.98 }).marge).toBeLessThan(0); expect(simulerChantier(commune, 1, V, c, { mesure: m * 1.02 }).marge).toBeGreaterThan(0); });
  it('les trois avenirs sont dans l\'ordre, le chiffre du patron remplace le nôtre', () => {
    const m = (['prudent', 'central', 'ambitieux'] as const).map(s => simulerChantier(commune, 1, valeurs(H, s), c).marge); expect(m[0]).toBeLessThan(m[1]); expect(m[1]).toBeLessThan(m[2]);
    const p = hypotheses(c, { coutH: 50 }); expect(p.coutH.v[1]).toBe(50); expect(p.coutH.s).toBe('toi'); expect(p.coutH.v[0]).toBeGreaterThan(50); expect(H.coutH.v[1]).toBe(38); expect(hypotheses(c, { part: 44 }).part.v[2]).toBe(45);
    const lev = sensibilite(commune, 1, H, k); expect(lev.slice(0, 2).map(l => l.id)).toEqual(['visiteTous', 'panneTous']); expect(lev.slice(0, 6).map(l => l.id)).toContain('part'); expect(volumeMini(commune, V, k)!).toBeGreaterThan(10);
  });
  it('plusieurs robots : moins de jours, jamais plus que la surface ou la filtration ne permet', () => {
    expect(simulerChantier(commune, 2, V, c).joursPompe).toBeCloseTo(simulerChantier(commune, 1, V, c).joursPompe / 2); const petit = simulerChantier(TYPES[0], 5, V, c); expect(petit.n).toBe(1);
    const cam = TYPES.find(t => t.id === 'camping')!; expect(simulerChantier(cam, 3, V, c).limite).toBe('filtration'); expect(meilleurN(commune, 3, V, k).marge).toBeGreaterThanOrEqual(meilleurN(commune, 1, V, k).marge);
  });
  it('suivi à distance : peu d\'heures pendant le pompage, l\'ancien réglage par jour reste compris', () => {
    const s = simulerChantier({ ...TYPES.find(t => t.id === 'peche')!, surface: 1000 }, 1, V, c), h = (t: string) => s.heures.find(y => y.t === t)!.v; expect(h('Contrôle') + h('Interventions')).toBeLessThan(3); expect(s.heuresTotal).toBeLessThan(43);
    expect(hypotheses(c, { visites: 2 } as never).visiteTous.v[1]).toBe(0.5);
  });
  it('chantiers simultanés : une personne, une seule installation à la fois, tournée commune', () => {
    const T = ['commune', 'peche', 'camping'].map(i => TYPES.find(t => t.id === i)!), v = simulerVague(T, V, k), un = T.map(t => simulerVague([t], V, k));
    expect(v.jours).toBeLessThan(un.reduce((a, x) => a + x.jours, 0)); expect(v.km).toBeLessThan(un.reduce((a, x) => a + x.km, 0) * 1.15); expect(v.vente).toBeCloseTo(un.reduce((a, x) => a + x.vente, 0), 4);
    for (let d = 0; d < v.jours; d++) { if (d % 7 > 4) expect(v.lignes.some(l => l.jours[d] === 'installation' || l.jours[d] === 'repli')).toBe(false); }
    v.lignes.forEach(l => { expect(l.jours).toHaveLength(v.jours); expect(l.jours.filter(j => j === 'pompage').length).toBe(Math.ceil(l.s.joursSite)); });
    const a = simultane(T, 2, V, k), b = simultane(T, 99, V, k); expect(a.chantiers).toBe(6); expect(a.premiere).toBeCloseTo(a.resultat - a.achat); expect(a.resultat).toBeCloseTo(2 * v.marge - 3 * V.fixe, 4); expect(b.vagues).toBe(b.maxi); expect(b.maxi * (v.jours + 3)).toBeLessThanOrEqual(V.saison);
  });
  it('une journée en continu : proche du chantier seul, limitée par les heures d\'une personne', () => {
    const l = [1, 2, 3, 6].map(n => rythme([commune], n, V, k)), seul = simulerVague([commune], V, k);
    l.forEach(x => { expect(x.jour.vente - x.jour.cout).toBeCloseTo(x.jour.reste, 6); expect(x.pompe).toBeLessThanOrEqual(1); expect(x.heuresSemaine).toBeLessThan(V.journee * 7); });
    expect(Math.abs(l[0].jour.reste / l[0].jour.volume / (seul.marge / seul.volume) - 1)).toBeLessThan(0.1); expect(l[1].jour.reste).toBeGreaterThan(l[0].jour.reste * 1.6); expect(l[0].sature).toBe(false); expect(l[3].sature).toBe(true); expect(l[3].jour.reste).toBeLessThan(l[0].jour.reste * 4);
  });
  it('une année : limites respectées, le montage va plus vite à chaque robot', () => {
    for (const a of flottes(TYPES, { ...MIX, commune: 9, grand: 4 }, V, k)) { expect(a.occupation).toBeLessThanOrEqual(1); expect(a.heures).toBeLessThanOrEqual(V.tempsRobot); }
    expect(anneeFlotte(TYPES, {}, 1, V, k).resultat).toBe(-V.fixe); expect(construire(V, 0).total).toBe(0); expect(construire(V, 4).heures).toBeLessThan(4 * V.atelier); expect(construire(V, 2).total).toBeGreaterThan(construire(V, 1).total);
    expect(meilleureFlotte(flottes(TYPES, { commune: 1 }, V, k)).n).toBe(1); expect(meilleureFlotte(flottes(TYPES, { grand: 3, commune: 6 }, { ...V, tempsRobot: 9000 }, { c, mesure: 1.8 })).n).toBeGreaterThan(1);
  });
});
