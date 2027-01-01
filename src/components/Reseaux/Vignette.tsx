import { useEffect, useRef, useState } from 'react';
import { Film, Play } from 'lucide-react';
import type { Plan, Style } from '../../lib/reseaux/types';

export function Affiche({ src, alt = '', className = '', lecture = false, entier = false }: { src?: string; alt?: string; className?: string; lecture?: boolean; entier?: boolean }) {
  return (
    <span className={`relative block overflow-hidden bg-[#1F5039] flex-shrink-0 ${className}`}>
      {src ? <img src={src} alt={alt} loading="lazy" className={`absolute inset-0 w-full h-full ${entier ? 'object-contain' : 'object-cover'}`} /> : <Film size={20} className="absolute inset-0 m-auto text-white/70" />}
      {lecture && <span className="absolute inset-0 m-auto w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center"><Play size={15} fill="currentColor" className="ml-0.5" /></span>}
    </span>
  );
}
// Still picture of a shot, painted with the same code as the video
export function Image({ plan, style, className = '' }: { plan: Plan; style?: Style; className?: string }) {
  const toile = useRef<HTMLCanvasElement>(null), [rate, setRate] = useState(false), cle = JSON.stringify(plan);
  useEffect(() => {
    let vivant = true; const t = setTimeout(async () => { try { const { apercu } = await import('../../lib/reseaux/montage'); const c = document.createElement('canvas'); await apercu(c, JSON.parse(cle) as Plan, undefined, style); const d = toile.current; if (!vivant || !d) return; d.width = 360; d.height = 640; d.getContext('2d')!.drawImage(c, 0, 0, 360, 640); setRate(false); } catch { if (vivant) setRate(true); } }, 250);
    return () => { vivant = false; clearTimeout(t); };
  }, [cle, style]);
  return <span className={`relative block overflow-hidden bg-[#1F5039] ${className}`}><canvas ref={toile} className="absolute inset-0 w-full h-full object-cover" />{rate && <span className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] text-white">Image illisible ici</span>}</span>;
}
