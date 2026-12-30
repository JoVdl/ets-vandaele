// Easy reading: turns a flat document into titles, paragraphs, lists and tables, then finds what matters in it.
// Nothing is rewritten: every word shown comes from the document, in its order.
import type { Pdf } from './dossier';

export type Bloc = { page: number } & ({ t: 'h'; n: number; texte: string } | { t: 'p' | 'li'; texte: string } | { t: 'table'; rangs: string[][] } | { t: 'zone'; haut: number; bas: number; rangs: string[][] }); // zone: part of a PDF page shown as it is, for tables
export interface Morceau { x: number; y: number; l: number; h: number; s: string; gras?: boolean }
interface Ligne { page: number; y: number; h: number; x: number; fin: number; gras: boolean; cel: { x: number; s: string }[]; texte: string }

const PUCE = /^\s*(?:[•●▪■►▶➔➢✓✔◦○❖−–—\uf0b7\uf0a7\uf0d8]|[-*o](?=\s))\s*/;
const NUM = /^(?:(?:article|chapitre|partie|titre|section|lot|annexe)\s+(?:n°\s*)?[\dIVX]+|\d{1,2}(?:\.\d{1,2}){0,3}|[IVX]{1,4})\s*[.):\-–]*\s+(?=\p{Lu})/iu;
const SOMMAIRE = /\.{8,}|(?:\. ){6,}|…{3,}/;
const majuscules = (s: string) => { const l = s.replace(/[^\p{L}]/gu, ''); return l.length > 3 && l === l.toUpperCase(); };
export const estTitre = (s: string, gras: boolean, grand: boolean) => s.length < 130 && s.length > 2 && !/[;,:]$|\b\d{5}\b|€|\bsiret\b|@|https?:|\bt[ée]l\b/i.test(s) && !PUCE.test(s) && ((NUM.test(s) && s.length < 100 && !/[.!?]$/.test(s.replace(NUM, ''))) || (grand && !/[.!?]$/.test(s)) || (gras && s.length < 90 && !/[.]$/.test(s)) || (majuscules(s) && s.length < 90));
const niveau = (s: string, grand: boolean) => { const m = /^(\d{1,2}(?:\.\d{1,2})*)/.exec(s); if (m) return Math.min(1 + m[1].split('.').length, 4); return /^(chapitre|partie|titre)\b/i.test(s) ? 1 : grand || /^article/i.test(s) || majuscules(s) ? 2 : 3; };

function lignes(m: Morceau[], page: number): Ligne[] {
  const out: Morceau[][] = [];
  for (const i of [...m].filter(x => x.s.trim() && x.h > 0).sort((a, b) => b.y - a.y || a.x - b.x)) { const l = out[out.length - 1]; if (l && Math.abs(l[0].y - i.y) < Math.max(2, Math.min(l[0].h, i.h) * 0.5)) l.push(i); else out.push([i]); }
  return out.map(l => {
    l.sort((a, b) => a.x - b.x); const h = Math.max(...l.map(i => i.h)), cel: { x: number; s: string }[] = []; let fin = -1e9;
    for (const i of l) { const trou = i.x - fin, c = cel[cel.length - 1]; if (!c || trou > h * 1.8) cel.push({ x: i.x, s: i.s }); else c.s += (trou > h * 0.18 && !/\s$/.test(c.s) && !/^\s/.test(i.s) ? ' ' : '') + i.s; fin = Math.max(fin, i.x + i.l); }
    cel.forEach(c => { c.s = c.s.replace(/\s+/g, ' ').trim(); });
    if (cel.length > 1 && PUCE.test(cel[0].s) && !cel[0].s.replace(PUCE, '')) { cel[1].s = `• ${cel[1].s}`; cel.shift(); } // a bullet standing apart from its text
    else if (cel.length > 1 && /^(\d{1,2}(\.\d{1,2})*[.)]?|[IVX]+[.)]?|article \d+[.:]?)$/i.test(cel[0].s) && cel.length === 2 && cel[1].x - cel[0].x < h * 7) { cel[1] = { x: cel[0].x, s: `${cel[0].s} ${cel[1].s}` }; cel.shift(); }
    const lettres = l.reduce((a, i) => a + i.s.length, 0), gras = l.filter(i => i.gras).reduce((a, i) => a + i.s.length, 0);
    return { page, y: l[0].y, h, x: cel[0].x, fin, gras: gras > lettres * 0.7, cel, texte: cel.map(c => c.s).join(' ').trim() };
  }).filter(l => l.texte);
}

// White space kept around a table: up to the next line of text, so that no cell is cut
const marge = (libre?: number) => Math.max(3, Math.min(26, (libre ?? 60) * 0.6));

export function structurer(pages: Morceau[][]): Bloc[] {
  const L = pages.map((m, i) => lignes(m, i + 1)), cle = (s: string) => s.replace(/\d+/g, '#').toLowerCase();
  // Headers and footers: the same line at the top or bottom of many pages
  const vus = new Map<string, Set<number>>();
  L.forEach((p, i) => [...p.slice(0, 4), ...p.slice(-4)].forEach(l => { const k = cle(l.texte); (vus.get(k) ?? vus.set(k, new Set()).get(k)!).add(i); }));
  const repete = (l: Ligne) => { const n = vus.get(cle(l.texte))?.size ?? 0; return (n >= 3 && n >= pages.length * 0.4) || /^(page\s*)?\d+\s*((\/|sur)\s*\d+)?$/i.test(l.texte); };
  const poids = new Map<number, number>(); L.flat().forEach(l => { const h = Math.round(l.h * 2) / 2; poids.set(h, (poids.get(h) ?? 0) + l.texte.length); });
  const corps = [...poids].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10, out: Bloc[] = [];
  const toutGras = L.flat().filter(l => l.gras).length > L.flat().length * 0.5;
  L.forEach(p => {
    const u = p.filter((l, i) => !(repete(l) && (i < 5 || i >= p.length - 5)) && !SOMMAIRE.test(l.texte) && !(p[i + 1] && NUM.test(l.texte) && SOMMAIRE.test(p[i + 1].texte) && !NUM.test(p[i + 1].texte)) && !/^(sommaire|table des mati[èe]res)$/i.test(l.texte)), droite = Math.max(0, ...u.map(l => l.fin));
    let avant: Ligne | undefined, i = 0;
    while (i < u.length) {
      // Table: at least three neighbouring lines, most of them split in columns
      let k = i, multi = 0; while (k < u.length && (k === i || u[k - 1].y - u[k].y < u[k].h * 3.2) && (u[k].cel.length > 1 || (multi > 0 && k + 1 < u.length && u.slice(k, k + 4).some(l => l.cel.length > 1)))) { if (u[k].cel.length > 1) multi++; k++; }
      if (multi >= 3) {
        // Short lines stuck to the table are pieces of its cells
        const court = (l: Ligne) => l.fin - l.x < droite * 0.45 && !/[.:;]$/.test(l.texte) && !NUM.test(l.texte), etroit = Math.min(...u.slice(i, k).map(l => l.x)) - corps;
        while (k < u.length && u[k - 1].y - u[k].y < u[k].h * 2.4 && court(u[k]) && u[k].x >= etroit) k++;
        while (i > 0 && u[i - 1].y - u[i].y < u[i].h * 2.4 && court(u[i - 1]) && u[i - 1].x >= etroit) { const d = out[out.length - 1]; if (!d || d.page !== u[i].page || !('texte' in d) || d.texte !== u[i - 1].texte) break; out.pop(); i--; }
        const t = u.slice(i, k), xs: number[] = [];
        for (const x of t.flatMap(l => l.cel.map(c => c.x)).sort((a, b) => a - b)) if (!xs.length || x - xs[xs.length - 1] > corps * 2.2) xs.push(x);
        const col = (x: number) => { let b = 0; xs.forEach((v, n) => { if (x >= v - corps) b = n; }); return b; }, rangs: string[][] = [];
        for (const l of t) { const r = xs.map(() => ''); l.cel.forEach(c => { const n = col(c.x); r[n] = `${r[n]} ${c.s}`.trim(); }); const d = rangs[rangs.length - 1]; if (d && !r[0] && r.filter(Boolean).length < xs.length) r.forEach((c, n) => { if (c) d[n] = `${d[n]} ${c}`.trim(); }); else rangs.push(r); }
        if (rangs.length > 1) { out.push({ t: 'zone', page: t[0].page, haut: t[0].y + t[0].h * 1.1 + marge(u[i - 1] && u[i - 1].y - t[0].y - t[0].h), bas: t[t.length - 1].y - marge(u[k] && t[t.length - 1].y - u[k].y - u[k].h), rangs }); avant = undefined; i = k; continue; }
      }
      const l = u[i++], s = l.texte, grand = l.h > corps * 1.14, puce = PUCE.test(s), d = out[out.length - 1];
      if (!puce && estTitre(s, l.gras && !toutGras, grand) && !(avant && !grand && !NUM.test(s) && avant.fin > droite * 0.9 && d && d.t !== 'h' && !/[.:;]$/.test(avant.texte))) {
        // a long title continues on the next line
        if (d?.t === 'h' && avant && !NUM.test(s) && Math.abs(avant.h - l.h) < 0.6 && avant.y - l.y < l.h * 2.2 && d.texte.length < 120) d.texte += ` ${s}`; else out.push({ t: 'h', n: niveau(s, grand), texte: s, page: l.page });
      } else if (puce) out.push({ t: 'li', texte: s.replace(PUCE, ''), page: l.page });
      else {
        const colle = d && (d.t === 'p' || d.t === 'li') && avant && avant.y - l.y < l.h * 1.9 && Math.abs(avant.h - l.h) < 1.5 && (avant.fin > droite * 0.78 || /^[\p{Ll}(]/u.test(s)) && !/[.:;!?]$/.test(avant.fin < droite * 0.8 ? avant.texte : 'x');
        if (colle) d.texte += /[\p{L}]-$/u.test(d.texte) ? s : ` ${s}`; else out.push({ t: 'p', texte: s, page: l.page });
      }
      avant = l;
    }
  });
  // A sentence cut by a page break is joined again
  return out.reduce<Bloc[]>((a, b) => { const d = a[a.length - 1]; if (d && b.t === 'p' && (d.t === 'p' || d.t === 'li') && b.page > d.page && /[\p{L},]$/u.test(d.texte) && /^\p{Ll}/u.test(b.texte)) d.texte += ` ${b.texte}`; else a.push(b); return a; }, []);
}

export async function lirePdf(pdf: Pdf): Promise<Bloc[]> {
  const pages: Morceau[][] = [], n = Math.min(pdf.numPages, 200);
  for (let i = 1; i <= n; i++) {
    const p = await pdf.getPage(i), t = await p.getTextContent(), gras = new Map<string, boolean>();
    if (n <= 60) await p.getOperatorList().catch(() => undefined); // loads the font names, the only sign of bold text
    const epais = (f: string) => { if (!gras.has(f)) { let b = false; try { b = p.commonObjs.has(f) && /bold|black|heavy|semibold|demi/i.test((p.commonObjs.get(f) as { name?: string }).name ?? ''); } catch { /* unknown font */ } gras.set(f, b); } return gras.get(f)!; };
    pages.push(t.items.flatMap(x => ('str' in x && Math.abs(x.transform[1]) < 0.1 ? [{ x: x.transform[4], y: x.transform[5], l: x.width, h: Math.abs(x.transform[3]) || x.height, s: x.str, gras: epais(x.fontName) }] : [])));
  }
  return structurer(pages);
}

// Office documents: from the converted content, without keeping any markup
export function lireHtml(html: string): Bloc[] {
  const d = new DOMParser().parseFromString(html, 'text/html'), out: Bloc[] = [], propre = (e: Element) => { const c = e.cloneNode(true) as Element; c.querySelectorAll('br').forEach(b => b.replaceWith('\n')); return (c.textContent ?? '').replace(/[ \t\u00a0\u2003]+/g, ' ').trim(); };
  const voir = (e: Element) => {
    const n = e.nodeName;
    if (n === 'TABLE') {
      const r = [...(e as HTMLTableElement).rows].map(x => [...x.cells].map(propre)).filter(x => x.some(Boolean));
      // layout table with a single column: plain text
      if (r.every(x => x.filter(Boolean).length < 2)) r.flat().filter(Boolean).forEach(s => s.split('\n').filter(x => x.trim()).forEach(x => ajouter(x.trim(), false))); else out.push({ t: 'table', rangs: r, page: 0 });
    } else if (/^H[1-6]$/.test(n)) { const s = propre(e); if (s) out.push({ t: 'h', n: Math.max(1, Number(n[1]) - 1), texte: s, page: 0 }); }
    else if (n === 'LI') { const s = propre(e); if (s) out.push({ t: 'li', texte: s, page: 0 }); }
    else if (n === 'P') { const s = propre(e), g = [...e.querySelectorAll('b,strong')].map(x => x.textContent ?? '').join('').length > s.length * 0.85; s.split('\n').filter(x => x.trim()).forEach(x => ajouter(x.trim(), g)); }
    else [...e.children].forEach(voir);
  };
  const ajouter = (s: string, gras: boolean) => { if (/\.{8,}|\s\d{1,3}$/.test(s) && NUM.test(s) && out.slice(-3).some(b => b.t === 'h' && /sommaire/i.test(b.texte))) return; out.push(PUCE.test(s) ? { t: 'li', texte: s.replace(PUCE, ''), page: 0 } : estTitre(s, gras, false) ? { t: 'h', n: niveau(s, false), texte: s, page: 0 } : { t: 'p', texte: s, page: 0 }); };
  [...d.body.children].forEach(voir); return out;
}

// ── What the eye should catch ──
export type Genre = 'argent' | 'date' | 'mesure' | 'alerte';
const MOIS = 'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre';
const REPERES: [Genre, string][] = [
  ['argent', '\\d[\\d\\s\\u00a0\\u202f.]*(?:,\\d+)?\\s?(?:€|euros?\\b)(?:\\s?(?:HT|TTC|H\\.T\\.))?(?:\\s?(?:\\/|par)\\s?(?:jours?|m²|m2|m3|m³|an|mois)\\b)?'],
  ['date', `(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s)?\\b\\d{1,2}(?:er)?\\s(?:${MOIS})(?:\\s\\d{4})?(?:\\s?(?:à|,)\\s?\\d{1,2}\\s?[h:]\\s?\\d{0,2})?|\\b\\d{1,2}\\/\\d{1,2}\\/\\d{4}\\b|\\b(?:\\d+|un|une|deux|trois|quatre|cinq|six|huit|dix|quinze|trente)\\s(?:\\(\\d+\\)\\s)?(?:jours?|semaines?|mois|ans?|ann[ée]es?|heures?)(?:\\s(?:calendaires|ouvr[ée]s|ouvrables))?\\b`],
  ['mesure', '\\d[\\d\\s\\u00a0\\u202f]*(?:,\\d+)?\\s?(?:m²|m2|m³|m3|ml|cm|mm|km|ha|hectares?|m[èe]tres? (?:cubes?|carr[ée]s?|lin[ée]aires?)|tonnes?|kg|%)(?![\\p{L}\\d])'],
  ['alerte', '(?:non[- ]|pas )?obligatoires?(?:ment)?\\b|imp[ée]rativement|exclusivement|strictement|interdit(?:e|es|s|ion)?\\b|sous peine|irr[ée]guli[èe]res?|[ée]limin[ée](?:e|es|s)?\\b|[ée]liminatoire|rejet[ée]e?s?\\b|p[ée]nalit[ée]s?|r[ée]siliation'],
];
const RE = new RegExp(REPERES.map(([, r]) => `(${r})`).join('|'), 'giu');
export function reperer(s: string): { s: string; g?: Genre }[] {
  const out: { s: string; g?: Genre }[] = []; let i = 0;
  for (const m of s.matchAll(RE)) { const n = m.slice(1).findIndex(x => x !== undefined), brut = m[0], v = brut.trimEnd(); if (n < 0 || !v || /^(non[- ]|pas )obligatoire/i.test(v)) continue; if (m.index > i) out.push({ s: s.slice(i, m.index) }); out.push({ s: v, g: REPERES[n][0] }); i = m.index + v.length; }
  if (i < s.length) out.push({ s: s.slice(i) });
  return out;
}

export interface Essentiel { cle: string; texte: string; i: number }
const phrases = (s: string) => s.split(/(?<=[.!?;])\s+(?=\p{Lu})/u);
const QUESTIONS: [string, RegExp, RegExp?][] = [
  ['À rendre', /(date|heure)s? limites?[^.]{0,80}(remise|r[ée]ception|offres|plis)|remise des (offres|plis)/i, /\d{1,2}[/ ](\d{1,2}|janv|f[ée]v|mars|avril|mai|juin|juil|ao|sept|oct|nov|d[ée]c)/i],
  ['Travaux demandés', /^(le pr[ée]sent |la (pr[ée]sente )?consultation|les prestations|le march[ée]|l.accord-cadre).{0,120}(concerne|a pour objet|relatives? [àa]|porte sur|consist)/i],
  ['Quantité', /\d[\d\s]*(,\d+)?\s?(m²|m2|m³|m3|ml|ha|hectares|tonnes|m[èe]tres (cubes|carr[ée]s|lin[ée]aires))(?![\p{L}])/iu],
  ['Montant', /montant (maximum|minimum|estim|maximal)|maximum[^.]{0,50}(€|euros)/i, /€|euros/i],
  ['Durée', /^(?!.*avance)(?=.*\d).*(dur[ée]e|conclu)[^.]{0,120}\d+\s?(\(\d+\)\s)?(ans?|mois)|reconduit|reconductible|reconduction/i, /\d|un|deux|trois|quatre/i],
  ['Quand', /p[ée]riode d.(intervention|ex[ée]cution)|entre (le |septembre|octobre|novembre|mars|avril)|[àa] r[ée]aliser (entre|avant)|d[ée]lais? d.ex[ée]cution/i, /\b(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)\b|\d+ (jours|semaines|mois)|bons? de commande/i],
  ['Visite', /visite/i, /obligatoire|facultative|peut|doit|rendez-vous|sollicit|certificat|attestation/i],
  ['Comment tu es noté', /(prix|valeur technique|crit[èe]re)[^.]{0,80}\d{1,3}\s?(%|points)/i],
  ['Matériel', /(engins?|mat[ée]riels?|pelle|barge|chenill|pression au sol)[^.]{0,120}(adapt|l[ée]ger|basse pression|obligatoire|interdit|doit|devr|utilis|maximum|minimum)/i],
  ['Où va la matière', /([ée]vacuation|r[ée]galage|[ée]pandage|compost|centre de traitement|d[ée]charge)[^.]{0,140}(vers|dans|sur|fili[èe]re|agr[ée]|autoris|centre|site)/i],
  ['Pénalités', /p[ée]nalit[ée]/i, /\d[\d\s]*\s?(€|euros|%)/i],
  ['Paiement', /(d[ée]lai (global )?de paiement|avance|retenue de garantie)[^.]{0,80}\d/i],
];
// One sentence per question: the first that answers it with a figure or a date
export function essentiel(b: Bloc[]): Essentiel[] {
  const src = b.flatMap((x, i): { s: string; i: number }[] => {
    // only simple "label : value" rows: a wider table read line by line could pair the wrong figures
    if (x.t === 'table' || x.t === 'zone') return x.rangs.map(r => r.filter(Boolean)).filter(r => r.length === 2 && r[0].length < 90).map(r => ({ s: `${r[0].replace(/\s*:$/, '')} : ${r[1]}`, i }));
    if (x.t === 'h') return [];
    const n = b[i + 1], suite = /:$/.test(x.texte) && n && (n.t === 'p' || n.t === 'li') ? ` ${n.texte}` : '';
    return phrases(x.texte + suite).map(s => ({ s, i }));
  }).filter(x => x.s.length > 12 && !/d[ée]finition|formule de/i.test(x.s));
  const pris = new Set<string>();
  return QUESTIONS.flatMap(([cle, r, plus]) => { const l = src.filter(x => r.test(x.s) && (!plus || plus.test(x.s)) && !pris.has(x.s)), x = l.find(y => y.s.length < 260) ?? l[0]; if (!x) return []; pris.add(x.s); return [{ cle, texte: x.s.length > 300 ? `${x.s.slice(0, 290).replace(/\s\S*$/, '')}…` : x.s, i: x.i }]; });
}
export const lisibleAinsi = (b: Bloc[]) => b.reduce((a, x) => a + ('texte' in x ? x.texte.length : 0), 0) > 400 && b.filter(x => x.t === 'zone').reduce((a, x) => a + (x.t === 'zone' ? x.rangs.flat().join('').length : 0), 0) < b.reduce((a, x) => a + ('texte' in x ? x.texte.length : 0), 0);
