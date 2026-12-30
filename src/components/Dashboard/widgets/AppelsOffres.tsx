import { Gavel } from 'lucide-react';
import { useMarches } from '../../../hooks/useMarches';
import { Limite, ListeMarches } from '../../Marches/MarchesView';
import { MUTED } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

export default function AppelsOffres({ o }: { o: Ouverture }) {
  const m = useMarches(), libres = m.avis.filter(a => m.etats[a.id]?.etat !== 'ecarte' && m.etats[a.id]?.etat !== 'repondu');
  return (
    <Carte id="marches" title="Appels d'offres" icon={Gavel} tone="red" href="#marches" linkLabel="Plein écran" o={o} large detail={<ListeMarches m={m} />}>
      {m.erreur && !m.avis.length ? <Vide>{m.erreur}</Vide> : !m.avis.length ? <Vide>{m.busy ? 'Lecture des avis officiels…' : 'Aucun avis ouvert pour ton métier'}</Vide> : <ul>{libres.slice(0, 8).map(a => <li key={a.id}><a href={`#marches/${a.id}`} className="flex items-start gap-3 py-1.5"><span className="flex-1 min-w-0"><span className="block text-[13px] font-semibold leading-snug line-clamp-1">{a.objet}</span><span className={`block text-xs ${MUTED} truncate`}>{a.acheteur}, {a.km} km</span></span><Limite n={m.jours(a)} /></a></li>)}</ul>}
    </Carte>
  );
}
