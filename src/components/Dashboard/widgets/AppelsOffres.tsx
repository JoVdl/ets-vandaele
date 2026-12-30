import { Gavel, Gem } from 'lucide-react';
import { pepite } from '../../../lib/marches';
import { useMarches } from '../../../hooks/useMarches';
import { Limite, ListeMarches } from '../../Marches/MarchesView';
import { MUTED } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

export default function AppelsOffres({ o }: { o: Ouverture }) {
  const m = useMarches(), libres = m.avis.filter(a => m.etats[a.id]?.etat !== 'ecarte' && m.etats[a.id]?.etat !== 'repondu').sort((a, b) => Number(!pepite(a)) - Number(!pepite(b)) || (pepite(a) ? a.km - b.km : 0)), tops = libres.filter(pepite), cote = tops.filter(a => pepite(a) === 'a_cote' && !m.etats[a.id]);
  return (
    <Carte id="marches" title="Appels d'offres" icon={Gavel} tone="red" href="#marches" linkLabel="Plein écran" count={cote.length || undefined} o={o} large detail={<ListeMarches m={m} />}>
      {m.erreur && !m.avis.length ? <Vide>{m.erreur}</Vide> : !m.avis.length ? <Vide>{m.busy ? 'Lecture des avis officiels…' : 'Aucun avis ouvert pour ton métier'}</Vide> : <ul className="space-y-1">{libres.slice(0, 8).map(a => <li key={a.id}><a href={`#marches/${a.id}`} className={`flex items-start gap-2.5 py-1.5 ${pepite(a) ? `rounded-xl px-2.5 bg-gradient-to-r from-[#FFE9A8] to-[#FFD27A] ${pepite(a) === 'a_cote' ? 'ring-2 ring-inset ring-[#E0231C]' : ''}` : ''}`}>{pepite(a) && <Gem size={16} className="text-[#8A4300] mt-0.5 flex-shrink-0" aria-label="À ne pas rater" />}<span className="flex-1 min-w-0"><span className="block text-[13px] font-semibold leading-snug line-clamp-1">{a.objet}</span><span className={`block text-xs ${MUTED} truncate`}>{pepite(a) ? <b className="text-[#5C3500]">{a.km} km{a.ville ? `, ${a.ville}` : ''}</b> : `${a.acheteur}, ${a.km} km`}</span></span><Limite n={m.jours(a)} /></a></li>)}</ul>}
    </Carte>
  );
}
