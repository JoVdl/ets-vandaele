import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMedias, useReglagesReseaux } from '../../../hooks/useMedias';
import type { usePosts } from '../../../hooks/usePosts';
import { ecartJours } from '../../../lib/factures';
import { evenements, lundi, plus, semaine, sorti } from '../../../lib/reseaux/calendrier';
import { programmer, programmerCourtes, propositionsDuLot } from '../../../lib/reseaux/programme';
import { etatParution } from '../../../lib/reseaux/parution';
import { placesRestantes, quota } from '../../../lib/reseaux/quota';
import { JaugeQuota } from '../../Reseaux/Quota';
import { LigneSemaine } from '../../Reseaux/Calendrier';
import ReseauxPanel from '../../Reseaux/ReseauxPanel';
import { MUTED } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

export default function Reseaux({ posts, today, o }: { posts: ReturnType<typeof usePosts>; today: string; o: Ouverture }) {
  const { items } = posts, { lots } = useMedias(), { rythme, ecartees, essai, quota: max } = useReglagesReseaux(), [jour, setJour] = useState<string>();
  const now = new Date(), usuels = programmer({ today, rythme, nb: rythme * 10, posts: items, lots: lots.flatMap(propositionsDuLot), ecartees }), prevus = [...usuels, ...programmerCourtes({ today, essai, posts: items, prevus: usuels, ecartees, reste: placesRestantes(evenements(items, usuels, now), max) })], liste = evenements(items, prevus, now), debut = lundi(today);
  const faits = liste.filter(e => sorti(e.etat) && e.date <= today), jours = faits.length ? ecartJours(faits[faits.length - 1].date, today) : 0, suite = liste.find(e => e.date >= today && !sorti(e.etat)), soucis = items.filter(p => ['erreur', 'rate'].includes(etatParution(p, now))).length;
  const ouvrir = (d: string) => { setJour(d); o.ouvrir('reseaux'); }, suivi: Ouverture = { ...o, ouvrir: id => { if (!id) setJour(undefined); o.ouvrir(id); } };
  return (
    <Carte id="reseaux" title="Réseaux sociaux" icon={Share2} tone="pink" href="#gestion/reseaux" linkLabel="Plein écran" o={suivi} large count={soucis} detail={<ReseauxPanel jour={jour} />}>
      <div className="space-y-2.5">
        <LigneSemaine s={semaine(debut, liste, rythme, today, essai)} titre="Cette semaine" today={today} onJour={ouvrir} />
        <LigneSemaine s={semaine(plus(debut, 7), liste, rythme, today, essai)} titre="La semaine prochaine" today={today} onJour={ouvrir} />
      </div>
      <div className="mt-3 pt-2.5 border-t border-black/[0.08]"><JaugeQuota q={quota(today.slice(0, 7), liste, max)} /></div>
      {suite && <p className="text-[13px] leading-snug mt-2.5"><span className={MUTED}>{suite.date === today ? 'Aujourd\'hui' : <span className="inline-block first-letter:uppercase">{format(new Date(`${suite.date}T12:00`), 'EEEE d', { locale: fr })}</span>} : </span><b className="font-semibold">{suite.titre}</b></p>}
      <p className={`text-xs ${MUTED} mt-1.5`}>{jours > 14 ? <><b className="text-[#A80016]">{jours} jours</b> sans publier</> : jours === 0 ? 'Dernière publication aujourd\'hui' : `Dernière publication il y a ${jours} jour${jours > 1 ? 's' : ''}`}</p>
    </Carte>
  );
}
