// What was changed in Henrri comes back into the quote here: lines, prices, VAT, title, customer.
// Hours, costs and group names live only in the app: they stay on the lines that are recognised.
import { calculer, type Chiffrage, type LigneFixe, type Poste } from './chiffrage';
import { majDepuisHenrri, pourHenrri, type DevisHenrri } from './henrri';

export interface LigneLue { type?: string | null; typeId?: number; description?: string | null; reference?: string | null; unite?: string | null; quantite?: number | null; pu?: number | null; total?: number | null; tva?: number | null; entete?: boolean; membre?: boolean; ajustement?: boolean }
export interface DevisLu extends DevisHenrri { sousTitre: string | null; supprime?: boolean; lignes: LigneLue[] }
// ici / la: what both sides looked like the last time they agreed. avant: what the last update replaced
export interface LienHenrri { id: number; le: string; ici?: string; la?: string; sig?: string; client?: string; aChoisir?: boolean; garde?: boolean; maj?: { le: string; changements: string[]; avant: Record<string, unknown> } }

const r2 = (n: number) => Math.round(n * 100) / 100, nf = (n: number, d = 2) => n.toLocaleString('fr-FR', { maximumFractionDigits: d }), e = (n: number) => `${nf(n)} €`;
const plat = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim(), net = (s?: string | null) => plat(s).toLowerCase();
export function texteHtml(s?: string | null): string {
  const E: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', sup2: '²', sup3: '³', euro: '€', rsquo: '’', deg: '°' };
  return (s ?? '').replace(/\r?\n/g, /<(br|p|div|li)\b/i.test(s ?? '') ? ' ' : '\n').replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (t, k: string) => (k[0] === '#' ? String.fromCodePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : E[k.toLowerCase()] ?? t))
    .split('\n').map(plat).filter(Boolean).join('\n');
}
const hache = (x: unknown) => { let h = 5381; for (const c of JSON.stringify(x)) h = (h * 33 + c.codePointAt(0)!) >>> 0; return h.toString(36); };

interface Vendue { texte: string; unite: string; quantite: number; pu: number; total: number; tva: number; groupe?: string }
// Groups made in Henrri: either the heading or its members count, whichever adds up to the total of the document
function vendues(d: DevisLu): Vendue[] {
  const vend = (l: LigneLue) => (l.type ? ['item', 'group', 'adjustment'].includes(l.type) : l.typeId === 3) || !!l.entete, somme = (f: (l: LigneLue) => boolean) => d.lignes.filter(l => vend(l) && f(l)).reduce((a, l) => a + (l.total ?? (l.quantite ?? 1) * (l.pu ?? 0)), 0);
  const membres = (l: LigneLue) => !l.entete, entetes = (l: LigneLue) => !l.membre && !l.ajustement, garde = Math.abs(somme(membres) - d.ht) <= Math.abs(somme(entetes) - d.ht) ? membres : entetes;
  const out: Vendue[] = []; let groupe: string | undefined, titre: string | undefined;
  for (const l of d.lignes) {
    const t = texteHtml(l.description);
    if (!vend(l)) { titre = (l.type === 'text' || l.typeId === 6) && t && t.length <= 70 && !/\n|\.$/.test(t) ? t : undefined; continue; }
    if (titre) { groupe = titre; titre = undefined; } if (!garde(l)) { if (l.entete && t) groupe = t.split('\n')[0]; continue; }
    const quantite = l.quantite ?? 1, brut = l.pu ?? 0, total = l.total ?? r2(quantite * brut); if (Math.abs(total) < .005) continue;
    const ref = /^ETSV-(\w+)-/.exec(l.reference ?? '')?.[1].toLowerCase(), unite = l.unite || (ref ? { m3: 'm³', m2: 'm²' }[ref] ?? ref : 'forfait');
    out.push({ texte: t || 'Ligne sans texte', unite, quantite: quantite || 1, pu: Math.abs(quantite * brut - total) <= .02 || !quantite ? (quantite ? brut : total) : total / quantite, total: r2(total), tva: l.tva ?? 20, groupe });
  }
  return out;
}

type Source = { genre: 'frais'; l: LigneFixe } | { genre: 'poste'; p: Poste } | { genre: 'jours' };
function ici(c: Chiffrage): (Vendue & { s: Source })[] {
  const g = [...new Set((c.postes ?? []).map(p => p.groupe))], s: Source[] = [...c.lignes.filter(l => l.montantHT).map(l => ({ genre: 'frais' as const, l })), ...(c.postes ? g.flatMap(n => c.postes!.filter(p => p.groupe === n && p.quantite && p.puHT)).map(p => ({ genre: 'poste' as const, p })) : [{ genre: 'jours' as const }])];
  return pourHenrri(c).lignes.filter(l => l.pu !== undefined).map((l, i) => ({ texte: l.description!.trim().slice(0, 1000), unite: l.unite!, quantite: l.quantite!, pu: l.pu!, total: r2(l.quantite! * l.pu!), tva: l.tva!, s: s[i] }));
}
export const empreinteIci = (c: Chiffrage) => { const p = pourHenrri(c); return hache([p.titre, p.sousTitre ?? '', c.tvaPct, p.lignes.filter(l => l.pu !== undefined).map(l => [l.description, l.unite, l.quantite, l.pu])]); };
export const empreinteLa = (d: DevisLu) => hache([d.titre, d.sousTitre, d.client, d.ht, d.ttc, d.lignes.map(l => [l.description, l.quantite, l.pu, l.total, l.tva])]);
// Seen in the list of quotes, without opening each one
export const signature = (d: DevisHenrri) => [d.modifie ?? '', d.ht, d.ttc, plat(d.titre), plat(d.client)].join('|');

// The same line on both sides: same words, else same figures, else same unit and a word in common
function paires<T extends Vendue>(a: T[], b: Vendue[]): Map<Vendue, T> {
  const out = new Map<Vendue, T>(), reste = new Set(a), t1 = (x: Vendue) => net(x.texte.split('\n')[0]), mots = (x: Vendue) => new Set(t1(x).split(/[^\p{L}\d]+/u).filter(m => m.length > 3)), egal = (x: number, y: number) => Math.abs(x - y) < .006;
  const regles: ((x: T, y: Vendue) => boolean)[] = [(x, y) => net(x.texte) === net(y.texte), (x, y) => t1(x) === t1(y) && net(x.unite) === net(y.unite), (x, y) => t1(x) === t1(y), (x, y) => net(x.unite) === net(y.unite) && egal(x.quantite, y.quantite) && egal(x.pu, y.pu), (x, y) => net(x.unite) === net(y.unite) && [...mots(x)].some(m => mots(y).has(m))];
  for (const r of regles) for (const y of b) if (!out.has(y)) { const x = [...reste].find(z => r(z, y)); if (x) { out.set(y, x); reste.delete(x); } }
  return out;
}
const couper = (t: string) => { const [libelle, ...r] = t.split('\n'); return { libelle, description: r.join('\n') || undefined }; };
const nouveau = (v: Vendue, groupe: string): Poste => ({ id: crypto.randomUUID(), groupe: v.groupe ?? groupe, ...couper(v.texte), unite: v.unite, quantite: v.quantite, puHT: v.pu, jours: /^jour/i.test(v.unite) ? v.quantite : 0, details: [] });
// A quote priced per day becomes itemised when Henrri holds more than days and fixed costs; its costs follow
function joursEnPoste(c: Chiffrage, v: Vendue): Poste {
  const h = v.quantite * c.heuresVendues, p = nouveau(v, 'Travaux');
  return { ...p, details: [...(c.personnes && c.coutHeure ? [{ id: crypto.randomUUID(), genre: 'main' as const, libelle: 'Main-d\'œuvre', unite: 'h', quantite: r2(h * c.personnes), prixHT: c.coutHeure }] : []), ...(c.carburantLh && c.prixLitre ? [{ id: crypto.randomUUID(), genre: 'carburant' as const, libelle: 'Carburant', unite: 'L', quantite: r2(h * c.carburantLh), prixHT: c.prixLitre }] : [])] };
}

export interface Retour { patch: Partial<Chiffrage>; changements: string[]; ecartHT: number } // ecartHT: what the app cannot hold, a discount on the whole document for instance
export function comparerHenrri(c: Chiffrage, d: DevisLu): Retour {
  const patch: Partial<Chiffrage> = {}, ch: string[] = [], a = ici(c), b = vendues(d), m = paires(a, b), titre = plat(d.titre);
  if (titre && net(titre) !== net((c.nom || 'Devis').slice(0, 150))) { patch.nom = titre; ch.push(`Nom : ${titre}`); }
  const lieu = /^Chantier\s*:\s*(.+)$/i.exec(plat(d.sousTitre))?.[1]; if (lieu && net(lieu) !== net(c.adresse) && !net(`Chantier : ${c.adresse}`).startsWith(net(d.sousTitre))) { patch.adresse = lieu; ch.push(`Lieu : ${lieu}`); }
  if (c.henrri?.client && d.client && net(c.henrri.client) !== net(d.client)) { patch.client = d.client; ch.push(`Client : ${d.client}`); }
  const taux = [...new Set(b.map(x => x.tva))], tva = taux.length === 1 ? taux[0] : d.ht ? Math.round((d.ttc / d.ht - 1) * 100000) / 1000 : c.tvaPct;
  if (b.length && Math.abs(tva - c.tvaPct) > .05) { patch.tvaPct = tva; ch.push(`TVA : ${nf(c.tvaPct)} % → ${nf(tva)} %${taux.length > 1 ? ' (plusieurs taux dans Henrri)' : ''}`); }
  const change = (x: typeof a[number], y: Vendue) => { const l: string[] = [], nom = x.texte.split('\n')[0], frais = x.s.genre === 'frais'; if (net(x.texte) !== net(y.texte) && x.s.genre !== 'jours') l.push(net(nom) === net(y.texte.split('\n')[0]) ? 'description modifiée' : `devient « ${y.texte.split('\n')[0]} »`); if (!frais && Math.abs(x.quantite - y.quantite) > .0011) l.push(`${nf(x.quantite)} → ${nf(y.quantite)} ${y.unite}`); if (Math.abs(x.total - y.total) > .05) l.push(!frais && Math.abs(x.pu - y.pu) > .005 ? `${e(x.pu)} → ${e(y.pu)} par ${y.unite}` : `${e(x.total)} → ${e(y.total)}`); return l.length ? `${nom} : ${l.join(', ')}` : ''; };
  const l: string[] = b.map(y => { const x = m.get(y); return x ? change(x, y) : `Ajouté : ${y.texte.split('\n')[0]}, ${e(y.total)}`; }).filter(Boolean), pris = new Set(m.values());
  a.filter(x => !pris.has(x)).forEach(x => l.push(`Retiré : ${x.texte.split('\n')[0]}, ${e(x.total)}`));
  if (l.length && b.length) {
    ch.push(...l); const js = b.find(y => m.get(y)?.s.genre === 'jours'), demi = js && Math.abs(js.quantite * 2 - Math.round(js.quantite * 2)) < 1e-6, frais: LigneFixe[] = [], simple = !c.postes && !!js && demi && b.every(y => m.has(y) || (y.unite === 'forfait' && y.quantite === 1)), postes: Poste[] = [];
    for (const y of b) {
      const x = m.get(y); if (x?.s.genre === 'frais') { frais.push(change(x, y) ? { ...x.s.l, libelle: y.texte, montantHT: y.total } : x.s.l); continue; }
      if (simple) { if (y !== js) frais.push({ id: crypto.randomUUID(), libelle: y.texte, montantHT: y.total }); continue; }
      if (x?.s.genre === 'poste') { const p = x.s.p, k = Math.abs(x.quantite - y.quantite) > .0011 ? y.quantite / x.quantite : 1; postes.push(change(x, y) ? { ...p, ...couper(y.texte), quantite: k === 1 ? p.quantite : y.quantite, puHT: Math.abs(x.total - y.total) > .05 ? y.pu : p.puHT, jours: r2(p.jours * k), details: k === 1 ? p.details : p.details.map(t => ({ ...t, quantite: r2(t.quantite * k) })), unite: y.unite } : p); }
      else postes.push(x ? joursEnPoste(c, y) : nouveau(y, postes.at(-1)?.groupe ?? 'Travaux'));
    }
    patch.lignes = [...frais, ...c.lignes.filter(x => !x.montantHT)];
    if (simple) { const x = m.get(js!)!; if (Math.abs(x.pu - js!.pu) > .0005) patch.prixJourHT = js!.pu; if (Math.abs(x.quantite - js!.quantite) > .001) { patch.methode = 'temps'; patch.joursDirects = js!.quantite; patch.imprevusPct = undefined; } }
    else patch.postes = [...postes, ...(c.postes ?? []).filter(p => !p.quantite || !p.puHT)]; // lines not priced yet were never sent: they wait here
  }
  return { patch, changements: ch, ecartHT: b.length ? r2(d.ht - calculer({ ...c, ...patch }).totalHT) : 0 };
}

export type Decision = { etat: 'rien' | 'pris' | 'choisir'; patch: Partial<Chiffrage> | null; retour: Retour };
const marque = (c: Chiffrage, d: DevisLu, p: Partial<Chiffrage>): LienHenrri => ({ ...c.henrri!, la: empreinteLa(d), ici: empreinteIci({ ...c, ...p }), sig: signature(d), client: d.client ?? undefined, aChoisir: undefined, garde: undefined });
// Changed only there: taken as is. Changed on both sides: the patron chooses
export function prendre(c: Chiffrage, d: DevisLu, r = comparerHenrri(c, d), le = new Date().toISOString()): Partial<Chiffrage> {
  const avant = Object.fromEntries(Object.keys(r.patch).map(k => [k, c[k as keyof Chiffrage] ?? null])); return { ...r.patch, ...majDepuisHenrri(c, d), henrri: { ...marque(c, d, r.patch), maj: { le, changements: r.changements.slice(0, 40), avant } } };
}
export const garder = (c: Chiffrage, d: DevisLu): Partial<Chiffrage> => ({ henrri: { ...marque(c, d, {}), garde: true } });
export function annuler(c: Chiffrage): Partial<Chiffrage> {
  const a = c.henrri?.maj?.avant; if (!a) return {}; const p = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v ?? undefined])) as Partial<Chiffrage>;
  return { ...p, henrri: { ...c.henrri!, ici: empreinteIci({ ...c, ...p }), maj: undefined, garde: true } };
}
export function decider(c: Chiffrage, d: DevisLu, le?: string): Decision {
  const h = c.henrri!, statut = majDepuisHenrri(c, d), r = comparerHenrri(c, d), la = empreinteLa(d);
  if (h.la === la) return { etat: 'rien', retour: r, patch: statut || h.sig !== signature(d) ? { ...statut, henrri: { ...h, sig: signature(d) } } : null };
  if (!r.changements.length) return { etat: 'rien', retour: r, patch: { ...statut, henrri: marque(c, d, {}) } };
  // Quotes sent before this existed have no mark: untouched since the sending means the change was made in Henrri
  const intact = h.ici ? h.ici === empreinteIci(c) && !h.garde : Date.parse(c.majLe) - Date.parse(h.le) < 120000;
  return intact ? { etat: 'pris', retour: r, patch: prendre(c, d, r, le) } : { etat: 'choisir', retour: r, patch: h.sig !== signature(d) || !h.aChoisir ? { ...statut, henrri: { ...h, sig: signature(d), aChoisir: true } } : statut };
}
