import type { Post } from '../../hooks/usePosts';
import type { Reglages } from '../../hooks/useMedias';
import { bilanSon, type Cote } from '../../lib/reseaux/test-son';
import { attempt, Button, MUTED, num } from '../ui/kit';

const mot = (c: Cote) => `${c.nb} vidéo${c.nb > 1 ? 's' : ''}${c.vues != null ? `, ${num(c.vues)} vues en général` : ''}`;
export default function TestSon({ actif, posts, now, regler }: { actif: boolean; posts: Post[]; now: Date; regler: (p: Partial<Reglages>) => Promise<void> }) {
  const b = bilanSon(posts, now);
  return (
    <div className="ui-card rounded-[20px] p-4 flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[230px]">
        <p className="font-semibold text-[15px]">Test du son sur Instagram</p>
        <p className={`text-[13px] ${MUTED} mt-0.5`}>{actif ? 'Une vidéo sur deux part avec un titre du catalogue Instagram. Si le titre est refusé, elle repart avec sa musique.' : 'Arrêté : les nouvelles vidéos gardent leur musique.'}</p>
        <p className="text-[13px] mt-1.5">Titre Instagram : {mot(b.catalogue)}<br />Musique de la vidéo : {mot(b.origine)}</p>
      </div>
      <Button onClick={() => attempt(() => regler({ testSon: !actif }), actif ? 'Test arrêté' : 'Test relancé')}>{actif ? 'Arrêter le test' : 'Relancer le test'}</Button>
    </div>
  );
}
