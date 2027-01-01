import { Share2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMedias, useReglagesReseaux } from '../../../hooks/useMedias';
import type { usePosts } from '../../../hooks/usePosts';
import { ecartJours } from '../../../lib/factures';
import { CATALOGUE } from '../../../lib/reseaux/catalogue';
import { programmer, propositionsDuLot } from '../../../lib/reseaux/programme';
import { etatParution } from '../../../lib/reseaux/parution';
import { PUBLIES } from '../../../lib/reseaux/publies';
import { Affiche } from '../../Reseaux/Vignette';
import ReseauxPanel from '../../Reseaux/ReseauxPanel';
import { MUTED } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

export default function Reseaux({ posts, today, o }: { posts: ReturnType<typeof usePosts>; today: string; o: Ouverture }) {
  const { items } = posts, { lots } = useMedias(), { rythme, ecartees } = useReglagesReseaux();
  const prets = items.filter(p => p.statut !== 'publie' && p.date).sort((a, b) => a.date!.localeCompare(b.date!)), prevu = programmer({ today, rythme, nb: 1, posts: items, lots: lots.flatMap(propositionsDuLot), ecartees })[0];
  const valide = prets[0] && (!prevu || prets[0].date! <= prevu.date) ? prets[0] : undefined, date = valide?.date ?? prevu?.date, titre = valide ? valide.titre ?? valide.texte : prevu?.proposition.titre;
  const dernier = [...items.filter(p => p.statut === 'publie').map(p => (p.date ?? p.creeLe).slice(0, 10)), PUBLIES[0].date].sort().pop()!, jours = ecartJours(dernier, today), image = valide ? valide.affiche ?? CATALOGUE.find(c => c.id === valide.proposition)?.affiche : prevu?.proposition.affiche;
  const now = new Date(), etat = valide ? etatParution(valide, now) : 'a_valider', soucis = items.filter(p => ['erreur', 'rate'].includes(etatParution(p, now))).length;
  return (
    <Carte id="reseaux" title="Réseaux sociaux" icon={Share2} tone="pink" href="#gestion/reseaux" linkLabel="Plein écran" o={o} large count={soucis} detail={<ReseauxPanel />}>
      {titre ? <div className="flex gap-3"><Affiche src={image} lecture className="w-[62px] h-[110px] rounded-xl" /><div className="min-w-0"><p className={`text-xs font-semibold first-letter:uppercase ${MUTED}`}>{date! < today ? 'En retard' : date === today ? 'Aujourd\'hui' : format(new Date(`${date}T12:00`), 'EEEE d MMMM', { locale: fr })}</p><p className="text-[14px] font-semibold leading-snug mt-0.5 line-clamp-3">{titre}</p><p className={`text-xs ${MUTED} mt-1`}>{etat === 'a_valider' ? 'À valider' : etat === 'erreur' ? 'Refusée par Metricool' : etat === 'rate' ? 'Pas partie' : etat === 'parti' ? 'Partie' : 'Validée, part toute seule'}</p></div></div> : <p className="text-[13px]">Plus de vidéo prête : ajoute du contenu.</p>}
      <p className={`text-xs ${MUTED} mt-2.5`}>{jours > 14 ? <><b className="text-[#A80016]">{jours} jours</b> sans publier</> : `Dernière publication il y a ${jours} jour${jours > 1 ? 's' : ''}`}</p>
    </Carte>
  );
}
