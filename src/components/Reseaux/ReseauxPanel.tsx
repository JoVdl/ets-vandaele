import { useState } from 'react';
import { Check, Megaphone, PenLine, RefreshCw } from 'lucide-react';
import { format, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useToday } from '../../hooks/useMetier';
import { useMedias, useReglagesReseaux } from '../../hooks/useMedias';
import { usePosts, type Post } from '../../hooks/usePosts';
import { afficheDe, evenements } from '../../lib/reseaux/calendrier';
import { CATALOGUE } from '../../lib/reseaux/catalogue';
import { programmer, programmerCourtes, seulTikTok, propositionsDuLot, type Prevu, type Rythme } from '../../lib/reseaux/programme';
import { INSTAGRAM, MUSIQUES } from '../../lib/reseaux/musiques';
import { sonsDuTest } from '../../lib/reseaux/test-son';
import { etatParution, tropJuste, type Etat } from '../../lib/reseaux/parution';
import { dureeMontage, FORMATS, GENRES, texteComplet, type Genre, type Proposition } from '../../lib/reseaux/types';
import { attempt, Button, Empty, MUTED, Pill, Section } from '../ui/kit';
import Segmented from '../ui/Segmented';
import Calendrier from './Calendrier';
import EssaiTikTok from './EssaiTikTok';
import { placesRestantes } from '../../lib/reseaux/quota';
import CarteQuota from './Quota';
import TestSon from './TestSon';
import Contenu from './Contenu';
import Fiche, { type Ouverte } from './Fiche';
import Resultats from './Resultats';
import { Affiche } from './Vignette';

const ETATS: Record<Etat, { ton: 'blue' | 'green' | 'gray' | 'red'; mot: string; aide?: string }> = {
  a_valider: { ton: 'blue', mot: 'À valider' }, valide: { ton: 'green', mot: 'Validée', aide: 'Elle partira toute seule.' }, programme: { ton: 'green', mot: 'Programmée', aide: 'Prête chez Metricool, elle part toute seule.' }, change: { ton: 'green', mot: 'Validée', aide: 'Ton changement sera pris en compte au prochain passage.' },
  parti: { ton: 'gray', mot: 'Partie', aide: 'Je vérifie au prochain passage qu\'elle est bien en ligne.' }, erreur: { ton: 'red', mot: 'Refusée par Metricool' }, rate: { ton: 'red', mot: 'Pas partie', aide: 'L\'heure est passée. Choisis une nouvelle date et valide à nouveau.' }, publie: { ton: 'gray', mot: 'Publiée' },
};
const resume = (p: Proposition) => `${p.format ? `${FORMATS[p.format]}, ` : ''}${p.photos ? `${p.photos.length} images` : `${Math.round(dureeMontage(p.montage))} s`}${!p.photos && p.montage.musique ? `, ${MUSIQUES[p.montage.musique].nom.toLowerCase()}` : ''}`;
type Vue = 'programme' | 'calendrier' | 'contenu' | 'videos' | 'resultats';
const quand = (d: string, h?: string) => `${format(new Date(`${d}T12:00`), 'EEEE d MMMM', { locale: fr })}${h ? `, ${h.replace(':', ' h ').replace(' h 00', ' h')}` : ''}`;

export default function ReseauxPanel({ jour }: { jour?: string }) {
  const posts = usePosts(), medias = useMedias(), { rythme, ecartees, passage, essai, testSon, quota, regler } = useReglagesReseaux(), today = useToday(), now = new Date();
  const [vue, setVue] = useState<Vue>(jour ? 'calendrier' : 'programme'), [ouverte, setOuverte] = useState<Ouverte | null>(null), [genre, setGenre] = useState<Genre | 'tout'>('tout'), [publies, setPublies] = useState(false);
  const usuels = programmer({ today, rythme, nb: rythme * 10, posts: posts.items, lots: medias.lots.flatMap(propositionsDuLot), ecartees }), prevus = [...usuels, ...programmerCourtes({ today, essai, posts: posts.items, prevus: usuels, ecartees, reste: placesRestantes(evenements(posts.items, usuels, now), quota) })].sort((a, b) => a.date.localeCompare(b.date));
  const enCours = posts.items.filter(p => p.statut !== 'publie'), faits = posts.items.filter(p => p.statut === 'publie').sort((a, b) => (b.date ?? b.creeLe).localeCompare(a.date ?? a.creeLe));
  const lignes: { date: string; post?: Post; prevu?: Prevu }[] = [...enCours.map(post => ({ date: post.date ?? '', post })), ...prevus.map(prevu => ({ date: prevu.date, prevu }))].sort((a, b) => a.date.localeCompare(b.date));
  const semaines = new Map<string, typeof lignes>(); for (const l of lignes) { const s = !l.date ? 'Sans date' : l.date < today ? 'Déjà passé' : `Semaine du ${format(startOfWeek(new Date(`${l.date}T12:00`), { weekStartsOn: 1 }), 'd MMMM', { locale: fr })}`; semaines.set(s, [...(semaines.get(s) ?? []), l]); }
  const sons = testSon ? sonsDuTest(prevus, posts.items, today) : {}, titreSon = (id?: string) => { const t = INSTAGRAM.find(x => x.id === id); return t && `Son sur Instagram : ${t.titre}, ${t.artiste}`; };
  const enregistrer = (p: Prevu) => posts.add({ texte: texteComplet(p.proposition), titre: p.proposition.titre, proposition: p.proposition.id, affiche: p.proposition.affiche, video: p.proposition.video, media: p.proposition.photos, montage: p.proposition.video || p.proposition.photos ? undefined : p.proposition.montage, plateformes: p.proposition.tiktok ? ['TikTok'] : ['Facebook', 'Instagram', 'TikTok'], sonInstagram: sons[p.proposition.id] ?? '', date: p.date, heure: p.heure, statut: 'programme', auto: true, valideLe: new Date().toISOString(), creeLe: new Date().toISOString() });
  const attente = enCours.filter(p => ['valide', 'change'].includes(etatParution(p, now))), muet = attente.length > 0 && !!passage && now.getTime() - Date.parse(passage) > 26 * 36e5;
  const pretes = (l: typeof lignes) => l.flatMap(x => (x.prevu?.proposition.tiktok && !tropJuste(`${x.prevu.date}T${x.prevu.heure}`, now) ? [x.prevu] : []));
  const ouvrirProposition = (p: Proposition) => { const q = prevus.find(x => x.proposition.id === p.id) ?? prevus[0]; setOuverte({ proposition: p, date: q?.date ?? today, heure: q?.heure, son: sons[p.id] }); };
  return (
    <div className="space-y-4">
      <Segmented<Vue> light value={vue} onChange={setVue} options={[{ value: 'programme', label: 'Programme' }, { value: 'calendrier', label: 'Calendrier' }, { value: 'contenu', label: 'Contenu' }, { value: 'videos', label: 'Vidéos' }, { value: 'resultats', label: 'Résultats' }]} />
      {vue === 'programme' && <>
        <div className="ui-card rounded-[20px] p-4 flex flex-wrap items-center gap-3">
          <Segmented light value={String(rythme)} onChange={v => attempt(() => regler({ rythme: Number(v) as Rythme }))} options={[{ value: '1', label: '1 par semaine' }, { value: '2', label: '2 par semaine' }, { value: '3', label: '3 par semaine' }]} />
          <p className={`w-full text-xs ${MUTED}`}>Je prépare la vidéo, le texte, la date et l'heure. Rien ne part sans ton accord. Ce que tu valides part tout seul.</p>
        </div>
        <CarteQuota liste={evenements(posts.items, prevus, now)} max={quota} today={today} regler={regler} />
        <EssaiTikTok essai={essai} limite={quota != null} proposees={prevus.filter(p => p.proposition.tiktok).length} posts={posts.items} today={today} regler={regler} />
        <TestSon actif={testSon} posts={posts.items} now={now} regler={regler} />
        {muet && <p role="alert" className="rounded-[20px] bg-[#FF3B30]/[0.1] px-4 py-3 text-sm font-medium text-[#A80016]">Le passage automatique n'a pas eu lieu depuis plus d'un jour. Dis-le à Claude, et publie à la main en attendant.</p>}
        {[...semaines].map(([s, l]) => { const courtes = pretes(l); return (
          <Section key={s} title={s} flush action={courtes.length > 1 && <Button icon={Check} className="!px-3.5 !py-1.5" onClick={() => attempt(() => Promise.all(courtes.map(enregistrer)), `${courtes.length} vidéos TikTok validées`)}>Valider les {courtes.length} TikTok</Button>}><ul className="divide-y divide-black/[0.07]">{l.map(({ post, prevu }) => { const p = prevu?.proposition, src = post ? afficheDe(post) : p?.affiche, d = post?.date ?? prevu?.date, e = post ? etatParution(post, now) : 'a_valider', libre = !!(prevu?.proposition.video || prevu?.proposition.photos) && !tropJuste(`${prevu.date}T${prevu.heure}`, now), voir = () => setOuverte(post ? { post } : { proposition: p, date: prevu!.date, heure: prevu!.heure, son: sons[p!.id] }); return (
            <li key={post?.id ?? p!.id} className="flex gap-3.5 p-3.5">
              <button type="button" onClick={voir} aria-label="Voir la publication" className="flex-shrink-0"><Affiche src={src} entier={!!p?.photos || !!(post && !post.video && !post.montage)} lecture={!!((p && !p.photos) || post?.video || post?.montage)} className="w-[78px] h-[138px] rounded-xl" /></button>
              <div className="flex-1 min-w-0 flex flex-col">
                <p className="flex flex-wrap items-center gap-1.5 mb-1">{d && <span className={`text-xs font-semibold first-letter:uppercase ${MUTED}`}>{quand(d, post?.heure ?? prevu?.heure)}</span>}<Pill tone={ETATS[e].ton}>{ETATS[e].mot}</Pill>{(p?.tiktok || (post && seulTikTok(post))) && <Pill tone="gray">TikTok seul</Pill>}</p>
                <button type="button" onClick={voir} className="text-left font-semibold text-[15px] leading-snug">{post ? post.titre ?? post.texte.slice(0, 70) : p!.titre}</button>
                {p && <p className="text-xs font-medium mt-0.5">{resume(p)}</p>}
                {titreSon(post ? post.sonInstagram : sons[p!.id]) && <p className={`text-xs ${MUTED} mt-0.5`}>{titreSon(post ? post.sonInstagram : sons[p!.id])}</p>}
                <p className={`text-[13px] ${MUTED} mt-1 line-clamp-3`}>{p ? prevu!.reprise ? `Déjà publiée le ${format(new Date(`${prevu!.reprise}T12:00`), 'd MMMM', { locale: fr })}. Tout a servi : ajoute des photos ou des vidéos dans « Contenu » pour avoir du neuf.` : p.pourquoi : e === 'erreur' ? `${post!.relais?.message ?? ''}${post!.sonRefuse && !post!.sonInstagram ? ' Nouvel essai au prochain passage, avec la musique de la vidéo.' : ''}` : ETATS[e].aide ?? post!.texte}</p>
                <div className="flex flex-wrap gap-2 mt-auto pt-2.5">{e === 'a_valider' && <Button kind="primary" icon={Check} className="!px-3.5 !py-1.5" onClick={() => (prevu && libre ? attempt(() => enregistrer(prevu), `Validée, elle partira ${quand(prevu.date, prevu.heure)}`) : voir())}>Valider</Button>}<Button className="!px-3.5 !py-1.5" onClick={voir}>{e === 'a_valider' ? 'Voir ou adapter' : 'Voir'}</Button>{prevu && <Button icon={RefreshCw} className="!px-3.5 !py-1.5" onClick={() => attempt(() => regler({ ecartees: [...ecartees, p!.id] }))}>Autre idée</Button>}</div>
              </div>
            </li>); })}</ul></Section>); })}
        {lignes.length === 0 && <Section><Empty icon={Megaphone} title="Toutes les vidéos prêtes sont passées">Ajoute du contenu, ou remets les idées écartées.</Empty></Section>}
        <div className="flex flex-wrap gap-2"><Button icon={PenLine} onClick={() => setOuverte({ date: today })}>Écrire un post</Button>{ecartees.length > 0 && <Button onClick={() => attempt(() => regler({ ecartees: [] }), 'Idées remises')}>Remettre {ecartees.length} idée{ecartees.length > 1 ? 's' : ''} écartée{ecartees.length > 1 ? 's' : ''}</Button>}{faits.length > 0 && <Button onClick={() => setPublies(x => !x)}>{publies ? 'Masquer' : 'Voir'} les {faits.length} publiés</Button>}</div>
        {publies && <Section flush><ul className="divide-y divide-black/[0.07]">{faits.map(p => <li key={p.id}><button type="button" onClick={() => setOuverte({ post: p })} className="w-full flex items-center gap-3 p-3 text-left"><Affiche src={afficheDe(p)} className="w-10 h-16 rounded-lg" /><span className="min-w-0"><span className="block text-sm font-semibold truncate">{p.titre ?? p.texte.slice(0, 60)}</span><span className={`block text-xs ${MUTED}`}>{quand((p.date ?? p.creeLe).slice(0, 10))}</span></span></button></li>)}</ul></Section>}
      </>}
      {vue === 'calendrier' && <Calendrier liste={evenements(posts.items, prevus, now)} rythme={rythme} essai={essai} today={today} depart={jour} ecrire={date => setOuverte({ date })} voir={e => setOuverte(e.post ? { post: e.post } : { proposition: e.prevu!.proposition, date: e.date, heure: e.heure, son: sons[e.prevu!.proposition.id] })} />}
      {vue === 'contenu' && <Contenu medias={medias} ouvrir={ouvrirProposition} />}
      {vue === 'videos' && <>
        <div><Segmented<Genre | 'tout'> light value={genre} onChange={setGenre} options={[{ value: 'tout', label: 'Toutes' }, ...(Object.keys(GENRES) as Genre[]).map(g => ({ value: g, label: GENRES[g] }))]} /></div>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">{CATALOGUE.filter(p => genre === 'tout' || p.genre === genre).map(p => <li key={p.id}><button type="button" onClick={() => ouvrirProposition(p)} className="w-full text-left"><Affiche src={p.affiche} lecture={!p.photos} entier={!!p.photos} className="aspect-[9/16] rounded-2xl" /><span className="block text-sm font-semibold leading-snug mt-1.5">{p.titre}</span><span className={`block text-xs ${MUTED}`}>{resume(p)}{p.tiktok ? ', TikTok seul' : ''}{posts.items.some(x => x.proposition === p.id && x.statut === 'publie') ? ', déjà publiée' : ''}</span></button></li>)}</ul>
      </>}
      {vue === 'resultats' && <Resultats />}
      {ouverte && <Fiche key={ouverte.post?.id ?? ouverte.proposition?.id ?? 'libre'} o={ouverte} posts={posts} lots={medias.lots} today={today} onClose={() => setOuverte(null)} />}
    </div>
  );
}
