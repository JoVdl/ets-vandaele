// A quote already written elsewhere (pasted text, table, PDF, Word, Excel) → the lines of the quote tool. Nothing is invented:
// what is not understood stays visible as a description, and the total found in the text is compared with the sum of the lines.
import type { Poste } from './chiffrage';
import type { Croquis } from './chiffrageAuto';
import { lireVisite } from './devisAuto';

export interface Reprise { postes: Poste[]; totalHT?: number; tvaPct?: number; client?: string; adresse?: string; email?: string; tel?: string; nom?: string; croquis?: Croquis; ecart?: number }
const NB = String.raw`-?\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+(?:,\d{1,3})?|-?\d+(?:[.,]\d{1,3})?`;
const UNITES = 'm³|m3|m²|m2|ml|mètres linéaires|mètres?|m|ha|tonnes?|t|kg|heures?|h|jours?|journées?|j|forfaits?|ft|fft|ens\\.?|ensembles?|unités?|u|pièces?|rotations?|voyages?|sacs?|tubes?';
export const nombre = (s: string): number | undefined => { const m = s.replace(/[\s\u00a0\u202f]/g, ''), a = /^-?[\d.,]+$/.test(m) ? m : m.match(/-?\d[\d.,]*/)?.[0]; if (!a) return undefined; const n = Number(/,\d{1,3}$/.test(a) ? a.replace(/\./g, '').replace(',', '.') : /\.\d{3}($|\.)/.test(a) ? a.replace(/\./g, '') : a.replace(/,/g, '')); return Number.isFinite(n) ? n : undefined; };
const unite = (s?: string) => { const t = (s ?? '').trim().toLowerCase().replace(/\.$/, ''); return !t ? 'forfait' : /^m3|m³/.test(t) ? 'm³' : /^m2|m²/.test(t) ? 'm²' : /^(ml|m|mètre)/.test(t) ? 'm' : /^(ft|fft|forfait|ens)/.test(t) ? 'forfait' : /^(j|jour)/.test(t) ? 'jour' : /^(h|heure)/.test(t) ? 'h' : /^(t|tonne)s?$/.test(t) ? 't' : /^(u|unité|pièce)/.test(t) ? 'u' : t; };
const propre = (s: string) => s.replace(/\*\*|__|`/g, '').replace(/^\s*(?:[-•*▪–]|\d{1,2}(?:\.\d{1,2})*[.)])\s+/, '').replace(/\s+/g, ' ').trim();
const cellules = (l: string): string[] => (l.includes('|') ? l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|') : l.includes('\t') ? l.split('\t') : l.split(/ {3,}/)).map(x => propre(x));
type Col = 'nom' | 'q' | 'u' | 'pu' | 'total';
const colonne = (s: string): Col | undefined => (/d[ée]signation|description|libell[ée]|prestation|poste|travaux|article/i.test(s) ? 'nom' : /prix|p\.?\s?u\.?|unitaire/i.test(s) && !/total/i.test(s) ? 'pu' : /total|montant/i.test(s) ? 'total' : /unit[ée]|^u\.?$/i.test(s) ? 'u' : /qt[ée]|quantit|nombre/i.test(s) ? 'q' : undefined);
const r2 = (n: number) => Math.round(n * 100) / 100;

interface Ligne { nom: string; q: number; u: string; pu: number }
const QU = new RegExp(`^(${NB})\\s*(${UNITES})?$`, 'i');
// Cells of one row → quantity, unit and price. The product has to fall right, otherwise it is not a priced line.
function rang(c: string[], t?: Col[]): Ligne | null {
  if (t) { const v = (k: Col) => { const i = t.indexOf(k); return i >= 0 ? c[i] ?? '' : ''; }, nom = v('nom') || c[0], pu = nombre(v('pu')), tot = nombre(v('total')), m = QU.exec(v('q').trim()), q = m ? nombre(m[1]) : nombre(v('q')); if (!nom || (pu === undefined && tot === undefined)) return null; const Q = q || 1; return { nom, q: Q, u: unite(v('u') || m?.[2] || (/forfait|ensemble/i.test(v('q')) ? 'forfait' : q ? 'u' : undefined)), pu: pu ?? r2(tot! / Q) }; }
  const n = c.slice(1).map(x => x.trim()).filter(Boolean); if (!c[0] || !/\p{L}{3}/u.test(c[0]) || !n.length) return null;
  const arg = n.filter(x => /€/.test(x) || /^-?[\d\s\u00a0\u202f.]+,\d{2}$/.test(x)).map(x => nombre(x)!).filter(x => x !== undefined), qx = n.find(x => !/€/.test(x) && QU.test(x)), m = qx ? QU.exec(qx) : null, q = m ? nombre(m[1]) : undefined, u = m?.[2] ?? n.find(x => new RegExp(`^(?:${UNITES})$`, 'i').test(x));
  if (!arg.length) return null; if (arg.length >= 2 && q && Math.abs(q * arg[0] - arg[arg.length - 1]) <= Math.max(1, arg[arg.length - 1] * 0.01)) return { nom: c[0], q, u: unite(u), pu: arg[0] }; if (arg.length === 1 && q && q !== arg[0]) return { nom: c[0], q, u: unite(u), pu: r2(arg[0] / q) }; return { nom: c[0], q: 1, u: 'forfait', pu: arg[arg.length - 1] };
}
// "Enrochement 120 ml x 85 € = 10 200 €" or "Mobilisation : 800 €"
const PHRASE = new RegExp(`^(.{3,}?)[\\s:,–-]+(${NB})\\s*(${UNITES})(?![\\p{L}])\\s*(?:[x×*àa@]|\\|)?\\s*(${NB})\\s*€(?:\\s*(?:HT|/\\s*(?:${UNITES}))(?![\\p{L}]))*\\s*(?:(?:=|:|soit|→)?\\s*(${NB})\\s*€(?:\\s*HT)?)?\\s*\\.?$`, 'iu'), SIMPLE = new RegExp(`^(.{3,}?)\\s*(?::|–|-|=|\\.{2,}|\\s)\\s*(${NB})\\s*€(?:\\s*HT)?\\s*\\.?$`, 'iu');
function phrase(l: string): Ligne | null {
  const a = PHRASE.exec(l); if (a) { const q = nombre(a[2])!, x = nombre(a[4])!, t = a[5] ? nombre(a[5]) : undefined; if (q > 0 && (t === undefined || Math.abs(q * x - t) <= Math.max(1, t * 0.01))) return { nom: a[1], q, u: unite(a[3]), pu: x }; }
  const s = SIMPLE.exec(l); return s && /\p{L}{3}/u.test(s[1]) ? { nom: s[1], q: 1, u: 'forfait', pu: nombre(s[2])! } : null;
}
const genre = (s: string) => (/mobilis|installation|d[ée]placement|transport du mat|repli|amen[ée]e/i.test(s) ? 'Déplacement' : undefined);
export function lireDevis(texte: string): Reprise {
  const postes: Poste[] = []; let groupe = '', entete: Col[] | undefined, dernier: Poste | undefined, totalHT: number | undefined, tvaPct: number | undefined, fini = false, nom: string | undefined;
  for (const brute of texte.replace(/\r/g, '').split('\n')) {
    const l = brute.trim(); if (!l) { if (!brute.includes('|')) entete = undefined; continue; } if (/^[\s|:+-]+$/.test(l)) continue; // rule under a table header
    const c = cellules(l), plat = propre(l.replace(/\|/g, ' ')).replace(/^#+\s*/, '');
    const tva = /\bTVA\b[^\d%]{0,12}(\d{1,2}(?:[.,]\d)?)\s*%/i.exec(plat); if (tva) { tvaPct = nombre(tva[1]); continue; }
    if (/^(sous[- ]?total|total|montant|net [àa] payer|ttc|acompte|reste|tva|marge|remise)\b/i.test(plat)) { const v = [...plat.matchAll(new RegExp(`(${NB})\\s*€?`, 'g'))].map(x => nombre(x[1])!); if (/^(total|montant)[^a-z]*(g[ée]n[ée]ral)?[^a-z]*(HT|hors)|^total\s*:?\s*[\d]/i.test(plat) && v.length) totalHT = v[v.length - 1]; if (/^(total|montant|net|ttc)/i.test(plat)) fini = postes.length > 0; continue; }
    const cols = c.map(colonne); if (c.length > 2 && cols.filter(Boolean).length >= 2 && !/\d{2}/.test(plat)) { entete = cols.map(x => x ?? ('' as Col)); continue; }
    if (fini && !/€/.test(plat)) continue;
    const x = (c.length > 1 && (rang(c, entete && c.length >= entete.length - 1 ? entete : undefined) ?? rang(c))) || phrase(plat);
    if (x && x.pu !== undefined && Number.isFinite(x.pu)) { const titre = propre(x.nom).replace(/[\s:–-]+$/, ''); fini = false; dernier = { id: `r${postes.length}`, groupe: groupe || genre(titre) || 'Travaux', libelle: titre, unite: x.u, quantite: r2(x.q), puHT: r2(x.pu), jours: 0, details: [] }; postes.push(dernier); continue; }
    if (/^#{1,6}\s|^\*\*[^*]+\*\*:?$/.test(l) || (c.length > 1 && c.slice(1).every(y => !y) && c[0])) { const t = plat.replace(/:$/, '').trim(); if (/^(devis|projet|objet)\b/i.test(t) && !nom) nom = t.replace(/^(devis|objet|projet)\s*(n°\s*\S+)?\s*[:–-]?\s*/i, '') || undefined; else { groupe = t.slice(0, 80); dernier = undefined; } continue; }
    if (/^objet\s*:/i.test(plat)) { nom = plat.replace(/^objet\s*:\s*/i, ''); continue; }
    if (dernier && !/^(client|adresse|lieu|t[ée]l|mail|date|devis|siret)\b/i.test(plat)) dernier.description = [dernier.description, plat].filter(Boolean).join('\n').slice(0, 1200);
  }
  const lu = lireVisite(texte), v = /vase|cur(?:age|er)|s[ée]diment|envas/i.test(texte) ? lu : { ...lu, epaisseurCm: undefined }, somme = r2(postes.reduce((a, p) => a + r2(p.quantite * p.puHT), 0)), ligneBerge = postes.find(p => p.unite === 'm' && /berge|enroch|palplanch|gabion|fascin|tunage|talus|linéaire|pieu/i.test(`${p.groupe} ${p.libelle} ${p.description ?? ''}`)), lg = ligneBerge?.quantite ?? v.lineaireM, berges = v.travaux?.includes('berges');
  return {
    postes, totalHT, tvaPct, client: v.client, adresse: v.adresse, email: v.email, tel: v.tel, nom, ecart: totalHT !== undefined && Math.abs(totalHT - somme) > 1 ? r2(totalHT - somme) : undefined,
    croquis: berges || v.epaisseurCm ? { formes: [], ...(v.surfaceM2 ? { surfaceM2: v.surfaceM2 } : {}), ...(berges ? { berge: { type: v.berge ?? 'conseil', longueurM: lg ?? 0 } } : {}), ...(v.epaisseurCm ? { vaseCm: v.epaisseurCm, ...(v.surfaceM2 ? { volumeM3: Math.round((v.surfaceM2 * v.epaisseurCm) / 100) } : {}) } : {}) } : undefined,
  };
}
