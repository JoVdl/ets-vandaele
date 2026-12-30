import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pdf } from '../../lib/dossier';
import { plier } from '../../lib/dossier';
import { essentiel, reperer, type Bloc, type Genre } from '../../lib/lecture';

const GENRES: Record<Genre, { nom: string; c: string }> = {
  alerte: { nom: 'Obligations', c: 'bg-[#E0231C]/[0.13] text-[#9B0014]' }, date: { nom: 'Dates et durées', c: 'bg-[#0A6CFF]/[0.13] text-[#0848A8]' },
  argent: { nom: 'Argent', c: 'bg-[#34C759]/[0.2] text-[#0E5A28]' }, mesure: { nom: 'Mesures', c: 'bg-[#FF9500]/[0.2] text-[#7A4300]' },
};
function Texte({ s, vus }: { s: string; vus: Set<Genre> }) {
  return <>{reperer(s).map((m, i) => (m.g && vus.has(m.g) ? <mark key={i} className={`rounded-[5px] px-1 font-semibold ${GENRES[m.g].c}`}>{m.s}</mark> : m.s))}</>;
}

// A table keeps its exact look: this part of the page is drawn from the PDF itself
function Zone({ pdf, b, largeur }: { pdf: Pdf; b: Extract<Bloc, { t: 'zone' }>; largeur: number }) {
  const boite = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null), [vue, setVue] = useState(false), [r, setR] = useState(0.4);
  useEffect(() => { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) setVue(true); }, { rootMargin: '700px 0px' }); o.observe(boite.current!); return () => o.disconnect(); }, []);
  const l = Math.max(largeur, 560); // wide tables scroll sideways on a phone rather than shrink
  useEffect(() => {
    if (!vue) return; let fini = false, t: { cancel: () => void } | undefined;
    pdf.getPage(b.page).then(p => { if (fini) return; const v1 = p.getViewport({ scale: 1 }), k = (l / v1.width) * Math.min(window.devicePixelRatio || 1, 2.5), haut = v1.convertToViewportPoint(0, b.haut)[1], bas = v1.convertToViewportPoint(0, b.bas)[1], c = toile.current!; setR((bas - haut) / v1.width); const v = p.getViewport({ scale: k, offsetY: -haut * k }); c.width = v.width; c.height = Math.max(1, (bas - haut) * k); t = p.render({ canvas: c, viewport: v }); return (t as unknown as { promise: Promise<void> }).promise; }).catch(() => undefined);
    return () => { fini = true; t?.cancel(); };
  }, [vue, pdf, b, l]);
  return <div ref={boite} className="overflow-x-auto rounded-xl border border-black/10 bg-white my-3"><canvas ref={toile} aria-label={`Tableau, page ${b.page}`} style={{ width: l, height: l * r }} className="block" /></div>;
}

export default function LectureFacile({ blocs, pdf, taille, cherche }: { blocs: Bloc[]; pdf?: Pdf; taille: number; cherche?: string }) {
  const zone = useRef<HTMLDivElement>(null), [vus, setVus] = useState<Set<Genre>>(() => new Set(['alerte', 'date', 'argent', 'mesure'])), [largeur, setLargeur] = useState(0), [vise, setVise] = useState<number | null>(null);
  const cles = useMemo(() => essentiel(blocs), [blocs]);
  // Titles that hold nothing (cover page) are shown small above the next part
  const parties = useMemo(() => { const o: { titre: string; de: number; avant: string[]; blocs: { b: Bloc; i: number }[] }[] = []; let avant: string[] = [], p = { titre: '', de: 0, avant, blocs: [] as { b: Bloc; i: number }[] };
    const clore = () => { if (p.blocs.length) { o.push(p); avant = []; } else if (p.titre) avant.push(p.titre); };
    blocs.forEach((b, i) => { if (b.t === 'h' && b.n <= 2) { clore(); p = { titre: b.texte, de: i, avant, blocs: [] }; } else p.blocs.push({ b, i }); });
    clore(); if (!p.blocs.length && p.titre) o.push({ ...p, avant: avant.slice(0, -1) }); return o; }, [blocs]);
  const aller = (i: number) => { setVise(i); zone.current?.querySelector(`[data-b="${i}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  useEffect(() => { const f = () => setLargeur(Math.min((zone.current?.clientWidth ?? 0) - 64, 700)); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  useEffect(() => { if (!cherche) return; const q = plier(cherche).replace(/\s+/g, ' ').trim().slice(0, 40), i = blocs.findIndex(b => plier('texte' in b ? b.texte : b.rangs.flat().join(' ')).replace(/\s+/g, ' ').includes(q)); if (i >= 0) { const t = setTimeout(() => { setVise(i); zone.current?.querySelector(`[data-b="${i}"]`)?.scrollIntoView({ block: 'center' }); }, 150); return () => clearTimeout(t); } }, [cherche, blocs]);
  const bloc = (b: Bloc, i: number) => { const c = `scroll-mt-28 rounded-lg transition-colors duration-700 ${vise === i ? 'bg-[#FFD60A]/25 shadow-[0_0_0_6px_rgba(255,214,10,.25)]' : ''}`; return (
    <div key={i} data-b={i} className={c}>
      {b.t === 'h' ? <h4 className={`font-bold leading-snug mt-5 mb-1.5 ${b.n >= 4 ? 'text-[0.98em]' : 'text-[1.06em]'}`}>{b.texte}</h4>
        : b.t === 'p' ? <p className="my-2.5"><Texte s={b.texte} vus={vus} /></p>
        : b.t === 'li' ? <p className="my-1.5 pl-5 relative before:absolute before:left-1 before:top-[.62em] before:w-1.5 before:h-1.5 before:rounded-full before:bg-[#2B6B4E]"><Texte s={b.texte} vus={vus} /></p>
        : b.t === 'zone' ? pdf && largeur > 0 && <Zone pdf={pdf} b={b} largeur={largeur} />
        : <div className="overflow-x-auto my-3 rounded-xl border border-black/10"><table className="w-full text-[0.92em] border-collapse"><tbody>{(b.t === 'table' ? b.rangs : []).map((r, k) => <tr key={k} className="border-b border-black/[0.07] last:border-0 even:bg-black/[0.02]">{r.map((x, n) => <td key={n} className="px-3 py-2 align-top whitespace-pre-line min-w-[70px]"><Texte s={x} vus={vus} /></td>)}</tr>)}</tbody></table></div>}
    </div>); };
  return (
    <div ref={zone} className="flex-1 min-h-0 overflow-y-auto bg-[#EEF4F0] text-[#17201C]" style={{ fontSize: `${taille}px`, lineHeight: 1.6 }}>
      <div className="max-w-[780px] mx-auto px-3 sm:px-4 pt-4 pb-20">
        {cles.length > 1 && <section className="rounded-3xl bg-[#1F5A41] text-white p-4 sm:p-5 mb-4"><h3 className="font-bold text-[1.1em] mb-2.5">À retenir</h3><ul className="grid sm:grid-cols-2 gap-2">{cles.map(e => <li key={e.cle}><button type="button" onClick={() => aller(e.i)} className="w-full h-full text-left rounded-2xl bg-white/[0.12] hover:bg-white/20 px-3.5 py-2.5 transition-colors"><span className="block text-[13px] font-semibold text-[#BFE5D0]">{e.cle}</span><span className="block text-[15px] leading-snug mt-0.5 line-clamp-3 sm:line-clamp-4">{e.texte}</span></button></li>)}</ul><p className="text-xs text-white/75 mt-2.5">Phrases du document repérées toutes seules. Touche-en une pour la voir à sa place.</p></section>}
        <div className="sticky top-0 z-10 -mx-3 px-3 sm:mx-0 sm:px-0 py-2 bg-[#EEF4F0]/95 backdrop-blur space-y-2">
          {parties.length > 3 && <nav aria-label="Parties du document" className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">{parties.map((p, k) => <button key={k} type="button" onClick={() => zone.current?.querySelector(`[data-p="${k}"]`)?.scrollIntoView({ behavior: 'smooth' })} className="flex-shrink-0 max-w-[230px] truncate rounded-full bg-white px-3 py-1.5 text-[13px] font-medium shadow-sm">{p.titre.replace(/^(article\s+)?[\d.]+\s*[.:–-]*\s*/i, '') || p.titre || 'Début'}</button>)}</nav>}
          <div className="flex flex-wrap gap-1.5">{(Object.keys(GENRES) as Genre[]).map(g => <button key={g} type="button" aria-pressed={vus.has(g)} onClick={() => setVus(v => { const n = new Set(v); if (n.has(g)) n.delete(g); else n.add(g); return n; })} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${vus.has(g) ? GENRES[g].c : 'bg-black/[0.05] text-[#6B7671] line-through'}`}>{GENRES[g].nom}</button>)}</div>
        </div>
        {parties.map((p, k) => <section key={k} data-p={k} className="scroll-mt-24 rounded-3xl bg-white shadow-[0_1px_10px_rgba(20,60,40,.07)] px-4 sm:px-7 py-5 mt-3">{p.avant.length > 0 && <p className="text-sm text-[#56635D] mb-2">{p.avant.join(' · ')}</p>}{p.titre && <h3 data-b={p.de} className="text-[1.22em] font-bold tracking-tight leading-tight mb-1 text-[#1F5A41]">{p.titre}</h3>}{p.blocs.map(x => bloc(x.b, x.i))}</section>)}
      </div>
    </div>
  );
}
