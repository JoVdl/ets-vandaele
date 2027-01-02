import { describe, expect, it } from 'vitest';
import { calculer, type Chiffrage } from '../src/lib/chiffrage';
import { pourHenrri } from '../src/lib/henrri';
import { annuler, comparerHenrri, decider, empreinteIci, garder, texteHtml, type DevisLu, type LigneLue } from '../src/lib/henrriRetour';

const poste = (id: string, groupe: string, libelle: string, unite: string, quantite: number, puHT: number, x: object = {}) => ({ id, groupe, libelle, unite, quantite, puHT, jours: 4, details: [{ id: 'd', genre: 'main' as const, libelle: 'Main', unite: 'h', quantite: 28, prixHT: 30 }], ...x });
const base = (x: Partial<Chiffrage> = {}): Chiffrage => ({ id: 'a', nom: 'Curage étang', client: 'Commune de Test', adresse: 'Le Lieu', type: 'curage_aspiration', statut: 'brouillon', creeLe: '2030-01-01T10:00:00Z', majLe: '2030-01-02T10:00:05Z', methode: 'temps', heuresVendues: 7, heuresReelles: 9, lignes: [], tvaPct: 20, facturation: 'forfait', postes: [poste('1', 'Curage', 'Curage par aspiration', 'm³', 1000, 5), poste('2', 'Berges', 'Enrochement', 'm', 50, 100, { description: 'Blocs 20/40' })], henrri: { id: 9, le: '2030-01-02T10:00:00Z' }, ...x });
// What Henrri gives back right after the sending, then changed by f
const html = (s: string) => `<p>${s.replace(/&/g, '&amp;').replace(/\n/g, '<br>')}</p>`;
const la = (c: Chiffrage, f: (l: LigneLue[]) => LigneLue[] = l => l, x: Partial<DevisLu> = {}): DevisLu => {
  const p = pourHenrri(c), l = f(p.lignes.map(y => (y.pu === undefined ? { type: 'text', description: html(y.texte!) } : { type: 'item', description: html(y.description!), unite: y.unite, quantite: y.quantite, pu: y.pu, tva: y.tva }))).map(y => (y.type === 'item' ? { ...y, total: y.total ?? Math.round(y.quantite! * y.pu! * 100) / 100 } : y)), ht = l.filter(y => y.type === 'item').reduce((a, y) => a + y.total!, 0);
  return { id: 9, numero: null, titre: p.titre, sousTitre: p.sousTitre ?? null, client: 'COMMUNE DE TEST', date: null, ht, ttc: Math.round(ht * 120) / 100, finalise: false, accepte: false, modifie: '1', lignes: l, ...x };
};
const change = (txt: string, p: Partial<LigneLue>) => (l: LigneLue[]) => l.map(y => (y.description!.includes(txt) ? { ...y, ...p } : y));
describe('modifications faites dans Henrri', () => {
  it('lit le texte mis en forme', () => { expect(texteHtml('<p>Curage &amp; <b>berges</b><br>2&#160;400 m&sup3;</p>')).toBe('Curage & berges\n2 400 m³'); expect(texteHtml('a\nb')).toBe('a\nb'); expect(texteHtml('<div>a\n b</div><div>c</div>')).toBe('a b\nc'); });
  it('rien de changé : rien à reprendre', () => { const c = base(); expect(comparerHenrri(c, la(c))).toEqual({ patch: {}, changements: [], ecartHT: 0 }); expect(decider(c, la(c))).toMatchObject({ etat: 'rien', patch: { henrri: { ici: empreinteIci(c), client: 'COMMUNE DE TEST' } } }); });
  it('prix et quantité : la ligne garde ses coûts, la durée suit', () => {
    const c = base(), d = la(c, change('aspiration', { quantite: 1500, pu: 4.5 })), r = comparerHenrri(c, d), p = r.patch.postes![0]; expect(p).toMatchObject({ id: '1', groupe: 'Curage', quantite: 1500, puHT: 4.5, jours: 6 }); expect(p.details[0]).toMatchObject({ quantite: 42, prixHT: 30 }); expect(r.patch.postes![1]).toBe(c.postes![1]);
    expect(calculer({ ...c, ...r.patch }).totalHT).toBe(d.ht); expect(r.changements).toEqual(['Curage par aspiration : 1 000 → 1 500 m³, 5 € → 4,5 € par m³'.replace(/(\d) (\d)/g, '$1\u202f$2')]);
  });
  it('ligne ajoutée, retirée, renommée, remisée', () => {
    const c = base(), d = la(c, l => [...l.filter(y => !y.description!.includes('Curage par')), { type: 'item', description: '<p>Barrage flottant</p>', unite: null, reference: 'ETSV-M2-20', quantite: 2, pu: 300, tva: 20 }].map(y => (y.description!.includes('Enrochement') ? { ...y, description: '<p>Enrochement calcaire<br>Blocs 40/80</p>', total: 4500 } : y))), r = comparerHenrri(c, d);
    expect(r.patch.postes!.map(p => [p.id.length > 3 ? 'neuf' : p.id, p.groupe, p.libelle, p.description, p.unite, p.puHT])).toEqual([['2', 'Berges', 'Enrochement calcaire', 'Blocs 40/80', 'm', 90], ['neuf', 'Berges', 'Barrage flottant', undefined, 'm²', 300]]); expect(r.ecartHT).toBe(0); expect(r.changements).toHaveLength(3);
  });
  it('nom, lieu, TVA et remise globale', () => { const c = base(), d = la(c, l => l.map(y => (y.type === 'item' ? { ...y, tva: 10 } : y)), { titre: 'Curage du bief', sousTitre: 'Chantier : Autre lieu' }), r = comparerHenrri(c, d); expect(r.patch).toMatchObject({ nom: 'Curage du bief', adresse: 'Autre lieu', tvaPct: 10 }); expect(r.patch.postes).toBeUndefined(); expect(comparerHenrri(c, { ...la(c), ht: 9500 }).ecartHT).toBe(-500); });
  it('client changé seulement par rapport à la fois d\'avant', () => { expect(comparerHenrri(base({ henrri: { id: 9, le: '', client: 'COMMUNE DE TEST' } }), { ...la(base()), client: 'ASA du Lieu' }).patch.client).toBe('ASA du Lieu'); });
  it('devis à la journée : jours et prix, puis lignes en plus', () => {
    const c = base({ postes: undefined, joursDirects: 2, prixJourHT: 1000, personnes: 2, coutHeure: 30, lignes: [{ id: 'm', libelle: 'Mobilisation', montantHT: 500 }] }), r = comparerHenrri(c, la(c, l => change('Mobilisation', { pu: 600 })(change('Curage étang', { quantite: 3, pu: 950 })(l)))); expect(r.patch).toMatchObject({ joursDirects: 3, prixJourHT: 950, lignes: [{ id: 'm', montantHT: 600 }] }); expect(r.ecartHT).toBe(0);
    const d = la(c, l => [...l, { type: 'item', description: 'Évacuation', unite: 'm³', quantite: 10, pu: 12, tva: 20 }]), q = comparerHenrri(c, d); expect(q.patch.postes!.map(p => [p.unite, p.quantite, p.jours])).toEqual([['jour', 2, 2], ['m³', 10, 0]]); expect(q.patch.postes![0].details[0]).toMatchObject({ quantite: 28, prixHT: 30 }); expect(q.ecartHT).toBe(0); expect(calculer({ ...c, ...q.patch }).couts).toBe(calculer(c).couts);
  });
  it('groupe créé dans Henrri : compté une seule fois', () => { const c = base(), d = la(c, l => [{ type: 'group', description: 'Lot', entete: true, quantite: 1, pu: 10000, total: 10000 }, ...l.map(y => ({ ...y, membre: y.type === 'item' }))], { ht: 10000, ttc: 12000 }); expect(comparerHenrri(c, d).changements).toEqual([]); });
  it('pris tout seul si l\'application n\'a pas bougé, sinon le patron choisit', () => {
    const c = base(), d = la(c, change('aspiration', { pu: 6 })), x = decider(c, d, 'T'); expect(x.etat).toBe('pris'); const n = { ...c, ...x.patch } as Chiffrage; expect(n.henrri!.maj).toMatchObject({ le: 'T', avant: { postes: c.postes } }); expect(decider(n, d)).toMatchObject({ etat: 'rien', patch: null });
    const bouge = { ...n, postes: n.postes!.map(p => ({ ...p, puHT: p.puHT + 1 })) }, d2 = la(c, change('aspiration', { pu: 7 })), y = decider(bouge, d2); expect(y.etat).toBe('choisir'); expect(y.patch!.postes).toBeUndefined(); expect(y.patch!.henrri!.aChoisir).toBe(true);
    const g = { ...bouge, ...garder(bouge, d2) }; expect(decider(g, d2).etat).toBe('rien'); const z = { ...n, ...annuler(n) }; expect(z.postes).toEqual(c.postes); expect(decider(z, d).etat).toBe('rien'); expect(decider(base({ majLe: '2030-02-01T00:00:00Z' }), d).etat).toBe('choisir');
  });
  it('reprend aussi l\'accord du client', () => { const c = base(); expect(decider(c, { ...la(c), finalise: true, accepte: true, numero: 'D-7' }).patch).toMatchObject({ statut: 'accepte', numero: 'D-7' }); });
  it('un devis vidé dans Henrri n\'efface pas celui de l\'application', () => { const c = base(); expect(comparerHenrri(c, la(c, () => [])).patch).toEqual({}); });
});
