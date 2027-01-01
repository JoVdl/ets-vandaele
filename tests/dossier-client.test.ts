import { describe, expect, it } from 'vitest';
import { berge3dSvg } from '../src/lib/berge3d';
import type { Chiffrage } from '../src/lib/chiffrage';
import { texteDevis } from '../src/lib/chiffrage';
import { chiffrer, PRIX_VIDE, type Croquis } from '../src/lib/chiffrageAuto';
import { planSvg, vue3dSvg } from '../src/lib/croquis';
import { corpsDossier, explication, pageDossier, travauxDe } from '../src/lib/dossierClient';
import { versReleve } from '../src/lib/outilSite';
import { lireDevis, nombre } from '../src/lib/repriseDevis';
import { ajuster, avecCarte, totalBerges, totalVase, zonesDe } from '../src/lib/zones';

const P = (x: number, y: number) => ({ lat: 50 + y / 111320, lng: 2 + x / (111320 * Math.cos((50 * Math.PI) / 180)) }), carre = (x: number, y: number, c: number) => [P(x, y), P(x + c, y), P(x + c, y + c), P(x, y + c)];
const C: Croquis = { formes: [{ t: 'etang', p: carre(0, 0, 100) }, { t: 'etang', p: carre(150, 0, 50) }, { t: 'berge', p: [P(0, 0), P(100, 0)] }, { t: 'depot', nom: 'vase', p: carre(0, -90, 40) }], vaseCm: 80, volumeM3: 10000, berge: { type: 'enrochement', longueurM: 100 } };
const devis = (x: Partial<Chiffrage>): Chiffrage => ({ id: 'x', nom: 'Étang <test>', client: 'Essai', type: 'defenses_berges', statut: 'brouillon', creeLe: '', majLe: '', methode: 'temps', heuresVendues: 7, heuresReelles: 9, personnes: 1, lignes: [], tvaPct: 20, facturation: 'forfait', imprevusPct: 0, ...x }) as Chiffrage;

describe('zones et dessins', () => {
  it('numérote, mesure et répartit la vase', () => {
    const z = zonesDe(C); expect(z.map(x => x.code)).toEqual(['É1', 'É2', 'B1', 'D1']); expect(z[0].m2).toBeCloseTo(10000, -2); expect(z[2].mesure).toBe('100 m'); expect(z[0].volumeM3! / z[1].volumeM3!).toBeCloseTo(4, 1); expect(totalVase(C)).toBe(10000); expect(totalBerges(C)).toBe(100);
    const d = { ...C, formes: C.formes.map((f, i) => (i === 1 ? { ...f, prof: 40 } : f)) }; expect(totalVase(d)).toBeCloseTo(9000, -2); expect(zonesDe({ ...C, formes: C.formes.map((f, i) => ({ ...f, cache: i === 0 })) }).map(x => x.code)).toEqual(['É1', 'B1', 'D1']);
  });
  it('dessine sans valeur cassée', () => {
    const seule: Croquis = { formes: [C.formes[2]], berge: C.berge }, tout = [planSvg(C), planSvg(seule), ...[0, 90, 200].flatMap(a => [vue3dSvg(C, a), vue3dSvg(C, a, true)]), ...['enrochement', 'palplanche', 'gabion', 'vegetal', 'retalutage'].map(t => berge3dSvg(t, 100, 1.2))];
    tout.forEach(s => { expect(s).toBeTruthy(); expect(s).not.toMatch(/NaN|undefined|Infinity/); }); expect(vue3dSvg(seule)).toBeNull(); expect(berge3dSvg('conseil')).toBeNull(); expect(planSvg({ formes: [] })).toBeNull();
  });
  it('échappe les noms donnés aux zones', () => { expect(planSvg({ ...C, formes: [{ ...C.formes[0], titre: '<b>x' }] })).not.toContain('<b>'); });
  it('reprend les lignes tracées sur la carte du site', () => {
    const r = versReleve({ type_client: 'particulier', zone_type: 'etang', travaux: ['berges'], lat: 50, lng: 2, details: { berges: { longueur_ml: 100, type: 'palplanche' } }, lignes: [], berges_lignes: [[[2, 50], [P(100, 0).lng, 50]]] } as never, true), c = chiffrer(r, PRIX_VIDE).croquis!;
    expect(c.formes.filter(f => f.t === 'berge')).toHaveLength(1); expect(totalBerges(c)).toBe(100); expect(c.berge?.type).toBe('palplanche');
  });
  it('garde la technique choisie quand la carte est refaite', () => { expect(avecCarte({ ...C, berge: { type: 'gabion', longueurM: 50, hauteurM: 1.5 } }, { formes: [], berge: { type: 'conseil', longueurM: 80 } }).berge).toEqual({ type: 'gabion', longueurM: 80, hauteurM: 1.5 }); });
  it('ajuste la quantité et les coûts ensemble', () => { const p = ajuster({ id: 'a', groupe: 'g', libelle: 'l', unite: 'm', quantite: 100, puHT: 10, jours: 2, details: [{ id: 'd', genre: 'materiau', libelle: 'x', unite: 't', quantite: 50, prixHT: 3 }] } as never, 150); expect([p.quantite, p.jours, p.details[0].quantite, p.puHT]).toEqual([150, 3, 75, 10]); });
});

describe('dossier client', () => {
  const c = devis({ croquis: C, postes: [{ id: 'a', groupe: 'Berges', libelle: 'Enrochement', description: 'Blocs <300 kg>\nGéotextile compris', unite: 'm', quantite: 100, puHT: 120, jours: 4, calcul: 'CALCUL SECRET', details: [{ id: 'd', genre: 'materiau', libelle: 'PIERRE SECRETE', unite: 't', quantite: 90, prixHT: 33.33 }] }] as never });
  it('montre les mesures et les prix, jamais les coûts', () => {
    const h = corpsDossier(c); expect(h).toContain('100 m'); expect(h).toContain('Blocs &lt;300 kg&gt;<br>Géotextile compris'); expect(h).toMatch(/14\s400,00/); expect(h).not.toMatch(/SECRET|33,33|marge|NaN|undefined/i); expect(pageDossier(c, 'logo.svg', 'x')).toContain('Étang &lt;test&gt;');
  });
  it('respecte les parties retirées', () => { const h = corpsDossier({ ...c, presentation: { sans: ['plan', 'vue3d', 'prix', 'etapes', 'coupe'], intro: 'Bonjour <i>' } }); expect(h).toContain('Bonjour &lt;i&gt;'); expect(h).not.toMatch(/<svg|Total TTC|<ol>/); });
  it('explique chaque travail', () => { expect(travauxDe(c)).toContain('berges'); expect(explication(c, 'berges').phrase).toContain('100 mètres'); for (const t of ['aspiration', 'pelle', 'faucardage', 'roseaux', 'forestier'] as const) expect(explication(c, t).etapes.length).toBeGreaterThan(1); });
  it('tient sans carte', () => { expect(corpsDossier(devis({}))).not.toMatch(/NaN|undefined/); });
  it('passe le détail dans la copie pour Henrri', () => { expect(texteDevis(c)).toContain('Géotextile compris'); });
});

describe('reprise d\'un devis déjà fait', () => {
  it('lit les nombres à la française', () => { expect(['11 400,00 €', '1.250,50', '85', '12.5', '1 200', '95,5 €'].map(nombre)).toEqual([11400, 1250.5, 85, 12.5, 1200, 95.5]); });
  it('lit un tableau Markdown', () => {
    const r = lireDevis('# Devis : Défense de berge\n\n## Préparation\n| Désignation | Quantité | Unité | Prix unitaire HT | Total HT |\n|---|---:|---|---:|---:|\n| **Mobilisation du matériel** | 1 | forfait | 800,00 € | 800,00 € |\n\n## Berge\n| Désignation | Quantité | Unité | Prix unitaire HT | Total HT |\n|---|---|---|---|---|\n| Enrochement de la berge | 120 | ml | 95,00 € | 11 400,00 € |\n- Blocs de 200 à 400 kg, sur 1,20 m de haut\n- Géotextile compris\n\n| Total HT | | | | 12 200,00 € |\nTVA 20 % : 2 440,00 €\nTotal TTC : 14 640,00 €\nValable 30 jours');
    expect(r.postes.map(p => [p.groupe, p.libelle, p.quantite, p.unite, p.puHT])).toEqual([['Préparation', 'Mobilisation du matériel', 1, 'forfait', 800], ['Berge', 'Enrochement de la berge', 120, 'm', 95]]);
    expect(r.postes[1].description).toBe('Blocs de 200 à 400 kg, sur 1,20 m de haut\nGéotextile compris'); expect(r).toMatchObject({ totalHT: 12200, tvaPct: 20, nom: 'Défense de berge' }); expect(r.ecart).toBeUndefined(); expect(r.croquis).toEqual({ formes: [], berge: { type: 'enrochement', longueurM: 120 } });
  });
  it('lit un tableau copié, séparé par des tabulations', () => { const r = lireDevis('Désignation\tQté\tPU HT\tTotal HT\nPieux bois\t60 u\t18,50 €\t1 110,00 €\nPalplanches bois\t45 ml\t140 €\t6 300 €\nTotal HT\t\t\t7 410 €'); expect(r.postes.map(p => [p.libelle, p.quantite, p.unite, p.puHT])).toEqual([['Pieux bois', 60, 'u', 18.5], ['Palplanches bois', 45, 'm', 140]]); expect(r.ecart).toBeUndefined(); });
  it('lit des phrases et signale un total qui ne tombe pas juste', () => {
    const r = lireDevis('Mobilisation : 800 €\n- Gabions, 30 m x 250 € = 7 500 €\n- Reprise de terre 40 m³ à 12 €/m³\nTotal HT : 9 000 €'); expect(r.postes.map(p => [p.libelle, p.quantite, p.unite, p.puHT])).toEqual([['Mobilisation', 1, 'forfait', 800], ['Gabions', 30, 'm', 250], ['Reprise de terre', 40, 'm³', 12]]); expect(r.ecart).toBe(220);
  });
  it('n\'invente rien', () => { expect(lireDevis('Bonjour, voici mes notes.\nLongueur 120 m.').postes).toEqual([]); expect(lireDevis('').postes).toEqual([]); });
});
