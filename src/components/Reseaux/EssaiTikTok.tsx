import { Play } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Post } from '../../hooks/usePosts';
import type { Reglages } from '../../hooks/useMedias';
import { ecartJours } from '../../lib/factures';
import { JOURS_ESSAI, nouvelEssai, seulTikTok, type Essai } from '../../lib/reseaux/programme';
import { attempt, Button, ConfirmButton, MUTED } from '../ui/kit';

const le = (d: string) => format(new Date(`${d}T12:00`), 'd MMMM', { locale: fr });
// The trial, one a day or within the free plan: started and stopped by the patron, never on its own
export default function EssaiTikTok({ essai, limite, proposees, posts, today, regler }: { limite: boolean; proposees: number; essai?: Essai | null; posts: Post[]; today: string; regler: (p: Partial<Reglages>) => Promise<void> }) {
  const lancer = () => attempt(() => regler({ essai: nouvelEssai(today) }), 'Essai lancé. Valide maintenant les vidéos.'), fini = !!essai && today > essai.fin;
  const valides = essai ? new Set(posts.filter(p => p.date && p.date >= essai.debut && p.date <= essai.fin && (limite ? seulTikTok(p) : p.plateformes.includes('TikTok')) && (p.statut === 'programme' || p.statut === 'publie')).map(p => p.date)).size : 0;
  const nb = `${valides} vidéo${valides > 1 ? 's' : ''} validée${valides > 1 ? 's' : ''}, ${proposees} à valider.`, plein = limite && !!essai && !fini && !valides && !proposees;
  return (
    <div className="ui-card rounded-[20px] p-4 flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[230px]">
        <p className="font-semibold text-[15px]">{limite ? 'Essai TikTok, sans dépasser le quota' : 'Essai TikTok : une vidéo par jour'}</p>
        <p className={`text-[13px] ${MUTED} mt-0.5`}>{!essai ? limite ? `Pendant ${JOURS_ESSAI} jours, des vidéos courtes sur TikTok seulement, réparties sur les places qui restent dans ton quota.` : `Pendant ${JOURS_ESSAI} jours, une vidéo courte les jours sans autre publication. Sur TikTok seulement.`
          : plein ? 'Plus de place ce mois-ci : tes autres publications remplissent le quota. Passe à 1 par semaine pour en libérer.'
          : fini ? `Terminé le ${le(essai.fin)}. Compare les vues dans TikTok avant de recommencer.` : today < essai.debut ? `Commence le ${le(essai.debut)}, jusqu'au ${le(essai.fin)}. ${nb}` : `Jour ${ecartJours(essai.debut, today) + 1} sur ${JOURS_ESSAI}, jusqu'au ${le(essai.fin)}. ${nb}`}</p>
      </div>
      {!essai ? <Button kind="primary" icon={Play} onClick={lancer}>Lancer l'essai</Button> : fini ? <Button onClick={() => attempt(() => regler({ essai: null }))}>Fermer</Button> : <ConfirmButton onConfirm={() => attempt(() => regler({ essai: null }), 'Essai arrêté. Ce qui est déjà validé partira quand même.')}>Arrêter l'essai</ConfirmButton>}
    </div>
  );
}
