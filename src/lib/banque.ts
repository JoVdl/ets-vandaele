// Bank statements read on the device: any French bank export (CSV, Excel, OFX, QIF, CAMT.053).
// Operations are sorted by kind of expense and matched with the invoices. Nothing is sent anywhere but the sealed vault.
import type { Facture } from '../types';
import type { LigneFacture } from './factures';
import { ecartJours, plusJours } from './factures';
import { cleClient, nomClient } from './clients';

export interface Op { i: string; d: string; l: string; m: number; k: string; c?: Cat; f?: string[]; j?: true; n?: string; x?: string[]; a?: true } // x: invoices it does not pay, a: matched without asking; date, label, signed €, account, corrected kind, invoices paid, receipt in hand, who it is
export interface Banque { ops: Op[]; soldes: Record<string, { d: string; m: number }>; regles: Record<string, Cat>; maj?: string }
export const banqueDe = (v: Partial<Banque> | null): Banque => ({ ops: v?.ops ?? [], soldes: v?.soldes ?? {}, regles: v?.regles ?? {}, maj: v?.maj });
export interface Releve { ops: { d: string; l: string; m: number }[]; solde?: { d: string; m: number }; compte?: string; format: string; ignorees: number }

// ── Reading ──
export function lireMontant(s: string): number | undefined {
  let t = s.replace(/[\s\u00a0\u202f€]|EUR/gi, '').replace(/[−–]/g, '-'); if (!t) return undefined;
  const neg = /^\(.*\)$/.test(t) || /^-|-$/.test(t); t = t.replace(/[()+-]/g, '');
  if (!/^\d[\d.,']*$/.test(t)) return undefined;
  t = t.replace(/'/g, ''); const v = t.lastIndexOf(','), p = t.lastIndexOf('.'), dec = Math.max(v, p);
  // The last separator is the decimal one, unless it is alone and followed by exactly three digits after a dot
  const entier = dec < 0 || (v < 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) ? t.replace(/[.,]/g, '') : `${t.slice(0, dec).replace(/[.,]/g, '')}.${t.slice(dec + 1)}`;
  const n = Number(entier); return Number.isFinite(n) ? Math.round((neg ? -n : n) * 100) / 100 : undefined;
}
export function lireDate(s: string): string | undefined {
  const t = s.trim(); let a: string, m: string, j: string, r = /^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})(?!\d{2}$)/.exec(t);
  if (r && Number(r[2]) <= 12 && Number(r[1]) > 1990) [, a, m, j] = r; else { r = /^(\d{1,2})[-/. ](\d{1,2})[-/. '](\d{4}|\d{2})\b/.exec(t); if (!r) return undefined; [, j, m, a] = r; if (a.length === 2) a = `20${a}`; }
  const iso = `${a}-${m.padStart(2, '0')}-${j.padStart(2, '0')}`; return Number(m) >= 1 && Number(m) <= 12 && !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso ? iso : undefined;
}
const propre = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 140);
export function decouperCsv(t: string): string[][] {
  const tete = t.split(/\r?\n/).slice(0, 30).join('\n'), sep = [';', '\t', ',', '|'].map(s => [s, tete.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0], out: string[][] = []; let l: string[] = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c.trim()) { q = true; c = ''; } else if (x === sep) { l.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; l.push(c); out.push(l); l = []; c = ''; } else c += x; }
  if (c || l.length) { l.push(c); out.push(l); }
  return out.map(r => r.map(x => x.trim()));
}
const sans = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function lireLignes(L: string[][], format: string): Releve {
  const e = L.findIndex(r => { const s = r.map(sans); return s.some(x => /\bdate\b/.test(x)) && s.some(x => /montant|debit|credit|amount|somme/.test(x)); });
  let solde: Releve['solde'], compte: string | undefined, dernier: { d: string; m: number } | undefined, ignorees = 0;
  const avant = e >= 0 ? L.slice(0, e) : L.slice(0, 12), pied = L.slice(-4);
  for (const r of [...avant, ...pied]) { const t = r.filter(Boolean).join(' '), iban = /FR\d{2}[\d\s]{10,}[\dA-Z\s]*/.exec(t)?.[0].replace(/\s/g, ''), no = iban ?? /(?:compte|n°|num[ée]ro)[^\d]{0,25}(\d{6,14})/i.exec(t)?.[1]; if (no && !compte) compte = no.slice(iban && iban.length >= 27 ? -7 : -4).slice(0, iban && iban.length >= 27 ? 5 : 4).slice(-4);
    if (/solde/i.test(t) && !/ancien|pr[ée]c[ée]dent|initial/i.test(t)) { const d = /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.exec(t)?.[0], m = r.map(lireMontant).filter((x): x is number => x !== undefined).pop() ?? lireMontant(/[-+]?\d[\d\s\u00a0\u202f.]*,\d{2}(?=\s*(€|EUR|$))/.exec(t)?.[0] ?? ''); if (m !== undefined) solde ??= { d: (d && lireDate(d)) || '', m }; } }
  const col = { date: -1, debit: -1, credit: -1, montant: -1, solde: -1, sens: -1, lib: [] as number[] };
  if (e >= 0) L[e].map(sans).forEach((h, i) => {
    if (/date/.test(h)) { if (col.date < 0 || (/operation|compta/.test(h) && !/operation|compta/.test(sans(L[e][col.date])))) col.date = i; }
    else if (/solde|balance/.test(h)) col.solde = i; else if (/debit/.test(h)) col.debit = i; else if (/credit/.test(h)) col.credit = i;
    else if (/montant|amount|somme/.test(h)) { if (col.montant < 0) col.montant = i; } else if (/^sens$/.test(h)) col.sens = i;
    else if (/libelle|label|description|detail|motif|communication|nature|intitule|tiers|beneficiaire|contrepartie|informations? complement/.test(h) && !/categorie|type/.test(h)) col.lib.push(i);
  });
  if (e >= 0) { // a text column whose title says nothing known often holds the name of the other party
    const pris = [col.date, col.debit, col.credit, col.montant, col.solde, col.sens, ...col.lib], ech = L.slice(e + 1).filter(r => lireDate(r[col.date] ?? '')).slice(0, 60);
    L[e].map(sans).forEach((h, i) => { if (!pris.includes(i) && !/date|devise|currency|categorie|type|pointe|statut|reference|^n[°o]/.test(h) && new Set(ech.map(r => r[i] ?? '').filter(x => /[a-z]{3}/i.test(x))).size > ech.length * 0.3) col.lib.push(i); });
  }
  else { // no header: recognise the columns by what they hold
    const ech = L.filter(r => r.some(x => lireDate(x))).slice(0, 40), n = Math.max(0, ...ech.map(r => r.length)), part = (i: number, f: (x: string) => boolean) => ech.filter(r => f(r[i] ?? '')).length / Math.max(1, ech.length);
    for (let i = 0; i < n; i++) { if (col.date < 0 && part(i, x => !!lireDate(x)) > 0.8) col.date = i; else if (part(i, x => /[.,]\d{2}\b/.test(x) && lireMontant(x) !== undefined) > 0.8 && col.montant < 0) col.montant = i; else if (part(i, x => /[a-z]{3}/i.test(x)) > 0.6) col.lib.push(i); }
  }
  if (col.date < 0 || (col.montant < 0 && col.debit < 0 && col.credit < 0)) throw new Error('Je ne trouve pas les colonnes date et montant dans ce fichier');
  if (!col.lib.length) col.lib = (L[e] ?? L[0]).map((_, i) => i).filter(i => ![col.date, col.debit, col.credit, col.montant, col.solde, col.sens].includes(i));
  const ops: Releve['ops'] = [];
  for (const r of L.slice(e + 1)) {
    const d = lireDate(r[col.date] ?? ''); if (!d) { const suite = r.filter(Boolean); if (suite.length === 1 && ops.length && /[a-z]{3}/i.test(suite[0]) && lireMontant(suite[0]) === undefined && !/solde|total|page \d/i.test(suite[0]) && !ops[ops.length - 1].l.includes(propre(suite[0]))) { const o = ops[ops.length - 1]; o.l = propre(`${o.l} ${suite[0]}`); continue; } if (suite.length > 2 && !/solde|total/i.test(r.join(' '))) ignorees++; continue; }
    const v = (i: number) => (i >= 0 ? lireMontant(r[i] ?? '') : undefined), deb = v(col.debit), cre = v(col.credit); let m = v(col.montant);
    if (m === undefined || (!m && (deb || cre))) m = cre ? Math.abs(cre) : deb ? -Math.abs(deb) : undefined;
    if (m !== undefined && col.sens >= 0 && /^d/i.test(r[col.sens] ?? '')) m = -Math.abs(m);
    if (!m) { ignorees++; continue; }
    const parts = [...new Set(col.lib.map(i => propre(r[i] ?? '')).filter(Boolean))], l = propre(parts.filter((x, i) => !parts.some((y, k) => k !== i && y.length > x.length && y.includes(x))).join(' ')) || 'Sans libellé';
    if (/^(ancien |nouveau )?solde\b/i.test(l)) continue;
    ops.push({ d, l, m }); const s = v(col.solde); if (s !== undefined && (!dernier || d > dernier.d)) dernier = { d, m: s };
  }
  const fin = ops.reduce((a, o) => (o.d > a ? o.d : a), '');
  if (solde && !solde.d) solde.d = fin;
  return { ops, solde: solde ?? dernier, compte, format, ignorees };
}
function lireOfx(t: string): Releve {
  const v = (b: string, n: string) => propre((new RegExp(`<${n}>([^<\\r\\n]*)`, 'i').exec(b)?.[1] ?? '').replace(/&amp;/g, '&')), ops = [...t.matchAll(/<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi)].flatMap(([, b]) => { const d = lireDate(v(b, 'DTPOSTED').slice(0, 8)), m = lireMontant(v(b, 'TRNAMT')), n = v(b, 'NAME'), o = v(b, 'MEMO'); return d && m ? [{ d, m, l: propre(o && !n.includes(o) ? (o.includes(n) ? o : `${n} ${o}`) : n) || 'Sans libellé' }] : []; });
  const b = /<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|<AVAILBAL>|$)/i.exec(t)?.[1] ?? '', m = lireMontant(v(b, 'BALAMT')), d = lireDate(v(b, 'DTASOF').slice(0, 8));
  return { ops, solde: m !== undefined && d ? { d, m } : undefined, compte: v(t, 'ACCTID').slice(-4) || undefined, format: 'OFX', ignorees: 0 };
}
function lireQif(t: string): Releve {
  const ops = t.split(/^\^/m).flatMap(b => { const v = (c: string) => propre(new RegExp(`^${c}(.*)$`, 'm').exec(b)?.[1] ?? ''), d = lireDate(v('D')), m = lireMontant(v('T')); return d && m ? [{ d, m, l: propre([...new Set([v('P'), v('M')])].join(' ')) || 'Sans libellé' }] : []; });
  return { ops, format: 'QIF', ignorees: 0 };
}
function lireCamt(t: string): Releve {
  const v = (b: string, n: string) => new RegExp(`<(?:\\w+:)?${n}(?:\\s[^>]*)?>([^<]*)`).exec(b)?.[1] ?? '', blocs = (n: string) => [...t.matchAll(new RegExp(`<(?:\\w+:)?${n}>([\\s\\S]*?)</(?:\\w+:)?${n}>`, 'g'))].map(x => x[1]), signe = (b: string) => (/DBIT/.test(v(b, 'CdtDbtInd')) ? -1 : 1);
  const ops = blocs('Ntry').flatMap(b => { const d = lireDate(v(/<(?:\w+:)?BookgDt>[\s\S]*/.exec(b)?.[0] ?? '', 'Dt')), m = lireMontant(v(b, 'Amt')), l = propre([...new Set([...b.matchAll(/<(?:\w+:)?(?:Nm|Ustrd|AddtlNtryInf)>([^<]*)/g)].map(x => x[1]))].join(' ').replace(/&amp;/g, '&')); return d && m ? [{ d, m: m * signe(b), l: l || 'Sans libellé' }] : []; });
  const s = blocs('Bal').find(b => /CLBD/.test(b)), m = s ? lireMontant(v(s, 'Amt')) : undefined, d = s && lireDate(v(s, 'Dt') || /\d{4}-\d{2}-\d{2}/.exec(s)?.[0] || '');
  return { ops, solde: s && m !== undefined && d ? { d, m: m * signe(s) } : undefined, compte: v(t, 'IBAN').slice(-6, -2) || undefined, format: 'CAMT', ignorees: 0 };
}
export async function lireReleve(nom: string, o: Uint8Array): Promise<Releve> {
  let r: Releve;
  if (/\.pdf$/i.test(nom) || (o[0] === 37 && o[1] === 80)) throw new Error('Un relevé PDF ne garde pas les colonnes. Dans ta banque, choisis l\'export Excel, CSV ou OFX.');
  if (/\.(xlsx?|xlsm|ods)$/i.test(nom) || (o[0] === 80 && o[1] === 75) || (o[0] === 0xD0 && o[1] === 0xCF)) {
    const X = await import('xlsx'), w = X.read(o, { type: 'array', cellDates: true, sheetRows: 12000 }), lus = w.SheetNames.flatMap(n => { const s = w.Sheets[n]; for (const [k, c] of Object.entries(s) as [string, import('xlsx').CellObject][]) if (k[0] !== '!' && c.t === 'n') c.w = String(c.v); else if (k[0] !== '!' && c.t === 'd' && c.v instanceof Date) c.w = new Date(c.v.getTime() + 12 * 36e5).toISOString().slice(0, 10); try { return [lireLignes(X.utils.sheet_to_json<string[]>(s, { header: 1, raw: false, defval: '' }).map(x => x.map(String)), 'Excel')]; } catch { return []; } });
    if (!lus.length) throw new Error('Je ne trouve pas les colonnes date et montant dans ce fichier');
    r = lus.sort((a, b) => b.ops.length - a.ops.length)[0];
  } else {
    let t: string; try { t = new TextDecoder('utf-8', { fatal: true }).decode(o); } catch { t = new TextDecoder('windows-1252').decode(o); }
    t = t.replace(/^\ufeff/, '');
    r = /<OFX>|<STMTTRN>/i.test(t) ? lireOfx(t) : /<(\w+:)?BkToCstmr|<(\w+:)?Ntry>/.test(t) ? lireCamt(t) : /^!Type:/m.test(t) ? lireQif(t) : lireLignes(decouperCsv(t), 'CSV');
  }
  if (!r.ops.length) throw new Error('Aucune opération trouvée dans ce fichier');
  return r;
}

// Adds a statement without ever counting an operation twice: for one account, day and amount, only what exceeds what is known.
// Works when two exports overlap, even from two formats that word things differently.
export function ajouterReleve(b: Banque, r: Releve, compte: string): { banque: Banque; neuves: number; deja: number; completees: number } {
  const cle = (o: { d: string; m: number }) => `${compte}|${o.d}|${Math.round(o.m * 100)}`, connus = new Map<string, number>(), vus = new Map<string, number>(), neuves: Op[] = [];
  for (const o of b.ops) if (o.k === compte) connus.set(cle(o), (connus.get(cle(o)) ?? 0) + 1);
  const mieux = new Map<string, string>(); // a richer export of the same period completes the labels
  for (const o of r.ops) { const k = cle(o), n = (vus.get(k) ?? 0) + 1; vus.set(k, n); if (n > (connus.get(k) ?? 0)) neuves.push({ i: `${k}|${n}`, d: o.d, l: o.l, m: o.m, k: compte }); else mieux.set(`${k}|${n}`, o.l); }
  let completees = 0; const rang = new Map<string, number>(), ops = b.ops.map(o => { if (o.k !== compte) return o; const k = cle(o), n = (rang.get(k) ?? 0) + 1; rang.set(k, n); const l = mieux.get(`${k}|${n}`); if (!l || !anonyme(o.l) || anonyme(l)) return o; completees++; return { ...o, l }; });
  const s = b.soldes[compte], solde = r.solde && (!s || r.solde.d >= s.d) ? r.solde : s;
  return { banque: { ...b, ops: [...ops, ...neuves].sort((x, y) => y.d.localeCompare(x.d)), soldes: solde ? { ...b.soldes, [compte]: solde } : b.soldes }, neuves: neuves.length, deja: r.ops.length - neuves.length, completees };
}

// ── Kinds of income and expense ──
export type Cat = 'client' | 'aide' | 'carburant' | 'salaires' | 'social' | 'impots' | 'assurance' | 'emprunt' | 'location' | 'materiel' | 'transport' | 'telecom' | 'honoraires' | 'banque' | 'fournitures' | 'repas' | 'associe' | 'interne' | 'autre';
export const CATS: Record<Cat, { nom: string; c: string }> = {
  client: { nom: 'Clients', c: '#2E9E5B' }, aide: { nom: 'Aides et remboursements', c: '#7DBE8E' }, carburant: { nom: 'Carburant et lubrifiants', c: '#E8871E' }, salaires: { nom: 'Salaires', c: '#4C6FD9' }, social: { nom: 'Charges sociales', c: '#8A7BE0' }, impots: { nom: 'Impôts et TVA', c: '#C2453B' }, assurance: { nom: 'Assurances', c: '#2F9CB5' }, emprunt: { nom: 'Prêts et crédit-bail', c: '#A5567F' }, location: { nom: 'Location d\'engins', c: '#D9A62B' }, materiel: { nom: 'Matériel et réparations', c: '#7A6A58' }, transport: { nom: 'Transport et péages', c: '#5B8C9E' }, telecom: { nom: 'Téléphone, internet, logiciels', c: '#5AA7E8' }, honoraires: { nom: 'Comptable et honoraires', c: '#9C7BC8' }, banque: { nom: 'Frais bancaires', c: '#8C9691' }, fournitures: { nom: 'Fournitures et achats', c: '#B98B5E' }, repas: { nom: 'Repas et hôtels', c: '#E07A6B' }, associe: { nom: 'Patron et associés', c: '#6B8E4E' }, interne: { nom: 'Entre tes comptes', c: '#B8C1BD' }, autre: { nom: 'À classer', c: '#C9CFCC' },
};
const REGLES: [Cat, RegExp][] = [
  ['banque', /\b(frais|commissions?|cions?|cotis(ation)? (carte|offre|compte|convention|option)|agios|interets debiteurs|int debiteurs|tenue de compte|rejet|lettre info compte)\b/], ['interne', /virement interne|compte a compte|vir(ement)? entre comptes|epargne|livret/],
  ['social', /urssaf|\bmsa\b|agrica|pro ?btp|cibtp|conges payes|agirc|arrco|humanis|ag2r|klesia|malakoff|mutuelle|prevoyance|retraite|cotisations? sociales/], ['impots', /dgfip|impots?\b|\btva\b|tresor public|\bcfe\b|taxe|douane|finances publiques|\bsie\b|amende|antai/],
  ['salaires', /salaire|paie\b|\bpaye\b|acompte sal/], ['repas', /\bhotel|\bibis\b|\bb ?b hotels?\b|booking|airbnb|formule 1|campanile|kyriad|premiere classe|\bgite\b/],
  ['transport', /sanef|autoroute|peage|\bulys\b|\bvinci\b|\baprr\b|\barea\b|\basf\b|cofiroute|\balis\b|\ba\d+ alienor|\batmb\b|\bescota\b|\bsaprr\b|\bsncf\b|\bratp\b|\buber\b(?! eats)|\btaxi|blablacar|ouigo|flixbus|\bbolt\b|transports?\b|chronopost|la poste|colissimo|mondial relay|\bgls\b|\bdhl\b|\bups\b|ferry|eurotunnel|parking|\bindigo\b|\beffia\b/],
  ['carburant', /carburant|lubrifiant|fioul|gasoil|\bgnr\b|\btotal(energies)?\b|\besso\b|\bshell\b|\bavia\b|dac\b|\bstation\b|\bbp\b|petrole|\bpetro\b|\brelais (?!h)|\brel\b|multi energies|\beni\b|\bagip\b|\bq8\b|as24|dyneff|\belan\b/],
  ['assurance', /assurance|\baxa\b|groupama|allianz|\bmaaf\b|\bmma\b|generali|\bsmabtp\b|pacifica|\bgan\b|\bmacif\b|\bmaif\b/], ['emprunt', /\bpret\b|emprunt|echeance|credit[ -]bail|leasing|\blld\b|\bloa\b|locam|grenke|financement|lixxbail|cofidis|sofinco/],
  ['materiel', /orangemarine|\bpieces?\b|piecesur|garage|pneu|hydraul|komatsu|\bjcb\b|kubota|norauto|feu vert|euromaster|\bagri|agricole|motocul|tracteur|\bmeca|reparation|roulement|courroie|oscaro|autodoc|mister auto|\bhatz\b|motoren|leroy|brico|tecnomat|weldom|castorama|bigmat|point p\b|\bcedeo\b|\brexel\b|wurth|manutan|go ?tronic|reolink|amazon|\bebay\b|vevor|aliexpress|temu|cdiscount|mano ?mano|conrad|flexible|distri concept|cardan|\binox\b|outillage|\baccastillage/],
  ['location', /loxam|kiloutou|\bloueur|location|\bduma\b|\bhertz\b|regis|europcar|\bavis\b|rent a car|\bada\b/],
  ['telecom', /\borange\b|\bsfr\b|bouygues|\bfree\b|\bovh\b|o2switch|\bionos\b|google|microsoft|apple|adobe|henrri|telecom|openai|anthropic|claude|github|amz digital|amazon digital|prime video|netflix|spotify|canva|dropbox|\bnotion\b|metricool|dematis/], ['honoraires', /expert|comptab|fiducia|cerfrance|avocat|notaire|huissier|\bcogep\b|\bkpmg\b|execo|greffe/],
  ['repas', /restaurant|\bresto|brasserie|trattoria|pizz|kebab|naan|sushi|\btacos|bistro|\bcafe\b|creperie|\bareas\b|autogrill|mc ?do|burger|\bkfc\b|quick\b|subway|\bpaul\b|uber eats|deliveroo|boulang|carrefour|leclerc|auchan|intermarche|lidl|\baldi\b|super u\b|hyper u\b|\bu express\b|monoprix|franprix|casino|\bcoop\b/], ['fournitures', /decathlon|gamm vert|jardiland|truffaut|\baction\b|\bgifi\b|\bcentrakor\b|\bikea\b|\bbut\b|darty|boulanger|bureau vallee|\bfnac\b/],
  ['associe', /compte courant associe|associe|prelevement personnel|remuneration gerant/], ['aide', /remboursement|\bavoir\b|subvention|\baide\b|\bindemnit/],
];
const VIDE = /\b(factures cartes payees|prelevements europeens emis|autres virements (recus|emis)|domiciliations d effets.*|commissions et frais divers|echeance credits|carte|cb|paiement|achat|prlv|prelevement|sepa|europeen|vir(ement)?s?|inst(antane)?e?|recu|emis|net|faveur|web|core|b2b|releve|domicil|remises?|cheques?|au|re|ref|motif|facture|fact|fac|numero|no|n|du|de|des|la|le|les|en|par|pour|eur|fr|com|sarl|sas|sa|ets|m|mme|mr|x+)\b/g;
// Shops whose name starts with a figure would otherwise vanish with the card and reference numbers
export const marchand = (l: string) => cleClient(l).replace(/\b\d+(?=[a-z]{5})/g, '').replace(/\b\S*\d\S*\b/g, ' ').replace(VIDE, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
export const anonyme = (l: string) => { const m = marchand(l); return m === '' || m === 'lcr'; }; // transfers and direct debits exported without the other party's name
// What a correction is remembered by: the merchant, or the exact amount when the bank gives no name (never a round one, too common)
export const cleOp = (o: Pick<Op, 'l' | 'm'>) => (anonyme(o.l) ? (o.m % 50 ? `=${o.m.toFixed(2)}` : '') : marchand(o.l));
export function catDe(o: Op, regles: Record<string, Cat>): Cat {
  if (o.c) return o.c; if (o.f?.length) return 'client';
  const cle = cleOp(o), r = cle ? regles[cle] : undefined; if (r) return r;
  const t = cleClient(o.l), c = REGLES.find(([k, x]) => (o.m < 0 ? k !== 'aide' : ['interne', 'aide', 'impots', 'assurance', 'associe'].includes(k)) && x.test(t))?.[0];
  return c ? (o.m > 0 && (c === 'impots' || c === 'assurance') ? 'aide' : c) : o.m > 0 ? 'client' : 'autre';
}
// Readable name: who was given, else the shop without the card number and dates, else what kind of movement it is
export function titreOp(o: Op, noms: Map<string, string>): string {
  const cle = cleOp(o), n = o.n ?? (cle ? noms.get(cle) : undefined); if (n) return n;
  if (anonyme(o.l)) return /ch(e|è)que/i.test(o.l) ? 'Chèque' : /lcr|effet/i.test(o.l) ? 'Traite (LCR)' : /pr(e|é)l|prlv/i.test(o.l) ? 'Prélèvement sans nom' : /vir/i.test(o.l) ? (o.m > 0 ? 'Virement reçu sans nom' : 'Virement envoyé sans nom') : o.l;
  const t = o.l.replace(/^CARTE\s+\S+\s+\d{2}\/\d{2}\s+/i, '').replace(/\s*(FACTURES CARTES PAYEES|COMMISSIONS ET FRAIS DIVERS|ECHEANCE CREDITS|PRELEVEMENTS EUROPEENS EMIS|AUTRES VIREMENTS (RECUS|EMIS))\s*$/i, '').replace(/^(LMW|MP|UEP|ADEO|SumUp) ?\*/i, '').replace(/^(PRLV|PRELEVEMENT)( SEPA| EUROPEEN)?( B2B)? /i, '').trim() || o.l;
  return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'./-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : t;
}
export const nomsConnus = (ops: Op[]) => { const m = new Map<string, string>(); for (const o of ops) if (o.n) { const k = cleOp(o); if (k && !m.has(k)) m.set(k, o.n); } return m; };

// ── Payments received and invoices ──
export interface Rapprochement { op: Op; lignes: LigneFacture[]; sur: boolean; pourquoi: string }
// An invoice paid according to Henrri but whose transfer is unknown is still looked for, at its full amount
const aTrouver = (l: LigneFacture): LigneFacture => (l.facture.payeEstime ? { ...l, reste: l.facture.montant } : l), cherchee = (l: LigneFacture) => (l.statut !== 'payee' || !!l.facture.payeEstime) && aTrouver(l).reste > 1;
export const mots = (l: Pick<LigneFacture, 'chantier'> & { facture?: Facture }) => [...new Set(cleClient(`${nomClient(l.chantier) ?? ''} ${l.chantier.nom} ${l.facture?.henrri?.client ?? ''}`).split(' '))].filter(m => m.length > 3 && !/^(curage|broyage|lac|etang|travaux|chantier|mairie|commune|faucardage|berges|pour|avec|entretien)$/.test(m));
const cite = (o: Op, l: LigneFacture) => { const t = ` ${cleClient(`${o.l} ${/probable|confirmer/i.test(o.n ?? '') ? '' : o.n ?? ''}`)} `; // a guessed name proves nothing
  const no = l.facture.numero && cleClient(l.facture.numero); return (!!no && no.length > 2 && t.replace(/ /g, '').includes(no.replace(/ /g, ''))) || mots(l).some(m => t.includes(` ${m} `)) || (!!l.chantier.client && t.includes(` ${cleClient(l.chantier.client)} `)); };
export function rapprocher(ops: Op[], lignes: LigneFacture[]): Rapprochement[] {
  const libres = ops.filter(o => o.m > 0 && !o.f && (!o.c || o.c === 'client')).sort((a, b) => a.d.localeCompare(b.d)), dues = lignes.filter(cherchee).map(aTrouver), pris = new Set<string>(), out: Rapprochement[] = [];
  const egal = (a: number, b: number) => Math.abs(a - b) < 0.02, possible = (o: Op, l: LigneFacture) => !pris.has(l.key) && !o.x?.includes(l.key) && l.facture.date <= o.d && ecartJours(l.facture.date, o.d) < 400;
  const poser = (op: Op, ls: LigneFacture[], sur: boolean, pourquoi: string) => { ls.forEach(l => pris.add(l.key)); out.push({ op, lignes: ls, sur, pourquoi }); };
  const reste: Op[] = [];
  for (const o of libres) { const l = dues.filter(x => possible(o, x) && egal(x.reste, o.m)), c = l.filter(x => cite(o, x)); if (c.length === 1) poser(o, c, true, 'même montant, même client'); else reste.push(o); }
  for (const o of reste) {
    const l = dues.filter(x => possible(o, x) && egal(x.reste, o.m));
    if (l.length) { poser(o, [l.sort((a, b) => a.facture.date.localeCompare(b.facture.date))[0]], false, l.length > 1 ? `même montant que ${l.length} factures` : 'même montant, client à confirmer'); continue; }
    // Rounded on one side only: a few cents or euros apart, never more than 1 %
    const p = dues.filter(x => possible(o, x) && Math.abs(x.reste - o.m) <= Math.min(20, Math.max(1, x.reste * 0.01))).sort((x, y) => Number(cite(o, y)) - Number(cite(o, x)) || Math.abs(x.reste - o.m) - Math.abs(y.reste - o.m))[0];
    if (p) { poser(o, [p], false, `${cite(o, p) ? 'même client, ' : ''}${Math.abs(p.reste - o.m).toFixed(2).replace('.', ',')} € d'écart`); continue; }
    // One transfer for two or three invoices of the same client
    const g = dues.filter(x => possible(o, x) && cite(o, x) && x.reste < o.m).slice(0, 14); let trouve: LigneFacture[] | undefined;
    for (let a = 0; a < g.length && !trouve; a++) for (let b = a + 1; b < g.length && !trouve; b++) { if (egal(g[a].reste + g[b].reste, o.m)) trouve = [g[a], g[b]]; for (let c = b + 1; c < g.length && !trouve; c++) if (egal(g[a].reste + g[b].reste + g[c].reste, o.m)) trouve = [g[a], g[b], g[c]]; }
    if (trouve) poser(o, trouve, false, `la somme de ${trouve.length} factures du même client`);
  }
  return out.sort((a, b) => Number(b.sur) - Number(a.sur) || b.op.d.localeCompare(a.op.d));
}
// Names another customer, and not this one
const pourAutre = (o: Op, l: LigneFacture, lignes: LigneFacture[]) => !cite(o, l) && lignes.some(y => y.chantier.id !== l.chantier.id && (nomClient(y.chantier) ?? y.chantier.nom) !== (nomClient(l.chantier) ?? l.chantier.nom) && cite(o, y));
// Certain enough to be written without asking: a real invoice, the amount to the cent, and either the customer's name on
// the transfer or nothing else of that amount anywhere. Everything else is a question.
export function automatiques(propositions: Rapprochement[], ops: Op[], lignes: LigneFacture[], anciennes: Map<string, string>): Rapprochement[] {
  const memeMontant = (a: number, b: number) => Math.abs(a - b) < 0.02;
  return propositions.filter(({ op, lignes: ls, sur }) => {
    const l = ls[0]; if (ls.length !== 1 || l.aFaire || l.simple || !(l.facture.henrri || l.facture.numero) || !memeMontant(l.reste, op.m) || anciennes.has(op.i) || ecartJours(l.facture.date, op.d) > 200) return false;
    return sur || (!pourAutre(op, l, lignes) && lignes.filter(y => memeMontant(y.reste, op.m) || memeMontant(y.facture.montant, op.m)).length === 1 && ops.filter(o => o.m > 0 && memeMontant(o.m, op.m) && Math.abs(ecartJours(l.facture.date, o.d)) < 400).length === 1);
  });
}
// Transfers that may have paid this invoice, the closest first. Those that belong to someone else are left out.
export interface Candidat { op: Op; ecart: number; pourquoi: string; points: number }
const sommeTexte = (n: number) => `${Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const libre = (o: Op, l: LigneFacture, anciennes: Map<string, string>) => o.m > 0 && (!o.f?.length || o.f.every(k => k === `${l.chantier.id}:avance`)) && (!anciennes.has(o.i) || anciennes.get(o.i) === l.key);
export function approchants(ligne: LigneFacture, ops: Op[], lignes: LigneFacture[], anciennes: Map<string, string>, regles: Record<string, Cat>): Candidat[] {
  const l = ligne.statut === 'payee' ? { ...ligne, reste: ligne.facture.montant } : ligne, du = l.reste, out: Candidat[] = []; if (du <= 1) return out;
  const autres = lignes.filter(y => y.key !== l.key && y.chantier.id !== l.chantier.id && cherchee(y)).map(aTrouver);
  for (const o of ops) {
    if (!libre(o, l, anciennes) || (o.f && !o.f.length) || o.x?.includes(l.key) || catDe(o, regles) !== 'client') continue;
    const j = ecartJours(l.facture.date, o.d); if ((j < -60 && o.d < plusJours(l.chantier.dateDebut, -30)) || j > 400 || pourAutre(o, l, lignes)) continue;
    const ecart = Math.round((o.m - du) * 100) / 100, pct = Math.abs(ecart) / du, exact = Math.abs(ecart) < 0.02, nom = cite(o, l);
    if (!exact && !nom && (pct > 0.06 || autres.some(y => Math.abs(y.reste - o.m) < 0.02 && y.facture.date <= o.d))) continue;
    if (nom && (o.m > du * 1.1 || o.m < du * 0.05)) continue;
    const points = (exact ? 6 : pct <= 0.01 ? 4 : pct <= 0.06 ? 3 : 1) + (nom ? 3 : 0) + (j >= 0 && j <= 120 ? 1 : 0);
    out.push({ op: o, ecart, points, pourquoi: [exact ? 'même montant' : `${sommeTexte(ecart)} de ${ecart < 0 ? 'moins' : 'plus'}${ecart < 0 && Math.abs(pct - 0.05) < 0.0015 ? ' (5 %, retenue de garantie ?)' : ''}`, nom ? 'nom du client' : '', j < 0 ? 'reçu avant la facture' : ''].filter(Boolean).join(', ') });
  }
  return out.sort((a, b) => b.points - a.points || Math.abs(a.ecart) - Math.abs(b.ecart) || a.op.d.localeCompare(b.op.d));
}
// Invoices left without an answer get their closest transfer as a question, each transfer being used once
export function avecApprochants(propositions: Rapprochement[], ops: Op[], lignes: LigneFacture[], anciennes: Map<string, string>, regles: Record<string, Cat>): Rapprochement[] {
  const faits = new Set(propositions.flatMap(p => p.lignes.map(l => l.key))), pris = new Set(propositions.map(p => p.op.i));
  const tous = lignes.filter(l => !l.aFaire && cherchee(l) && !faits.has(l.key)).map(aTrouver).flatMap(l => approchants(l, ops, lignes, anciennes, regles).filter(c => c.points >= 4).map(c => ({ l, c }))).sort((a, b) => b.c.points - a.c.points || Math.abs(a.c.ecart) - Math.abs(b.c.ecart)), out = [...propositions];
  for (const { l, c } of tous) if (!faits.has(l.key) && !pris.has(c.op.i)) { faits.add(l.key); pris.add(c.op.i); out.push({ op: c.op, lignes: [l], sur: false, pourquoi: c.pourquoi }); }
  return out;
}
// What would stay due if this transfer paid these invoices: above one per cent, the person says whether it is a deposit
export const resteApres = (p: Pick<Rapprochement, 'op' | 'lignes'>) => { const du = p.lignes.reduce((a, l) => a + l.reste, 0), r = Math.round((du - p.op.m) * 100) / 100; return p.lignes.length === 1 && !p.lignes[0].facture.payeEstime && p.lignes[0].statut !== 'payee' && r > Math.max(1, Math.min(20, du * 0.01)) ? r : 0; };
// Invoices ticked as paid before the import: linked for information, so that the money is not shown as unexplained
export function dejaPointees(ops: Op[], lignes: LigneFacture[]): Map<string, string> {
  const out = new Map<string, string>(), pris = new Set<string>();
  for (const o of ops) if (o.m > 0 && !o.f) { const l = lignes.find(x => x.statut === 'payee' && !x.facture.payeEstime && !o.x?.includes(x.key) && !pris.has(x.key) && Math.abs(x.facture.montant - o.m) < 0.02 && x.facture.date <= o.d); if (l) { out.set(o.i, l.key); pris.add(l.key); } }
  return out;
}

// Where each invoice stands once the statements are read. `propose`: already offered for confirmation, so listed nowhere else.
export interface SuiviFactures { payees: { l: LigneFacture; recu: Op[] }[]; attente: LigneFacture[]; aFacturer: LigneFacture[]; payesSansFacture: LigneFacture[]; inconnus: Op[] }
export function suivreFactures(ops: Op[], lignes: LigneFacture[], sans: LigneFacture[], propositions: Rapprochement[], anciennes: Map<string, string>, regles: Record<string, Cat>): SuiviFactures {
  const recu = new Map<string, Op[]>(), mettre = (k: string, o: Op) => { // paid before its invoice existed: goes to the invoice made since
    const c = /^(.*):avance$/.exec(k)?.[1], x = c && !sans.some(l => l.key === k) ? lignes.find(l => l.chantier.id === c)?.key ?? k : k; recu.set(x, [...(recu.get(x) ?? []), o]); }; for (const o of ops) if (o.m > 0) { o.f?.forEach(k => mettre(k, o)); const a = anciennes.get(o.i); if (a) mettre(a, o); }
  const pro = new Set(propositions.flatMap(p => p.lignes.map(l => l.key))), proOps = new Set(propositions.map(p => p.op.i)), debut = ops.reduce((a, o) => (o.d < a ? o.d : a), '9999');
  return {
    payees: lignes.filter(l => l.statut === 'payee' && (recu.has(l.key) || (l.facture.payeLe ?? l.facture.date) >= debut)).map(l => ({ l, recu: recu.get(l.key) ?? [] })),
    attente: lignes.filter(l => l.statut !== 'payee' && !pro.has(l.key)).sort((a, b) => a.facture.date.localeCompare(b.facture.date)),
    aFacturer: sans.filter(l => l.reste > 1 && !pro.has(l.key)).sort((a, b) => b.reste - a.reste), payesSansFacture: sans.filter(l => l.reste <= 1),
    inconnus: ops.filter(o => o.m > 0 && !o.f?.length && !anciennes.has(o.i) && !proOps.has(o.i) && catDe(o, regles) === 'client'),
  };
}

// ── Overview ──
export const parMois = (ops: Op[], regles: Record<string, Cat>) => { const m = new Map<string, { e: number; s: number }>(); for (const o of ops) { if (catDe(o, regles) === 'interne') continue; const k = o.d.slice(0, 7), x = m.get(k) ?? { e: 0, s: 0 }; if (o.m > 0) x.e += o.m; else x.s += -o.m; m.set(k, x); } return [...m].map(([mois, x]) => ({ mois, ...x })).sort((a, b) => a.mois.localeCompare(b.mois)); };
export function parCategorie(ops: Op[], regles: Record<string, Cat>): { cat: Cat; total: number; n: number }[] { const m = new Map<Cat, { total: number; n: number }>(); for (const o of ops) if (o.m < 0) { const c = catDe(o, regles); if (c === 'interne') continue; const x = m.get(c) ?? { total: 0, n: 0 }; x.total += -o.m; x.n++; m.set(c, x); } return [...m].map(([cat, x]) => ({ cat, ...x })).sort((a, b) => b.total - a.total); }
// Debits that come back every month at nearly the same amount
export function reguliers(ops: Op[], noms = nomsConnus(ops)): { nom: string; montant: number; mois: number; dernier: string }[] {
  const g = new Map<string, Op[]>(); for (const o of ops) if (o.m < 0) { const k = cleOp(o); if (k) g.set(k, [...(g.get(k) ?? []), o]); }
  return [...g.values()].flatMap(l => { const ms = new Set(l.map(o => o.d.slice(0, 7))), v = l.map(o => -o.m).sort((a, b) => a - b), med = v[Math.floor(v.length / 2)]; return ms.size >= 3 && l.length <= ms.size * 1.4 && v.filter(x => Math.abs(x - med) <= Math.max(3, med * 0.12)).length >= v.length * 0.7 ? [{ nom: titreOp(l[0], noms), montant: med, mois: ms.size, dernier: l.reduce((a, o) => (o.d > a ? o.d : a), '') }] : []; }).sort((a, b) => b.montant - a.montant);
}
export function csvComptable(ops: Op[], regles: Record<string, Cat>, facture: (o: Op) => string): string {
  const c = (v: string) => { const s = /^[=+@]|^-(?!\d)/.test(v) ? `'${v}` : v; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, eur = (n: number) => n.toFixed(2).replace('.', ',');
  return '\ufeff' + [['Date', 'Compte', 'Libellé', 'Débit', 'Crédit', 'Catégorie', 'Facture', 'Justificatif'], ...ops.map(o => [o.d.split('-').reverse().join('/'), o.k, o.n ? `${o.n} (${o.l})` : o.l, o.m < 0 ? eur(-o.m) : '', o.m > 0 ? eur(o.m) : '', CATS[catDe(o, regles)].nom, facture(o), o.j ? 'oui' : ''])].map(r => r.map(c).join(';')).join('\r\n');
}
