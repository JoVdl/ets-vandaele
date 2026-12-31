// Site visit (typed notes or a request from the website simulator) → itemised quote, with the same price table
// and the same formulas as the simulator of curagevandaele.fr. The table is read from the site, never written here.
import type { ChantierType } from '../types';
import type { Chiffrage, LignePoste, Mesure, Poste } from './chiffrage';
import { cleClient } from './clients';
import { quantitesDans } from './assistant';

export interface Fourchette { min: number; max: number }
type Profil = 'particulier' | 'professionnel' | 'collectivite' | 'association';
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form document edited in the admin of the site */
export type Tarifs = Record<string, any>;

export const TRAVAUX = {
  hydrocurage: 'Curage par aspiration', curage: 'Curage mécanique', faucardage: 'Faucardage', berges: 'Défense de berges', 'broyage-forestier': 'Broyage forestier', 'broyage-roseaux': 'Broyage de roseaux',
} as const;
export type Travail = keyof typeof TRAVAUX;
export const BERGES = { enrochement: 'Enrochement', palplanche: 'Palplanches bois', gabion: 'Gabions', vegetal: 'Génie végétal', retalutage: 'Reprofilage à la pelle', conseil: 'À définir' } as const;
export const VASE = { terrain: 'Bassin sur terrain', proche: 'Épandue à côté', evacuation: 'Évacuée', sac: 'Sacs filtrants', aucun: 'À définir' } as const;
export const COUPE = { place: 'Laissée sur place', tas: 'Ramassée, en tas', export: 'Ramassée et évacuée' } as const;
export const ACCES = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' } as const;
export const PROFILS: Record<Profil, string> = { particulier: 'Particulier', professionnel: 'Professionnel', collectivite: 'Collectivité', association: 'Association' };

export interface Visite {
  nom?: string; client?: string; email?: string; tel?: string; adresse?: string; lat?: number; lng?: number; note?: string;
  profil: Profil; travaux: Travail[];
  surfaceM2?: number; epaisseurCm?: number; lineaireM?: number; surfaceFaucM2?: number;
  acces: keyof typeof ACCES; vase: keyof typeof VASE; coupe: keyof typeof COUPE; berge: keyof typeof BERGES; densite: 'legere' | 'moyenne' | 'dense';
  nbEtangs?: number; distanceM?: number; mesures?: Mesure[];
}
export const VISITE_VIDE: Visite = { profil: 'particulier', travaux: [], acces: 'moyen', vase: 'terrain', coupe: 'place', berge: 'enrochement', densite: 'moyenne' };

// Notes being written, kept on the device. A note or a mail can be sent here; what was already typed stays.
export const BROUILLON = 'visite_brouillon', SAISIE = 'visite_saisie';
export function versVisite(texte: string): void {
  try {
    const deja = localStorage.getItem(BROUILLON)?.trim();
    if (!deja) localStorage.removeItem(SAISIE); // another job: its measures must not come back
    if (!deja?.includes(texte)) localStorage.setItem(BROUILLON, deja ? `${texte}\n\n${deja}` : texte);
  } catch { /* storage unavailable */ }
  location.hash = 'devis/visite';
}

// ── Reading free notes ──
export function lireVisite(texte: string): Partial<Visite> {
  const t = cleClient(texte), q = quantitesDans(texte), a = (r: RegExp) => r.test(t);
  const travaux: Travail[] = [];
  const meca = a(/\b(pelle|mecanique|fosse|assec|a sec)\b/), curage = a(/\b(curage|curer|vase|envase|envasement)\b/);
  if (a(/\b(aspiration|drague|pompage|hydrocurage)\b/) || (curage && !meca)) travaux.push('hydrocurage');
  if (curage && meca) travaux.push('curage');
  if (a(/\b(faucard\w*|nenuphars?|jussie|algues|herbiers?|myriophylle)\b/)) travaux.push('faucardage');
  if (a(/\b(berges?|enrochement|gabions?|palplanches?|tunage|fascines?|erosion|talus|retalutage|reprofilage)\b/)) travaux.push('berges');
  if (a(/\b(broyage forestier|deboisement|arbres|souches|taillis|ligneux|saules)\b/)) travaux.push('broyage-forestier');
  if (a(/\b(roseaux?|roseliere|marais|phragmites|joncs)\b/) && !a(/\bfaucard/)) travaux.push('broyage-roseaux');
  const dist = texte.match(/(\d+(?:[.,]\d+)?)\s*m(?:ètres?|etres?)?\s+(?:du|de|jusqu|pour|entre)\s*(?:le |la |l['’])?\s*(?:bassin|stock|d[ée]p[ôo]t|champ|pr[ée]|parcelle|terrain)/i)?.[1];
  const etangs = texte.match(/\b(\d+)\s+(?:étangs|etangs|mares|bassins)\b/i)?.[1];
  const dim = texte.match(/(\d+(?:[.,]\d+)?)\s*(?:m|mètres)?\s*(?:x|×|\*|sur|par)\s*(\d+(?:[.,]\d+)?)\s*(m|mètres|cm)?(?!\w)/i);
  const n = (s: string) => Number(s.replace(',', '.'));
  // "60 x 40 m" is an area; "3000 m² sur 80 cm" is not
  const surfaceDim = dim && dim[3]?.toLowerCase() !== 'cm' && n(dim[1]) > 3 && n(dim[2]) > 1 ? n(dim[1]) * n(dim[2]) : undefined;
  const lin = texte.match(/(\d[\d\s.,]*)\s*(?:m|ml|mètres?)\s+(?:de\s+|linéaires?\s*(?:de\s+)?)?(?:berges?|rives?|fossé|enrochement|gabions?|palplanches?|linéaire)/i)?.[1];
  return {
    travaux, surfaceM2: q.surfaceM2 ?? surfaceDim, epaisseurCm: q.epaisseurM ? Math.round(q.epaisseurM * 100) : undefined,
    lineaireM: lin ? n(lin.replace(/\s/g, '')) : surfaceDim || dist ? undefined : q.lineaireM,
    acces: a(/\b(acces|chemin|passage)\b.{0,30}\b(difficile|complique|impossible|mou|boueux)|\b(marecageux|pas de chemin|pas d acces|inaccessible)\b/) ? 'difficile' : a(/\b(acces|chemin)\b.{0,30}\b(facile|bon|carrossable|direct)/) ? 'facile' : undefined,
    vase: a(/\b(evacu\w*|export\w*|emmener|enlever la vase)\b/) ? 'evacuation' : a(/\b(sacs?|geotubes?|tubes? geotextiles?|big bag)\b/) ? 'sac' : a(/\b(epandre|epandage|regaler|sur les berges)\b/) ? 'proche' : a(/\b(champ|pature|parcelle|terrain|bassin de decantation|stock\w*)\b/) ? 'terrain' : undefined,
    coupe: a(/\b(evacu\w*|export\w*)\b/) ? 'export' : a(/\b(ramass\w*|en tas|mise en tas)\b/) ? 'tas' : undefined,
    berge: a(/\benrochement|\bblocs?\b|\bpierres?\b/) ? 'enrochement' : a(/\bpalplanches?|\btunage|\bplanches?\b/) ? 'palplanche' : a(/\bgabions?/) ? 'gabion' : a(/\bfascines?|\bvegetal|\bplantations?|\btressage/) ? 'vegetal' : a(/\bretalut\w*|\breprofil\w*|\btalus/) ? 'retalutage' : undefined,
    densite: a(/\b(dense|gros arbres|tres boise)\b/) ? 'dense' : a(/\b(leger|legere|jeunes|peu dense)\b/) ? 'legere' : undefined,
    profil: a(/\b(mairie|commune|communaute de communes|syndicat|departement|collectivite|smab)\b/) ? 'collectivite' : a(/\b(asa|association|aappma|federation|conservatoire|cen)\b/) ? 'association' : a(/\b(sarl|sas|earl|gaec|entreprise|societe|camping|golf|paysagiste)\b/) ? 'professionnel' : undefined,
    distanceM: dist ? n(dist) : undefined, nbEtangs: etangs ? Number(etangs) : undefined,
    client: texte.match(/(?:^|[.;])\s*client\s*:\s*([^.;\n]+)/im)?.[1].trim(), adresse: texte.match(/^\s*(?:adresse|lieu|commune)\s*:\s*(.+)$/im)?.[1].trim(),
    tel: texte.match(/\b0[1-9](?:[\s.-]?\d{2}){4}\b/)?.[0], email: texte.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0],
  };
}

// ── Request received through the website simulator ──
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- document written by the site */
export function depuisSimulateur(d: Record<string, any>): Visite {
  const x = d.details ?? {}, h = x.hydrocurage, c = x.curage, f = x.faucardage, b = x.berges, bf = x['broyage-forestier'], br = x['broyage-roseaux'];
  const n = (v: unknown) => (typeof v === 'number' && v > 0 ? v : undefined), ha = n(d.surface_ha);
  const dest = h?.destination_vase ?? c?.destination_vase, coupe = f?.vegetation_coupee ?? br?.devenir;
  const travaux = ((d.travaux ?? []) as string[]).filter((t): t is Travail => t in TRAVAUX);
  return {
    client: d.organisation || [d.prenom, d.nom].filter(Boolean).join(' '), email: d.email || undefined, tel: d.telephone || undefined, adresse: d.adresse || undefined, lat: n(d.lat), lng: typeof d.lng === 'number' ? d.lng : undefined,
    note: [d.infos_sup, d.delai && `Délai souhaité : ${d.delai}`, d.estimation_text && `Fourchette vue par le client : ${d.estimation_text}`].filter(Boolean).join('\n') || undefined,
    profil: d.type_client in PROFILS ? d.type_client : 'particulier', travaux,
    surfaceM2: ha ? Math.round(ha * 10000) : n(bf?.surface_ha) ? bf.surface_ha * 10000 : n(br?.surface_ha) ? br.surface_ha * 10000 : undefined,
    surfaceFaucM2: n(f?.surface_ha) ? f.surface_ha * 10000 : ha && n(f?.pct_couverture) ? ha * 100 * f.pct_couverture : undefined,
    epaisseurCm: n(h?.epaisseur_cm) ?? n(c?.prof_vase_cm), lineaireM: n(b?.longueur_ml) ?? n(x.fosse?.longueur_ml) ?? n(x.riviere?.longueur_ml),
    acces: d.acces in ACCES ? d.acces : 'moyen', vase: dest === 'evacuation' ? 'evacuation' : dest === 'none' ? 'aucun' : h?.nature_terrain === 'sac' || c?.sacs_nombre ? 'sac' : 'terrain',
    coupe: /complet|export$/.test(coupe ?? '') ? 'export' : coupe && !/sur-place|broyage/.test(coupe) ? 'tas' : 'place', berge: b?.type in BERGES ? b.type : 'conseil', densite: ['legere', 'moyenne', 'dense'].includes(bf?.densite) ? bf.densite : 'moyenne',
    distanceM: n(h?.distance_depot_m),
  };
}

// ── Quote ──
const r2 = (n: number) => Math.round(n * 100) / 100;
const DEPOT = { lat: 50.317867, lng: 1.915533 };
export function kmRoute(lat: number, lng: number, facteur = 1.3): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(rad(lat - DEPOT.lat) / 2) ** 2 + Math.cos(rad(DEPOT.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - DEPOT.lng) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * facteur);
}

export interface Couts { personnes: number; coutHeure?: number; carburantLh?: number; prixLitre?: number }
export interface Resultat { postes: Poste[]; manque: string[]; hypotheses: string[]; km?: number }

// niveau: 0 = low end of the price range, 1 = high end. Costs are only filled with figures the patron has given.
export function construire(v: Visite, T: Tarifs, niveau: number, couts: Couts): Resultat {
  const p = (f?: Fourchette) => (f ? f.min + (f.max - f.min) * niveau : 0);
  const postes: Poste[] = [], manque: string[] = [], hypotheses: string[] = [];
  const hJour: number = T.temps?.heuresJour ?? 7, part = v.profil === 'particulier';
  // The table holds the work prices of private clients tax included, everything else before tax
  const presta = (f?: Fourchette) => p(f) / (part ? 1.2 : 1);
  const tc = (k: string) => T[k]?.[v.profil] ?? T[k]?.particulier ?? {};
  const kAcces = (k: string) => 1 + (v.acces === 'facile' ? 0 : T[k]?.[v.acces] ?? 0) / 100;
  // Middle of the usual daily output: the price level does not change how fast the work goes
  const rendement = (k: string) => { const r = T.temps?.rendements?.[k]; return r ? ((r.jourMin ?? r.jour ?? 0) + (r.jourMax ?? r.jour ?? 0)) / 2 : 0; };
  const taux: Fourchette = T.temps?.tauxHoraire ?? { min: 0, max: 0 };
  let n = 0;
  const ajouter = (groupe: string, libelle: string, unite: string, quantite: number, puHT: number, jours = 0, extra: Omit<LignePoste, 'id'>[] = [], calcul?: string) => {
    if (!(quantite > 0)) return;
    const h = r2(jours * hJour), details: LignePoste[] = [];
    const cout = (l: Omit<LignePoste, 'id'>) => details.push({ id: `${n}-${details.length}`, ...l });
    if (h > 0) {
      cout({ genre: 'main', libelle: 'Main d\'œuvre', unite: 'h', quantite: r2(h * couts.personnes), prixHT: couts.coutHeure });
      cout({ genre: 'carburant', libelle: 'Gasoil', unite: 'L', quantite: couts.carburantLh ? Math.round(h * couts.carburantLh) : 0, prixHT: couts.prixLitre });
    }
    extra.forEach(cout);
    postes.push({ id: `p${n++}`, groupe, libelle, unite, quantite: r2(quantite), puHT: r2(puHT), jours: r2(jours), details: details.filter(d => d.quantite > 0), calcul });
  };
  const mobi = (g: string, k: string, libelle = 'Mobilisation et repli du matériel') => ajouter(g, libelle, 'forfait', 1, p(T[k]?.mobilisation));

  const km = v.lat != null && v.lng != null ? kmRoute(v.lat, v.lng, T.deplacement?.routeFactor) : undefined;
  if (v.travaux.length) {
    if (km == null) manque.push('l\'adresse du chantier (déplacement non compté)');
    else if (km > (T.deplacement?.franchiseKm ?? 50)) ajouter('Déplacement', `Déplacement depuis Tortefontaine, ${km} km de route, aller et retour`, 'km', (km - (T.deplacement?.franchiseKm ?? 50)) * 2, p(T.deplacement?.tarifKm), 0, [], `Au-delà des ${T.deplacement?.franchiseKm ?? 50} premiers km`);
  }
  const exporter = (g: string, vol: number, total: boolean) => {
    const e = T.export;
    if (!e) return;
    const h = vol / e.tauxManutentionM3H;
    ajouter(g, total ? 'Chargement des végétaux' : 'Mise en tas des végétaux', 'm³', vol, p(e.tauxHoraire) / e.tauxManutentionM3H, h / hJour, [], `${Math.round(vol)} m³ foisonnés à ${e.tauxManutentionM3H} m³ par heure de pelle`);
    if (!total) return;
    const rot = Math.ceil(vol / e.camionM3);
    ajouter(g, `Transport par camion de ${e.camionM3} m³`, 'rotation', rot, p(e.coutRotation), 0, [{ genre: 'transport', libelle: 'Camion et chauffeur', unite: 'rotation', quantite: rot }]);
    ajouter(g, 'Dépôt en filière', 'm³', vol, p(e.depotM3), 0, [{ genre: 'traitement', libelle: 'Droit de dépôt', unite: 'm³', quantite: Math.round(vol) }]);
  };

  for (const k of v.travaux) {
    const g = TRAVAUX[k];
    if (k === 'hydrocurage' || k === 'curage') {
      if (!v.surfaceM2 || !v.epaisseurCm) { manque.push(`${g} : ${[!v.surfaceM2 && 'la surface', !v.epaisseurCm && 'l\'épaisseur de vase'].filter(Boolean).join(' et ')}`); continue; }
      const vol = Math.max(1, Math.round((v.surfaceM2 * v.epaisseurCm) / 100)), rend = rendement(k === 'curage' ? 'curage' : 'hydro'), base = presta(tc(k).base);
      mobi(g, k);
      ajouter(g, k === 'curage' ? 'Extraction de la vase à la pelle' : 'Aspiration de la vase à la drague et refoulement', 'm³', vol, base * kAcces(k), rend ? vol / rend : 0,
        [], `${Math.round(v.surfaceM2)} m² × ${v.epaisseurCm} cm = ${vol} m³. Prix de base ${r2(base)} € HT${kAcces(k) > 1 ? `, majoré de ${Math.round((kAcces(k) - 1) * 100)} % pour l'accès` : ''}. ${Math.round(rend)} m³ par jour`);
      if (v.vase === 'evacuation') ajouter(g, 'Évacuation de la vase', 'm³', vol, presta(tc(k).evacuation), 0, [{ genre: 'transport', libelle: 'Transport et dépôt en centre agréé', unite: 'm³', quantite: vol }]);
      if (v.vase === 'aucun') manque.push('le devenir de la vase (bassin, sacs ou évacuation)');
      if (v.vase === 'terrain' && k === 'hydrocurage') {
        const b = T.hydrocurage?.bassin, vB = Math.round(vol * (b?.volumeFacteur ?? 1)), rb = T.temps?.rendements?.bassin;
        if (b && rb) {
          // same as the site: best output with the low rate, worst output with the high rate
          const cout = p({ min: (vB / rb.jourMax) * hJour * b.tauxPelleH.min, max: (vB / rb.jourMin) * hJour * b.tauxPelleH.max }), jours = vB / rendement('bassin');
          ajouter(g, 'Amenée de la pelle pour le bassin de décantation', 'forfait', 1, p(b.mobilisation));
          ajouter(g, 'Création du bassin de décantation', 'm³', vB, cout / vB, jours);
          ajouter(g, 'Remise à plat du terrain après séchage', 'm³', vB, cout / vB, jours);
        }
      }
      if (v.vase === 'sac') {
        const s = T.hydrocurage?.sacFiltrant;
        if (s) {
          const L = s.longueurM ?? 10, P = s.perimetreM ?? 10, cap = ((P * P) / (4 * Math.PI)) * L * ((s.remplissagePct ?? 100) / 100), filtre = vol * ((s.volumeFiltrePct ?? 30) / 100), nb = Math.ceil(filtre / cap);
          const tube = s.prixTube * (s.indexation ?? 1), livraison = (s.transportLot / (s.lot ?? 6)) * (s.indexation ?? 1);
          ajouter(g, `Tubes géotextiles filtrants de ${L} m`, 'tube', nb, tube + livraison, 0, [{ genre: 'materiau', libelle: 'Tube géotextile', unite: 'u', quantite: nb, prixHT: r2(tube) }, { genre: 'transport', libelle: 'Livraison des tubes', unite: 'u', quantite: nb, prixHT: r2(livraison) }], `${Math.round(filtre)} m³ après filtration, ${Math.round(cap)} m³ par tube`);
        }
      }
      if ((v.distanceM ?? 0) > 300) hypotheses.push(`Refoulement sur ${v.distanceM} m : la grille du site ne prévoit pas de supplément, à vérifier.`);
    } else if (k === 'faucardage' || k === 'broyage-roseaux') {
      const m2 = k === 'faucardage' ? v.surfaceFaucM2 ?? v.surfaceM2 : v.surfaceM2;
      if (!m2) { manque.push(`${g} : la surface`); continue; }
      const ha = m2 / 10000, ram = v.coupe !== 'place', base = presta(tc(k).base), kr = ram ? 1 + (T[k]?.ramassage ?? 0) / 100 : 1;
      const rend = rendement(k === 'faucardage' ? (ram ? 'faucRamassage' : 'faucSans') : ram ? 'broyageRamassage' : 'broyageSans');
      mobi(g, k);
      ajouter(g, `${g}${ram ? ' avec ramassage' : ''}`, 'ha', ha, base * kAcces(k) * kr, rend ? ha / rend : 0, [], `Prix de base ${Math.round(base)} € HT par hectare${kAcces(k) > 1 ? `, accès +${Math.round((kAcces(k) - 1) * 100)} %` : ''}${kr > 1 ? `, ramassage +${Math.round((kr - 1) * 100)} %` : ''}`);
      if (k === 'faucardage' && (v.nbEtangs ?? 1) > 1) { const h = (v.nbEtangs! - 1) * (T.temps?.miseEauH ?? 1); ajouter(g, 'Mise à l\'eau de la faucardeuse sur les autres étangs', 'h', h, p(taux), h / hJour); }
      if (ram) exporter(g, ha * (T.export?.volumeParHa?.[k === 'faucardage' ? 'faucardage' : 'roseaux'] ?? 0), v.coupe === 'export');
    } else if (k === 'broyage-forestier') {
      if (!v.surfaceM2) { manque.push(`${g} : la surface`); continue; }
      const ha = v.surfaceM2 / 10000, rend = rendement('forestier');
      mobi(g, k);
      ajouter(g, `Broyage forestier, végétation ${{ legere: 'légère', moyenne: 'moyenne', dense: 'dense' }[v.densite]}`, 'ha', ha, presta(tc(k)[v.densite]), rend ? ha / rend : 0);
    } else {
      const lg = v.lineaireM;
      if (!lg) { manque.push(`${g} : la longueur`); continue; }
      let f: Fourchette | undefined = tc(k)[v.berge] ?? tc(k).conseil;
      if (!((f?.max ?? 0) > 0) && !part) { const q = T.berges?.particulier?.[v.berge]; if (q?.max > 0) f = { min: q.min / 1.2, max: q.max / 1.2 }; }
      if (!(v.travaux.includes('curage') && ['retalutage', 'enrochement', 'gabion'].includes(v.berge))) mobi(g, k);
      const rend = rendement(v.berge), M = (libelle: string, unite: string, quantite: number) => ({ genre: 'materiau' as const, libelle, unite, quantite: Math.ceil(quantite) });
      // Usual quantities per metre: a starting point, to be corrected with the height of the bank
      const mat = { enrochement: [M('Blocs d\'enrochement', 't', lg * 1.5), M('Géotextile', 'm²', lg * 2.5)], palplanche: [M('Palplanches bois', 'm²', lg * 1.5), M('Pieux', 'u', lg), M('Géotextile', 'm²', lg * 1.5)], gabion: [M('Cages de gabion', 'm³', lg), M('Pierres de remplissage', 't', lg * 1.6), M('Géotextile', 'm²', lg * 2)], vegetal: [M('Fascines', 'm', lg), M('Pieux', 'u', lg * 1.5), M('Plants', 'u', lg * 4)], retalutage: [], conseil: [] }[v.berge];
      ajouter(g, `${BERGES[v.berge]}, fourniture et pose`.replace('Reprofilage à la pelle, fourniture et pose', 'Reprofilage des berges à la pelle').replace('À définir, fourniture et pose', 'Protection de berge à définir'), 'm', lg, presta(f), rend ? lg / rend : 0, mat);
      if (mat.length) hypotheses.push('Quantités de matériaux des berges calculées pour environ 1 m de hauteur : à corriger selon le terrain.');
      if (v.berge === 'conseil') manque.push('la technique de protection de berge');
    }
  }
  if (!couts.coutHeure || !couts.prixLitre || !couts.carburantLh) hypotheses.push('Main d\'œuvre et gasoil sans prix : renseigne tes coûts une fois, ils serviront à tous les devis.');
  return { postes, manque: [...new Set(manque)], hypotheses: [...new Set(hypotheses)], km };
}

const TYPE: Record<Travail, ChantierType> = { hydrocurage: 'curage_aspiration', curage: 'curage_mecanique', faucardage: 'faucardage', berges: 'defenses_berges', 'broyage-forestier': 'broyage_forestier', 'broyage-roseaux': 'broyage_chenillette_sans' };
export function versChiffrage(v: Visite, r: Resultat, last: Chiffrage | undefined, couts: Couts, hJour: number): Omit<Chiffrage, 'id'> {
  const now = new Date().toISOString(), t0 = v.travaux[0];
  return {
    nom: v.nom || [v.travaux.map(t => TRAVAUX[t]).join(' et '), v.client].filter(Boolean).join(', '), client: v.client || undefined, type: v.travaux.includes('broyage-roseaux') && t0 === 'broyage-roseaux' && v.coupe !== 'place' ? 'broyage_chenillette_avec' : TYPE[t0],
    statut: 'brouillon', creeLe: now, majLe: now, methode: 'temps', heuresVendues: hJour, heuresReelles: last?.heuresReelles ?? 9, lignes: [], tvaPct: 20, facturation: 'forfait', imprevusPct: 0, personnes: couts.personnes, coutHeure: couts.coutHeure, carburantLh: couts.carburantLh, prixLitre: couts.prixLitre,
    surfaceM2: v.surfaceM2, adresse: v.adresse, email: v.email, tel: v.tel, profil: v.profil, lat: v.lat, lng: v.lng, mesures: v.mesures?.length ? v.mesures : undefined, postes: r.postes, aVerifier: [...r.manque.map(m => `Il manque ${m}`), ...r.hypotheses],
    note: [v.note, v.tel && `Tél. ${v.tel}`, v.email].filter(Boolean).join('\n') || undefined,
  };
}
