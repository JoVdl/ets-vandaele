import { describe, expect, it } from 'vitest';
import { depuisSimulateur, lireVisite, VISITE_VIDE } from '../src/lib/devisAuto';
import { calculer, coutPoste, texteDevis, totalPoste } from '../src/lib/chiffrage';
import { auNiveau, chiffrer, mesureDe, type PrixInternes } from '../src/lib/chiffrageAuto';
import { coupeSvg, planSvg, vue3dSvg } from '../src/lib/croquis';
import { contours, etatDemande, etatVisite, lireLigne, preparerPage, versReleve } from '../src/lib/outilSite';

const PRIX: PrixInternes = { personnes: 1, coutHeure: 30, gasoilL: 1, consoLh: { hydro: 5 }, materiaux: { enrochement: { prix: 40 }, geotextile: { prix: 2, indicatif: true }, tube: { prix: 1000 } } };
const CARRE = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[1.9, 50.3], [1.901, 50.3], [1.901, 50.3005], [1.9, 50.3005], [1.9, 50.3]]] } };
// What the bridge gives: exact amounts, before the rounding made for display
const BRUT = {
  type_client: 'particulier', zone_type: 'etang', travaux: ['hydrocurage'], acces: 'facile', surface_ha: 0.3, lat: 50.3, lng: 1.9, nom: 'Test', geojson: JSON.stringify(CARRE), acces_point: '50.30010,1.90000', epandage: [CARRE], heuresJour: 7, rendements: { hydro: 200, enrochement: 15 },
  details: { hydrocurage: { epaisseur_cm: 80, volume_m3: 2400 } },
  lignes: [
    { group: 'hydro', label: 'Mobilisation du matériel', val: '§960|1200' }, { group: 'hydro', label: 'Déplacement depuis Tortefontaine (≈ 130 km de route, aller-retour)', val: '§480|960' },
    { group: 'hydro', label: 'Curage par aspiration (2\u202f400 m³)', val: '§14400|28800' },
    { group: 'hydro', label: 'Création du bassin de décantation à la pelle (≈ 2\u202f400 m³ · 14 à 28 h de pelle)', val: '§1200|2400' }, { group: 'hydro', label: 'Remise à plat de la parcelle de stockage à la pelle (14 à 28 h de pelle)', val: '§1200|2400' },
  ],
};
const R = versReleve(BRUT, true), c = chiffrer(R, PRIX, 0, '2026-12-31T00:00:00Z');

describe('devis tiré de l\'outil du site', () => {
  it('lit les montants et les quantités', () => {
    expect(lireLigne({ group: 'x', label: 'a', val: '§12.5|30' })).toMatchObject({ min: 12.5, max: 30 }); expect(lireLigne({ label: 'a', val: '1\u202f200 € – 2\u202f400 €' })).toMatchObject({ min: 1200, max: 2400 }); expect(lireLigne({ val: 'Sur devis' }).special).toBe('devis');
    expect(mesureDe('Curage mécanique (~1\u202f250 m³)')).toEqual({ quantite: 1250, unite: 'm³' }); expect(mesureDe('Broyage forestier (1,5 ha)')).toEqual({ quantite: 1.5, unite: 'ha' }); expect(mesureDe('Faucardage (~0.75 ha)')).toEqual({ quantite: 0.75, unite: 'ha' }); expect(mesureDe('Défenses berges (120 ml)')).toEqual({ quantite: 120, unite: 'm' }); expect(mesureDe('Transport : 3 camions de 20 m³')).toEqual({ quantite: 3, unite: 'rotation' });
  });
  it('garde le total du site, en HT, et détaille chaque poste', () => {
    expect(calculer({ ...c, id: '' }).totalHT).toBeCloseTo((960 + 480 + 14400 + 1200 + 1200) / 1.2, 1); const a = c.postes!.find(p => p.unite === 'm³' && /aspiration/.test(p.libelle))!;
    expect(a).toMatchObject({ quantite: 2400, puHT: 5, jours: 12 }); expect(coutPoste(a)).toBe(84 * 30 + 84 * 5); expect(c.postes![0].groupe).toBe('Déplacement'); expect(texteDevis({ ...c, id: '' })).toContain('Curage par aspiration');
    expect(auNiveau(c.postes!, 1).reduce((x, p) => x + totalPoste(p), 0)).toBeCloseTo((1200 + 960 + 28800 + 2400 + 2400) / 1.2, 1); expect(c.croquis).toMatchObject({ vaseCm: 80, volumeM3: 2400, bassinM3: 2400 }); expect(c.aVerifier).toEqual([]);
  });
  it('compte les matériaux de berge et dit ce qui est incertain', () => {
    const b = chiffrer(versReleve({ type_client: 'collectivite', travaux: ['berges'], rendements: { enrochement: 15 }, heuresJour: 7, details: { berges: { longueur_ml: 100, type: 'enrochement' } }, lignes: [{ group: 'berges', label: 'Défenses berges (100 ml)', val: '§15000|28000' }] }, true), PRIX), p = b.postes![0];
    expect(p).toMatchObject({ quantite: 100, unite: 'm', puHT: 215 }); expect(p.details.filter(l => l.genre === 'materiau').map(l => [l.quantite, l.prixHT])).toEqual([[150, 40], [250, 2]]); expect(b.aVerifier!.join()).toMatch(/géotextile/); expect(b.aVerifier!.join()).toMatch(/nom du client/);
  });
  it('ne vend qu\'un seul déplacement et compte les tubes', () => {
    const x = chiffrer(versReleve({ ...BRUT, type_client: 'professionnel', travaux: ['hydrocurage', 'faucardage'], details: { hydrocurage: { epaisseur_cm: 80, sacs_nombre: 4 } }, lignes: [BRUT.lignes[1], { ...BRUT.lignes[1], group: 'faucardage' }, { group: 'hydro', label: 'Sac filtrant (surcoût, en cas de manque de place)', val: '§5000|5000' }] }, true), PRIX);
    expect(x.postes!.filter(p => p.groupe === 'Déplacement')).toHaveLength(1); expect(x.postes!.find(p => p.unite === 'tube')).toMatchObject({ quantite: 4, puHT: 1250 });
  });
  it('ouvre la page du site sans rien pouvoir y écrire', () => {
    const h = preparerPage('<html><head lang="fr"><script src="js/stats.js?v=2" defer></script></head><body><script src="x/firebase.js"></script><script src="js/estimation.js?v=9"></script></body></html>');
    expect(h).toContain('<base href="/site-vandaele/">'); expect(h).not.toContain('stats.js'); expect(h.indexOf('prototype.add')).toBeGreaterThan(h.indexOf('firebase.js')); expect(h.indexOf('prototype.add')).toBeLessThan(h.indexOf('js/estimation.js')); expect(() => preparerPage('<html></html>')).toThrow();
  });
  it('dessine le plan, la coupe et la 3D', () => {
    expect(contours(CARRE)[0]).toHaveLength(4); const k = c.croquis!; for (const s of [planSvg(k), coupeSvg(k), vue3dSvg(k, 200), vue3dSvg(k, 30, true)]) { expect(s).toContain('<svg'); expect(s).not.toMatch(/NaN|undefined|Infinity/); }
    for (const type of ['enrochement', 'palplanche', 'gabion', 'vegetal', 'retalutage', 'conseil']) expect(coupeSvg({ formes: [], berge: { type, longueurM: 10 } })).toContain('Berge'); expect(planSvg({ formes: [] })).toBeNull(); expect(vue3dSvg({ formes: [] })).toBeNull();
  });
  it('remet une demande ou des notes dans l\'outil', () => {
    expect(etatDemande({ travaux: ['curage'], surface_ha: 0.2, details: { curage: { prof_vase_cm: 60, sacs_nombre: 3 } } })).toMatchObject({ surface: 0.2, profVase: 60, stockTypeCurage: 'sac' });
    expect(etatVisite({ ...VISITE_VIDE, travaux: ['hydrocurage'], surfaceM2: 2400, epaisseurCm: 80 })).toMatchObject({ surface: 0.24, epaisseurHydro: 80, stockTypeHydro: 'champ' });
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
