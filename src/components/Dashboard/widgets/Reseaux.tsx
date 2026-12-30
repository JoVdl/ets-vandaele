import { useMemo } from 'react';
import { Share2, Star } from 'lucide-react';
import { format, startOfWeek, addDays, isSameDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Chantier } from '../../../types';
import type { usePosts } from '../../../hooks/usePosts';
import { ecartJours } from '../../../lib/factures';
import { idees } from '../../../lib/ideesPosts';
import PostsPanel from '../../Gestion/PostsPanel';
import { attempt, Button, MUTED } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

export default function Reseaux({ posts, chantiers, today, o }: { posts: ReturnType<typeof usePosts>; chantiers: Chantier[]; today: string; o: Ouverture }) {
  const { items, add } = posts, idee = useMemo(() => idees(chantiers).find(i => !items.some(p => p.texte.startsWith(i.texte.slice(0, 40)))), [chantiers, items]);
  const publies = items.filter(p => p.statut === 'publie').sort((a, b) => (b.date ?? b.creeLe).localeCompare(a.date ?? a.creeLe)), prets = items.filter(p => p.statut !== 'publie').sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
  const lundi = startOfWeek(new Date(`${today}T12:00`), { weekStartsOn: 1 }), dernier = publies[0] && ecartJours((publies[0].date ?? publies[0].creeLe).slice(0, 10), today);
  return (
    <Carte id="reseaux" title="Réseaux sociaux" icon={Share2} tone="pink" href="#gestion/reseaux" linkLabel="Plein écran" o={o} large count={prets.filter(p => p.date && p.date <= today).length} detail={<PostsPanel />}>
      <div className="flex gap-1 mb-2" aria-label="Posts de la semaine">{Array.from({ length: 7 }, (_, i) => addDays(lundi, i)).map(d => { const p = items.find(x => x.date && isSameDay(new Date(`${x.date}T12:00`), d)); return <span key={d.toISOString()} className="flex-1 text-center"><span className={`block text-[10px] ${MUTED}`}>{format(d, 'EEEEE', { locale: fr })}</span><span title={p?.texte.slice(0, 60)} className={`block h-2 rounded-full mt-0.5 ${p ? (p.statut === 'publie' ? 'bg-[#34C759]' : 'bg-[#FF2D55]') : 'bg-black/[0.08]'}`} /></span>; })}</div>
      <p className="text-[13px]">{prets.length ? <><b>{prets.length} post{prets.length > 1 ? 's' : ''}</b> à publier</> : dernier != null ? <>Dernier post il y a <b>{dernier} jours</b></> : 'Aucun post publié depuis l\'app'}</p>
      {prets[0] ? <p className={`text-xs ${MUTED} line-clamp-2 mt-1`}>{prets[0].texte}</p> : idee && <div className="mt-2 rounded-xl bg-[#FF2D55]/[0.08] px-3 py-2.5" data-actif><p className={`flex items-center gap-1 text-xs font-semibold ${MUTED}`}><Star size={11} />Idée du moment</p><p className="text-[13px] font-semibold mt-0.5">{idee.titre}</p><Button className="mt-2 !px-3 !py-1.5 !text-[13px]" onClick={() => attempt(async () => { await add({ texte: idee.texte, plateformes: ['Facebook', 'Instagram'], date: today, statut: 'brouillon', creeLe: new Date().toISOString() }); o.ouvrir('reseaux'); }, 'Brouillon créé')}>Préparer ce post</Button></div>}
    </Carte>
  );
}
