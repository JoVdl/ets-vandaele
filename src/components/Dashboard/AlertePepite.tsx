import { ChevronRight, Gem, X } from 'lucide-react';
import { useMarches } from '../../hooks/useMarches';
import { pepite } from '../../lib/marches';

// A tender for his trade less than 50 km away, not looked at yet: shown above everything until he decides
export default function AlertePepite() {
  const m = useMarches(), l = m.avis.filter(a => pepite(a) === 'a_cote' && !m.etats[a.id]).sort((a, b) => a.km - b.km), a = l[0];
  if (!a) return null;
  const n = m.jours(a);
  return (
    <div role="alert" className="mx-4 sm:mx-8 mb-3 flex-shrink-0 flex items-center rounded-[20px] bg-gradient-to-r from-[#FFE08A] to-[#FFBE4D] ring-[3px] ring-[#E0231C] shadow-[0_14px_30px_-14px_rgba(150,60,0,.6)]">
      <a href={`#marches/${a.id}`} className="flex-1 min-w-0 flex items-center gap-3 pl-4 py-3"><Gem size={22} className="text-[#A3140E] flex-shrink-0" /><span className="flex-1 min-w-0"><span className="block text-[13px] font-bold text-[#A3140E]">Marché à {a.km} km de chez toi{a.ville ? `, ${a.ville}` : ''}. {n > 1 ? `Il reste ${n} jours` : 'C\'est le dernier moment'}{l.length > 1 ? `, et ${l.length - 1} autre${l.length > 2 ? 's' : ''} tout près` : ''}</span><span className="block text-[15px] font-bold text-[#3E2400] truncate">{a.objet}</span></span><ChevronRight size={20} className="text-[#5C3500] flex-shrink-0" /></a>
      <button type="button" onClick={() => m.poser(a, 'ecarte')} aria-label="Pas intéressé par ce marché" title="Pas intéressé" className="w-10 h-10 mx-1.5 rounded-full flex items-center justify-center text-[#5C3500] hover:bg-black/10 flex-shrink-0"><X size={18} /></button>
    </div>
  );
}
