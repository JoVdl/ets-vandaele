import { describe, expect, it } from 'vitest';
import { construire, depuisSimulateur, lireVisite, versChiffrage, VISITE_VIDE, type Visite } from '../src/lib/devisAuto';
import { calculer, coutPoste, texteDevis, totalPoste } from '../src/lib/chiffrage';

// Made-up price table with round figures, same structure as the one of the site
const f = (min: number, max: number) => ({ min, max });
const p = (x: object) => ({ particulier: x, professionnel: x, collectivite: x, association: x });
const T = {
  hydrocurage: { mobilisation: f(400, 800), moyen: 20, difficile: 40, ...p({ base: f(6, 12), evacuation: f(20, 40) }), bassin: { mobilisation: f(400, 800), tauxPelleH: f(100, 120), volumeFacteur: 1 }, sacFiltrant: { prixTube: 1000, transportLot: 600, lot: 6, indexation: 1, longueurM: 10, perimetreM: 10, remplissagePct: 100, volumeFiltrePct: 30 } },
  curage: { mobilisation: f(400, 800), moyen: 20, difficile: 40, ...p({ base: f(6, 12), evacuation: f(20, 40) }) },
  faucardage: { mobilisation: f(400, 800), moyen: 20, difficile: 40, ramassage: 100, ...p({ base: f(500, 1000) }) },
  berges: { mobilisation: f(400, 800), ...p({ enrochement: f(150, 280) }) },
  deplacement: { franchiseKm: 50, routeFactor: 1.3, tarifKm: f(3, 5) },
  export: { camionM3: 20, coutRotation: f(150, 200), depotM3: f(10, 20), tauxHoraire: f(100, 120), tauxManutentionM3H: 30, volumeParHa: { faucardage: 60, roseaux: 80 } },
  temps: { heuresJour: 7, miseEauH: 1, tauxHoraire: f(100, 120), rendements: { hydro: { jourMin: 100, jourMax: 300 }, bassin: { jourMin: 600, jourMax: 1000 }, faucRamassage: { jourMin: 1, jourMax: 1 }, enrochement: { jourMin: 15, jourMax: 15 } } },
};
const C = { personnes: 1, coutHeure: 30, carburantLh: 5, prixLitre: 1 };
const v = (x: Partial<Visite>): Visite => ({ ...VISITE_VIDE, profil: 'professionnel', acces: 'facile', lat: 50.32, lng: 1.92, ...x });
const total = (x: Partial<Visite>, n: number) => construire(v(x), T, n, C).postes.reduce((a, y) => a + totalPoste(y), 0);

describe('devis détaillé', () => {
  it('suit les formules du simulateur, bas et haut de fourchette', () => {
    const h = { travaux: ['hydrocurage' as const], surfaceM2: 3000, epaisseurCm: 80 }; // 2400 m³
    // low: 400 + 2400×6 + 400 + 2 × (2400/1000×7×100)   high: 800 + 2400×12 + 800 + 2 × (2400/600×7×120)
    expect(total({ ...h, vase: 'terrain' }, 0)).toBeCloseTo(400 + 14400 + 400 + 3360, -1);
    expect(total({ ...h, vase: 'terrain' }, 1)).toBeCloseTo(800 + 28800 + 800 + 6720, -1);
    expect(total({ ...h, vase: 'evacuation' }, 0)).toBeCloseTo(400 + 14400 + 48000, 0);
    expect(total({ ...h, vase: 'proche', acces: 'difficile' }, 0)).toBeCloseTo(400 + 14400 * 1.4, 0);
  });
  it('ramène en HT les prix TTC des particuliers', () => expect(total({ travaux: ['hydrocurage'], surfaceM2: 1000, epaisseurCm: 60, vase: 'proche', profil: 'particulier' }, 0)).toBeCloseTo(400 + 600 * 5, 0));
  it('compte le déplacement au-delà de la franchise', () => {
    const r = construire(v({ travaux: ['hydrocurage'], surfaceM2: 1000, epaisseurCm: 50, vase: 'proche', lat: 49.44, lng: 1.1 }), T, 0, C);
    expect(r.km).toBeGreaterThan(130); expect(r.postes[0].quantite).toBe((r.km! - 50) * 2);
  });
  it('compte sacs, coûts et marge', () => {
    const r = construire(v({ travaux: ['hydrocurage'], surfaceM2: 1000, epaisseurCm: 100, vase: 'sac' }), T, 0, C), s = r.postes.at(-1)!;
    expect(s.quantite).toBe(4); expect(totalPoste(s)).toBe(4400); expect(coutPoste(s)).toBe(4400);
    const asp = r.postes.find(x => x.unite === 'm³')!; expect(asp.jours).toBe(5); expect(coutPoste(asp)).toBe(35 * 30 + 175);
    const c = versChiffrage(v({ travaux: ['hydrocurage'], client: 'Mairie' }), r, undefined, C, 7), k = calculer({ ...c, id: '' });
    expect(k.totalHT).toBe(400 + 6000 + 4400); expect(k.heures).toBe(35); expect(k.marge).toBe(k.totalHT - 4400 - 1225); expect(texteDevis({ ...c, id: '' })).toContain('Tubes géotextiles');
  });
  it('fait le faucardage avec export et dit ce qui manque', () => {
    // 1 ha: 400 + 500×2 + 60/30×100 + 3×150 + 60×10
    expect(total({ travaux: ['faucardage'], surfaceM2: 10000, coupe: 'export' }, 0)).toBeCloseTo(400 + 1000 + 200 + 450 + 600, 0);
    expect(construire(v({ travaux: ['hydrocurage', 'berges'], surfaceM2: 100, lat: undefined }), T, 0, C).manque).toHaveLength(3);
  });
});

describe('notes de visite', () => {
  it('lit une visite dictée', () => {
    const r = lireVisite("Visite mairie de Valbourg, étang communal 60 x 40 m, environ 80 cm de vase, curage par aspiration. Accès difficile, chemin boueux. Stockage dans le champ à côté, 150 m du champ. Tél 03 21 00 11 22");
    expect(r).toMatchObject({ travaux: ['hydrocurage'], surfaceM2: 2400, epaisseurCm: 80, acces: 'difficile', vase: 'terrain', profil: 'collectivite', tel: '03 21 00 11 22', distanceM: 150 });
  });
  it('lit une berge et un faucardage', () => {
    expect(lireVisite('120 m de berge en enrochement, bon accès')).toMatchObject({ travaux: ['berges'], lineaireM: 120, berge: 'enrochement' });
    expect(lireVisite('Faucardage de nénuphars 2 ha avec ramassage, 3 étangs')).toMatchObject({ travaux: ['faucardage'], surfaceM2: 20000, coupe: 'tas', nbEtangs: 3 });
  });
  it('reprend une demande du simulateur', () => {
    const r = depuisSimulateur({ prenom: 'A', nom: 'B', type_client: 'particulier', travaux: ['hydrocurage', 'diagnostic'], surface_ha: 0.3, acces: 'facile', lat: 50, lng: 2, details: { hydrocurage: { epaisseur_cm: 60, destination_vase: 'sur-place', nature_terrain: 'pature', distance_depot_m: 80 } } });
    expect(r).toMatchObject({ client: 'A B', travaux: ['hydrocurage'], surfaceM2: 3000, epaisseurCm: 60, vase: 'terrain', acces: 'facile', distanceM: 80 });
    expect(depuisSimulateur({}).travaux).toEqual([]);
  });
});
