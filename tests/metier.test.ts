import { describe, expect, it } from 'vitest';
import type { Chantier } from '../src/types';
import type { SuiviSession } from '../src/types/suivi';
import type { Materiel } from '../src/types/materiel';
import { computeBilling } from '../src/lib/billing';
import { chantiersAFacturer, exerciceDe, facturesCsv, lignesFactures, plusJours, texteRelance } from '../src/lib/factures';
import { calculer, noteDeCalcul, texteDevis, type Chiffrage } from '../src/lib/chiffrage';
import { feuille, lundiDe, parSemaine, hhmm } from '../src/lib/heures';
import { nomClient, regrouper } from '../src/lib/clients';
import { aTraiter } from '../src/lib/actions';
import { entretiensDus, plusMois } from '../src/lib/entretien';

const T = '2026-12-30';
const ch = (p: Partial<Chantier>): Chantier => ({ id: 'c', nom: 'Test', type: 'curage_aspiration', status: 'confirme', dateDebut: '2026-11-02', dateFin: '2026-12-14', chiffreAffaire: 1000, devisSigne: true, acomptePaye: false, createdAt: '', updatedAt: '', etat: 'termine', ...p });
const h = (n: number) => [{ dureeMinutes: n * 60, dateDebut: '2026-11-10T07:00:00Z' } as SuiviSession];

describe('facturation au prorata', () => {
  const f = { prorata: { prixJourHT: 1000, heuresJour: 7, fraisFixesHT: 1000 }, factures: [{ id: 'a', date: '2026-09-24', montant: 8000 }, { id: 'b', date: '2026-11-25', montant: 5000 }] };
  it('facture les heures faites, pas le total du devis', () => {
    const b = computeBilling(ch({ dureeEstimeeH: 140, facturation: f }), h(105));
    expect(b.facturable).toBeCloseTo(19200, 2);
    expect(b.aFacturer).toBeCloseTo(6200, 2);
  });
  it('retrouve le total du devis quand toutes les heures sont faites', () => {
    expect(computeBilling(ch({ facturation: f }), h(140)).facturable).toBeCloseTo(25200, 2);
  });
  it('ne facture pas les frais fixes avant le début', () => expect(computeBilling(ch({ facturation: f }), []).facturable).toBe(0));
  it('garde le calcul existant sans prorata', () => expect(computeBilling(ch({ facturation: { tarifHoraire: 100 } }), h(35)).facturable).toBe(3500));
});

describe('factures', () => {
  it('compte un retard à partir de l\'échéance', () => {
    const [l] = lignesFactures([ch({ facturation: { factures: [{ id: 'a', date: '2026-11-01', montant: 500, echeance: '2026-12-01' }] } })], T);
    expect(l.echeance).toBe('2026-12-01'); expect(l.statut).toBe('retard'); expect(l.joursRetard).toBe(29);
  });
  it('reprend les chantiers simplement cochés, avec un paiement partiel', () => {
    const [l] = lignesFactures([ch({ factureFaite: true, chiffreAffaire: 4620, montantPaye: 1386, dateFacture: '2026-12-20' })], T);
    expect(l.reste).toBe(3234); expect(l.statut).toBe('attente'); expect(l.simple).toBe(true);
  });
  it('payée quand la date de paiement est là', () => expect(lignesFactures([ch({ factureFaite: true, datePaiement: '2026-12-01' })], T)[0].statut).toBe('payee'));
  it('un avoir ne compte jamais comme impayé', () => expect(lignesFactures([ch({ facturation: { factures: [{ id: 'a', date: '2026-01-01', montant: -500 }] } })], T)[0].statut).toBe('payee'));
  it('ne crie pas au retard tant que personne n\'a dit si c\'était payé', () => {
    const c = ch({ facturation: { montantTotal: 500, factures: [{ id: 'a', date: '2026-10-01', montant: 500 }] } });
    expect(lignesFactures([c], T)[0].statut).toBe('verifier');
    expect(aTraiter({ chantiers: [c], materiel: [], relances: [], posts: [], chiffrages: [], today: T }).map(a => a.id)).toEqual(['pointer']);
  });
  it('ignore les chantiers refusés', () => expect(lignesFactures([ch({ status: 'refuse', factureFaite: true })], T)).toHaveLength(0));
  it('liste le reste à facturer, acompte déduit', () => {
    expect(chantiersAFacturer([ch({ chiffreAffaire: 3000, montantPaye: 900 })], T)[0].reste).toBe(2100);
    expect(chantiersAFacturer([ch({ chiffreAffaire: 960, montantPaye: 960 })], T)).toHaveLength(0);
    expect(chantiersAFacturer([ch({ factureFaite: true })], T)).toHaveLength(0);
    expect(chantiersAFacturer([ch({ etat: 'a_venir', dateDebut: '2027-01-02', dateFin: '2027-01-04' })], T)).toHaveLength(0);
  });
  it('durcit la relance à chaque envoi', () => {
    const l = (r: string[]) => lignesFactures([ch({ facturation: { factures: [{ id: 'a', numero: 'F1', date: '2026-10-01', montant: 500, relances: r }] } })], T)[0];
    expect(texteRelance(l([])).corps).toContain('Sauf erreur'); expect(texteRelance(l(['2026-11-10'])).corps).toContain('sous 8 jours'); expect(texteRelance(l(['1', '2'])).corps).toContain('40 €');
  });
  it('exporte un CSV lisible par Excel en français', () => {
    const csv = facturesCsv(lignesFactures([ch({ nom: 'A;"B"', facturation: { factures: [{ id: 'a', date: '2026-12-01', montant: 1234.5 }] } })], T));
    expect(csv).toContain('"A;""B"""'); expect(csv).toContain('1234,50');
  });
  it('exercice du 1er juillet au 30 juin', () => { expect(exerciceDe('2026-06-30').label).toBe('2025/26'); expect(exerciceDe('2026-07-01').label).toBe('2026/27'); });
  it('ajoute des jours sans décalage d\'heure d\'été', () => expect(plusJours('2026-03-15', 30)).toBe('2026-04-14'));
});

describe('chiffrage', () => {
  const c: Chiffrage = { id: 'x', nom: 'Lac', type: 'curage_aspiration', statut: 'brouillon', creeLe: '', majLe: '', methode: 'temps', joursDirects: 20.5, heuresVendues: 7, heuresReelles: 9.5, prixJourHT: 1000, lignes: [{ id: '1', libelle: 'Mobilisation', montantHT: 600 }, { id: '2', libelle: 'Installation', montantHT: 400 }], tvaPct: 20, facturation: 'prorata' };
  it('redonne les totaux et les bonnes heures', () => {
    const r = calculer(c);
    expect(r.totalHT).toBe(21500); expect(r.totalTTC).toBe(25800); expect(r.heures).toBe(143.5); expect(r.joursSite).toBe(16);
  });
  it('part du volume et du rendement', () => {
    const r = calculer({ ...c, methode: 'volume', surfaceM2: 4000, epaisseurM: 1.2, rendement: 170, imprevusPct: 10 });
    expect(r.quantite).toBe(4800); expect(r.joursCalcules).toBeCloseTo(31.06, 2); expect(r.jours).toBe(31.5);
  });
  it('explique son calcul', () => { expect(noteDeCalcul(c)).toContain('143,5 heures'); expect(noteDeCalcul({ ...c, facturation: 'forfait' })).toContain('forfait'); expect(texteDevis(c)).toContain('25 800 €'); });
  it('tient sans aucune donnée', () => { const r = calculer({ ...c, joursDirects: undefined, prixJourHT: undefined, lignes: [] }); expect(r.totalTTC).toBe(0); expect(r.margePct).toBeUndefined(); });
});

describe('heures', () => {
  const s = (d: string, a: string, b: string, op = 'salarie') => ({ dateDebut: `${d}T${a}:00+01:00`, dateFin: `${d}T${b}:00+01:00`, dureeMinutes: (Date.parse(`${d}T${b}:00+01:00`) - Date.parse(`${d}T${a}:00+01:00`)) / 60000, operateur: op, chantierNom: 'Lac' });
  it('retire la pause une seule fois, et pas si une coupure existe déjà', () => {
    expect(feuille('2026-12-01', '2026-12-01', [s('2026-12-01', '08:00', '18:00')], [], 60)[0].travail).toBe(9);
    expect(feuille('2026-12-01', '2026-12-01', [s('2026-12-01', '08:00', '12:00'), s('2026-12-01', '13:00', '18:00')], [], 60)[0].travail).toBe(9);
    expect(feuille('2026-12-01', '2026-12-01', [s('2026-12-01', '08:00', '12:00')], [], 60)[0].travail).toBe(4);
  });
  it('calcule les heures supplémentaires par semaine', () => {
    const j = feuille('2026-11-30', '2026-12-04', ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(d => s(d, '08:00', '18:00')), [], 0);
    expect(parSemaine(j)).toEqual([{ semaine: '2026-11-30', travail: 50, normales: 35, sup25: 8, sup50: 7 }]);
  });
  it('ne compte pas une absence comme du travail', () => {
    const [j] = feuille('2026-12-01', '2026-12-01', [], [{ id: '1', personne: 'H', date: '2026-12-01', heures: 7, type: 'conge' }], 0);
    expect(j.travail).toBe(0); expect(j.absence).toBe(7);
  });
  it('trouve le lundi', () => { expect(lundiDe('2026-12-06')).toBe('2026-11-30'); expect(hhmm(9.5)).toBe('9 h 30'); expect(hhmm(7)).toBe('7 h'); });
});

describe('clients', () => {
  it('regroupe malgré la casse et les accents, et rattache les chantiers CEN', () => {
    const l = regrouper([ch({ id: '1', client: 'Mairie Valbourg' }), ch({ id: '2', client: 'mairie  valbourg' }), ch({ id: '3', nom: 'CEN - Exemple' }), ch({ id: '4', nom: 'Sans client' })], [], [], T);
    expect(l).toHaveLength(2); expect(l.find(x => x.cle === 'mairie valbourg')!.chantiers).toHaveLength(2);
    expect(nomClient(ch({ nom: 'Centre bourg' }))).toBeUndefined();
  });
});

describe('entretien et actions', () => {
  const m = (p: Partial<Materiel>): Materiel => ({ id: 'm', nom: 'Drague', famille: 'drague', etat: 'operationnel', suiviDepuis: '2026-01-01', journal: [], taches: [], heuresInitiales: 1000, ...p });
  const vid = { id: 'v', libelle: 'Vidange', toutesLesH: 250, tousLesMois: 12, dernierLe: '2026-06-01', dernierH: 760 };
  it('annonce l\'entretien avant l\'échéance puis le dit dû', () => {
    expect(entretiensDus(m({ entretiens: [vid] }), T)[0].etat).toBe('bientot');
    expect(entretiensDus(m({ entretiens: [{ ...vid, dernierH: 700 }] }), T)[0].etat).toBe('du');
    expect(entretiensDus(m({ entretiens: [{ ...vid, dernierH: 990 }] }), T)[0].etat).toBe('ok');
    expect(plusMois('2026-08-31', 6)).toBe('2027-02-28');
  });
  it('met l\'argent en retard en premier et respecte une relance récente', () => {
    const base = { materiel: [], relances: [], posts: [], chiffrages: [], today: T };
    const c = ch({ facturation: { montantTotal: 500, factures: [{ id: 'a', date: '2026-10-01', montant: 500, echeance: '2026-10-31' }] } });
    expect(aTraiter({ ...base, chantiers: [c] })[0].urgence).toBe(0);
    c.facturation!.factures![0].relances = ['2026-12-28'];
    expect(aTraiter({ ...base, chantiers: [c] })).toHaveLength(0);
  });
  it('alerte si aucun engin n\'est prêt', () => {
    const c = ch({ etat: 'a_venir', dateDebut: '2027-01-04', dateFin: '2027-01-08', latitude: 1 });
    const a = aTraiter({ chantiers: [c], materiel: [m({ taches: [{ id: 't', texte: 'x', bloquant: true, fait: false }] })], relances: [], posts: [], chiffrages: [], today: T });
    expect(a.map(x => x.id)).toEqual(['machine:c:drague']);
  });
});
