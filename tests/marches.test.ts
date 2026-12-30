import { describe, expect, it } from 'vitest';
import { kmRoute, lireDetail, nomVille, noter, pepite } from '../src/lib/marches';

describe('appels d\'offres', () => {
  const bon = (o: string, d = ['80']) => noter(o, d).score;
  it('garde le métier', () => {
    for (const o of ['Faucardage du plan d\'eau communal - Durée 4 ans', 'Création ou curage de fossés', 'Travaux d\'aménagement de watergangs', 'Curage et déshydratation des boues issues de la pièce d\'eau', 'Restauration des berges et diversification du lit mineur', 'Faucardage des roseaux sur station de traitement et d\'épuration à filtres plantés', 'Curage, évacuation et épandage des boues de la lagune']) expect(bon(o), o).toBeGreaterThan(3);
  });
  it('écarte les faux amis', () => {
    for (const o of ['Curage des réseaux d\'eaux usées et pluviales', 'Travaux de curage, désamiantage et démolition d\'un bâtiment', 'Acquisition d\'un véhicule pour l\'Étang-Test', 'Mission de maîtrise d\'œuvre pour la restauration des berges', 'Étude de scénarii sur le devenir de l\'étang', 'Suivi en continu de la qualité des cours d\'eau']) expect(bon(o), o).toBeLessThanOrEqual(0);
  });
  it('« mise en place » n\'est pas une adresse, « rue des marais » en est une', () => { expect(bon('Mise en place de fascines en pied de berge')).toBeGreaterThan(3); expect(bon('Réfection de la rue des Marais')).toBe(0); expect(bon('Location de grue pour travaux de berges')).toBeGreaterThan(3); });
  it('garde l\'heure écrite dans l\'avis', () => {
    expect(lireDetail({ FNSimple: { initial: { procedure: { dateReceptionOffres: '2030-01-15T12:00:00.000+01:00' } } } }).limite).toBe('2030-01-15T12:00');
    expect(lireDetail({ EFORMS: { ContractNotice: { 'cac:ProcurementProjectLot': { 'cac:TenderingProcess': { 'cac:TenderSubmissionDeadlinePeriod': { 'cbc:EndDate': '2030-01-21+01:00', 'cbc:EndTime': '11:30:00+01:00' } } } } } }).limite).toBe('2030-01-21T11:30');
  });
  it('le plus proche passe devant', () => expect(bon('Faucardage de la rivière', ['62'])).toBeGreaterThan(bon('Faucardage de la rivière', ['06'])));
  it('lit les deux formes d\'avis', () => {
    const e = lireDetail({ EFORMS: { ContractNotice: { 'cac:ProcurementProject': { 'cbc:Description': { '#text': 'Une visite sur site est obligatoire avant toute remise d\'offre.' } }, 'cac:ProcurementProjectLot': [{ 'cac:ProcurementProject': { 'cbc:Name': { '#text': 'Lot étang' }, 'cbc:Description': { '#text': 'Faucardage de l\'étang et mise en tas.' }, 'cac:RequestedTenderTotal': { 'cbc:EstimatedOverallContractAmount': { '@currencyID': 'EUR', '#text': '60000' } }, 'cac:PlannedPeriod': { 'cbc:DurationMeasure': { '@unitCode': 'YEAR', '#text': '1' } } } }] } } });
    expect(e).toMatchObject({ visite: true, montant: 60000, mois: 12, lots: [{ nom: 'Lot étang', montant: 60000 }] });
    const s = lireDetail({ FNSimple: { initial: { communication: { urlProfilAch: 'https://exemple.test/1', telContact: '0102030405' }, natureMarche: { description: 'Travaux de dévasement et de défense de berge.', dureeMois: '12' } } } });
    expect(s).toMatchObject({ mois: 12, dossier: 'https://exemple.test/1', tel: '0102030405', visite: false });
  });
  it('distance réelle depuis la ville', () => { expect(nomVille('POIX-DE-PICARDIE CEDEX 2')).toBe('Poix-De-Picardie'); expect(kmRoute(50.318, 1.917)).toBe(5); expect(kmRoute(49.89, 2.3)).toBeGreaterThan(60); expect(kmRoute(49.89, 2.3)).toBeLessThan(95); });
  it('pépites : son métier, près, et à sa taille', () => {
    const e = (max: number) => ({ base: 'plafond' as const, lots: [{ nom: '', max }], mois: 12 });
    expect(pepite({ km: 30, metier: 3 })).toBe('a_cote'); expect(pepite({ km: 100, metier: 5 })).toBe('proche'); expect(pepite({ km: 100, metier: 3 })).toBeUndefined(); expect(pepite({ km: 20, metier: 1 })).toBeUndefined(); expect(pepite({ km: 20, metier: 8, est: e(2e6) })).toBeUndefined(); expect(pepite({ km: 400, metier: 9 })).toBeUndefined();
    expect(noter('Curage d\'un étang', ['62'], '', 20).score).toBeGreaterThan(noter('Curage d\'un étang', ['62'], '', 120).score); expect(noter('Réhabilitation de la station d\'épuration de Test, filtres plantés de roseaux', ['80']).metier).toBeLessThan(3);
    expect(lireDetail({ FNSimple: { organisme: { ville: 'BERGUES', cp: '59380' } } }).adresses).toEqual([{ cp: '59380', ville: 'BERGUES' }]);
  });
});
