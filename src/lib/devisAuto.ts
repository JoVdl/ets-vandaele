// Site visit: typed or dictated notes, and requests received through the website, read into the same answers as its
// estimation tool. The price itself is calculated by the site (see outilSite.ts).
import { cleClient } from './clients';
import { quantitesDans } from './assistant';

type Profil = 'particulier' | 'professionnel' | 'collectivite' | 'association';

export const TRAVAUX = {
  hydrocurage: 'Curage par aspiration', curage: 'Curage mécanique', faucardage: 'Faucardage', berges: 'Défense de berges', 'broyage-forestier': 'Broyage forestier', 'broyage-roseaux': 'Broyage de roseaux',
} as const;
export type Travail = keyof typeof TRAVAUX;
export const BERGES = { enrochement: 'Enrochement', palplanche: 'Palplanches bois', gabion: 'Gabions', vegetal: 'Génie végétal', retalutage: 'Reprofilage à la pelle', conseil: 'À définir' } as const;
export type Berge = keyof typeof BERGES;
export const VASE = { terrain: 'Bassin sur terrain', proche: 'Épandue à côté', evacuation: 'Évacuée', sac: 'Sacs filtrants', aucun: 'À définir' } as const;
export const COUPE = { place: 'Laissée sur place', tas: 'Ramassée, en tas', export: 'Ramassée et évacuée' } as const;
export const ACCES = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' } as const;
export const PROFILS: Record<Profil, string> = { particulier: 'Particulier', professionnel: 'Professionnel', collectivite: 'Collectivité', association: 'Association' };

export interface Visite {
  nom?: string; client?: string; email?: string; tel?: string; adresse?: string; lat?: number; lng?: number; note?: string;
  profil: Profil; travaux: Travail[];
  surfaceM2?: number; epaisseurCm?: number; lineaireM?: number; surfaceFaucM2?: number;
  acces: keyof typeof ACCES; vase: keyof typeof VASE; coupe: keyof typeof COUPE; berge: keyof typeof BERGES; densite: 'legere' | 'moyenne' | 'dense';
  nbEtangs?: number; distanceM?: number;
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
