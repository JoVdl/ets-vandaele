import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Download, ZoomIn, ZoomOut } from 'lucide-react';
import { versHtml } from '../../lib/documents';
import { lireHtml, lirePdf, lisibleAinsi, type Bloc } from '../../lib/lecture';
import Segmented from '../ui/Segmented';
import LectureFacile from './LectureFacile';
import { enregistrerSous, famille, ouvrirPdf, type Pdf, type Piece } from '../../lib/dossier';

// One page, drawn only when it comes near the screen and released when far away
function PagePdf({ pdf, n, largeur, ratio }: { pdf: Pdf; n: number; largeur: number; ratio: number }) {
  const boite = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null), [vue, setVue] = useState(false), [r, setR] = useState(ratio);
  useEffect(() => { const o = new IntersectionObserver(e => setVue(e[0].isIntersecting), { rootMargin: '900px 0px' }); o.observe(boite.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!vue) return;
    let fini = false, tache: { cancel: () => void } | undefined; const c = toile.current!;
    pdf.getPage(n).then(p => {
      if (fini) return;
      const v1 = p.getViewport({ scale: 1 }); setR(v1.height / v1.width);
      // iOS refuses very large canvases
      const nette = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(12e6 / (largeur * largeur * (v1.height / v1.width)))), v = p.getViewport({ scale: (largeur / v1.width) * nette });
      c.width = v.width; c.height = v.height;
      const t = p.render({ canvas: c, viewport: v }); tache = t; return t.promise;
    }).catch(() => undefined);
    return () => { fini = true; tache?.cancel(); c.width = c.height = 0; };
  }, [vue, pdf, n, largeur]);
  return <div ref={boite} data-page={n} className="bg-white shadow-md mx-auto mb-3 relative" style={{ width: largeur, height: largeur * r }}><canvas ref={toile} aria-label={`Page ${n}`} className="w-full h-full block" /></div>;
}

function VuePdf({ piece, page, zoom, onPages }: { piece: Piece; page: number; zoom: number; onPages: (n: number) => void }) {
  const zone = useRef<HTMLDivElement>(null), [pdf, setPdf] = useState<{ d: Pdf; ratio: number } | null>(null), [err, setErr] = useState(''), [large, setLarge] = useState(0);
  useEffect(() => { let d: Pdf | undefined, fini = false; ouvrirPdf(piece).then(async x => { d = x; if (fini) { x.loadingTask.destroy(); return; } const v = (await x.getPage(1)).getViewport({ scale: 1 }); if (fini) return; setPdf({ d: x, ratio: v.height / v.width }); onPages(x.numPages); }).catch(() => { if (!fini) setErr('Ce PDF ne s\'ouvre pas ici. Enregistre-le pour l\'ouvrir ailleurs.'); }); return () => { fini = true; d?.loadingTask.destroy(); }; }, [piece, onPages]);
  useEffect(() => { const f = () => setLarge(zone.current?.clientWidth ?? 0); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const l = Math.round(Math.min(Math.max(large - 24, 200), 900) * zoom), pret = !!pdf && large > 0;
  useEffect(() => { if (pret && page > 1) zone.current?.querySelector(`[data-page="${page}"]`)?.scrollIntoView(); }, [pret, page]);
  return <div ref={zone} className="flex-1 min-h-0 overflow-auto p-3 bg-[#D3DAD6]">{err ? <p className="text-center py-16 text-sm text-[#A80016]">{err}</p> : !pdf || !large ? <p className="text-center py-16 text-sm">Ouverture…</p> : Array.from({ length: pdf.d.numPages }, (_, i) => <PagePdf key={i} pdf={pdf.d} n={i + 1} largeur={l} ratio={pdf.ratio} />)}</div>;
}

// Office file: converted to plain page content, shown in a closed frame (no script, no form, no link out)
function VueDocument({ piece }: { piece: Piece }) {
  const [html, setHtml] = useState<string | null>(null), [err, setErr] = useState('');
  useEffect(() => { let fini = false; versHtml(piece).then(h => { if (!fini) { if (h.trim()) setHtml(h); else setErr('Document vide'); } }).catch(e => { if (!fini) setErr(/mot de passe/.test(String(e)) ? 'Ce document est protégé par un mot de passe.' : 'Ce document ne s\'ouvre pas ici.'); }); return () => { fini = true; }; }, [piece]);
  if (err || html === null) return <p className="flex-1 text-center py-16 text-sm">{err ? `${err} Enregistre-le avec le bouton en haut à droite pour l'ouvrir ailleurs.` : 'Ouverture…'}</p>;
  return <iframe title={piece.nom} sandbox="" className="flex-1 w-full bg-white" srcDoc={`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>body{font:16px/1.55 -apple-system,Inter,sans-serif;max-width:${/\.(xlsx?|xlsm|ods)$/i.test(piece.nom) ? 1100 : 760}px;margin:0 auto;padding:20px 16px 60px;color:#17201C}h2,h3,h4,h5{line-height:1.25;margin:1.4em 0 .4em}table{border-collapse:collapse;margin:10px 0;min-width:100%}td,th{min-width:24px;border:1px solid #cfd8d3;padding:6px 8px;vertical-align:top}img{max-width:100%}</style>${html}`} />;
}

type Mode = 'facile' | 'original';
const MODE = 'lecture_mode', texteSeul = (nom: string) => !/\.(xlsx?|xlsm|ods|png|jpe?g|gif|webp)$/i.test(nom);

export default function Lecteur({ piece, page = 1, cherche, onClose }: { piece: Piece; page?: number; cherche?: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1), [pages, setPages] = useState(0), [taille, setTaille] = useState(17);
  // null: being read; adapte = false when the document is mostly tables or a scan
  const [lu, setLu] = useState<{ blocs: Bloc[]; pdf?: Pdf; adapte: boolean } | null>(null), possible = texteSeul(piece.nom);
  const [choix, setChoix] = useState<Mode | null>(() => { try { return localStorage.getItem(MODE) === 'original' ? 'original' : null; } catch { return null; } });
  useEffect(() => {
    if (!possible) return; let fini = false, d: Pdf | undefined;
    (piece.type === 'pdf' ? ouvrirPdf(piece).then(async x => { d = x; if (fini) { x.loadingTask.destroy(); return; } const blocs = await lirePdf(x); if (!fini) { setPages(x.numPages); setLu({ blocs, pdf: x, adapte: lisibleAinsi(blocs) }); } }) : versHtml(piece).then(h => { const blocs = lireHtml(h); if (!fini) setLu({ blocs, adapte: blocs.length > 2 }); })).catch(() => { if (!fini) setLu({ blocs: [], adapte: false }); });
    return () => { fini = true; d?.loadingTask.destroy(); };
  }, [piece, possible]);
  const mode: Mode = !possible || (lu && !lu.blocs.length) ? 'original' : choix ?? (lu && !lu.adapte ? 'original' : 'facile');
  const choisir = (m: Mode) => { setChoix(m); try { localStorage.setItem(MODE, m); } catch { /* storage unavailable */ } };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [onClose]);
  const B = 'w-10 h-10 rounded-full bg-black/[0.06] flex items-center justify-center flex-shrink-0 disabled:opacity-40', facile = mode === 'facile';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={piece.nom} className="ui fixed inset-0 z-[760] bg-[#F6F9F7] flex flex-col">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2.5 pt-[max(10px,env(safe-area-inset-top))] border-b border-black/10">
        <button type="button" onClick={onClose} aria-label="Retour au marché" className={B}><ArrowLeft size={18} /></button>
        <div className="flex-1 min-w-[120px]"><p className="font-semibold text-[15px] truncate">{famille(piece.nom).titre}</p><p className="text-xs text-[#56635D] truncate">{piece.nom}{pages > 0 && `, ${pages} page${pages > 1 ? 's' : ''}`}</p></div>
        {possible && !(lu && !lu.blocs.length) && <div className="order-last sm:order-none w-full sm:w-auto flex justify-center"><Segmented light value={mode} onChange={choisir} options={[{ value: 'facile', label: 'Lecture facile' }, { value: 'original', label: 'Original' }]} /></div>}
        {(facile || piece.type === 'pdf') && <><button type="button" onClick={() => (facile ? setTaille(t => t - 1.5) : setZoom(z => Math.max(1, z - 0.5)))} disabled={facile ? taille <= 14 : zoom <= 1} aria-label="Réduire" className={B}><ZoomOut size={17} /></button><button type="button" onClick={() => (facile ? setTaille(t => t + 1.5) : setZoom(z => Math.min(3, z + 0.5)))} disabled={facile ? taille >= 26 : zoom >= 3} aria-label="Agrandir" className={B}><ZoomIn size={17} /></button></>}
        <button type="button" onClick={() => enregistrerSous(piece)} aria-label="Enregistrer ce document" className={B}><Download size={17} /></button>
      </header>
      {facile ? (lu ? <LectureFacile blocs={lu.blocs} pdf={lu.pdf} taille={taille} cherche={cherche} /> : <p className="flex-1 text-center py-16 text-sm">Mise en page…</p>) : piece.type === 'pdf' ? <VuePdf piece={piece} page={page} zoom={zoom} onPages={setPages} /> : <VueDocument piece={piece} />}
    </div>, document.body);
}
