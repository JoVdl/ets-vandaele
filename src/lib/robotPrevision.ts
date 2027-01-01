// Full forecast for the dredging robot: typical jobs costed from the first visit to the last load of mud, then a year with
// one or several robots. Every assumption is listed in HYP with where it comes from and can be changed in the app.
// Default prices are public ones; private figures (robot settings, parts, labour cost) come from the sealed plan.
import { debitRobot, type CalculRobot, type Charge } from './robotCalcul';

export type Scen = 'prudent' | 'central' | 'ambitieux';
export type Source = 'site' | 'robot' | 'marche' | 'estime' | 'toi';
export const SOURCES: Record<Source, string> = { site: 'Tarif du site', robot: 'Appli du robot', marche: 'Prix publics', estime: 'Estimation', toi: 'Ton chiffre' };
export interface Hyp { g: string; t: string; u: string; v: [number, number, number]; s: Source; note?: string } // v: cautious, central, hopeful
const h = (g: string, t: string, u: string, v: [number, number, number], s: Source, note?: string): Hyp => ({ g, t, u, v, s, note });
const HYP = {
  debit: h('Rendement', 'Débit de la pompe, sans tuyau', 'm³/h', [22, 30, 30], 'toi'),
  hmax: h('Rendement', 'Hauteur maximale de la pompe', 'm', [9, 12, 14], 'estime', 'Écrite sur sa plaque (H max)'),
  tuyauMm: h('Rendement', 'Diamètre du tuyau', 'mm', [80, 80, 80], 'robot'),
  part: h('Rendement', 'Vase dans le mélange pompé', '%', [18, 30, 38], 'robot', 'Le chiffre le plus important à mesurer'),
  heures: h('Rendement', 'Travail par jour, si la nuit est possible', 'h', [16, 20, 21], 'toi'),
  heuresJour: h('Rendement', 'Travail par jour, sans la nuit', 'h', [9, 11, 12], 'estime'),
  dispo: h('Rendement', 'Temps sans panne', '%', [75, 88, 95], 'estime'),
  semaine: h('Rendement', 'Jours de travail par semaine', 'j', [6, 7, 7], 'estime'),
  parRobot: h('Rendement', 'Surface minimale par robot', 'm²', [500, 400, 300], 'estime'),
  coutH: h('Temps de travail', 'Coût d\'une heure, charges comprises', '€/h', [42, 38, 35], 'estime'),
  bureau: h('Temps de travail', 'Devis, préparation, facture', 'h', [8, 5, 4], 'estime'),
  sondage: h('Temps de travail', 'Visite et sondage du fond', 'h', [8, 6, 4], 'estime', 'Plus 1 h par 1 000 m²'),
  install: h('Temps de travail', 'Installation, heures cumulées à deux', 'h', [14, 10, 8], 'estime'),
  installPlus: h('Temps de travail', 'Installation par robot en plus', 'h', [4, 3, 2], 'estime'),
  repli: h('Temps de travail', 'Repli et nettoyage, heures cumulées à deux', 'h', [9, 7, 5], 'estime'),
  visiteTous: h('Temps de travail', 'Un passage de contrôle tous les', 'j', [1, 3, 5], 'toi', 'Suivi à distance le reste du temps'),
  visiteH: h('Temps de travail', 'Durée d\'un passage', 'h', [1.5, 1, 0.75], 'toi'),
  journee: h('Temps de travail', 'Ta journée sur les chantiers', 'h', [8, 9, 10], 'estime', 'Route comprise'),
  panneTous: h('Temps de travail', 'Une intervention par robot tous les', 'j', [1, 5, 10], 'estime', 'À confirmer pendant les essais'),
  panneH: h('Temps de travail', 'Durée d\'une intervention', 'h', [1, 0.75, 0.5], 'estime'),
  km: h('Déplacement et énergie', 'Fourgon et remorque', '€/km', [0.75, 0.6, 0.5], 'estime'),
  entre: h('Déplacement et énergie', 'Route entre deux chantiers d\'une tournée', 'km', [45, 30, 20], 'estime'),
  vitesse: h('Déplacement et énergie', 'Vitesse moyenne sur route', 'km/h', [50, 55, 60], 'estime'),
  kwh: h('Déplacement et énergie', 'Électricité du client', '€/kWh', [0.25, 0.2, 0.18], 'robot'),
  gazole: h('Déplacement et énergie', 'Carburant du groupe', '€/L', [1.5, 1.3, 1.2], 'estime'),
  conso: h('Déplacement et énergie', 'Consommation du groupe', 'L/kWh', [0.6, 0.45, 0.38], 'estime'),
  groupe: h('Déplacement et énergie', 'Location du groupe, 3 robots au plus', '€/j', [80, 60, 45], 'marche', '220 à 550 € la semaine'),
  usure: h('Robot', 'Usure de la pompe et des pièces', '€/h', [1.2, 0.7, 0.4], 'robot'),
  pieces: h('Robot', 'Pièces d\'un robot', '€', [3200, 2700, 2500], 'robot'),
  complement: h('Robot', 'Propulseurs, 60 m de tuyau, câble, divers', '€', [1700, 1250, 1000], 'estime', 'Comptés 0 € ou en 5 m dans l\'appli du robot'),
  atelier: h('Robot', 'Montage du deuxième robot', 'h', [100, 60, 45], 'estime', '15 % de moins à chaque doublement'),
  atelierSem: h('Robot', 'Heures d\'atelier par semaine', 'h', [15, 25, 35], 'estime'),
  livraison: h('Robot', 'Livraison des pièces', 'sem.', [5, 3, 2], 'estime'),
  vie: h('Robot', 'Durée de vie d\'un robot', 'h', [3000, 6000, 9000], 'estime'),
  fixe: h('Robot', 'Assurance, téléphone, GPS, révision', '€/an', [1400, 950, 700], 'estime', 'Par robot'),
  foison: h('Stockage', 'Gonflement de la vase en bassin', '×', [1.5, 1.3, 1.2], 'robot'),
  decant: h('Stockage', 'Eau gardée pour décanter', 'h', [10, 6, 4], 'estime', 'En heures de pompage'),
  pelle: h('Stockage', 'Pelle avec chauffeur', '€/h', [125, 110, 100], 'site', 'Moins cher avec ta propre pelle'),
  pelleM3: h('Stockage', 'Terre remuée par la pelle', 'm³/h', [86, 114, 143], 'site'),
  mobil: h('Stockage', 'Amenée de la pelle', '€', [900, 650, 400], 'site', 'Deux fois : creuser, puis refermer'),
  tube: h('Stockage', 'Géotube de 10 m, tour de 10 m', '€', [1450, 1254, 1150], 'site', 'Dernier devis connu : 2021, indexé'),
  tubePort: h('Stockage', 'Transport par lot de 6 tubes', '€', [350, 257, 225], 'site'),
  tubeM3: h('Stockage', 'Contenu réel d\'un tube', 'm³', [48, 55, 62], 'marche', 'Aplati. Un cercle parfait ferait 80 m³'),
  tubeSol: h('Stockage', 'Plateforme, bâche et drain', '€/tube', [180, 120, 80], 'estime'),
  tubeH: h('Stockage', 'Pose et suivi d\'un tube', 'h', [3, 2, 1.5], 'estime'),
  tubeEau: h('Stockage', 'Eau filtrée par tube et par jour', 'm³', [60, 150, 300], 'estime', 'À tester avec un petit sac'),
  floculant: h('Stockage', 'Floculant pour les tubes', '€/m³', [5, 3, 1.5], 'estime'),
  reste: h('Stockage', 'Vase restante une fois égouttée', '%', [70, 50, 30], 'estime', 'Le site compte 30 %'),
  epandage: h('Stockage', 'Reprise et épandage chez un agriculteur', '€/m³', [8, 5, 4], 'estime'),
  evac: h('Stockage', 'Évacuation en camion', '€/m³', [42, 32, 25], 'site'),
  prairieH: h('Stockage', 'Déplacement du tuyau en prairie', 'h/j', [1.5, 1, 0.5], 'estime'),
  analyse: h('Dossier', 'Analyse de la vase', '€', [900, 600, 450], 'estime'),
  dossier: h('Dossier', 'Dossier administratif', '€', [2800, 1800, 1000], 'estime', 'Si la police de l\'eau le demande'),
  generaux: h('Dossier', 'Frais généraux de l\'entreprise', '%', [12, 10, 8], 'estime'),
  imprevus: h('Dossier', 'Imprévus', '%', [15, 10, 5], 'estime'),
  revente: h('Vente', 'Marge sur le stockage et le dossier', '%', [10, 15, 20], 'estime'),
  forfait: h('Vente', 'Installation facturée', '€ HT', [400, 650, 900], 'site'),
  drague: h('Vente', 'Prix d\'une journée de drague', '€ HT', [2050, 2050, 2050], 'site'),
  dragueM3: h('Vente', 'Volume d\'une journée de drague', 'm³', [100, 200, 300], 'site'),
  saison: h('Année', 'Jours utilisables par robot', 'j/an', [160, 210, 250], 'estime', 'Hors gel, frai et vacances'),
  tempsRobot: h('Année', 'Heures disponibles pour les robots', 'h/an', [500, 800, 1100], 'estime', 'Chantiers et surveillance'),
} satisfies Record<string, Hyp>;
export type IdHyp = keyof typeof HYP;
export type Valeurs = Record<IdHyp, number>;
export type Hyps = Record<IdHyp, Hyp>;
const RANG: Record<Scen, 0 | 1 | 2> = { prudent: 0, central: 1, ambitieux: 2 };
export const REGLAGE = new Set<IdHyp>(['tuyauMm', 'drague']); // facts, not uncertainties

// The robot's settings and what the patron typed take over; the cautious and hopeful values keep their distance.
export function hypotheses(c: CalculRobot, perso: Partial<Record<IdHyp, number>> = {}, prive: { pieces?: number; coutHeure?: number; part?: number; heures?: number } = {}): Hyps {
  const out = structuredClone(HYP) as Hyps;
  const caler = (k: IdHyp, v: number | undefined, s: Source) => { if (v === undefined || !(v > 0)) return; const o = out[k], m = o.v[1]; o.v = [o.v[0] * v / m, v, o.v[2] * v / m]; o.s = s; };
  caler('debit', c.lmin * 0.06, 'robot'); caler('part', (prive.part ?? c.part) * 100, prive.part ? 'toi' : 'robot'); caler('heures', prive.heures ?? c.heuresJour, 'toi');
  caler('kwh', c.kwh.secteur, 'robot'); caler('usure', c.usureH, 'robot'); caler('pieces', prive.pieces, 'robot'); caler('coutH', prive.coutHeure, 'toi');
  // Saved before the two rhythms were counted in days between visits: a number per day
  const vieux = perso as Record<string, number | undefined>; if (vieux.visites) caler('visiteTous', 1 / vieux.visites, 'toi'); if (vieux.pannes) caler('panneTous', 1 / vieux.pannes, 'toi');
  for (const [k, v] of Object.entries(perso)) if (k in out) caler(k as IdHyp, v, 'toi');
  const borne = (k: IdHyp, max: number) => { out[k].v = out[k].v.map(x => Math.min(max, x)) as Hyp['v']; };
  borne('part', 45); borne('heures', 24); borne('heuresJour', 24); borne('dispo', 100); borne('semaine', 7); borne('reste', 100);
  return out;
}
export const valeurs = (H: Hyps, s: Scen): Valeurs => Object.fromEntries(Object.entries(H).map(([k, x]) => [k, x.v[RANG[s]]])) as Valeurs;

export type Mode = 'bassin' | 'tubes' | 'prairie';
export type Suite = 'place' | 'epandage' | 'evacuation';
export const STOCKAGES: Record<string, { mode: Mode; suite: Suite; t: string }> = {
  prairie: { mode: 'prairie', suite: 'place', t: 'Prairie voisine' }, bassin: { mode: 'bassin', suite: 'place', t: 'Bassin refermé sur place' },
  bassin_epandage: { mode: 'bassin', suite: 'epandage', t: 'Bassin puis épandage' }, tubes: { mode: 'tubes', suite: 'place', t: 'Géotubes laissés sur place' }, tubes_epandage: { mode: 'tubes', suite: 'epandage', t: 'Géotubes puis épandage' }, tubes_evac: { mode: 'tubes', suite: 'evacuation', t: 'Géotubes puis camion' },
};
export interface Type {
  id: string; nom: string; quoi: string; surface: number; epaisseur: number; eau: number; tuyau: number; montee: number; km: number;
  prises: number; nuit: boolean; dossier: boolean; analyse: boolean; stock: string; possibles: string[]; terrain: number; prix: number; // prix: € HT per m³ in place
}
// Eight jobs the robot could meet. Prices start from the site's ranges: the middle for private customers (VAT taken off), the
// bottom for companies and public tenders, where a dredge competes.
export const TYPES: Type[] = [
  { id: 'mare', nom: 'Mare de jardin', quoi: 'Particulier, accès par un portillon', surface: 250, epaisseur: 0.4, eau: 0.8, tuyau: 40, montee: 1, km: 25, prises: 1, nuit: true, dossier: false, analyse: false, stock: 'tubes', possibles: ['tubes', 'prairie'], terrain: 800, prix: 7.9 },
  { id: 'peche', nom: 'Étang de pêche privé', quoi: 'Particulier, terrain autour', surface: 1500, epaisseur: 0.4, eau: 1.2, tuyau: 60, montee: 1.5, km: 30, prises: 1, nuit: true, dossier: false, analyse: true, stock: 'bassin', possibles: ['bassin', 'bassin_epandage', 'prairie', 'tubes'], terrain: 4000, prix: 7.9 },
  { id: 'camping', nom: 'Étang de camping', quoi: 'Professionnel, silence exigé, saison courte', surface: 1200, epaisseur: 0.35, eau: 1.2, tuyau: 60, montee: 1.5, km: 35, prises: 2, nuit: true, dossier: false, analyse: true, stock: 'tubes', possibles: ['tubes', 'tubes_epandage', 'tubes_evac', 'bassin'], terrain: 800, prix: 15 },
  { id: 'commune', nom: 'Plan d\'eau communal', quoi: 'Commune, promeneurs autour', surface: 3000, epaisseur: 0.45, eau: 1.3, tuyau: 90, montee: 1.5, km: 40, prises: 1, nuit: true, dossier: true, analyse: true, stock: 'bassin_epandage', possibles: ['bassin', 'bassin_epandage', 'tubes', 'tubes_epandage', 'tubes_evac'], terrain: 2500, prix: 17 },
  { id: 'douves', nom: 'Douves ou bassin de ville', quoi: 'Aucun accès pour une pelle', surface: 800, epaisseur: 0.6, eau: 1, tuyau: 80, montee: 3, km: 45, prises: 2, nuit: false, dossier: true, analyse: true, stock: 'tubes_evac', possibles: ['tubes', 'tubes_evac'], terrain: 500, prix: 25 },
  { id: 'lagune', nom: 'Lagune d\'épuration', quoi: 'Commune ou syndicat, boue liquide', surface: 2000, epaisseur: 0.3, eau: 1, tuyau: 80, montee: 2, km: 45, prises: 2, nuit: true, dossier: true, analyse: true, stock: 'tubes_epandage', possibles: ['tubes', 'tubes_epandage', 'tubes_evac', 'bassin_epandage'], terrain: 1500, prix: 17 },
  { id: 'reserve', nom: 'Réserve d\'eau ou bassin d\'usine', quoi: 'Professionnel, sans arrêter l\'activité', surface: 1500, epaisseur: 0.5, eau: 2, tuyau: 80, montee: 3, km: 50, prises: 3, nuit: true, dossier: false, analyse: true, stock: 'tubes_evac', possibles: ['tubes', 'tubes_evac', 'bassin'], terrain: 1000, prix: 15 },
  { id: 'grand', nom: 'Grand étang', quoi: '1 hectare, loin de toute prise', surface: 10000, epaisseur: 0.5, eau: 1.3, tuyau: 140, montee: 1.5, km: 40, prises: 0, nuit: true, dossier: true, analyse: true, stock: 'bassin_epandage', possibles: ['bassin', 'bassin_epandage', 'prairie'], terrain: 8000, prix: 17 },
];
export const MIX: Record<string, number> = { mare: 2, peche: 2, camping: 3, commune: 2, douves: 1, lagune: 1, reserve: 1, grand: 0 };

// What the pump really delivers at the end of the hose: its curve meets the lift and the friction (mud mix: 20 % more than water)
export function debitTuyau(debit: number, hmax: number, longueur: number, mm: number, montee: number): number {
  let lo = 0, hi = debit;
  const manque = (q: number) => montee + 1.2 * longueur * 10.67 * (q / 3600) ** 1.852 / (140 ** 1.852 * (mm / 1000) ** 4.87) - hmax * (1 - (q / debit) ** 2);
  if (manque(0) >= 0) return 0;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (manque(m) > 0) hi = m; else lo = m; }
  return lo;
}

export interface Ligne { g: 'Pompage' | 'Personnel' | 'Déplacement' | 'Stockage' | 'Dossier' | 'Entreprise'; t: string; d: string; v: number; cle?: 'robot' }
export interface Simul {
  n: number; nMax: number; volume: number; q: number; m3h: number; m3j: number; charge: number; heuresJour: number; joursPompe: number; joursSite: number; limite: 'robots' | 'filtration' | 'surface'; melange: number;
  heures: { t: string; v: number }[]; heuresTotal: number; lignes: Ligne[]; cout: number; ventes: { t: string; v: number }[]; vente: number; marge: number; coutM3: number; prixMini: number; parHeure: number;
  stock: { surface: number; faits: [string, string][]; attente: string; ok: boolean; tubes?: number; bassinM3?: number }; phases: { t: string; de: number; a: number; c: 'dossier' | 'chantier' | 'pompe' | 'attente' }[]; drague: { jours: number; prix: number; robot: number };
}
const f = (n: number, k = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: k });

export function simulerChantier(x: Type, demandes: number, V: Valeurs, c: CalculRobot, o: { charge?: Charge; mesure?: number | null } = {}): Simul {
  const volume = x.surface * x.epaisseur, nMax = Math.max(1, Math.floor(x.surface / V.parRobot)), n = Math.min(demandes, nMax), S = STOCKAGES[x.stock], charge = o.charge ?? c.charge;
  // Output
  const q = debitTuyau(V.debit, V.hmax, x.tuyau, V.tuyauMm, x.montee), d = debitRobot({ ...c, lmin: Math.max(0.01, q / 0.06) }, charge, V.part / 100, x.epaisseur, x.eau);
  const m3h = o.mesure ?? d.m3h, heuresJour = x.nuit ? V.heures : V.heuresJour, dispo = V.dispo / 100, m3j = m3h * heuresJour * dispo, melangeJ = q * heuresJour * dispo * d.net * n, brut = volume / Math.max(1e-6, m3j * n), melange = melangeJ * brut;
  // Storage
  const restant = volume * V.reste / 100, lignes: Ligne[] = [], faits: [string, string][] = []; let joursPompe = brut, limite: Simul['limite'] = n < demandes ? 'surface' : 'robots', hStock: number, surface: number, attente: string, tubes: number | undefined, bassinM3: number | undefined, sejour = 0;
  if (S.mode === 'tubes') {
    // Filled again as they drain: what counts is the drained mud, and how fast the water goes through
    tubes = Math.max(1, Math.ceil(restant / V.tubeM3)); const parFiltre = melange / (tubes * V.tubeEau);
    if (parFiltre > joursPompe) { joursPompe = parFiltre; limite = 'filtration'; }
    surface = tubes * 60; hStock = tubes * V.tubeH; sejour = S.suite === 'place' ? 0 : 60;
    lignes.push({ g: 'Stockage', t: 'Géotubes', d: `${tubes} tubes de ${f(V.tube)} €`, v: tubes * V.tube }, { g: 'Stockage', t: 'Transport des tubes', d: `${Math.ceil(tubes / 6)} lot`, v: Math.ceil(tubes / 6) * V.tubePort }, { g: 'Stockage', t: 'Plateforme, bâche, drain', d: `${tubes} tubes`, v: tubes * V.tubeSol }, { g: 'Stockage', t: 'Floculant', d: `${f(volume)} m³ de vase`, v: volume * V.floculant });
    faits.push(['Géotubes de 10 m', `${tubes}`], ['Vase une fois égouttée', `${f(restant)} m³`], ['Eau à filtrer', `${f(melangeJ * brut / joursPompe)} m³ par jour`]); attente = S.suite === 'place' ? 'Les tubes restent, recouverts de terre' : 'Environ 2 mois d\'égouttage avant l\'enlèvement';
  } else if (S.mode === 'bassin') {
    bassinM3 = (volume * V.foison + q * n * V.decant) * 1.1; surface = bassinM3 / 1.3; const hp = bassinM3 / V.pelleM3; hStock = 2;
    sejour = S.suite === 'place' ? 180 : 150;
    lignes.push({ g: 'Stockage', t: 'Creuser le bassin', d: `${f(bassinM3)} m³, ${f(hp, 1)} h de pelle`, v: hp * V.pelle }, { g: 'Stockage', t: S.suite === 'place' ? 'Refermer et niveler' : 'Refermer le bassin', d: `${f(hp, 1)} h de pelle`, v: hp * V.pelle }, { g: 'Stockage', t: 'Amenée de la pelle', d: '2 fois', v: 2 * V.mobil });
    faits.push(['Bassin à creuser', `${f(bassinM3)} m³`], ['Dont vase déposée', `${f(volume * V.foison)} m³`], ['Eau qui revient à l\'étang', `${f(Math.max(0, melange - volume) / joursPompe)} m³ par jour`]); attente = 'Environ 6 mois de séchage avant de refermer';
  } else {
    surface = Math.max(volume * 1.2 / 0.05, melangeJ / 0.08); hStock = V.prairieH * joursPompe;
    faits.push(['Épaisseur sur l\'herbe', '5 cm au plus'], ['Eau envoyée', `${f(melangeJ)} m³ par jour`]); attente = 'L\'herbe repousse au travers en quelques mois';
  }
  if (S.suite === 'epandage') lignes.push({ g: 'Stockage', t: 'Reprise et épandage', d: `${f(restant)} m³ égouttés`, v: restant * V.epandage });
  if (S.suite === 'evacuation') lignes.push({ g: 'Stockage', t: 'Évacuation en camion', d: `${f(restant)} m³ égouttés`, v: restant * V.evac });
  faits.push(['Terrain nécessaire', `${f(Math.ceil(surface / 10) * 10)} m²`]);
  const joursSite = Math.max(1, joursPompe * 7 / V.semaine), hRobot = joursPompe * heuresJour * dispo * n;
  // Working time
  const pannes = n * joursPompe / V.panneTous, equipe = V.install + V.installPlus * (n - 1), repli = V.repli + V.installPlus * (n - 1) / 2;
  const deplacements = 1 + 2 * Math.ceil(equipe / 16) + 2 * Math.ceil(repli / 16), passages = joursSite / V.visiteTous + pannes * 0.5, trajetH = 2 * x.km / V.vitesse; // half of the breakdowns are dealt with during a visit
  const heures = [{ t: 'Bureau', v: V.bureau }, { t: 'Visite et sondage', v: V.sondage + x.surface / 1000 }, { t: 'Installation', v: equipe }, { t: 'Contrôle', v: V.visiteH * joursSite / V.visiteTous }, { t: 'Interventions', v: pannes * V.panneH }, { t: 'Stockage', v: hStock }, { t: 'Repli', v: repli }, { t: 'Route', v: (deplacements + passages) * trajetH }], heuresTotal = heures.reduce((a, y) => a + y.v, 0);
  const allers = 1 + Math.ceil(equipe / 16) + Math.ceil(repli / 16) + passages, km = allers * 2 * x.km; // two people travel in one van
  lignes.unshift({ g: 'Personnel', t: 'Heures de travail', d: `${f(heuresTotal)} h à ${f(V.coutH)} €`, v: heuresTotal * V.coutH }, { g: 'Déplacement', t: 'Fourgon', d: `${f(allers)} allers-retours, ${f(km)} km`, v: km * V.km });
  // Energy: mains sockets first, a generator for the robots left over
  const kW = c.kw.pompe + c.kw.jets + c.kw.divers + c.kw.malaxeur * d.charge, surPrise = Math.min(n, x.prises), surGroupe = n - surPrise, kwh = hRobot * kW;
  if (surPrise) lignes.push({ g: 'Pompage', t: 'Électricité', d: `${f(kwh * surPrise / n)} kWh`, v: kwh * surPrise / n * V.kwh });
  if (surGroupe) { const g = Math.ceil(surGroupe / 3), L = kwh * surGroupe / n * V.conso; lignes.push({ g: 'Pompage', t: 'Groupe électrogène', d: `${g} en location, ${f(Math.ceil(joursSite))} jours`, v: g * Math.ceil(joursSite) * V.groupe }, { g: 'Pompage', t: 'Carburant', d: `${f(L)} litres`, v: L * V.gazole }); }
  lignes.push({ g: 'Pompage', t: 'Usure de la pompe et des pièces', d: `${f(hRobot)} h de marche`, v: hRobot * V.usure }, { g: 'Pompage', t: 'Part du prix du robot', d: `${f(V.pieces + V.complement + V.atelier * V.coutH)} € sur ${f(V.vie)} h`, v: hRobot * (V.pieces + V.complement + V.atelier * V.coutH) / V.vie, cle: 'robot' }, { g: 'Pompage', t: 'Assurance, téléphone, GPS', d: `${f((joursSite + 2) * n)} jours de robot`, v: (joursSite + 2) * n * V.fixe / V.saison, cle: 'robot' });
  if (x.analyse) lignes.push({ g: 'Dossier', t: 'Analyse de la vase', d: 'laboratoire', v: V.analyse });
  if (x.dossier) lignes.push({ g: 'Dossier', t: 'Dossier administratif', d: 'police de l\'eau', v: V.dossier });
  const direct = lignes.reduce((a, l) => a + l.v, 0);
  lignes.push({ g: 'Entreprise', t: 'Imprévus', d: `${f(V.imprevus)} %`, v: direct * V.imprevus / 100 }, { g: 'Entreprise', t: 'Frais généraux', d: `${f(V.generaux)} %`, v: direct * V.generaux / 100 });
  const cout = lignes.reduce((a, l) => a + l.v, 0), refacture = lignes.filter(l => l.g === 'Stockage' || l.g === 'Dossier').reduce((a, l) => a + l.v, 0) * (1 + V.revente / 100);
  const ventes = [{ t: `Curage, ${f(volume)} m³ à ${f(x.prix, 1)} €`, v: volume * x.prix }, { t: 'Installation et repli', v: V.forfait }, ...(refacture ? [{ t: 'Stockage et dossier', v: refacture }] : [])], vente = ventes.reduce((a, y) => a + y.v, 0), marge = vente - cout;
  // Calendar, in days from the go-ahead
  const adm = x.dossier ? 90 : x.analyse ? 21 : 7, inst = Math.ceil(equipe / 16) + (S.mode === 'bassin' ? Math.ceil(bassinM3! / V.pelleM3 / 7) : S.mode === 'tubes' ? 1 : 0), fin = adm + inst + Math.ceil(joursSite), phases: Simul['phases'] = [{ t: x.dossier ? 'Dossier et analyse' : x.analyse ? 'Analyse' : 'Préparation', de: 0, a: adm, c: 'dossier' }, { t: 'Installation', de: adm, a: adm + inst, c: 'chantier' }, { t: 'Pompage', de: adm + inst, a: fin, c: 'pompe' }, { t: 'Repli', de: fin, a: fin + 1, c: 'chantier' }];
  if (sejour) phases.push({ t: S.mode === 'tubes' ? 'Égouttage' : 'Séchage', de: fin + 1, a: fin + 1 + sejour, c: 'attente' });
  const jDrague = Math.max(1, Math.ceil(volume / V.dragueM3)), horsStock = lignes.filter(l => l.g !== 'Stockage' && l.g !== 'Dossier' && l.g !== 'Entreprise').reduce((a, l) => a + l.v, 0) * (1 + (V.imprevus + V.generaux) / 100);
  return { n, nMax, volume, q, m3h, m3j, charge: d.charge, heuresJour, joursPompe, joursSite, limite, melange, heures, heuresTotal, lignes, cout, ventes, vente, marge, coutM3: cout / volume, prixMini: Math.max(0, x.prix - marge / volume), parHeure: marge / heuresTotal, stock: { surface, faits, attente, ok: surface <= x.terrain, tubes, bassinM3 }, phases, drague: { jours: jDrague, prix: jDrague * V.drague, robot: horsStock } };
}

type Calc = { c: CalculRobot; charge?: Charge; mesure?: number | null };
const lancer = (x: Type, n: number, V: Valeurs, k: Calc) => simulerChantier(x, n, V, k.c, k);
// The number of robots that leaves the most money on this job
export function meilleurN(x: Type, max: number, V: Valeurs, k: Calc): Simul { let b = lancer(x, 1, V, k); for (let n = 2; n <= Math.min(max, b.nMax); n++) { const s = lancer(x, n, V, k); if (s.marge > b.marge) b = s; } return b; }
// Smallest volume that pays, same depth and same site
export function volumeMini(x: Type, V: Valeurs, k: Calc): number | null {
  for (let v = 20; v <= 8000; v *= 1.08) if (lancer({ ...x, surface: v / x.epaisseur }, 1, V, k).marge >= 0) return Math.round(v / 10) * 10 || 10;
  return null;
}
// The output below which this job loses money, whatever the calculation says: the figure to beat in the first real test
export function debitMini(x: Type, n: number, V: Valeurs, k: Calc): number | null {
  const perd = (m: number) => lancer(x, n, V, { ...k, mesure: m }).marge < 0;
  if (perd(12)) return null;
  let lo = 0.05, hi = 12; if (!perd(lo)) return lo;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (perd(m)) lo = m; else hi = m; }
  return hi;
}
export function sensibilite(x: Type, n: number, H: Hyps, k: Calc): { id: IdHyp; t: string; bas: number; haut: number; de: number; a: number; u: string }[] {
  const V = valeurs(H, 'central');
  return (Object.keys(H) as IdHyp[]).filter(i => !REGLAGE.has(i) && H[i].v[0] !== H[i].v[2]).map(i => ({ id: i, t: H[i].t, u: H[i].u, de: H[i].v[0], a: H[i].v[2], bas: lancer(x, n, { ...V, [i]: H[i].v[0] }, k).marge, haut: lancer(x, n, { ...V, [i]: H[i].v[2] }, k).marge }))
    .filter(y => Math.abs(y.haut - y.bas) >= 1).sort((a, b) => Math.abs(b.haut - b.bas) - Math.abs(a.haut - a.bas));
}

// ── Several robots ──
export const heuresMontage = (V: Valeurs, rang: number) => V.atelier * 0.85 ** Math.log2(Math.max(1, rang)); // rang 1 = the next robot built
export function construire(V: Valeurs, aFaire: number): { pieces: number; heures: number; total: number; semaines: number } {
  let heures = 0; for (let i = 1; i <= aFaire; i++) heures += heuresMontage(V, i);
  const pieces = aFaire * (V.pieces + V.complement);
  return { pieces, heures, total: pieces + heures * V.coutH, semaines: aFaire ? Math.ceil(V.livraison + heures / V.atelierSem) : 0 };
}
export interface Annee { n: number; faits: Record<string, number>; chantiers: number; demandes: number; ca: number; volume: number; joursRobot: number; occupation: number; heures: number; resultat: number; achat: ReturnType<typeof construire>; retour: number | null; limite: 'chantiers' | 'robots' | 'heures' }
// One year: the jobs that pay best for the scarcest means go first; losing jobs are declined
export function anneeFlotte(types: Type[], mix: Record<string, number>, n: number, V: Valeurs, k: Calc): Annee {
  const cap = n * V.saison, choix = types.filter(t => mix[t.id] > 0).map(t => { const s = meilleurN(t, n, V, k), jr = (s.joursSite + 2) * s.n, m = s.marge + s.lignes.filter(l => l.cle === 'robot').reduce((a, l) => a + l.v, 0); return { t, s, jr, m, score: m / Math.max(jr / cap, s.heuresTotal / V.tempsRobot) }; }).sort((a, b) => b.score - a.score);
  const faits: Record<string, number> = {}; let jr = 0, h = 0, m = 0, ca = 0, volume = 0, bloque: Annee['limite'] = 'chantiers';
  for (const y of choix) { if (y.m <= 0) continue; for (let i = 0; i < mix[y.t.id]; i++) { if (jr + y.jr > cap) { bloque = 'robots'; break; } if (h + y.s.heuresTotal > V.tempsRobot) { bloque = 'heures'; break; } jr += y.jr; h += y.s.heuresTotal; m += y.m; ca += y.s.vente; volume += y.s.volume; faits[y.t.id] = (faits[y.t.id] ?? 0) + 1; } }
  const achat = construire(V, n - 1), resultat = m - n * V.fixe; // the first robot is already there
  return { n, faits, chantiers: Object.values(faits).reduce((a, b) => a + b, 0), demandes: types.reduce((a, t) => a + (mix[t.id] ?? 0), 0), ca, volume, joursRobot: jr, occupation: jr / cap, heures: h, resultat, achat, retour: null, limite: bloque };
}
export function flottes(types: Type[], mix: Record<string, number>, V: Valeurs, k: Calc, tailles = [1, 2, 3, 4, 6, 8]): Annee[] {
  const l = tailles.map(n => anneeFlotte(types, mix, n, V, k));
  return l.map((a, i) => { const gain = a.resultat - l[0].resultat; return { ...a, retour: i && gain > 0 ? a.achat.total / gain : null }; }); // years needed to pay for the extra robots
}
// ── Several sites at once, one robot on each, one person for all of them ──
// Day by day from a Monday: one round covers every site where a robot is pumping, and only the time left goes to installing or
// packing up, one site after the other. A robot waits when nobody is free for it.
export type EtatJour = 'attente' | 'installation' | 'pompage' | 'repli' | 'fini';
export interface Vague { n: number; jours: number; lignes: { t: Type; s: Simul; jours: EtatJour[] }[]; heures: number; heuresAvant: number; parSemaine: number; calme: number; km: number; vente: number; cout: number; tonTemps: number; marge: number; volume: number }
export function simulerVague(types: Type[], V: Valeurs, k: Calc): Vague {
  const L = types.map(t => { const s = lancer(t, 1, V, k); return { t, s, jours: [] as EtatJour[], pose: V.install + s.heures.find(y => y.t === 'Stockage')!.v, pompe: s.joursSite, repli: V.repli }; });
  const taux = 1 + (V.imprevus + V.generaux) / 100, n = L.length;
  let heures = 0, km = 0, tournee = -99, pannes = 0, d = 0;
  for (; d < 1500 && L.some(l => l.repli > 0); d++) {
    const ouvre = d % 7 < 5, P = L.filter(l => l.pose <= 0 && l.pompe > 0); let libre = ouvre ? V.journee : 0, jour = 0;
    const aller = (kms: number, h: number) => { const t = kms / V.vitesse + h; km += kms; jour += t; libre -= t; };
    if (P.length && d - tournee >= Math.max(1, V.visiteTous) - 0.01) { tournee = d; aller(2 * Math.max(...P.map(l => l.t.km)) + (P.length - 1) * V.entre, P.length * V.visiteH); }
    pannes += P.length / V.panneTous;
    while (pannes >= 1) { pannes--; aller(2 * P[d % P.length].t.km, V.panneH); }
    for (const l of L) {
      if (l.repli <= 0) { l.jours.push('fini'); continue; }
      if (l.pose <= 0 && l.pompe > 0) { l.pompe -= 1; l.jours.push('pompage'); continue; }
      const cle = l.pose > 0 ? 'pose' : 'repli', route = 2 * l.t.km / V.vitesse;
      // A robot that has finished is packed up before a new one is set up
      if (libre - route < 1.5 || (cle === 'pose' && L.some(y => y !== l && y.pose <= 0 && y.pompe <= 0 && y.repli > 0))) { l.jours.push('attente'); continue; }
      const h = Math.min(l[cle], libre - route); aller(2 * l.t.km, h); l[cle] = l[cle] - h < 0.01 ? 0 : l[cle] - h; l.jours.push(cle === 'pose' ? 'installation' : 'repli');
    }
    heures += jour;
  }
  // An ordinary week once every robot is pumping
  const kmMax = Math.max(...types.map(t => t.km)), kmMoyen = types.reduce((a, t) => a + t.km, 0) / n, calme = 7 / Math.max(1, V.visiteTous) * (n * V.visiteH + (2 * kmMax + (n - 1) * V.entre) / V.vitesse) + 7 * n / V.panneTous * (V.panneH + 2 * kmMoyen / V.vitesse);
  const avant = L.reduce((a, l) => a + V.bureau + V.sondage + l.t.surface / 1000 + 2 * l.t.km / V.vitesse, 0); km += L.reduce((a, l) => a + 2 * l.t.km, 0);
  // Everything but working time, van and the robots' own price, which are counted for the whole round and the whole year
  const autres = L.reduce((a, l) => a + l.s.lignes.filter(y => y.g !== 'Personnel' && y.g !== 'Déplacement' && y.g !== 'Entreprise' && y.cle !== 'robot').reduce((x, y) => x + y.v, 0), 0), total = heures + avant, tonTemps = total * V.coutH, cout = (autres + tonTemps + km * V.km) * taux, vente = L.reduce((a, l) => a + l.s.vente, 0);
  return { n, jours: d, lignes: L.map(({ t, s, jours }) => ({ t, s, jours })), heures: total, heuresAvant: avant, parSemaine: heures / Math.max(1, d / 7), calme, km, vente, cout, tonTemps, marge: vente - cout, volume: L.reduce((a, l) => a + l.s.volume, 0) };
}
export interface Simultane { n: number; v: Vague; vagues: number; maxi: number; resultat: number; achat: number; premiere: number; heures: number; tonTemps: number; chantiers: number; seulJours: number } // seulJours: the same year of jobs, one after the other, with one robot
// The same group of jobs repeated in the year; the extra robots are paid for in the first one
export function simultane(types: Type[], vagues: number, V: Valeurs, k: Calc): Simultane {
  const v = simulerVague(types, V, k), n = v.n, maxi = Math.max(1, Math.floor(V.saison / (v.jours + 3))), fois = Math.min(vagues, maxi), achat = construire(V, n - 1).total, resultat = v.marge * fois - n * V.fixe;
  return { n, v, vagues: fois, maxi, resultat, achat, premiere: resultat - achat, heures: v.heures * fois, tonTemps: v.tonTemps * fois, chantiers: n * fois, seulJours: fois * types.reduce((a, t) => a + simulerVague([t], V, k).jours + 3, 0) };
}
// ── What one working day brings when the order book is full ──
// The robots go from job to job for two years with a single person: rounds first, then packing up, setting up, and in the time
// left the quotes and visits for the next jobs. Averages over working days, so moves and waiting are already in.
export interface Rythme { n: number; jour: { vente: number; cout: number; reste: number; tonTemps: number; volume: number }; heuresSemaine: number; chantiersAn: number; pompe: number; sature: boolean }
export const JOURS_OUVRES = { mois: 21, an: 254 }; // 2027: 261 weekdays less 7 public holidays
export function rythme(types: Type[], n: number, V: Valeurs, k: Calc): Rythme {
  const sims = types.map(t => lancer(t, 1, V, k)), prepa = types.map(t => V.bureau + V.sondage + t.surface / 1000 + 2 * t.km / V.vitesse), stock = sims.map(s => s.heures.find(y => y.t === 'Stockage')!.v), taux = 1 + (V.imprevus + V.generaux) / 100, D = 728;
  type Poste = { i: number; pose: number; pompe: number; repli: number };
  const R: (Poste | null)[] = Array.from({ length: n }, () => null), prets: number[] = []; let suivant = 0, resteP = prepa[0], tournee = -99, pannes = 0, heures = 0, km = 0, pompage = 0, finis = 0, vente = 0, autres = 0, volume = 0, attente = 0;
  for (let d = 0; d < D; d++) {
    let libre = d % 7 < 5 ? V.journee : 0;
    const aller = (kms: number, h: number) => { const t = kms / V.vitesse + h; km += kms; heures += t; libre -= t; }, P = R.filter(r => r && r.pose <= 0 && r.pompe > 0) as Poste[];
    if (P.length && d - tournee >= Math.max(1, V.visiteTous) - 0.01) { tournee = d; aller(2 * Math.max(...P.map(r => types[r.i].km)) + (P.length - 1) * V.entre, P.length * V.visiteH); }
    pannes += P.length / V.panneTous;
    while (pannes >= 1 && P.length) { pannes--; aller(2 * types[P[d % P.length].i].km, V.panneH); }
    for (const r of P) { const a = Math.min(1, r.pompe), part = a / sims[r.i].joursSite, s = sims[r.i]; r.pompe -= 1; pompage++; vente += s.vente * part; volume += s.volume * part; autres += s.lignes.filter(y => y.g !== 'Personnel' && y.g !== 'Déplacement' && y.g !== 'Entreprise').reduce((x, y) => x + y.v, 0) * part; }
    R.forEach((r, j) => { if (!r && prets.length) { const i = prets.shift()!; R[j] = { i, pose: V.install + stock[i], pompe: sims[i].joursSite, repli: V.repli }; } });
    for (const cle of ['repli', 'pose'] as const) R.forEach((r, j) => {
      if (!r || P.includes(r) || (cle === 'repli' ? r.pose > 0 || r.pompe > 0 : r.pose <= 0)) return;
      const route = 2 * types[r.i].km / V.vitesse; if (libre - route < 1.5) { if (d % 7 < 5) attente++; return; }
      const h = Math.min(r[cle], libre - route); aller(2 * types[r.i].km, h); r[cle] = r[cle] - h < 0.01 ? 0 : r[cle] - h;
      if (cle === 'repli' && r.repli <= 0) { R[j] = null; finis++; }
    });
    // Next jobs are prepared ahead, a few at most
    while (libre > 0.5 && prets.length < n + 1) { const h = Math.min(libre, resteP); heures += h; libre -= h; resteP -= h; if (resteP < 0.01) { km += 2 * types[suivant].km; prets.push(suivant); suivant = (suivant + 1) % types.length; resteP = prepa[suivant]; } }
  }
  const jours = D / 7 * 5, tonTemps = heures * V.coutH, cout = (autres + tonTemps + km * V.km) * taux;
  return { n, jour: { vente: vente / jours, cout: cout / jours, reste: (vente - cout) / jours, tonTemps: tonTemps / jours, volume: volume / jours }, heuresSemaine: heures / (D / 7), chantiersAn: finis / (D / 7) * JOURS_OUVRES.an / 5, pompe: pompage / (D * n), sature: heures / (D / 7) > V.journee * 5 * 0.95 || attente / (jours * n) > 0.25 };
}
// Best fleet size: extra robots must pay for themselves within three years
export const meilleureFlotte = (l: Annee[]): Annee => l.reduce((a, y) => (y.resultat - y.achat.total / 3 > a.resultat - a.achat.total / 3 ? y : a), l[0]);
export interface ReglagesPrevision { debit?: number; ensemble?: string[]; vagues?: number; jours?: number; hyp?: Partial<Record<IdHyp, number>>; types?: Record<string, Partial<Type>>; mix?: Record<string, number>; scen?: Scen }
