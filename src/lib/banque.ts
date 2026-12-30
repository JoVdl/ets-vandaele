// Bank statements read on the device: any French bank export (CSV, Excel, OFX, QIF, CAMT.053).
// Operations are sorted by kind of expense and matched with the invoices. Nothing is sent anywhere but the sealed vault.
import type { LigneFacture } from './factures';
import { ecartJours } from './factures';
import { cleClient, nomClient } from './clients';

export interface Op { i: string; d: string; l: string; m: number; k: string; c?: Cat; f?: string[]; j?: true } // date, label, signed €, account, corrected kind, invoices paid, receipt in hand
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
  else { // no header: recognise the columns by what they hold
    const ech = L.filter(r => r.some(x => lireDate(x))).slice(0, 40), n = Math.max(0, ...ech.map(r => r.length)), part = (i: number, f: (x: string) => boolean) => ech.filter(r => f(r[i] ?? '')).length / Math.max(1, ech.length);
    for (let i = 0; i < n; i++) { if (col.date < 0 && part(i, x => !!lireDate(x)) > 0.8) col.date = i; else if (part(i, x => /[.,]\d{2}\b/.test(x) && lireMontant(x) !== undefined) > 0.8 && col.montant < 0) col.montant = i; else if (part(i, x => /[a-z]{3}/i.test(x)) > 0.6) col.lib.push(i); }
  }
  if (col.date < 0 || (col.montant < 0 && col.debit < 0 && col.credit < 0)) throw new Error('Je ne trouve pas les colonnes date et montant dans ce fichier');
  if (!col.lib.length) col.lib = (L[e] ?? L[0]).map((_, i) => i).filter(i => ![col.date, col.debit, col.credit, col.montant, col.solde, col.sens].includes(i));
  const ops: Releve['ops'] = [];
  for (const r of L.slice(e + 1)) {
    const d = lireDate(r[col.date] ?? ''); if (!d) { if (r.filter(Boolean).length > 2 && !/solde|total/i.test(r.join(' '))) ignorees++; continue; }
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
export function ajouterReleve(b: Banque, r: Releve, compte: string): { banque: Banque; neuves: number; deja: number } {
  const cle = (o: { d: string; m: number }) => `${compte}|${o.d}|${Math.round(o.m * 100)}`, connus = new Map<string, number>(), vus = new Map<string, number>(), neuves: Op[] = [];
  for (const o of b.ops) if (o.k === compte) connus.set(cle(o), (connus.get(cle(o)) ?? 0) + 1);
  for (const o of r.ops) { const k = cle(o), n = (vus.get(k) ?? 0) + 1; vus.set(k, n); if (n > (connus.get(k) ?? 0)) neuves.push({ i: `${k}|${n}`, d: o.d, l: o.l, m: o.m, k: compte }); }
  const s = b.soldes[compte], solde = r.solde && (!s || r.solde.d >= s.d) ? r.solde : s;
  return { banque: { ...b, ops: [...b.ops, ...neuves].sort((x, y) => y.d.localeCompare(x.d)), soldes: solde ? { ...b.soldes, [compte]: solde } : b.soldes }, neuves: neuves.length, deja: r.ops.length - neuves.length };
}

// ── Kinds of income and expense ──
export type Cat = 'client' | 'aide' | 'carburant' | 'salaires' | 'social' | 'impots' | 'assurance' | 'emprunt' | 'location' | 'materiel' | 'transport' | 'telecom' | 'honoraires' | 'banque' | 'fournitures' | 'repas' | 'associe' | 'interne' | 'autre';
export const CATS: Record<Cat, { nom: string; c: string }> = {
  client: { nom: 'Clients', c: '#2E9E5B' }, aide: { nom: 'Aides et remboursements', c: '#7DBE8E' }, carburant: { nom: 'Carburant et lubrifiants', c: '#E8871E' }, salaires: { nom: 'Salaires', c: '#4C6FD9' }, social: { nom: 'Charges sociales', c: '#8A7BE0' }, impots: { nom: 'Impôts et TVA', c: '#C2453B' }, assurance: { nom: 'Assurances', c: '#2F9CB5' }, emprunt: { nom: 'Prêts et crédit-bail', c: '#A5567F' }, location: { nom: 'Location d\'engins', c: '#D9A62B' }, materiel: { nom: 'Matériel et réparations', c: '#7A6A58' }, transport: { nom: 'Transport et péages', c: '#5B8C9E' }, telecom: { nom: 'Téléphone, internet, logiciels', c: '#5AA7E8' }, honoraires: { nom: 'Comptable et honoraires', c: '#9C7BC8' }, banque: { nom: 'Frais bancaires', c: '#8C9691' }, fournitures: { nom: 'Fournitures et achats', c: '#B98B5E' }, repas: { nom: 'Repas et hôtels', c: '#E07A6B' }, associe: { nom: 'Patron et associés', c: '#6B8E4E' }, interne: { nom: 'Entre tes comptes', c: '#B8C1BD' }, autre: { nom: 'À classer', c: '#C9CFCC' },
};
const REGLES: [Cat, RegExp][] = [
  ['banque', /\b(frais|commissions?|cotis(ation)? (carte|offre|compte)|agios|interets debiteurs|tenue de compte|rejet)\b/], ['interne', /virement interne|compte a compte|vir(ement)? entre comptes|epargne|livret/],
  ['social', /urssaf|\bmsa\b|pro ?btp|cibtp|conges payes|agirc|arrco|humanis|ag2r|klesia|malakoff|mutuelle|prevoyance|retraite|cotisations? sociales/], ['impots', /dgfip|impots?\b|\btva\b|tresor public|\bcfe\b|taxe|douane|finances publiques|\bsie\b|amende/],
  ['salaires', /salaire|paie\b|\bpaye\b|acompte sal/], ['carburant', /carburant|lubrifiant|fioul|gasoil|gnr\b|total(energies)?|esso|\bshell\b|\bavia\b|\bdac\b|station|\bbp\b|petrole/],
  ['assurance', /assurance|\baxa\b|groupama|allianz|\bmaaf\b|\bmma\b|generali|\bsmabtp\b|pacifica|\bgan\b/], ['emprunt', /\bpret\b|emprunt|echeance|credit[ -]bail|leasing|\blld\b|\bloa\b|locam|grenke|financement|lixxbail|cofidis|sofinco/],
  ['location', /loxam|kiloutou|\bloueur|location|\bduma\b|\bhertz\b|regis/], ['transport', /sanef|autoroute|peage|\bulys\b|\bvinci\b|\baprr\b|transport|chronopost|la poste|ferry|parking/],
  ['telecom', /orange|\bsfr\b|bouygues|\bfree\b|\bovh\b|google|microsoft|apple|adobe|henrri|telecom|openai|anthropic|claude/], ['honoraires', /expert|comptab|fiducia|cerfrance|avocat|notaire|huissier|\bcogep\b|\bkpmg\b/],
  ['repas', /restaurant|\bhotel|\bibis\b|mcdo|burger|boulang|carrefour|leclerc|auchan|intermarche|lidl|\bcoop\b/], ['materiel', /\bpieces?\b|garage|pneu|hydraul|komatsu|\bjcb\b|kubota|norauto|agricole|tracteur|mecani|reparation|leroy|brico|wurth|manutan|gotronic|flexible/],
  ['associe', /compte courant associe|associe|prelevement personnel|remuneration gerant/], ['aide', /remboursement|\bavoir\b|subvention|\baide\b|\bindemnit/],
];
const VIDE = /\b(carte|cb|paiement|achat|prlv|prelevement|sepa|vir(ement)?|inst(antane)?|recu|emis|faveur|web|core|b2b|ref|motif|facture|fact|fac|numero|no|du|de|des|la|le|les|au|en|par|pour|eur|fr|sarl|sas|sa|ets|m|mme|mr|x+)\b/g;
export const marchand = (l: string) => cleClient(l).replace(/\b\S*\d\S*\b/g, ' ').replace(VIDE, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
export function catDe(o: Op, regles: Record<string, Cat>): Cat {
  if (o.c) return o.c; if (o.f?.length) return 'client';
  const r = regles[marchand(o.l)]; if (r) return r;
  const t = cleClient(o.l), c = REGLES.find(([k, x]) => (o.m < 0 ? k !== 'aide' : ['interne', 'aide', 'impots', 'assurance', 'associe'].includes(k)) && x.test(t))?.[0];
  return c ? (o.m > 0 && (c === 'impots' || c === 'assurance') ? 'aide' : c) : o.m > 0 ? 'client' : 'autre';
}

// ── Payments received and invoices ──
export interface Rapprochement { op: Op; lignes: LigneFacture[]; sur: boolean; pourquoi: string }
const mots = (l: LigneFacture) => [...new Set(cleClient(`${nomClient(l.chantier) ?? ''} ${l.chantier.nom}`).split(' '))].filter(m => m.length > 3 && !/^(curage|broyage|lac|etang|travaux|chantier|mairie|commune|faucardage|berges|pour|avec|entretien)$/.test(m));
const cite = (o: Op, l: LigneFacture) => { const t = ` ${cleClient(o.l)} `; const no = l.facture.numero && cleClient(l.facture.numero); return (!!no && no.length > 2 && t.replace(/ /g, '').includes(no.replace(/ /g, ''))) || mots(l).some(m => t.includes(` ${m} `)) || (!!l.chantier.client && t.includes(` ${cleClient(l.chantier.client)} `)); };
export function rapprocher(ops: Op[], lignes: LigneFacture[]): Rapprochement[] {
  const libres = ops.filter(o => o.m > 0 && !o.f && (!o.c || o.c === 'client')).sort((a, b) => a.d.localeCompare(b.d)), dues = lignes.filter(l => l.statut !== 'payee' && l.reste > 1), pris = new Set<string>(), out: Rapprochement[] = [];
  const egal = (a: number, b: number) => Math.abs(a - b) < 0.02, possible = (o: Op, l: LigneFacture) => !pris.has(l.key) && l.facture.date <= o.d && ecartJours(l.facture.date, o.d) < 400;
  const poser = (op: Op, ls: LigneFacture[], sur: boolean, pourquoi: string) => { ls.forEach(l => pris.add(l.key)); out.push({ op, lignes: ls, sur, pourquoi }); };
  const reste: Op[] = [];
  for (const o of libres) { const l = dues.filter(x => possible(o, x) && egal(x.reste, o.m)), c = l.filter(x => cite(o, x)); if (c.length === 1) poser(o, c, true, 'même montant, même client'); else reste.push(o); }
  for (const o of reste) {
    const l = dues.filter(x => possible(o, x) && egal(x.reste, o.m));
    if (l.length) { poser(o, [l.sort((a, b) => a.facture.date.localeCompare(b.facture.date))[0]], false, l.length > 1 ? `même montant que ${l.length} factures` : 'même montant, client à confirmer'); continue; }
    // One transfer for two or three invoices of the same client
    const g = dues.filter(x => possible(o, x) && cite(o, x) && x.reste < o.m).slice(0, 14); let trouve: LigneFacture[] | undefined;
    for (let a = 0; a < g.length && !trouve; a++) for (let b = a + 1; b < g.length && !trouve; b++) { if (egal(g[a].reste + g[b].reste, o.m)) trouve = [g[a], g[b]]; for (let c = b + 1; c < g.length && !trouve; c++) if (egal(g[a].reste + g[b].reste + g[c].reste, o.m)) trouve = [g[a], g[b], g[c]]; }
    if (trouve) poser(o, trouve, false, `la somme de ${trouve.length} factures du même client`);
  }
  return out.sort((a, b) => Number(b.sur) - Number(a.sur) || b.op.d.localeCompare(a.op.d));
}
// Invoices ticked as paid before the import: linked for information, so that the money is not shown as unexplained
export function dejaPointees(ops: Op[], lignes: LigneFacture[]): Map<string, string> {
  const out = new Map<string, string>(), pris = new Set<string>();
  for (const o of ops) if (o.m > 0 && !o.f) { const l = lignes.find(x => x.statut === 'payee' && !pris.has(x.key) && Math.abs(x.facture.montant - o.m) < 0.02 && x.facture.date <= o.d); if (l) { out.set(o.i, l.key); pris.add(l.key); } }
  return out;
}

// ── Overview ──
export const parMois = (ops: Op[], regles: Record<string, Cat>) => { const m = new Map<string, { e: number; s: number }>(); for (const o of ops) { if (catDe(o, regles) === 'interne') continue; const k = o.d.slice(0, 7), x = m.get(k) ?? { e: 0, s: 0 }; if (o.m > 0) x.e += o.m; else x.s += -o.m; m.set(k, x); } return [...m].map(([mois, x]) => ({ mois, ...x })).sort((a, b) => a.mois.localeCompare(b.mois)); };
export function parCategorie(ops: Op[], regles: Record<string, Cat>): { cat: Cat; total: number; n: number }[] { const m = new Map<Cat, { total: number; n: number }>(); for (const o of ops) if (o.m < 0) { const c = catDe(o, regles); if (c === 'interne') continue; const x = m.get(c) ?? { total: 0, n: 0 }; x.total += -o.m; x.n++; m.set(c, x); } return [...m].map(([cat, x]) => ({ cat, ...x })).sort((a, b) => b.total - a.total); }
// Debits that come back every month at nearly the same amount
export function reguliers(ops: Op[]): { nom: string; montant: number; mois: number; dernier: string }[] {
  const g = new Map<string, Op[]>(); for (const o of ops) if (o.m < 0) { const k = marchand(o.l); if (k) g.set(k, [...(g.get(k) ?? []), o]); }
  return [...g].flatMap(([nom, l]) => { const ms = new Set(l.map(o => o.d.slice(0, 7))), v = l.map(o => -o.m).sort((a, b) => a - b), med = v[Math.floor(v.length / 2)]; return ms.size >= 3 && l.length <= ms.size * 1.4 && v.filter(x => Math.abs(x - med) <= Math.max(3, med * 0.12)).length >= v.length * 0.7 ? [{ nom, montant: med, mois: ms.size, dernier: l.reduce((a, o) => (o.d > a ? o.d : a), '') }] : []; }).sort((a, b) => b.montant - a.montant);
}
export function csvComptable(ops: Op[], regles: Record<string, Cat>, facture: (o: Op) => string): string {
  const c = (v: string) => { const s = /^[=+@]|^-(?!\d)/.test(v) ? `'${v}` : v; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, eur = (n: number) => n.toFixed(2).replace('.', ',');
  return '\ufeff' + [['Date', 'Compte', 'Libellé', 'Débit', 'Crédit', 'Catégorie', 'Facture', 'Justificatif'], ...ops.map(o => [o.d.split('-').reverse().join('/'), o.k, o.l, o.m < 0 ? eur(-o.m) : '', o.m > 0 ? eur(o.m) : '', CATS[catDe(o, regles)].nom, facture(o), o.j ? 'oui' : ''])].map(r => r.map(c).join(';')).join('\r\n');
}
