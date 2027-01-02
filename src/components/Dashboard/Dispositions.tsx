import type { Layout } from 'react-grid-layout';
import { Check, LayoutGrid } from 'lucide-react';
import { MUTED, Sheet } from '../ui/kit';
import { DISPOSITIONS, memeDisposition } from './modeles';

const TUILES: Record<string, [nom: string, fond: string]> = {
  actions: ['À traiter', '#E3C6F7'], notes: ['Notes', '#FBE8A0'], cap: ['Cap', '#B9DEC9'], chantiers: ['Chantiers', '#FFD9A8'], mails: ['Mails', '#BCE6F0'], agenda: ['Agenda', '#FFCFC8'], compta: ['Factures', '#D3CEFA'],
  meteo: ['Météo', '#C4DAFB'], live: ['En direct', '#C2EFCB'], marches: ['Offres', '#FFC9BE'], materiel: ['Matériel', '#D5DAD8'], reseaux: ['Réseaux', '#FFC4D5'], devis: ['Devis', '#FFD9A8'], site: ['Mon site', '#BCE6F0'], robot: ['Robot', '#BCE6F0'],
};
// Small plan of an arrangement; the line marks the bottom of the first screen
function Plan({ layout }: { layout: Layout[] }) {
  const bas = Math.max(...layout.map(l => l.y + l.h));
  return (
    <div aria-hidden className="relative w-full rounded-xl bg-[#A9C4B5]" style={{ aspectRatio: `24 / ${bas * .52}` }}>
      {layout.map(l => <span key={l.i} className="absolute p-[2px]" style={{ left: `${l.x / 24 * 100}%`, top: `${l.y / bas * 100}%`, width: `${l.w / 24 * 100}%`, height: `${l.h / bas * 100}%` }}><span className="flex w-full h-full rounded-[6px] items-center justify-center text-[10px] sm:text-[11px] font-semibold text-[#25332D] overflow-hidden" style={{ background: TUILES[l.i]?.[1] }}>{TUILES[l.i]?.[0]}</span></span>)}
      {bas > 24 && <span className="absolute inset-x-0 border-t-2 border-dashed border-[#1F5039]" style={{ top: `${24 / bas * 100}%` }} />}
    </div>
  );
}

export default function Dispositions({ layout, avant, onChoisir, onClose }: { layout: Layout[]; avant: Layout[] | null; onChoisir: (l: Layout[], nom: string) => void; onClose: () => void }) {
  const liste = [...DISPOSITIONS, ...(avant ? [{ id: 'avant', nom: 'Ma disposition d\'avant', pour: 'Celle que tu avais faite toi-même.', layout: avant }] : [])];
  return (
    <Sheet size="lg" title="Dispositions types" icon={LayoutGrid} tone="blue" onClose={onClose}>
      <p className={`text-sm ${MUTED} mb-4`}>Touche celle que tu veux essayer. La tienne est gardée : tu pourras y revenir ici. Le trait en pointillés marque le bas du premier écran.</p>
      <ul className="grid sm:grid-cols-2 gap-4">{liste.map(d => { const ici = memeDisposition(layout, d.layout); return (
        <li key={d.id}><button type="button" aria-pressed={ici} onClick={() => onChoisir(d.layout, d.nom)} className={`ui-card w-full h-full rounded-[20px] p-3.5 text-left flex flex-col transition active:scale-[.99] ${ici ? 'ring-2 ring-[#0A6CFF]' : 'hover:ring-2 hover:ring-[#0A6CFF]/40'}`}>
          <span className="flex items-center gap-2 font-bold text-[16px]">{d.nom}{ici && <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A4FC0]"><Check size={13} strokeWidth={3} />En place</span>}</span>
          <span className={`text-[13px] ${MUTED} mt-0.5 mb-3`}>{d.pour}</span><span className="block"><Plan layout={d.layout} /></span>
        </button></li>); })}</ul>
    </Sheet>
  );
}
