import { useState } from 'react';
import { CalendarCheck, Megaphone, PenLine, RefreshCw } from 'lucide-react';
import { format, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useToday } from '../../hooks/useMetier';
import { useMedias, useReglagesReseaux } from '../../hooks/useMedias';
import { usePosts, type Post } from '../../hooks/usePosts';
import { CATALOGUE } from '../../lib/reseaux/catalogue';
import { programmer, propositionsDuLot, type Prevu, type Rythme } from '../../lib/reseaux/programme';
import { dureeMontage, GENRES, texteComplet, type Genre, type Proposition } from '../../lib/reseaux/types';
import { attempt, Button, Empty, MUTED, Pill, Section } from '../ui/kit';
import Segmented from '../ui/Segmented';
import Contenu from './Contenu';
import Fiche, { type Ouverte } from './Fiche';
import Resultats from './Resultats';
import { Affiche } from './Vignette';

type Vue = 'programme' | 'contenu' | 'videos' | 'resultats';
const quand = (d: string, h?: string) => `${format(new Date(`${d}T12:00`), 'EEEE d MMMM', { locale: fr })}${h ? `, ${h.replace(':', ' h ').replace(' h 00', ' h')}` : ''}`;
const affiche = (p: Post) => p.affiche ?? CATALOGUE.find(c => c.id === p.proposition)?.affiche ?? (p.video ? undefined : p.media?.[0]);

export default function ReseauxPanel() {
  const posts = usePosts(), medias = useMedias(), { rythme, ecartees, regler } = useReglagesReseaux(), today = useToday();
  const [vue, setVue] = useState<Vue>('programme'), [ouverte, setOuverte] = useState<Ouverte | null>(null), [genre, setGenre] = useState<Genre | 'tout'>('tout'), [occupe, setOccupe] = useState(false), [publies, setPublies] = useState(false);
  const prevus = programmer({ today, rythme, nb: rythme * 8, posts: posts.items, lots: medias.lots.flatMap(propositionsDuLot), ecartees });
  const enCours = posts.items.filter(p => p.statut !== 'publie'), faits = posts.items.filter(p => p.statut === 'publie').sort((a, b) => (b.date ?? b.creeLe).localeCompare(a.date ?? a.creeLe));
  const lignes: { date: string; post?: Post; prevu?: Prevu }[] = [...enCours.map(post => ({ date: post.date ?? '', post })), ...prevus.map(prevu => ({ date: prevu.date, prevu }))].sort((a, b) => a.date.localeCompare(b.date));
  const semaines = new Map<string, typeof lignes>(); for (const l of lignes) { const s = !l.date ? 'Sans date' : l.date < today ? 'En retard' : `Semaine du ${format(startOfWeek(new Date(`${l.date}T12:00`), { weekStartsOn: 1 }), 'd MMMM', { locale: fr })}`; semaines.set(s, [...(semaines.get(s) ?? []), l]); }
  const enregistrer = (p: Prevu) => posts.add({ texte: texteComplet(p.proposition), court: `${p.proposition.court} ${p.proposition.tags}`, titre: p.proposition.titre, proposition: p.proposition.id, affiche: p.proposition.affiche, video: p.proposition.video, montage: p.proposition.video ? undefined : p.proposition.montage, plateformes: ['Facebook', 'Instagram', 'TikTok'], date: p.date, heure: p.heure, statut: 'programme', creeLe: new Date().toISOString() });
  const mois = prevus.slice(0, rythme * 4);
  const ouvrirProposition = (p: Proposition) => { const q = prevus.find(x => x.proposition.id === p.id) ?? prevus[0]; setOuverte({ proposition: p, date: q?.date ?? today, heure: q?.heure }); };
  return (
    <div className="space-y-4">
      <Segmented<Vue> light value={vue} onChange={setVue} options={[{ value: 'programme', label: 'Programme' }, { value: 'contenu', label: 'Contenu' }, { value: 'videos', label: 'Vidéos' }, { value: 'resultats', label: 'Résultats' }]} />
      {vue === 'programme' && <>
        <div className="ui-card rounded-[20px] p-4 flex flex-wrap items-center gap-3">
          <Segmented light value={String(rythme)} onChange={v => attempt(() => regler({ rythme: Number(v) as Rythme }))} options={[{ value: '1', label: '1 par semaine' }, { value: '2', label: '2 par semaine' }]} />
          {mois.length > 0 && <Button kind="primary" icon={CalendarCheck} disabled={occupe} className="sm:ml-auto" onClick={async () => { setOccupe(true); await attempt(async () => { for (const p of mois) await enregistrer(p); }, `${mois.length} publications validées`); setOccupe(false); }}>Valider les {mois.length} prochaines</Button>}
          <p className={`w-full text-xs ${MUTED}`}>Vidéo et texte sont faits. Tu valides, et le jour venu tu appuies sur « Publier ».</p>
        </div>
        {[...semaines].map(([s, l]) => (
          <Section key={s} title={s} flush><ul className="divide-y divide-black/[0.07]">{l.map(({ post, prevu }) => { const p = prevu?.proposition, src = post ? affiche(post) : p?.affiche, d = post?.date ?? prevu?.date, du = !!post && !!d && d <= today, voir = () => setOuverte(post ? { post } : { proposition: p, date: prevu!.date, heure: prevu!.heure }); return (
            <li key={post?.id ?? p!.id} className="flex gap-3.5 p-3.5">
              <button type="button" onClick={voir} aria-label="Voir la vidéo" className="flex-shrink-0"><Affiche src={src} lecture={!!(p || post?.video || post?.montage)} className="w-[78px] h-[138px] rounded-xl" /></button>
              <div className="flex-1 min-w-0 flex flex-col">
                <p className="flex flex-wrap items-center gap-1.5 mb-1">{d && <span className={`text-xs font-semibold first-letter:uppercase ${MUTED}`}>{quand(d, post?.heure ?? prevu?.heure)}</span>}{du ? <Pill tone="orange">À publier</Pill> : post ? <Pill tone={post.statut === 'programme' ? 'green' : 'gray'}>{post.statut === 'programme' ? 'Validé' : 'Brouillon'}</Pill> : <Pill tone="blue">Proposition</Pill>}</p>
                <button type="button" onClick={voir} className="text-left font-semibold text-[15px] leading-snug">{post ? post.titre ?? post.texte.slice(0, 70) : p!.titre}</button>
                <p className={`text-[13px] ${MUTED} mt-1 line-clamp-3`}>{p ? p.pourquoi : post!.texte}</p>
                <div className="flex flex-wrap gap-2 mt-auto pt-2.5"><Button kind={du ? 'primary' : 'plain'} className="!px-3.5 !py-1.5" onClick={voir}>{du ? 'Publier' : 'Voir'}</Button>{prevu && <><Button className="!px-3.5 !py-1.5" onClick={() => attempt(() => enregistrer(prevu), 'Publication validée')}>Valider</Button><Button icon={RefreshCw} className="!px-3.5 !py-1.5" onClick={() => attempt(() => regler({ ecartees: [...ecartees, p!.id] }))}>Autre idée</Button></>}</div>
              </div>
            </li>); })}</ul></Section>))}
        {lignes.length === 0 && <Section><Empty icon={Megaphone} title="Toutes les vidéos prêtes sont passées">Ajoute du contenu, ou remets les idées écartées.</Empty></Section>}
        <div className="flex flex-wrap gap-2"><Button icon={PenLine} onClick={() => setOuverte({ date: today })}>Écrire un post</Button>{ecartees.length > 0 && <Button onClick={() => attempt(() => regler({ ecartees: [] }), 'Idées remises')}>Remettre {ecartees.length} idée{ecartees.length > 1 ? 's' : ''} écartée{ecartees.length > 1 ? 's' : ''}</Button>}{faits.length > 0 && <Button onClick={() => setPublies(x => !x)}>{publies ? 'Masquer' : 'Voir'} les {faits.length} publiés</Button>}</div>
        {publies && <Section flush><ul className="divide-y divide-black/[0.07]">{faits.map(p => <li key={p.id}><button type="button" onClick={() => setOuverte({ post: p })} className="w-full flex items-center gap-3 p-3 text-left"><Affiche src={affiche(p)} className="w-10 h-16 rounded-lg" /><span className="min-w-0"><span className="block text-sm font-semibold truncate">{p.titre ?? p.texte.slice(0, 60)}</span><span className={`block text-xs ${MUTED}`}>{quand((p.date ?? p.creeLe).slice(0, 10))}</span></span></button></li>)}</ul></Section>}
      </>}
      {vue === 'contenu' && <Contenu medias={medias} ouvrir={ouvrirProposition} />}
      {vue === 'videos' && <>
        <div><Segmented<Genre | 'tout'> light value={genre} onChange={setGenre} options={[{ value: 'tout', label: 'Toutes' }, ...(Object.keys(GENRES) as Genre[]).map(g => ({ value: g, label: GENRES[g] }))]} /></div>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">{CATALOGUE.filter(p => genre === 'tout' || p.genre === genre).map(p => <li key={p.id}><button type="button" onClick={() => ouvrirProposition(p)} className="w-full text-left"><Affiche src={p.affiche} lecture className="aspect-[9/16] rounded-2xl" /><span className="block text-sm font-semibold leading-snug mt-1.5">{p.titre}</span><span className={`block text-xs ${MUTED}`}>{Math.round(dureeMontage(p.montage))} secondes{posts.items.some(x => x.proposition === p.id && x.statut === 'publie') ? ', déjà publiée' : ''}</span></button></li>)}</ul>
      </>}
      {vue === 'resultats' && <Resultats />}
      {ouverte && <Fiche key={ouverte.post?.id ?? ouverte.proposition?.id ?? 'libre'} o={ouverte} posts={posts} lots={medias.lots} today={today} onClose={() => setOuverte(null)} />}
    </div>
  );
}
