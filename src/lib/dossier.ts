// Documents of a tender, kept on this device: fetched by the server when the platform is open, or added from a downloaded file.
import { auth } from './connexion';
import { lisible, sansBalises, versHtml } from './documents';

// 'doc' = shown after conversion, 'autre' = can only be saved
export interface Piece { nom: string; type: 'pdf' | 'doc' | 'autre'; octets: Uint8Array }
export interface Dossier { le: string; pieces: Piece[] }

const BASE = 'dossiers', URL_DOSSIER = import.meta.env.VITE_EMULATOR ? 'http://127.0.0.1:5001/ets-vandaele/europe-west1/dossier' : 'https://europe-west1-ets-vandaele.cloudfunctions.net/dossier';
function ouvrir<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, ko) => {
    const o = indexedDB.open(BASE, 1);
    o.onupgradeneeded = () => o.result.createObjectStore(BASE);
    o.onerror = () => ko(o.error);
    o.onsuccess = () => { const t = o.result.transaction(BASE, mode), r = f(t.objectStore(BASE)); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = t.onabort = () => { ko(t.error); o.result.close(); }; };
  });
}
// The type is worked out again: files added earlier benefit from the formats learnt since
export const lireDossier = (id: string) => ouvrir<Dossier | undefined>('readonly', s => s.get(id)).then(d => d && { ...d, pieces: d.pieces.map(p => ({ ...p, type: typeDe(p.nom) })) }).catch(() => undefined);
export const oublierDossier = (id: string) => ouvrir('readwrite', s => s.delete(id));
async function garder(id: string, pieces: Piece[]): Promise<Dossier> {
  if (!pieces.length) throw new Error('Aucune pièce lisible dans ce fichier');
  const d = { le: new Date().toISOString(), pieces: trier(pieces) };
  // No room left on the device: the documents can still be read this time
  await ouvrir('readwrite', s => s.put(d, id)).catch(() => undefined);
  return d;
}

const typeDe = (n: string): Piece['type'] => (/\.pdf$/i.test(n) ? 'pdf' : lisible(n) ? 'doc' : 'autre');
const PLEIN = 400 * 1024 * 1024;
export async function deballer(nom: string, octets: Uint8Array, prof = 0): Promise<Piece[]> {
  if (!/\.zip$/i.test(nom)) return [{ nom: nom.split('/').pop() ?? nom, type: typeDe(nom), octets }];
  const { unzip } = await import('fflate');
  let total = 0;
  const x = await new Promise<Record<string, Uint8Array>>((ok, ko) => unzip(octets, { filter: f => !/\/$|__MACOSX|\/\.|^\.|Thumbs\.db/i.test(f.name) && (total += f.originalSize) < PLEIN }, (e, r) => (e ? ko(new Error('Ce fichier zip est abîmé')) : ok(r))));
  const out: Piece[] = [];
  for (const [n, o] of Object.entries(x)) if (!/\.zip$/i.test(n) || prof < 2) out.push(...await deballer(n, o, prof + 1));
  return out;
}

export async function recuperer(id: string): Promise<Dossier> {
  let r: Response;
  try { r = await fetch(`${URL_DOSSIER}?avis=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` } }); } catch { throw new Error('Connexion impossible. Vérifie le réseau.'); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Dossier indisponible');
  return garder(id, await deballer('dossier.zip', new Uint8Array(await r.arrayBuffer())));
}
export async function ajouter(id: string, fichiers: File[], deja: Piece[] = []): Promise<Dossier> {
  const neuves = (await Promise.all(fichiers.map(async f => deballer(f.name, new Uint8Array(await f.arrayBuffer()))))).flat();
  return garder(id, [...deja.filter(d => !neuves.some(n => n.nom === d.nom)), ...neuves]);
}

// What each document is, from its file name. Order = the order to read them
const FAMILLES: [RegExp, string][] = [
  [/cctp|clauses? tech|cahier.*tech/, 'Ce qu\'il faut faire (CCTP)'], [/\bccp\b|cahier des clauses part/, 'Cahier des charges (CCP)'], [/\brc\b|reglement/, 'Règlement : comment répondre'], [/ccap|clauses? admin/, 'Conditions : délais, paiement, pénalités (CCAP)'],
  [/cadre|cadrage|memoire|note methodo/, 'Mémoire ou cadre de réponse'], [/dqe|quantitatif|\bdpgf\b|decomposition/, 'Quantités et prix'], [/\bbpu\b|bordereau|prix/, 'Bordereau des prix'], [/\bae\b|engagement/, 'Acte d\'engagement'], [/\bdc ?[1-4]\b|dume/, 'Formulaire de candidature'], [/plan|carte|coupe|profil|localisation/, 'Plan'],
];
const clair = (n: string) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.[a-z0-9]+$/, '').replace(/[_\-.]+/g, ' ');
export function famille(nom: string): { rang: number; titre: string } { const i = FAMILLES.findIndex(([r]) => r.test(clair(nom))); return i < 0 ? { rang: 99, titre: 'Autre pièce' } : { rang: /annexe/.test(clair(nom)) ? i + 50 : i, titre: /annexe/.test(clair(nom)) ? 'Annexe' : FAMILLES[i][1] }; }
export const trier = (p: Piece[]) => [...p].sort((a, b) => famille(a.nom).rang - famille(b.nom).rang || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
// The same document often comes twice: a PDF to read and an editable copy to fill in
export function ranger(p: Piece[]): { lire: Piece[]; remplir: Piece[] } {
  const pdf = new Set(p.filter(x => x.type === 'pdf').map(x => clair(x.nom)));
  const remplir = p.filter(x => x.type !== 'pdf' && (pdf.has(clair(x.nom)) || (famille(x.nom).rang >= 4 && famille(x.nom).rang <= 8)));
  return { lire: p.filter(x => !remplir.includes(x)), remplir };
}

export function enregistrerSous(p: Piece) {
  const mime = p.type === 'pdf' ? 'application/pdf' : 'application/octet-stream', u = URL.createObjectURL(new Blob([p.octets as BlobPart], { type: mime })), a = document.createElement('a');
  a.href = u; a.download = p.nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

// ── Reading PDF files ──
export type Pdf = import('pdfjs-dist').PDFDocumentProxy;
export async function ouvrirPdf(p: Piece): Promise<Pdf> {
  const [pdfjs, { default: worker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const outils = new URL(`${import.meta.env.BASE_URL}pdf/`, location.href).href;
  return pdfjs.getDocument({ data: p.octets.slice(), wasmUrl: `${outils}wasm/`, standardFontDataUrl: `${outils}standard_fonts/` }).promise as unknown as Promise<Pdf>;
}
// page 0: the document has no page numbers
export interface PageTexte { piece: string; page: number; texte: string }
export async function textes(pieces: Piece[]): Promise<PageTexte[]> {
  const out: PageTexte[] = [];
  for (const p of pieces.filter(x => x.type === 'pdf')) {
    try {
      const d = await ouvrirPdf(p);
      for (let i = 1; i <= Math.min(d.numPages, 150); i++) { const t = await (await d.getPage(i)).getTextContent(); out.push({ piece: p.nom, page: i, texte: t.items.map(x => ('str' in x ? x.str + (x.hasEOL ? ' ' : '') : '')).join('').replace(/\s+/g, ' ') }); }
      await d.loadingTask.destroy();
    } catch { /* unreadable document: skipped, it can still be opened elsewhere */ }
  }
  for (const p of pieces.filter(x => x.type === 'doc')) try { const texte = sansBalises(await versHtml(p)); if (texte.trim()) out.push({ piece: p.nom, page: 0, texte }); } catch { /* same */ }
  return out;
}
export interface Trouve { piece: string; page: number; avant: string; mot: string; apres: string }
export const plier = (s: string) => [...s].map(c => { const x = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return x.length === 1 ? x : c.length === 1 ? c : ' '; }).join('');
export function chercher(t: PageTexte[], motif: string, max = 40): Trouve[] {
  const out: Trouve[] = []; let r: RegExp;
  try { r = new RegExp(motif, 'g'); } catch { return out; }
  for (const p of t) {
    if (p.page && /\.{12,}.*\.{12,}/.test(p.texte)) continue; // table of contents
    const chars = [...p.texte], plat = plier(p.texte); let fin = -1;
    for (const m of plat.matchAll(r)) { if (!m[0] || m.index < fin) continue; const e = m.index + m[0].length; fin = m.index + 160; out.push({ piece: p.piece, page: p.page, avant: chars.slice(Math.max(0, m.index - 70), m.index).join(''), mot: chars.slice(m.index, e).join(''), apres: chars.slice(e, e + 130).join('') }); if (out.length >= max) return out; }
  }
  return out;
}
