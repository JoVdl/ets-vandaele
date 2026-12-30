// Turns office files into simple page content, on the device: Word (old and new), LibreOffice, Excel, RTF, images.
// The result is shown in a closed frame; everything that comes from the file is escaped here.
import type { Piece } from './dossier';

export const ech = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const debute = (o: Uint8Array, s: string) => [...s].every((c, i) => o[i] === c.charCodeAt(0));
const cp1252 = new TextDecoder('windows-1252');

// ── Old Word files (.doc, 1997 to 2003) ──
interface Para { texte: string; tableau: boolean; finLigne: boolean; titre: number }
export function lireDoc(mot: Uint8Array, table: (nom: string) => Uint8Array | null): Para[] {
  const v = new DataView(mot.buffer, mot.byteOffset, mot.byteLength);
  if (v.getUint16(0, true) !== 0xA5EC) throw new Error('Pas un document Word');
  const drapeaux = v.getUint16(0x0A, true);
  if (drapeaux & 0x0100) throw new Error('Document protégé par un mot de passe');
  const t = table(drapeaux & 0x0200 ? '1Table' : '0Table');
  if (!t) throw new Error('Document incomplet');
  const tv = new DataView(t.buffer, t.byteOffset, t.byteLength), total = v.getUint32(0x4C, true);
  // Paragraph properties, by position in the file
  const props: { fc: number; fin: number; tableau: boolean; finLigne: boolean; style: number }[] = [];
  const bte = v.getUint32(0x102, true), nb = (v.getUint32(0x106, true) - 4) / 8;
  for (let i = 0; i < nb; i++) {
    const page = (tv.getUint32(bte + (nb + 1) * 4 + i * 4, true) & 0x3FFFFF) * 512, n = mot[page + 511];
    for (let k = 0; k < n; k++) {
      const p = { fc: v.getUint32(page + k * 4, true), fin: v.getUint32(page + k * 4 + 4, true), tableau: false, finLigne: false, style: 0 }, off = mot[page + (n + 1) * 4 + k * 13] * 2;
      if (off) {
        let q = page + off, cb = mot[q++]; if (cb === 0) cb = mot[q++] * 2; else cb = cb * 2 - 1;
        const bout = Math.min(q + cb, page + 511); p.style = v.getUint16(q, true); q += 2;
        while (q + 2 < bout) {
          const op = v.getUint16(q, true); q += 2;
          if (op === 0x2416) p.tableau = mot[q] === 1; else if (op === 0x2417) p.finLigne = mot[q] === 1;
          const genre = op >> 13; q += op === 0xD608 || op === 0xD606 ? v.getUint16(q, true) + 1 : genre === 6 ? mot[q] + 1 : [1, 1, 2, 4, 2, 2, 0, 3][genre];
        }
      }
      props.push(p);
    }
  }
  props.sort((a, b) => a.fc - b.fc);
  const prop = (fc: number) => { let a = 0, b = props.length - 1; while (a <= b) { const m = (a + b) >> 1; if (fc < props[m].fc) b = m - 1; else if (fc >= props[m].fin) a = m + 1; else return props[m]; } return undefined; };
  // Text pieces, in reading order
  let c = v.getUint32(0x1A2, true); const fin = c + v.getUint32(0x1A6, true);
  while (c < fin && t[c] === 1) c += 3 + tv.getUint16(c + 1, true);
  if (t[c] !== 2) throw new Error('Document incomplet');
  const n = (tv.getUint32(c + 1, true) - 4) / 12, cps = c + 5, out: Para[] = [], champ: boolean[] = [];
  let cur = '';
  for (let i = 0; i < n; i++) {
    const a = tv.getUint32(cps + i * 4, true), b = Math.min(tv.getUint32(cps + i * 4 + 4, true), total), brut = tv.getUint32(cps + (n + 1) * 4 + i * 8 + 2, true), serre = !!(brut & 0x40000000), fc = serre ? (brut & 0x3FFFFFFF) / 2 : brut & 0x3FFFFFFF;
    if (b <= a) continue;
    const s = serre ? cp1252.decode(mot.subarray(fc, fc + b - a)) : new TextDecoder('utf-16le').decode(mot.subarray(fc, fc + (b - a) * 2));
    for (let k = 0; k < s.length; k++) {
      const ch = s.charCodeAt(k);
      if (ch === 0x13) champ.push(true); else if (ch === 0x14) champ[champ.length - 1] = false; else if (ch === 0x15) champ.pop();
      else if (champ.includes(true)) continue; // field instruction, not shown in Word either
      else if (ch === 0x0D || ch === 0x07 || ch === 0x0C) {
        const p = prop(fc + (serre ? k : k * 2)), tableau = !!p?.tableau || ch === 0x07;
        out.push({ texte: cur + (ch === 0x07 ? '\u0007' : ''), tableau, finLigne: !!p?.finLigne, titre: p && p.style >= 1 && p.style <= 9 ? p.style : 0 }); cur = '';
      } else if (ch === 0x0B) cur += '\n'; else if (ch === 0x1E) cur += '-'; else if (ch >= 0x20 || ch === 0x09) cur += s[k];
    }
  }
  if (cur.trim()) out.push({ texte: cur, tableau: false, finLigne: false, titre: 0 });
  return out;
}
const ligne = (s: string) => ech(s).replace(/\t/g, '&emsp;').replace(/\n/g, '<br>');
export function parasHtml(paras: Para[]): string {
  let html = '', rangs = '', cellules: string[] = [], cellule: string[] = [];
  const fermer = () => { if (cellules.length || cellule.length) { rangs += `<tr>${[...cellules, ...(cellule.length ? [cellule.join('<br>')] : [])].map(x => `<td>${x}</td>`).join('')}</tr>`; cellules = []; cellule = []; } if (rangs) { html += `<table>${rangs}</table>`; rangs = ''; } };
  for (const p of paras) {
    const bout = p.texte.endsWith('\u0007'), t = ligne(bout ? p.texte.slice(0, -1) : p.texte);
    if (!p.tableau) { fermer(); if (t.trim()) html += p.titre ? `<h${Math.min(p.titre + 1, 5)}>${t}</h${Math.min(p.titre + 1, 5)}>` : `<p>${t}</p>`; continue; }
    if (p.finLigne) { if (cellules.length) rangs += `<tr>${cellules.map(x => `<td>${x}</td>`).join('')}</tr>`; cellules = []; cellule = []; continue; }
    if (t.trim()) cellule.push(t);
    if (bout) { cellules.push(cellule.join('<br>')); cellule = []; }
  }
  fermer(); return html;
}

// ── RTF, often saved under the name .doc ──
export function lireRtf(o: Uint8Array): string {
  const s = cp1252.decode(o), pile: boolean[] = []; let muet = false, out = '', saut = 0;
  for (const m of s.matchAll(/([{}])|\\'([0-9a-f]{2})|\\u(-?\d+) ?|\\([a-z]+)(-?\d+)? ?|\\([^a-z])|([^\\{}\r\n]+)/gi)) {
    if (m[1] === '{') { pile.push(muet); continue; }
    if (m[1] === '}') { muet = pile.pop() ?? false; continue; }
    if (m[6] === '*' || /^(fonttbl|colortbl|stylesheet|info|pict|header[lrf]?|footer[lrf]?|listtable|themedata|datastore|latentstyles|fldinst)$/.test(m[4] ?? '')) { muet = true; continue; }
    if (muet) continue;
    if (m[2]) { if (saut) saut--; else out += cp1252.decode(new Uint8Array([parseInt(m[2], 16)])); }
    else if (m[3]) { out += String.fromCharCode((Number(m[3]) + 65536) % 65536); saut = 1; }
    else if (m[4]) out += { par: '\r', line: '\n', tab: '\t', cell: '\t', row: '\r', emdash: ', ', endash: '-', rquote: '’', lquote: '‘', bullet: '•' }[m[4]] ?? '';
    else if (m[6]) out += m[6] === '~' ? ' ' : /[\\{}]/.test(m[6]) ? m[6] : '';
    else if (m[7]) { out += saut && !/^\\/.test(m[7]) ? m[7].slice(1) : m[7]; saut = 0; }
  }
  return out.split('\r').filter(x => x.trim()).map(x => `<p>${ligne(x)}</p>`).join('');
}

// ── LibreOffice text (.odt) ──
const b64 = (o: Uint8Array) => { let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
const imageDe = (nom: string, o: Uint8Array) => { const t = /\.png$/i.test(nom) ? 'png' : /\.jpe?g$/i.test(nom) ? 'jpeg' : /\.gif$/i.test(nom) ? 'gif' : /\.webp$/i.test(nom) ? 'webp' : ''; return t ? `<img alt="" src="data:image/${t};base64,${b64(o)}">` : ''; };
async function lireOdt(o: Uint8Array): Promise<string> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(o, { filter: f => f.name === 'content.xml' || (/^Pictures\//.test(f.name) && f.originalSize < 8e6) });
  const x = new DOMParser().parseFromString(strFromU8(z['content.xml']), 'application/xml'), gras = new Set<string>();
  for (const s of x.getElementsByTagName('style:style')) if ([...s.getElementsByTagName('style:text-properties')].some(p => p.getAttribute('fo:font-weight') === 'bold')) gras.add(s.getAttribute('style:name') ?? '');
  const dans = (e: Node): string => [...e.childNodes].map(voir).join('');
  const voir = (n: Node): string => {
    if (n.nodeType === 3) return ech(n.textContent ?? '');
    if (n.nodeType !== 1) return '';
    const e = n as Element, st = e.getAttribute('text:style-name') ?? '';
    switch (e.nodeName) {
      case 'text:h': { const h = Math.min(Number(e.getAttribute('text:outline-level')) || 1, 4) + 1; return `<h${h}>${dans(e)}</h${h}>`; }
      case 'text:p': { const t = dans(e); return t.trim() ? `<p>${gras.has(st) ? `<b>${t}</b>` : t}</p>` : ''; }
      case 'text:span': return gras.has(st) ? `<b>${dans(e)}</b>` : dans(e);
      case 'text:s': return ' '.repeat(Math.min(Number(e.getAttribute('text:c')) || 1, 80));
      case 'text:tab': return '&emsp;';
      case 'text:line-break': return '<br>';
      case 'text:list': return `<ul>${dans(e)}</ul>`;
      case 'text:list-item': return `<li>${dans(e)}</li>`;
      case 'table:table': return `<table>${dans(e)}</table>`;
      case 'table:table-row': return `<tr>${dans(e)}</tr>`;
      case 'table:table-cell': return `<td colspan="${Math.min(Number(e.getAttribute('table:number-columns-spanned')) || 1, 50)}" rowspan="${Math.min(Number(e.getAttribute('table:number-rows-spanned')) || 1, 500)}">${dans(e)}</td>`;
      case 'draw:image': { const h = e.getAttribute('xlink:href') ?? ''; return z[h] ? imageDe(h, z[h]) : ''; }
      case 'text:tracked-changes': case 'office:annotation': case 'text:sequence-decls': case 'office:forms': case 'svg:title': case 'svg:desc': case 'table:covered-table-cell': return '';
      default: return dans(e);
    }
  };
  const corps = x.getElementsByTagName('office:text')[0];
  if (!corps) throw new Error('Document illisible');
  return voir(corps);
}

// ── Excel and LibreOffice tables ──
// The library writes numbers the American way: 10,940.50 must read 10 940,50
export const nombreFr = (w: string) => (/^[^A-Za-z/:]*\d[^A-Za-z/:]*$/.test(w) ? w.replace(/[.,]/g, c => (c === ',' ? '\u202f' : ',')) : w);
async function lireTableur(o: Uint8Array): Promise<string> {
  const X = await import('xlsx'), w = X.read(o, { type: 'array', sheetRows: 3000, cellDates: true });
  for (const f of Object.values(w.Sheets)) for (const [k, c] of Object.entries(f)) if (k[0] !== '!') { if (c.t === 'n' && c.w) c.w = nombreFr(c.w); else if (c.t === 'd' && c.v instanceof Date) c.w = c.v.toLocaleDateString('fr-FR', { timeZone: 'UTC' }); }
  const vues = w.SheetNames.filter((_, i) => !w.Workbook?.Sheets?.[i]?.Hidden);
  return vues.map(n => { const f = w.Sheets[n]; return f['!ref'] ? `${vues.length > 1 ? `<h2>${ech(n)}</h2>` : ''}${X.utils.sheet_to_html(f, { header: '', footer: '' }).replace(/<(\/?)a\b[^>]*>/g, '')}` : ''; }).join('');
}

export const lisible = (nom: string) => /\.(pdf|docx?|docm|rtf|odt|xlsx?|xlsm|ods|png|jpe?g|gif|webp|txt)$/i.test(nom);
export async function versHtml(p: Piece): Promise<string> {
  const o = p.octets, zip = debute(o, 'PK'), nom = p.nom.toLowerCase();
  if (/\.(png|jpe?g|gif|webp)$/.test(nom)) return imageDe(nom, o);
  if (/\.(xlsx?|xlsm|ods)$/.test(nom)) return lireTableur(o);
  if (/\.odt$/.test(nom)) return lireOdt(o);
  if (/\.txt$/.test(nom)) return `<p>${ligne(cp1252.decode(o))}</p>`;
  if (debute(o, '{\\rtf')) return lireRtf(o);
  if (zip) { const m = await import('mammoth'); return (await (m.default ?? m).convertToHtml({ arrayBuffer: o.slice().buffer as ArrayBuffer })).value; }
  const { CFB } = await import('xlsx'), c = CFB.read(o, { type: 'array' }), lire = (n: string) => { const e = CFB.find(c, n); return e ? Uint8Array.from(e.content as ArrayLike<number>) : null; }, mot = lire('WordDocument');
  if (!mot) throw new Error('Document illisible');
  return parasHtml(lireDoc(mot, lire));
}
export const sansBalises = (h: string) => h.replace(/<img[^>]*>/g, ' ').replace(/<(b|\/b)>/g, '').replace(/<[^>]+>/g, ' ').replace(/&emsp;|&nbsp;/g, ' ').replace(/&#39;|&apos;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
