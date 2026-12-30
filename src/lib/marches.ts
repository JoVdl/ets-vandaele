// Public tenders open today, read live from the official BOAMP open data. Sorted by trade and by distance.
import { KM_DEPARTEMENT } from './departements';
import { categoriesDe, estimer, type Categorie, type Estimation } from './estimation';

export interface Avis { id: string; objet: string; acheteur: string; deps: string[]; limite: string; paruLe: string; url: string; type: string; km: number; score: number; raisons: string[]; est?: Estimation; cats?: Categorie[] }
export interface Lot { nom: string; texte?: string; montant?: number }
export interface DetailAvis { textes: string[]; lots: Lot[]; montant?: number; plafond?: number; mois?: number; dossier?: string; tel?: string; mail?: string; visite: boolean; limite?: string; libre?: boolean; reconductions?: number; bas?: number; haut?: number }

const API = 'https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records';
const MOTS = ['curage', 'curages', 'faucardage', 'faucardages', 'faucardement', 'dragage', 'désenvasement', 'dévasement', 'zone humide', 'zones humides', 'marais', 'roselière', 'roseaux', 'berges', 'berge', 'cours d\'eau', 'plan d\'eau', 'plans d\'eau', 'étang', 'étangs', 'lagune', 'lagunes', 'watergang', 'watergangs', 'wateringues', 'fossés', 'ripisylve', 'mares', 'débroussaillage', 'broyage'];

// What the company does, by weight; then what the same words also mean and that it does not do
const METIER: [RegExp, number, string][] = [
  [/faucard/, 5, 'Faucardage'], [/drag(age|uer)|d[ée]s?envas|d[ée]vas/, 5, 'Curage dans l\'eau'], [/curage[^.]{0,40}(foss|cours d|rivi|canal|[ée]tang|plan|bassin|lagune|watergang|mare)|(foss|[ée]tang|lagune|watergang|bassin|pi[èe]ce d.eau)[^.]{0,60}curage/, 5, 'Curage'],
  [/watergang|wateringue/, 4, 'Watergangs'], [/zones? humides?|marais|roseli|roseaux|mares?\b/, 3, 'Zone humide'], [/berges?|tunage|fascin|retalut/, 3, 'Berges'], [/cours d.eau|rivi[èe]re|ripisylve/, 2, 'Rivière'], [/[ée]tangs?|plans? d.eau/, 2, 'Plan d\'eau'], [/broyage|d[ée]broussaill|d[ée]bois/, 1, 'Broyage'], [/curage/, 1, 'Curage'],
];
const DEHORS = /r[ée]seaux?\b.{0,40}(eau|assain|pluvial|us[ée]e)|assainissement|eaux us[ée]es|canalisation|collecteur|inspections? t[ée]l[ée]vis|passage cam[ée]ra|d[ée]samiant|d[ée]plomb|d[ée]molition|d[ée]construction|acquisition|fourniture|v[ée]hicule|ma[iî]trise d.(?:œ|oe)uvre|balisage|v[ée]loroute|requalification|dock|[ée]tudes?\b|identification|[ée]laboration|suivi en continu|analyses?\b|surveillance|pyrotech|s[ée]jours|encombrants|d[ée]chets des|parking|parc de stationnement|b[âa]timent|contr[ôo]les? de/;
const REELS = /faucard|foss|watergang|lagune|[ée]tang|roseau|pi[èe]ce d.eau|berges?/; // these words win over a doubtful one

export function noter(objet: string, deps: string[], type = ''): { score: number; km: number; raisons: string[] } {
  const t = objet.toLowerCase().normalize('NFC')
    .replace(/[’]/g, '\'').replace(/(re)?mises? en place/g, ' ').replace(/\b(quai|rue|avenue|place|chemin|hors)\b[^,.]{0,45}?(marais|[ée]tangs?|berges?|zones humides)/g, ' ')
    , km = Math.min(...deps.map(d => KM_DEPARTEMENT[d.padStart(2, '0')] ?? 9999), 9999);
  let s = 0; const raisons: string[] = [];
  for (const [r, p, nom] of METIER) if (r.test(t)) { s += p; if (!raisons.includes(nom)) raisons.push(nom); }
  if (DEHORS.test(t)) s -= REELS.test(t) && !/ma[iî]trise|[ée]tude|acquisition|v[ée]hicule|identification|analyses|balisage|v[ée]loroute|requalification|dock/.test(t) ? 1 : 9;
  if (/^fournitures$/i.test(type)) s -= 6;
  if (s > 0) s += km <= 150 ? 4 : km <= 300 ? 2 : km <= 500 ? 0 : -2;
  return { score: s, km, raisons: raisons.slice(0, 3) };
}

type Brut = { idweb: string; objet: string; nomacheteur: string; code_departement: string[] | null; datelimitereponse: string; dateparution: string; type_marche: string[] | null; url_avis: string };
export const versAvis = (r: Brut): Avis => { const deps = r.code_departement ?? []; return { id: r.idweb, objet: r.objet.replace(/\s+/g, ' ').trim(), acheteur: r.nomacheteur ?? '', deps, limite: r.datelimitereponse, paruLe: r.dateparution, url: r.url_avis, type: r.type_marche?.[0] ?? '', ...noter(r.objet, deps, r.type_marche?.[0]) }; };

async function demander<T>(p: Record<string, string>): Promise<{ total_count: number; results: T[] }> {
  const r = await fetch(`${API}?${new URLSearchParams(p)}`);
  if (!r.ok) throw new Error(`Le site des marchés publics ne répond pas (${r.status})`);
  return r.json();
}
const GARDE = 'marches_v2', DUREE = 3 * 36e5;
export async function chargerAvis(force = false): Promise<{ le: number; avis: Avis[] }> {
  try { const c = JSON.parse(localStorage.getItem(GARDE) ?? 'null'); if (c && !force && Date.now() - c.le < DUREE) return c; } catch { /* storage unavailable */ }
  const where = `(${MOTS.map(m => `objet like "${m}"`).join(' or ')}) and datelimitereponse > now() and nature_libelle = "Avis de marché"`, select = 'idweb,objet,nomacheteur,code_departement,datelimitereponse,dateparution,type_marche,url_avis', out: Brut[] = [];
  for (let o = 0; o < 400; o += 100) { const d = await demander<Brut>({ where, select, limit: '100', offset: String(o), order_by: 'datelimitereponse' }); out.push(...d.results); if (out.length >= d.total_count || !d.results.length) break; }
  const r = { le: Date.now(), avis: out.map(versAvis).filter(a => a.score >= 3) };
  // Amounts and durations come from the full notices, read in one go; without them the list still works
  await Promise.all(Array.from({ length: Math.ceil(r.avis.length / 25) }, async (_, i) => {
    const lot = r.avis.slice(i * 25, i * 25 + 25), d = await demander<{ idweb: string; donnees: string }>({ where: `idweb in (${lot.map(a => `"${a.id}"`).join(',')})`, select: 'idweb,donnees', limit: '100' }).catch(() => null);
    for (const x of d?.results ?? []) { const a = lot.find(y => y.id === x.idweb); if (a) try { const f = lireDetail(JSON.parse(x.donnees)); a.est = estimer(f); a.cats = categoriesDe(`${a.objet} ${f.textes.slice(0, 2).join(' ').slice(0, 600)}`); } catch { /* unreadable notice */ } }
  }));
  for (const a of r.avis) a.cats ??= categoriesDe(a.objet);
  try { localStorage.setItem(GARDE, JSON.stringify(r)); } catch { /* storage unavailable */ }
  return r;
}

// A notice is a deep tree whose shape depends on the form used: pick the useful leaves by name
export function lireDetail(donnees: unknown): DetailAvis {
  const d: DetailAvis = { textes: [], lots: [], visite: false }, vus = new Set<string>();
  const texte = (v: string) => { const t = v.replace(/\s+/g, ' ').trim(); if (t.length > 25 && !vus.has(t)) { vus.add(t); d.textes.push(t); } if (/visite[^.]{0,60}obligatoire|obligatoire[^.]{0,40}visite/i.test(t)) d.visite = true; };
  const s = (v: unknown): string | undefined => (typeof v === 'string' ? v : v && typeof v === 'object' && '#text' in v ? String((v as Record<string, unknown>)['#text']) : undefined);
  const n = (v: unknown) => { const x = Number(s(v)); return Number.isFinite(x) && x > 0 ? x : undefined; };
  const visiter = (o: unknown, chemin: string, lot?: Lot) => {
    if (Array.isArray(o)) { o.forEach(x => visiter(x, chemin, lot)); return; }
    if (!o || typeof o !== 'object') return;
    let ici = lot;
    if (/ProcurementProjectLot$/.test(chemin) || /\/lot$/i.test(chemin)) { ici = { nom: '' }; d.lots.push(ici); }
    for (const [k0, v] of Object.entries(o)) {
      const k = k0.split(':').pop()!, c = `${chemin}/${k}`, val = s(v);
      if (/AppealTerms|SubordinateAwarding|TaxRepresentative|Organizations/.test(c)) { if (/Organizations/.test(c)) { if (k === 'Telephone' && val && !d.tel) d.tel = val; if (/ElectronicMail/.test(k) && val && !d.mail) d.mail = val; visiter(v, c, ici); } continue; }
      if (val !== undefined && val !== '') {
        if (/^(Description|Note|description|OptionsDescription|intitule|denomination)$/.test(k)) { texte(val); if (ici && k !== 'Note' && !/ContractExtension/.test(c)) { if (/intitule|denomination/i.test(k)) ici.nom ||= val; else ici.texte ||= val; } }
        else if (k === 'Name' && ici && /ProcurementProject$/.test(chemin)) ici.nom ||= val;
        else if (/EstimatedOverallContractAmount|^valeurEstimee|^montantEstime/i.test(k)) { if (ici) ici.montant = n(v); else d.montant ??= n(v); }
        else if (/FrameworkMaximumAmount|^montantMaxi/i.test(k)) { if (ici) ici.montant ??= n(v); else d.plafond ??= n(v); }
        else if (k === 'MaximumNumberNumeric' && /ContractExtension/.test(chemin)) d.reconductions = n(v);
        else if (/^dureeMois$/.test(k) || (/PlannedPeriod/.test(chemin) && k === 'DurationMeasure')) { const unite = (v as Record<string, unknown>)?.['@unitCode']; const m = n(v); if (m) d.mois ??= unite === 'YEAR' ? m * 12 : unite === 'DAY' ? Math.max(1, Math.round(m / 30)) : unite === 'WEEK' ? Math.max(1, Math.round((m * 7) / 30)) : m; }
        else if ((k === 'URI' && /CallForTenders/.test(chemin)) || /^urlProfilAch$/.test(k)) d.dossier ??= val.replace(/&amp;/g, '&');
        // Time as written in the notice: the search service shifts it for some forms
        else if (/^dateReceptionOffres$/i.test(k)) d.limite ??= val.slice(0, 16);
        else if (k === 'EndDate' && /TenderSubmissionDeadlinePeriod$/.test(chemin)) { const h = s((o as Record<string, unknown>)['cbc:EndTime']); d.limite ??= `${val.slice(0, 10)}T${h?.slice(0, 5) ?? '00:00'}`; }
        else if (/^telContact$/.test(k)) d.tel ??= val; else if (/^adresseMailContact$/.test(k)) d.mail ??= val;
      }
      // Simple forms: { estimationValeur: { valeur } } per lot, { valeurEstimee: { fourchette } } for the whole
      if (v && typeof v === 'object' && /^(estimationValeur|valeurEstimee)$/.test(k)) { const x = v as Record<string, unknown>, f = (x.fourchette ?? {}) as Record<string, unknown>, u = n(x.valeur), h = n(f.valeurHaute), b = n(f.valeurBasse); if (u) { if (ici) ici.montant ??= u; else d.montant ??= u; } if (h) { if (ici) ici.montant ??= h; else { d.haut ??= h; d.bas ??= b; } } }
      if (v && typeof v === 'object') visiter(v, c, ici);
    }
  };
  visiter(donnees, '');
  d.lots = d.lots.filter(l => l.nom || l.texte);
  if (d.montant == null && d.lots.some(l => l.montant)) d.montant = d.plafond == null ? d.lots.reduce((a, l) => a + (l.montant ?? 0), 0) : undefined;
  if (d.dossier && !/^https?:\/\//.test(d.dossier)) d.dossier = /^[\w.-]+\.[a-z]{2,}/i.test(d.dossier) ? `https://${d.dossier}` : undefined;
  // Platforms the server can fetch from by itself (same list as functions/src/dossier.ts)
  const liens = [...JSON.stringify(donnees ?? '').replace(/&amp;/g, '&').matchAll(/https?:\/\/[^"\\ <>]+/g)].map(m => m[0]);
  d.libre = liens.some(u => /^https?:\/\/(www\.)?marchespublics596280\.fr(\/|$)/.test(u));
  d.dossier = liens.find(u => /\/consultation\/\d+\?/.test(u)) ?? d.dossier ?? liens.find(u => /marches-?publics|achatpublic|marches-securises/.test(u));
  return d;
}
export async function chargerDetail(id: string): Promise<DetailAvis> {
  const d = await demander<{ donnees: string }>({ where: `idweb="${id.replace(/[^\d-]/g, '')}"`, select: 'donnees', limit: '1' });
  return lireDetail(d.results[0]?.donnees ? JSON.parse(d.results[0].donnees) : {});
}
