import { Play } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Post } from '../../hooks/usePosts';
import type { Reglages } from '../../hooks/useMedias';
import { ecartJours } from '../../lib/factures';
import { JOURS_ESSAI, nouvelEssai, type Essai } from '../../lib/reseaux/programme';
import { attempt, Button, ConfirmButton, MUTED } from '../ui/kit';

const le = (d: string) => format(new Date(`${d}T12:00`), 'd MMMM', { locale: fr });
// The one-a-day trial: started and stopped by the patron, never on its own
export default function EssaiTikTok({ essai, posts, today, regler }: { essai?: Essai | null; posts: Post[]; today: string; regler: (p: Partial<Reglages>) => Promise<void> }) {
  const lancer = () => attempt(() => regler({ essai: nouvelEssai(today) }), 'Essai lancé. Valide maintenant les vidéos.'), fini = !!essai && today > essai.fin;
  const valides = essai ? new Set(posts.filter(p => p.date && p.date >= essai.debut && p.date <= essai.fin && p.plateformes.includes('TikTok') && (p.statut === 'programme' || p.statut === 'publie')).map(p => p.date)).size : 0;
  return (
    <div className="ui-card rounded-[20px] p-4 flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[230px]">
        <p className="font-semibold text-[15px]">Essai TikTok : une vidéo par jour</p>
        <p className={`text-[13px] ${MUTED} mt-0.5`}>{!essai ? `Pendant ${JOURS_ESSAI} jours, une vidéo courte les jours sans autre publication. Sur TikTok seulement. Vérifie d'abord ta formule Metricool : la gratuite s'arrête à 20 publications par mois.`
          : fini ? `Terminé le ${le(essai.fin)}. Compare les vues dans TikTok avant de recommencer.` : today < essai.debut ? `Commence le ${le(essai.debut)}, jusqu'au ${le(essai.fin)}. ${valides} jour${valides > 1 ? 's' : ''} validé${valides > 1 ? 's' : ''} sur ${JOURS_ESSAI}.` : `Jour ${ecartJours(essai.debut, today) + 1} sur ${JOURS_ESSAI}, jusqu'au ${le(essai.fin)}. ${valides} jour${valides > 1 ? 's' : ''} validé${valides > 1 ? 's' : ''}.`}</p>
      </div>
      {!essai ? <Button kind="primary" icon={Play} onClick={lancer}>Lancer l'essai</Button> : fini ? <Button onClick={() => attempt(() => regler({ essai: null }))}>Fermer</Button> : <ConfirmButton onConfirm={() => attempt(() => regler({ essai: null }), 'Essai arrêté. Ce qui est déjà validé partira quand même.')}>Arrêter l'essai</ConfirmButton>}
    </div>
  );
}
