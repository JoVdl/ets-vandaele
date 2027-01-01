// The estimation tool of curagevandaele.fr, used as it is: the page itself is opened (visible to measure, hidden to
// calculate) and asked for its result. Nothing of its prices or formulas is copied here, so an update of the site is
// an update of the quotes. The site is also published next to this app, on the same address: that is what allows it.
import type { Berge, Travail, Visite } from './devisAuto';

const DOSSIER = '/site-vandaele/';
export type Special = 'devis' | 'inclus';
export interface LigneSite { groupe: string; label: string; min: number; max: number; special?: Special }
export interface Pt { lat: number; lng: number }
// berge and fosse are lines (m: length in metres), the others are closed outlines. titre, prof (cm of mud) and cache are set in the quote
export interface Forme { t: 'etang' | 'travail' | 'depot' | 'berge' | 'fosse'; p: Pt[]; nom?: string; m?: number; titre?: string; prof?: number; cache?: boolean }
export interface Releve {
  profil: string; zone: string; travaux: string[]; acces: string; surfaceM2: number; perimetreM: number; adresse?: string; lat?: number; lng?: number; note?: string;
  client: { nom?: string; email?: string; tel?: string; siret?: string; facturation?: string };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- written by the site
  details: Record<string, any>;
  lignes: LigneSite[]; rendements: Record<string, number>; heuresJour: number; prixDuSite: boolean; formes: Forme[]; entree?: Pt;
}
interface Pont { pret: Promise<boolean>; lire: () => string; simuler: (etat: string) => string; resume: () => string; demarrer: () => void; fini?: () => void }
export type Fenetre = Window & { eval: (s: string) => unknown; __devis?: Pont };

// Runs inside the page of the site. The exact amounts are read by swapping, for one calculation, the function that rounds
// them for display. Nothing is sent: a quote made by the patron is neither a customer request nor an abandoned visit.
const PONT = `(() => {
  if (window.__devis) return;
  const D = window.__devis = {};
  trackAbandon = async () => {};
  submitEstimation = async () => {};
  saveDemandeToFirestore = async () => { if (D.fini) setTimeout(D.fini, 50); };
  D.pret = !db ? Promise.resolve(false) : db.collection('config').doc('tarifs').get().then(s => { const t = s.exists && s.data(); if (t && t.hydrocurage && t.hydrocurage.particulier && t.hydrocurage.particulier.base) { TARIFS = t; computeEstimation(); return true; } return false; }).catch(() => false);
  const v = id => { const e = document.getElementById(id); return e && e.value ? e.value.trim() : ''; };
  D.demarrer = () => { const b = document.getElementById('btn-start-estimation'); if (b) b.click(); };
  // The site keeps the length of the banks but not their line: it is read on the map itself
  const berges = () => { const l = []; try { if (state.travaux.has('berges') && window.__carte) window.__carte.eachLayer(x => { if (x instanceof L.Polyline && !(x instanceof L.Polygon) && /EAB308/i.test((x.options || {}).color || '')) { const p = x.getLatLngs(); if (p.length > 1 && p[0].lat !== undefined) l.push(p.map(c => [c.lng, c.lat])); } }); } catch (e) { /* no map */ } return l; };
  const lignes = () => {
    const f = fmtRange; let l = [];
    try { fmtRange = (a, b) => '§' + a + '|' + b; computeEstimation(); l = lastEstLines.map(x => ({ group: x.group, label: x.label, val: String(x.val) })); } finally { fmtRange = f; computeEstimation(); }
    return l;
  };
  const sortie = () => {
    const rend = {}; Object.keys((TARIFS.temps || {}).rendements || {}).concat(Object.keys(RENDEMENT_DEF)).forEach(k => { rend[k] = rendMoyen(k); });
    const sc = typeof selectedCoords !== 'undefined' && selectedCoords;
    return JSON.stringify({
      type_client: state.typeClient, zone_type: state.zoneType, travaux: [...state.travaux], acces: state.acces, surface_ha: state.surface || 0, perimetre_ml: state.perimetre || 0,
      adresse: v('adresse'), lat: state.lat || (sc ? sc[1] : null), lng: state.lng || (sc ? sc[0] : null), infos_sup: state.infosSup || '',
      prenom: v('c-prenom'), nom: v('c-nom'), email: v('c-email'), telephone: v('c-tel'), organisation: v('c-org'), ...clientDetails(),
      details: buildDetails(), lignes: lignes(), rendements: rend, heuresJour: (TARIFS.temps || {}).heuresJour || 7,
      geojson: state.geojson ? JSON.stringify(state.geojson) : null, zones_json: zonesPayloadJson(), acces_point: accesPointText(),
      berges_lignes: berges(),
      epandage: [...(state.epandageZonesHydro || []), ...(state.epandageZonesCurage || [])].map(z => z.geojson),
    });
  };
  D.lire = sortie;
  D.simuler = json => { const o = JSON.parse(json), base = D.base = D.base || JSON.parse(JSON.stringify({ ...state, travaux: null, ponds: [], zones: [] })); Object.assign(state, JSON.parse(JSON.stringify(base)), { faucEtangsForce: 0, surfFaucMesure: null, stockTypeHydro: null, stockTypeCurage: null }, o); state.travaux = new Set(o.travaux); return sortie(); };
  D.resume = () => JSON.stringify({ travaux: [...state.travaux].length, surface: Math.round((state.surface || 0) * 10000), berges: state.travaux.has('berges') ? state.lgBerges : 0, min: lastEstMin, max: lastEstMax, ttc: state.typeClient === 'particulier' });
})()`;
// Only the tool stays on screen
const HABILLAGE = '.navbar,.site-header,.site-footer,#cookie-banner,.est-test-banner,.page-hero,body>[role=status]{display:none!important}body{padding-top:0!important}';
// The page writes a visit as soon as it opens: its database can only be read here, and its audience and report scripts are left out
const GARDE = `<style>${HABILLAGE}</style><script>(() => { if (window.L) L.Map.addInitHook(function () { window.__carte = this; }); const f = window.firebase && firebase.firestore; if (!f) return; const rien = () => Promise.resolve({ id: '' }); f.CollectionReference.prototype.add = rien; for (const k of ['set', 'update', 'delete']) f.DocumentReference.prototype[k] = rien; })()</script>`;
export function preparerPage(html: string): string {
  const i = html.search(/<script[^>]*src="[^"]*js\/estimation\.js/), h = html.search(/<head[^>]*>/); if (i < 0 || h < 0) throw new Error('page inconnue');
  const page = html.slice(0, i) + GARDE + html.slice(i); return page.replace(/<head[^>]*>/, m => `${m}<base href="${DOSSIER}">`).replace(/<script[^>]*src="[^"]*js\/(stats|signaler)\.js[^>]*><\/script>/g, '');
}
// Read again at every opening, so an update of the site is used at once
export async function pageOutil(): Promise<string> { const r = await fetch(`${DOSSIER}estimation.html`, { cache: 'no-cache' }); if (!r.ok) throw new Error('site injoignable'); preparerOutil(); return preparerPage(await r.text()); }

export function brancher(w: Fenetre): Pont { w.eval(PONT); if (!w.__devis) throw new Error('pont absent'); return w.__devis; }
// The cookie question of the site makes no sense inside the app: answered "no" once, which also means no visitor id
const preparerOutil = () => { try { if (!localStorage.getItem('cookies_choice')) localStorage.setItem('cookies_choice', 'refused'); } catch { /* storage unavailable */ } };

// ── Hidden page, kept open to calculate ──
let moteurPret: Promise<{ pont: Pont; prixDuSite: boolean }> | null = null;
export function moteur(): Promise<{ pont: Pont; prixDuSite: boolean }> {
  moteurPret ??= new Promise<{ pont: Pont; prixDuSite: boolean }>((ok, ko) => {
    const f = document.createElement('iframe'), t = setTimeout(() => ko(new Error('Le site met trop de temps à répondre.')), 30000);
    f.title = 'Calcul du site'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1100px;height:800px;border:0;visibility:hidden';
    f.onload = async () => { try { const p = brancher(f.contentWindow as Fenetre); ok({ pont: p, prixDuSite: await p.pret }); } catch { ko(new Error('L\'outil du site a changé : le calcul automatique ne le reconnaît plus.')); } finally { clearTimeout(t); } };
    pageOutil().then(h => { f.srcdoc = h; document.body.appendChild(f); }, () => { clearTimeout(t); ko(new Error('Le site ne répond pas. Vérifie la connexion.')); });
  }).catch(e => { moteurPret = null; throw e; });
  return moteurPret;
}

// ── What the site gives → one record ──
const nb = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined), tx = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
export function lireLigne(l: { group?: string | null; label?: string; val?: string }): LigneSite {
  const val = l.val ?? '', groupe = l.group ?? 'autre', label = l.label ?? '', e = /^§([\d.e+-]+)\|([\d.e+-]+)/.exec(val);
  if (e) return { groupe, label, min: Number(e[1]), max: Number(e[2]) };
  if (/devis/i.test(val)) return { groupe, label, min: 0, max: 0, special: 'devis' }; if (/inclus|gratuit/i.test(val)) return { groupe, label, min: 0, max: 0, special: 'inclus' };
  const n = (val.replace(/[\s\u00a0\u202f]/g, '').match(/\d+(?:[.,]\d+)?/g) ?? []).map(x => Number(x.replace(',', '.'))); return { groupe, label, min: n[0] ?? 0, max: n[1] ?? n[0] ?? 0 };
}
// Outer rings of any GeoJSON, thinned to what a drawing needs
export function contours(g: unknown, max = 80): Pt[][] {
  const out: Pt[][] = [], anneau = (r: unknown) => { if (!Array.isArray(r) || r.length < 4) return; const p = r.slice(0, -1) as number[][], pas = Math.ceil(p.length / max); out.push(p.filter((_, i) => i % pas === 0).map(c => ({ lat: c[1], lng: c[0] }))); };
  const voir = (x: unknown) => { const o = x as { type?: string; features?: unknown[]; geometry?: unknown; coordinates?: unknown[] } | null; if (!o) return; if (o.type === 'FeatureCollection') o.features?.forEach(voir); else if (o.type === 'Feature') voir(o.geometry); else if (o.type === 'Polygon') anneau(o.coordinates?.[0]); else if (o.type === 'MultiPolygon') o.coordinates?.forEach(p => anneau((p as unknown[])[0])); };
  try { voir(typeof g === 'string' ? JSON.parse(g) : g); } catch { /* unreadable outline: no drawing */ } return out;
}
export const longueurM = (p: Pt[]): number => p.slice(1).reduce((a, q, i) => a + Math.hypot((q.lng - p[i].lng) * Math.cos((q.lat * Math.PI) / 180), q.lat - p[i].lat) * 111320, 0);
// Open lines (banks, ditches), with their length taken before thinning
export function traits(g: unknown, max = 80): { p: Pt[]; m: number }[] {
  const out: { p: Pt[]; m: number }[] = [], un = (r: unknown) => { if (!Array.isArray(r) || r.length < 2) return; const p = (r as number[][]).map(c => ({ lat: c[1], lng: c[0] })), pas = Math.ceil(p.length / max); out.push({ p: p.filter((_, i) => i % pas === 0 || i === p.length - 1), m: Math.round(longueurM(p)) }); };
  const voir = (x: unknown) => { const o = x as { type?: string; features?: unknown[]; geometry?: unknown; coordinates?: unknown[] } | null; if (!o) return; if (o.type === 'FeatureCollection') o.features?.forEach(voir); else if (o.type === 'Feature') voir(o.geometry); else if (o.type === 'LineString') un(o.coordinates); else if (o.type === 'MultiLineString') o.coordinates?.forEach(un); };
  try { voir(typeof g === 'string' ? JSON.parse(g) : g); } catch { /* unreadable line: no drawing */ } return out.filter(x => x.m > 0);
}
// Banks: the lines of the map. A request sent by a customer only carries their length: when it is the whole way round, the outline is the line.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- written by the site
function bergesDe(d: Record<string, any>, etangs: Forme[]): Forme[] {
  if (!(d.travaux ?? []).includes('berges')) return [];
  const l = (d.berges_lignes ?? []).flatMap((c: unknown) => traits({ type: 'LineString', coordinates: c })), vus = l.length ? l : traits(d.geojson);
  if (vus.length) return vus.map((x: { p: Pt[]; m: number }) => ({ t: 'berge', ...x }));
  const tours = etangs.map(e => [...e.p, e.p[0]]), total = tours.reduce((a, p) => a + longueurM(p), 0), dit = Number(d.details?.berges?.longueur_ml) || 0;
  return d.details?.berges?.mesure && total > 0 && Math.abs(dit - total) < total * 0.08 ? tours.map(p => ({ t: 'berge', p, m: Math.round(longueurM(p)) })) : [];
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- written by the site
export function versReleve(d: Record<string, any>, prixDuSite: boolean): Releve {
  const formes: Forme[] = contours(d.geojson).map(p => ({ t: 'etang', p })); let zones: { type?: string; geojson?: unknown }[] = []; try { zones = JSON.parse(d.zones_json || '{}').zones ?? []; } catch { /* none */ }
  zones.forEach(z => contours(z.geojson).forEach(p => formes.push({ t: /depot/.test(z.type ?? '') ? 'depot' : 'travail', p, nom: z.type })));
  [...(d.epandage ?? []), d.geojson_epandage_hydro, d.geojson_epandage_curage].filter(Boolean).forEach((g: unknown) => contours(g).forEach(p => formes.push({ t: 'depot', p, nom: 'vase' })));
  const lignes = bergesDe(d, formes.filter(x => x.t === 'etang')); if (lignes.length) formes.push(...lignes); else if (/fosse|riviere/.test(d.zone_type ?? '')) traits(d.geojson).forEach(x => formes.push({ t: 'fosse', ...x }));
  const e = String(d.acces_point ?? '').split(',').map(Number);
  return {
    profil: d.type_client ?? 'particulier', zone: d.zone_type ?? 'etang', travaux: d.travaux ?? [], acces: d.acces ?? 'moyen', surfaceM2: Math.round((nb(d.surface_ha) ?? 0) * 10000), perimetreM: Math.round(nb(d.perimetre_ml) ?? 0),
    adresse: tx(d.adresse), lat: nb(d.lat), lng: typeof d.lng === 'number' ? d.lng : undefined, note: tx(d.infos_sup),
    client: { nom: tx(d.organisation) ?? tx([d.prenom, d.nom].filter(Boolean).join(' ')), email: tx(d.email), tel: tx(d.telephone), siret: tx(d.siret), facturation: tx(d.adresse_facturation) },
    details: d.details ?? {}, lignes: (d.lignes ?? d.estimation_lines ?? []).map(lireLigne), rendements: d.rendements ?? {}, heuresJour: d.heuresJour ?? 7, prixDuSite, formes: formes.slice(0, 30), entree: e.length === 2 && e.every(Number.isFinite) && e[0] ? { lat: e[0], lng: e[1] } : undefined,
  };
}

// ── Saved request or typed notes → the state the tool would have ──
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- written by the site
export function etatDemande(d: Record<string, any>): Record<string, unknown> {
  const x = d.details ?? {}, h = x.hydrocurage ?? {}, c = x.curage ?? {}, f = x.faucardage ?? {}, b = x.berges ?? {}, bf = x['broyage-forestier'] ?? {}, br = x['broyage-roseaux'] ?? {}, li = x.fosse ?? x.riviere, o: Record<string, unknown> = {
    typeClient: d.type_client ?? 'particulier', zoneType: d.zone_type ?? 'etang', acces: d.acces ?? 'moyen', travaux: d.travaux ?? [], surface: nb(d.surface_ha) ?? 0, perimetre: nb(d.perimetre_ml) ?? 0, lat: d.lat ?? null, lng: d.lng ?? null, infosSup: d.infos_sup ?? '',
    epaisseurHydro: nb(h.epaisseur_cm), destinationVaseHydro: tx(h.destination_vase), stockTypeHydro: h.nature_terrain ?? null, distanceDepotHydro: nb(h.distance_depot_m), profVase: nb(c.prof_vase_cm), pctCurage: nb(c.pct_surface), destinationVase: tx(c.destination_vase), stockTypeCurage: nb(c.sacs_nombre) ? 'sac' : null,
    faucExport: tx(f.vegetation_coupee), surfFaucMesure: nb(f.surface_ha) ?? null, pctFauc: nb(f.pct_couverture), lgBerges: nb(b.longueur_ml), typeBerge: tx(b.type), surfBroyageForestier: nb(bf.surface_ha), densiteBroyage: tx(bf.densite), surfBroyageRoseaux: nb(br.surface_ha), sortieRoseaux: tx(br.devenir), fosseLongueurM: nb(li?.longueur_ml), fosseLargeurM: nb(li?.largeur_m),
  };
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
export function etatVisite(v: Visite): Record<string, unknown> {
  const dest = v.vase === 'evacuation' ? 'evacuation' : v.vase === 'aucun' ? 'none' : 'sur-place', stock = v.vase === 'sac' ? 'sac' : v.vase === 'terrain' ? 'champ' : null, ha = (v.surfaceM2 ?? 0) / 10000, export_ = { place: 'sur-place', tas: 'export-terrain', export: 'export-complet' }[v.coupe], o: Record<string, unknown> = {
    typeClient: v.profil, zoneType: 'etang', acces: v.acces, travaux: v.travaux as Travail[], surface: ha, lat: v.lat ?? null, lng: v.lng ?? null, infosSup: v.note ?? '', epaisseurHydro: v.epaisseurCm, profVase: v.epaisseurCm, pctCurage: 100, destinationVaseHydro: dest, destinationVase: dest, stockTypeHydro: stock, stockTypeCurage: stock,
    faucExport: export_, surfFaucMesure: (v.surfaceFaucM2 ?? v.surfaceM2 ?? 0) / 10000 || null, faucEtangsForce: v.nbEtangs ?? 1, lgBerges: v.lineaireM, typeBerge: v.berge as Berge, surfBroyageForestier: ha || undefined, densiteBroyage: v.densite, surfBroyageRoseaux: ha || undefined, sortieRoseaux: { place: 'broyage', tas: 'tas', export: 'export' }[v.coupe],
  };
  return Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined));
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- written by the site
export async function releveDemande(d: Record<string, any>): Promise<Releve> { const { pont, prixDuSite } = await moteur(), r = JSON.parse(pont.simuler(JSON.stringify(etatDemande(d)))); return versReleve({ ...d, details: { ...d.details, ...r.details }, lignes: r.lignes, rendements: r.rendements, heuresJour: r.heuresJour }, prixDuSite); }
