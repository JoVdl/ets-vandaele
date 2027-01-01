// From what the estimation tool of the site gives to a complete quote: each of its lines becomes an item with a quantity
// and a unit price, and what it costs underneath (labour, fuel, materials) is worked out from the real purchase prices.
import type { ChantierType } from '../types';
import type { Chiffrage, LignePoste, Poste } from './chiffrage';
import type { Forme, LigneSite, Pt, Releve } from './outilSite';

export interface PrixAchat { prix: number; source?: string; indicatif?: true }
// Private figures, kept in the sealed plan: never written in this public code
export interface PrixInternes { personnes: number; coutHeure?: number; gasoilL?: number; consoLh?: Record<string, number>; materiaux: Record<string, PrixAchat> }
export const PRIX_VIDE: PrixInternes = { personnes: 1, materiaux: {} };
export interface Croquis { formes: Forme[]; entree?: Pt; vaseCm?: number; volumeM3?: number; bassinM3?: number; tubes?: number; berge?: { type: string; longueurM: number; hauteurM?: number }; vegetaux?: 'faucardage' | 'roseaux' | 'forestier'; surfaceM2?: number }

const r2 = (n: number) => Math.round(n * 100) / 100, fr = (n: number) => n.toLocaleString('fr-FR').replace(/\u202f/g, ' ');
const GROUPES: Record<string, string> = { hydro: 'Curage par aspiration', curage: 'Curage mécanique', faucardage: 'Faucardage', berges: 'Défense de berges', forestier: 'Broyage forestier', roseaux: 'Broyage de roseaux', diagnostic: 'Diagnostic' };
export const BERGE: Record<string, string> = { enrochement: 'Enrochement de berge, fourniture et pose', palplanche: 'Palplanches bois, fourniture et pose', gabion: 'Gabions, fourniture et pose', vegetal: 'Génie végétal (fascines de saule), fourniture et pose', retalutage: 'Reprofilage de la berge à la pelle', conseil: 'Protection de berge, technique à définir' };
// Usual quantities for one metre of bank about one metre high. The willow figures come from a real supplier offer.
const FOURNITURES: Record<string, [string, string, string, number][]> = {
  enrochement: [['enrochement', 'Blocs d\'enrochement livrés', 't', 1.5], ['geotextile', 'Géotextile', 'm²', 2.5]],
  palplanche: [['planche', 'Planches bois', 'm²', 1.5], ['pieu', 'Pieux bois', 'u', 1], ['geotextile', 'Géotextile', 'm²', 1.5]],
  gabion: [['cage', 'Cages de gabion', 'm³', 1], ['pierre', 'Pierres de remplissage', 't', 1.6], ['geotextile', 'Géotextile', 'm²', 2]],
  vegetal: [['fagot', 'Fagots de saule vivant', 'u', 8], ['pieu_saule', 'Pieux de saule', 'u', 2.5]],
};
const TYPE: Record<string, ChantierType> = { hydrocurage: 'curage_aspiration', curage: 'curage_mecanique', faucardage: 'faucardage', berges: 'defenses_berges', 'broyage-forestier': 'broyage_forestier', 'broyage-roseaux': 'broyage_chenillette_sans' };

// "Curage par aspiration (2 400 m³)" → what it is, how much, in which unit
export function mesureDe(label: string): { quantite: number; unite: string } {
  const n = (s: string) => Number(s.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')), camions = /(\d+)\s*camions?\s+de/i.exec(label); if (camions) return { quantite: Number(camions[1]), unite: 'rotation' };
  if (/km de route|mobilisation/i.test(label)) return { quantite: 1, unite: 'forfait' };
  const m = /([\d][\d\s\u00a0\u202f.,]*)\s*(m³|ha\b|ml\b)/.exec(label), q = m ? n(m[2] === 'ha' ? m[1] : m[1].replace(/\.(?=\d{3}(\D|$))/g, '')) : 0;
  return m && q > 0 ? { quantite: q, unite: m[2] === 'ml' ? 'm' : m[2] } : { quantite: 1, unite: 'forfait' };
}
const nettoyer = (l: string) => l.replace(/\s*\([^)]*\)/g, '').replace(/\s*:\s*\d+ camions?.*$/i, ' par camion').replace(/par nos soins/i, '').replace(/\s+/g, ' ').trim();

export function chiffrer(R: Releve, prix: PrixInternes, niveau = 0.5, maintenant = new Date().toISOString()): Omit<Chiffrage, 'id'> {
  const k = R.profil === 'particulier' ? 1.2 : 1, d = R.details, verif: string[] = [], postes: Poste[] = [], indicatifs = new Set<string>(), sansPrix = new Set<string>(); let deplace = false;
  const achat = (cle: string, libelle: string) => { const p = prix.materiaux[cle]; if (!p) sansPrix.add(libelle.toLowerCase()); else if (p.indicatif) indicatifs.add(libelle.toLowerCase()); return p?.prix; };
  const berge = d.berges?.type as string | undefined, bassin = R.lignes.find(l => /création du bassin/i.test(l.label));
  const joursDe = (l: LigneSite, q: number): number => {
    const g = l.groupe, r = R.rendements, h = /([\d.,]+)\s*à\s*([\d.,]+)\s*h de pelle/i.exec(l.label); if (h) return (Number(h[1].replace(',', '.')) + Number(h[2].replace(',', '.'))) / 2 / R.heuresJour;
    const cle = /^(curage|faucardage|broyage|fauche|défenses)/i.test(l.label) ? { hydro: 'hydro', curage: 'curage', faucardage: /ramassage/i.test(l.label) ? 'faucRamassage' : 'faucSans', roseaux: /ramassage/i.test(l.label) ? 'broyageRamassage' : 'broyageSans', forestier: 'forestier', berges: berge ?? '' }[g] : undefined;
    return cle && r[cle] > 0 ? Math.max(0.5, q / r[cle]) : 0;
  };
  R.lignes.forEach((l, i) => {
    if (l.special === 'inclus') return;
    if (/km de route/i.test(l.label)) { if (deplace) return; deplace = true; } // the site counts one trip per kind of work: only one is sold
    const m = /remise à plat/i.test(l.label) && bassin ? mesureDe(bassin.label) : mesureDe(l.label), jours = r2(joursDe(l, m.quantite)), min = l.min / k / m.quantite, max = l.max / k / m.quantite, det: LignePoste[] = [];
    const cout = (genre: LignePoste['genre'], libelle: string, unite: string, quantite: number, p?: number) => { if (quantite > 0) det.push({ id: `${i}-${det.length}`, genre, libelle, unite, quantite: r2(quantite), prixHT: p }); };
    if (jours > 0) { const h = jours * R.heuresJour, conso = prix.consoLh?.[/pelle/i.test(l.label) ? 'pelle' : l.groupe] ?? prix.consoLh?.defaut; cout('main', 'Main d\'œuvre', 'h', h * prix.personnes, prix.coutHeure); if (conso) cout('carburant', 'Gasoil', 'L', Math.round(h * conso), prix.gasoilL); }
    if (l.groupe === 'berges' && /^défenses/i.test(l.label)) FOURNITURES[berge ?? '']?.forEach(([c, n, u, q]) => cout('materiau', n, u, Math.ceil(m.quantite * q), achat(c, n)));
    const tubes = Number(d.hydrocurage?.sacs_nombre ?? d.curage?.sacs_nombre) || 0; let q = m.quantite, unite = m.unite, a = min, b = max, libelle = l.groupe === 'berges' && /^défenses/i.test(l.label) ? BERGE[berge ?? 'conseil'] ?? nettoyer(l.label) : nettoyer(l.label);
    if (/^sac filtrant/i.test(l.label) && tubes) { q = tubes; unite = 'tube'; a = l.min / k / q; b = l.max / k / q; libelle = 'Tubes géotextiles filtrants, fournis et posés'; cout('materiau', 'Tube géotextile livré', 'u', q, achat('tube', 'Tube géotextile livré') ?? r2(a)); }
    if (/^transport/i.test(l.label)) cout('transport', 'Camion et chauffeur', 'rotation', q, r2(a)); if (/^dépôt/i.test(l.label)) cout('traitement', 'Droit de dépôt', 'm³', Math.round(q), r2(a)); if (/évacuation|valorisation/i.test(l.label)) cout('transport', 'Transport et dépôt de la vase', 'm³', Math.round(q), r2(a));
    if (/déplacement/i.test(l.label)) libelle = l.label.replace(/\s*\(≈?\s*([^)]*?)\)/, ', $1');
    // A few cents per m³ would drift once rounded: sold as one lump sum, the volume stays in the wording
    if (unite === 'm³' && b < 3) { libelle += `, ${fr(Math.round(q))} m³`; a *= q; b *= q; q = 1; unite = 'forfait'; }
    if (l.special === 'devis') verif.push(`${libelle} : prix à fixer`);
    postes.push({ id: `p${i}`, groupe: /déplacement/i.test(l.label) ? 'Déplacement' : GROUPES[l.groupe] ?? 'Travaux', libelle, unite, quantite: r2(q), puHT: r2(a + (b - a) * niveau), puMin: r2(a), puMax: r2(b), jours, details: det });
  });
  postes.sort((a, b) => Number(b.groupe === 'Déplacement') - Number(a.groupe === 'Déplacement'));
  if (prix.coutHeure == null && postes.some(p => p.details.some(x => x.genre === 'main'))) verif.push('Coût d\'une heure de travail à indiquer une fois, plus bas, pour connaître la marge');
  if (!R.prixDuSite) verif.unshift('Ta grille de prix du site n\'a pas pu être lue : calcul avec ses prix de départ.');
  const eau = R.travaux.some(t => t === 'hydrocurage' || t === 'curage' || t === 'faucardage'); if (eau && !R.surfaceM2 && !d.faucardage?.surface_ha) verif.unshift('Plan d\'eau non mesuré : le site a calculé sur 5 000 m².');
  if (!R.client.nom) verif.push('Il manque le nom du client'); if (R.lat == null) verif.push('Chantier non situé : le déplacement n\'est pas compté');
  if (berge && FOURNITURES[berge]) verif.push('Matériaux de berge comptés pour environ 1 m de hauteur');
  if (berge === 'conseil' && R.travaux.includes('berges')) verif.push('La technique de protection de berge est à choisir');
  if (indicatifs.size) verif.push(`Prix d'achat indicatif, sans facture : ${[...indicatifs].join(', ')}`); if (sansPrix.size) verif.push(`Prix d'achat inconnu : ${[...sansPrix].join(', ')}`);
  const vase = Number(d.hydrocurage?.epaisseur_cm ?? d.curage?.prof_vase_cm) || undefined, volume = Number(d.hydrocurage?.volume_m3) || (d.curage && vase ? Math.round(R.surfaceM2 * ((d.curage.pct_surface ?? 100) / 100) * vase / 100) : undefined), curage = R.travaux.includes('hydrocurage') || R.travaux.includes('curage');
  const croquis: Croquis = { formes: R.formes, entree: R.entree, surfaceM2: R.surfaceM2 || undefined, vaseCm: curage ? vase : undefined, volumeM3: curage ? volume : undefined, bassinM3: bassin ? mesureDe(bassin.label).quantite : undefined, tubes: Number(d.hydrocurage?.sacs_nombre ?? d.curage?.sacs_nombre) || undefined, berge: berge && R.travaux.includes('berges') ? { type: berge, longueurM: Number(d.berges.longueur_ml) || 0 } : undefined, vegetaux: R.travaux.includes('faucardage') ? 'faucardage' : R.travaux.includes('broyage-roseaux') ? 'roseaux' : R.travaux.includes('broyage-forestier') ? 'forestier' : undefined };
  const noms = [...new Set(R.lignes.map(l => GROUPES[l.groupe]).filter(x => x && x !== 'Diagnostic'))], t0 = R.travaux.find(t => TYPE[t]);
  return {
    nom: [noms.join(' et ') || 'Travaux', R.client.nom ?? R.adresse?.split(',')[0]].filter(Boolean).join(', '), client: R.client.nom, email: R.client.email, tel: R.client.tel, siret: R.client.siret, facturationA: R.client.facturation, profil: R.profil, adresse: R.adresse, lat: R.lat, lng: R.lng,
    type: t0 === 'broyage-roseaux' && d['broyage-roseaux']?.avec_ramassage ? 'broyage_chenillette_avec' : TYPE[t0 ?? ''] ?? 'curage_aspiration', statut: 'brouillon', creeLe: maintenant, majLe: maintenant, methode: 'temps', heuresVendues: R.heuresJour, heuresReelles: 9, lignes: [], tvaPct: 20, facturation: 'forfait', imprevusPct: 0,
    personnes: prix.personnes, coutHeure: prix.coutHeure, prixLitre: prix.gasoilL, surfaceM2: R.surfaceM2 || undefined, postes, aVerifier: [...new Set(verif)], croquis: JSON.parse(JSON.stringify(croquis)), note: [R.note, volume && curage ? `Vase à extraire : ${fr(volume)} m³` : ''].filter(Boolean).join('\n') || undefined,
  };
}
// Low, middle or high end of the price range of the site
export const auNiveau = (postes: Poste[], n: number): Poste[] => postes.map(p => (p.puMin === undefined || p.puMax === undefined ? p : { ...p, puHT: r2(p.puMin + (p.puMax - p.puMin) * n) }));
