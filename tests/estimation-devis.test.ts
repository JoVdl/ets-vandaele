import { describe, expect, it } from 'vitest';
import { texteDevis, type Chiffrage } from '../src/lib/chiffrage';
import { pageDossier } from '../src/lib/dossierClient';
import { avecPrixDuJour, comparer, estimationClient, estimationDe, parGroupe, partsDuPrix, type Estimation } from '../src/lib/estimationDevis';
import { pourHenrri } from '../src/lib/henrri';

const poste = (groupe: string, puHT: number, x: object = {}) => ({ id: groupe, groupe, libelle: groupe, unite: 'forfait', quantite: 1, puHT, jours: 1, details: [], ...x });
const devis = (postes: object[], x: object = {}) => ({ id: 'q', nom: 'Étang', client: 'M. Exemple', type: 'curage_aspiration', statut: 'brouillon', creeLe: '2027-01-02', majLe: '2027-01-02', methode: 'temps', heuresVendues: 7, heuresReelles: 9, lignes: [], tvaPct: 20, facturation: 'forfait', postes, ...x }) as unknown as Chiffrage;
const demande = { id: 'd', date: new Date('2027-01-01T10:00:00Z'), donnees: { type: 'estimation', type_client: 'particulier', estimation_min: 12000, estimation_max: 24000, estimation_lines: [{ group: 'hydro', label: 'Curage par aspiration (2 400 m³)', val: '11 000 € – 22 000 €' }, { group: 'hydro', label: 'Déplacement (130 km de route)', val: '1 000 € – 2 000 €' }, { group: 'berges', label: 'Enrochement', val: 'Sur devis' }] } };
const e = estimationClient(demande)!;
describe('estimation à côté du devis', () => {
  it('garde le prix vu par le client, en TTC pour un particulier', () => { expect(e).toMatchObject({ source: 'client', min: 12000, max: 24000, ttc: true }); expect(estimationClient({ id: 'x', donnees: { type: 'contact' } })).toBeUndefined(); expect(estimationClient({ ...demande, donnees: { ...demande.donnees, type_client: 'collectivite' } })!.ttc).toBe(false); });
  it('explique au patron ce qui fait le prix', () => {
    const d = (lignes: [string, string][], destination_vase: string) => ({ id: 'p', donnees: { type: 'estimation', type_client: 'particulier', details: { curage: { destination_vase } }, estimation_lines: lignes.map(([label, val]) => ({ group: 'curage', label, val })) } });
    const avant = d([['Mobilisation du matériel', '100 € – 200 €'], ['Déplacement depuis Tortefontaine (≈ 1 200 km de route, aller-retour)', '1 000 € – 2 000 €'], ['Curage de l\'étang (~900 m³, méthode choisie par nos soins)', '3 000 € – 30 000 €']], 'valorisation'), a = partsDuPrix(avant, estimationClient(avant)!);
    expect(a.map(x => [x.nom, x.min, x.max])).toEqual([['Travaux', 3000, 30000], ['Kilomètres', 1000, 2000], ['Mobilisation du matériel', 100, 200]]); expect(a[0].note).toContain('prix haut seulement'); expect(a[1].note).toBe('Environ 1 200 km de route, un aller-retour');
    const loin = d([['Hébergement et repas de l\'équipe (≈ 4 nuits, 2 personnes)', '800 € – 1 000 €'], ['Curage mécanique (~900 m³)', '3 000 € – 8 000 €']], 'sur-place'), h = partsDuPrix(loin, estimationClient(loin)!); expect(h.map(x => [x.nom, x.min, x.note])).toEqual([['Travaux', 3000, undefined], ['Hôtel et repas', 800, '4 nuits, 2 personnes']]);
    const apres = d([['Curage de l\'étang (~900 m³, méthode choisie par nos soins ; prix bas : aspiration, prix haut : pelle)', '3 000 € – 8 000 €'], ['Transport de la vase hors du site (~900 m³ ; compté dans le prix haut seulement)', '0 € – 22 000 €']], 'valorisation'), b = partsDuPrix(apres, estimationClient(apres)!);
    expect(b.map(x => [x.nom, x.min, x.max])).toEqual([['Travaux', 3000, 8000], ['Transport et évacuation', 0, 22000]]); expect(b[0].note).toBeUndefined(); expect(b[1].note).toContain('écarte la fourchette');
  });
  it('dit si le devis est dans la fourchette, et de combien il en sort', () => {
    expect(comparer(devis([poste('Curage par aspiration', 15000)]), e)).toMatchObject({ total: 18000, place: 'dedans', ecart: 0 });
    expect(comparer(devis([poste('Curage par aspiration', 25000)]), e)).toMatchObject({ total: 30000, place: 'dessus', ecart: 6000, ecartPct: 25 });
    expect(comparer(devis([poste('Curage par aspiration', 8000)]), e)).toMatchObject({ place: 'dessous', ecart: 2400 }); expect(comparer(devis([]), e)).toBeUndefined();
    expect(comparer(devis([poste('Curage par aspiration', 22000)]), { ...e, ttc: false })!.place).toBe('dedans');
  });
  it('compare travail par travail, avec la même TVA', () => {
    const g = parGroupe(devis([poste('Déplacement', 1000), poste('Curage par aspiration', 10000), poste('Faucardage', 500)]), e); expect(g.map(x => x.nom)).toEqual(['Curage par aspiration', 'Déplacement', 'Défense de berges', 'Faucardage']);
    expect(g[0]).toMatchObject({ min: 11000, max: 22000, devis: 12000 }); expect(g[1].devis).toBe(1200); expect(g[2]).toMatchObject({ aFixer: true, devis: undefined }); expect(g[3]).toMatchObject({ max: 0, devis: 600 });
  });
  it('ajoute les prix du jour seulement s\'ils ont changé', () => { const o: Estimation = { ...e, source: 'outil', min: 12050, max: 24100 }; expect(avecPrixDuJour(e, o)!.jour).toBeUndefined(); expect(avecPrixDuJour(e, { ...o, max: 30000 })!.jour).toEqual({ min: 12050, max: 30000 }); expect(avecPrixDuJour(undefined, o)).toBe(o); });
  it('retrouve la fourchette des devis déjà faits', () => { expect(estimationDe(devis([poste('a', 10, { quantite: 10, puMin: 5, puMax: 20 })]))).toMatchObject({ min: 50, max: 200, ttc: false }); expect(estimationDe(devis([poste('a', 10)]))).toBeUndefined(); });
  it('ne donne jamais l\'estimation au client', () => {
    const secret = { ...e, min: 11111, max: 99999, lignes: [{ groupe: 'hydro', label: 'LIGNE SECRETE', min: 11111, max: 99999 }] }, q = devis([poste('Curage par aspiration', 15000)], { estimation: secret });
    for (const t of [pageDossier(q, '', '2 janvier 2027'), texteDevis(q), JSON.stringify(pourHenrri(q))]) { expect(t.replace(/[\s\u00a0\u202f]/g, '')).not.toMatch(/11111|99999|LIGNESECRETE/); expect(t).not.toMatch(/estimation/i); }
  });
});
