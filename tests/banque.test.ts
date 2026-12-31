import { describe, expect, it } from 'vitest';
import * as X from 'xlsx';
import { ajouterReleve, banqueDe, catDe, csvComptable, lireDate, lireMontant, lireReleve, marchand, rapprocher, reguliers, type Op, cleOp, titreOp, nomsConnus, suivreFactures, dejaPointees } from '../src/lib/banque';
import { lignesFactures, lignesSansFacture } from '../src/lib/factures';
import type { Chantier } from '../src/types';
const lu = (nom: string, t: string) => lireReleve(nom, new TextEncoder().encode(t)), op = (d: string, l: string, m: number, x: Partial<Op> = {}): Op => ({ i: `${d}${l}${m}`, d, l, m, k: 'C', ...x });
describe('lecture des relevés', () => {
  it('montants et dates de toutes les formes', () => {
    expect(['1 234,56', '-1.234,56', '1,234.56', '+12,00 €', '12,00-', '(7,50)', '1\u202f000', '1.234', '0,5'].map(lireMontant)).toEqual([1234.56, -1234.56, 1234.56, 12, -12, -7.5, 1000, 1234, 0.5]); expect(lireMontant('abc')).toBeUndefined(); expect(lireMontant('')).toBeUndefined();
    expect(['31/01/2030', '31-01-30', '2030-01-31', '20300131', '1.2.2030'].map(lireDate)).toEqual(['2030-01-31', '2030-01-31', '2030-01-31', '2030-01-31', '2030-02-01']); expect(lireDate('31/02/2030')).toBeUndefined();
  });
  it('CSV avec débit et crédit, solde en tête, libellé sur plusieurs lignes', async () => {
    const r = await lu('a.csv', 'Compte courant n° 00012345678\r\nSolde au 05/02/2030;1 500,25 €\r\n\r\nDate;Libellé;Débit euros;Crédit euros;\r\n04/02/2030;"PRLV ESSO\n CARTE 12";120,50;;\r\n05/02/2030;VIR COMMUNE DE TEST;;2 400,00;\r\n');
    expect(r).toMatchObject({ solde: { d: '2030-02-05', m: 1500.25 }, compte: '5678', ignorees: 0 }); expect(r.ops).toEqual([{ d: '2030-02-04', l: 'PRLV ESSO CARTE 12', m: -120.5 }, { d: '2030-02-05', l: 'VIR COMMUNE DE TEST', m: 2400 }]);
  });
  it('CSV à montant signé, date comptable préférée, virgule, accents anciens', async () => {
    const t = 'Date valeur,Date opération,Libellé,Montant,Solde\n03/02/2030,02/02/2030,"Achat, pièces",-45.90,954.10\n', r = await lireReleve('b.csv', Uint8Array.from([...t].map(c => c.charCodeAt(0)))); expect(r.ops).toEqual([{ d: '2030-02-02', l: 'Achat, pièces', m: -45.9 }]); expect(r.solde).toEqual({ d: '2030-02-02', m: 954.1 });
  });
  it('sans en-tête', async () => expect((await lu('c.csv', '01/02/2030;-10,00;CARTE BOULANGERIE\n02/02/2030;500,00;VIREMENT CLIENT\n')).ops.map(o => o.m)).toEqual([-10, 500]));
  it('OFX, QIF et CAMT', async () => {
    expect(await lu('a.ofx', 'OFXHEADER:100\n<OFX><ACCTID>0001234\n<BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20300204<TRNAMT>-12.30<FITID>1<NAME>PEAGE<MEMO>A16\n</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>88.10<DTASOF>20300205</LEDGERBAL></OFX>')).toMatchObject({ ops: [{ d: '2030-02-04', l: 'PEAGE A16', m: -12.3 }], solde: { d: '2030-02-05', m: 88.1 }, compte: '1234' });
    expect((await lu('a.qif', '!Type:Bank\nD04/02/2030\nT-1,250.00\nPLOYER\n^\n')).ops).toEqual([{ d: '2030-02-04', l: 'LOYER', m: -1250 }]);
    expect((await lu('a.xml', '<Document><BkToCstmrStmt><Ntry><Amt Ccy="EUR">10.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><BookgDt><Dt>2030-02-04</Dt></BookgDt><NtryDtls><RmtInf><Ustrd>FRAIS</Ustrd></RmtInf></NtryDtls></Ntry></BkToCstmrStmt></Document>')).ops).toEqual([{ d: '2030-02-04', l: 'FRAIS', m: -10 }]);
  });
  it('Excel', async () => { const w = X.utils.book_new(); X.utils.book_append_sheet(w, X.utils.aoa_to_sheet([['Relevé'], ['Date', 'Libellé', 'Montant'], [new Date(Date.UTC(2030, 1, 4)), 'GASOIL', -1234.5]], { UTC: true }), 'A'); expect((await lireReleve('a.xlsx', new Uint8Array(X.write(w, { type: 'array', bookType: 'xlsx' })))).ops).toEqual([{ d: '2030-02-04', l: 'GASOIL', m: -1234.5 }]); });
  it('refuse clairement ce qui n\'est pas lisible', async () => { await expect(lu('a.pdf', '%PDF')).rejects.toThrow('PDF'); await expect(lu('a.csv', 'bonjour;monde\n')).rejects.toThrow(/colonnes|opération/); });
});
describe('import et classement', () => {
  it('ne compte jamais deux fois, garde deux vraies opérations identiques', () => {
    const r = { ops: [{ d: '2030-02-04', l: 'PEAGE', m: -5 }, { d: '2030-02-04', l: 'PEAGE', m: -5 }], format: 'CSV', ignorees: 0 }, a = ajouterReleve(banqueDe(null), r, 'C'); expect(a.neuves).toBe(2); const b = ajouterReleve(a.banque, { ...r, ops: [...r.ops.map(o => ({ ...o, l: 'Péage A16' })), { d: '2030-02-05', l: 'X', m: 1 }] }, 'C'); expect(b).toMatchObject({ neuves: 1, deja: 2 }); expect(ajouterReleve(a.banque, r, 'D').neuves).toBe(2);
  });
  it('range les dépenses et retient les corrections', () => {
    expect(marchand('PRLV SEPA GARAGE MARTIN FAC 20300204')).toBe('garage martin'); expect(catDe(op('', 'PRLV URSSAF NORD', -10), {})).toBe('social'); expect(catDe(op('', 'CARTE STATION AVIA', -10), {})).toBe('carburant'); expect(catDe(op('', 'VIR DUPONT', 10), {})).toBe('client'); expect(catDe(op('', 'VIR DGFIP REMB TVA', 10), {})).toBe('aide'); expect(catDe(op('', 'CARTE ZORGLUB', -10), { zorglub: 'materiel' })).toBe('materiel'); expect(catDe(op('', 'CARTE ZORGLUB', -10), {})).toBe('autre');
  });
  it('prélèvements réguliers', () => { const r = reguliers(['01', '02', '03'].flatMap(m => [op(`2030-${m}-05`, 'PRLV ASSURANCE TEST', -99), op(`2030-${m}-09`, 'CARTE STATION', -50 * Number(m))])); expect(r).toEqual([{ nom: 'Assurance Test', montant: 99, mois: 3, dernier: '2030-03-05' }]); });
  it('export sans formule active', () => expect(csvComptable([op('2030-01-02', '=1+1', -3.5)], {}, () => '')).toContain('02/01/2030;C;\'=1+1;3,50;;'));
});
describe('virements et factures', () => {
  const ch = (id: string, client: string, f: [string, number, string?][]) => ({ id, nom: `Curage ${id}`, client, status: 'confirme', dateDebut: '2030-01-01', dateFin: '2030-01-10', facturation: { factures: f.map(([date, montant, payeLe], i) => ({ id: `${id}${i}`, date, montant, payeLe })) } }) as unknown as Chantier;
  const L = lignesFactures([ch('a', 'Dupont', [['2030-01-10', 1200], ['2030-01-20', 800]]), ch('b', 'Martin', [['2030-01-10', 500]]), ch('c', 'Leroux', [['2030-01-10', 500]]), ch('d', 'Payé', [['2030-01-10', 77, '2030-01-15']])], '2030-03-01');
  it('sûr quand le montant et le client concordent', () => { const [r] = rapprocher([op('2030-02-01', 'VIR SEPA DUPONT', 1200)], L); expect(r).toMatchObject({ sur: true }); expect(r.lignes[0].facture.montant).toBe(1200); });
  it('à confirmer si seul le montant concorde', () => expect(rapprocher([op('2030-02-01', 'VIR 123', 500)], L)[0]).toMatchObject({ sur: false, pourquoi: 'même montant que 2 factures' }));
  it('un virement pour deux factures', () => { const [r] = rapprocher([op('2030-02-01', 'VIR DUPONT', 2000)], L); expect(r.lignes).toHaveLength(2); expect(r.sur).toBe(false); });
  it('jamais avant la facture, ni une facture déjà payée, ni deux fois la même', () => { expect(rapprocher([op('2030-01-02', 'VIR DUPONT', 1200)], L)).toEqual([]); expect(rapprocher([op('2030-02-01', 'VIR', 77)], L)).toEqual([]); expect(rapprocher([op('2030-02-01', 'VIR DUPONT', 1200), op('2030-02-02', 'VIR DUPONT', 1200)], L)).toHaveLength(1); });
});

describe('noms et enseignes', () => {
  const op = (l: string, m = -10, x: Partial<Op> = {}): Op => ({ i: `${l}${m}`, d: '2030-01-10', l, m, k: 'A', ...x }), carte = (l: string) => op(`CARTE X0000 09/01 ${l} FACTURES CARTES PAYEES`);
  it.each([['AMAZON PAYMENTS', 'materiel'], ['AMZ DIGITAL FRA', 'telecom'], ['MC DONALDS', 'repas'], ["MCDONALD'S", 'repas'], ['ASF-VILLE', 'transport'], ['A65 ALIENOR', 'transport'], ['ALIENOR HOTEL', 'repas'], ['LMW*SNCF CONNECT', 'transport'], ['CARREFMARKETDAC', 'carburant'], ['CARREFOUR', 'repas'], ['RELAIS SARTHE', 'carburant'], ['ORANGEMARINE', 'materiel'], ['ORANGE', 'telecom'], ['123roulement', 'materiel'], ['GO TRONIC', 'materiel'], ['UEP*SUPER U', 'repas'], ['DECATHLON 1609', 'fournitures'], ['COFIROUTE', 'transport']])('%s', (l, c) => { expect(catDe(carte(l), {})).toBe(c); });
  it('sans nom : jamais confondu, reconnu au montant exact', () => {
    const a = op('000001 VIR INSTANTANE EMIS NET', -500), p = op('PRELEVEMENT EUROPEEN 123 PRELEVEMENTS EUROPEENS EMIS', -84.44, { n: 'Test' }), q = op('PRELEVEMENT EUROPEEN 456 PRELEVEMENTS EUROPEENS EMIS', -84.44);
    expect(cleOp(a)).toBe(''); expect(cleOp(p)).toBe('=-84.44'); expect(catDe(q, { '=-84.44': 'telecom' })).toBe('telecom'); expect(catDe(a, { '=-84.44': 'telecom' })).toBe('autre');
    expect(titreOp(q, nomsConnus([p, q]))).toBe('Test'); expect(titreOp(a, new Map())).toBe('Virement envoyé sans nom'); expect(titreOp(carte('AMAZON PAYMENTS'), new Map())).toBe('Amazon Payments');
  });
  it('un export plus complet donne les noms sans doubler', () => {
    const b = ajouterReleve(banqueDe(null), { ops: [{ d: '2030-01-10', l: '000001 VIR INSTANTANE EMIS NET', m: -500 }, { d: '2030-01-10', l: 'CARTE X0000 09/01 TEST FACTURES CARTES PAYEES', m: -5 }], format: 'CSV', ignorees: 0 }, 'A').banque;
    const r = ajouterReleve(b, { ops: [{ d: '2030-01-10', l: '000001 VIR INSTANTANE EMIS NET POUR: GARAGE EXEMPLE', m: -500 }, { d: '2030-01-10', l: 'AUTRE TEXTE', m: -5 }], format: 'CSV', ignorees: 0 }, 'A');
    expect([r.neuves, r.deja, r.completees]).toEqual([0, 2, 1]); expect(r.banque.ops.find(o => o.m === -500)?.l).toContain('GARAGE EXEMPLE'); expect(catDe(r.banque.ops.find(o => o.m === -500)!, {})).toBe('materiel');
  });
  it('colonne au titre inconnu et ligne de suite', async () => { const f = (t: string) => lireReleve('a.csv', new TextEncoder().encode(t));
    expect((await f('Date;Nature;Montant;Infos\n10/01/2030;VIR EMIS;-500,00;POUR GARAGE UN\n11/01/2030;VIR EMIS;-20,00;POUR GARAGE DEUX\n')).ops[0].l).toContain('GARAGE UN');
    expect((await f('Date;Libellé;Montant\n10/01/2030;VIR EMIS;-500,00\n;POUR GARAGE TROIS;\n')).ops[0].l).toBe('VIR EMIS POUR GARAGE TROIS'); });
});

describe('suivi des factures', () => {
  const ch = (id: string, x: Partial<Chantier>) => ({ id, nom: `Broyage ${id}`, status: 'confirme', etat: 'termine', dateDebut: '2030-01-01', dateFin: '2030-01-10', chiffreAffaire: 0, ...x }) as unknown as Chantier, o = (d: string, m: number, x: Partial<Op> = {}): Op => ({ i: `${d}${m}`, d, l: 'VIR RECU 123 AUTRES VIREMENTS RECUS', m, k: 'A', ...x });
  const C = [ch('ecart', { client: 'Zed', factureFaite: true, chiffreAffaire: 4500 }), ch('fini', { chiffreAffaire: 3000, montantPaye: 900 }), ch('regle', { chiffreAffaire: 960, montantPaye: 960 }), ch('attend', { factureFaite: true, chiffreAffaire: 700 }), ch('paye', { factureFaite: true, chiffreAffaire: 55, montantPaye: 55, datePaiement: '2030-01-20' })];
  const L = lignesFactures(C, '2030-03-01'), S = lignesSansFacture(C, '2030-03-01'), ops = [o('2030-02-01', 4499.66, { n: 'Zed' }), o('2030-02-02', 2100), o('2030-02-03', 4000), o('2030-01-20', 55)], P = rapprocher(ops, [...L, ...S]);
  it('petit écart et travaux sans facture reconnus, sans certitude', () => { expect(P.map(p => [p.op.m, p.sur, p.lignes[0].chantier.id, p.pourquoi])).toEqual([[2100, false, 'fini', 'même montant, client à confirmer'], [4499.66, false, 'ecart', "même client, 0,34 € d'écart"]]); });
  it('pas de rapprochement au-delà de 1 %', () => { expect(rapprocher([o('2030-02-01', 4430)], L)).toEqual([]); });
  it('quatre états', () => { const s = suivreFactures(ops, L, S, P, dejaPointees(ops, L), {}); expect(s.attente.map(l => l.chantier.id)).toEqual(['attend']); expect(s.aFacturer).toEqual([]); expect(s.payesSansFacture.map(l => l.chantier.id)).toEqual(['regle']); expect(s.inconnus.map(x => x.m)).toEqual([4000]); expect(s.payees.map(x => [x.l.chantier.id, x.recu.length])).toEqual([['paye', 1]]); });
});
