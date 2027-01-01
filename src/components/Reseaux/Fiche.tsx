import { useEffect, useRef, useState } from 'react';
import { Ban, Check, Copy, Download, Megaphone, Send, SlidersHorizontal } from 'lucide-react';
import { PLATEFORMES, type Post, type usePosts } from '../../hooks/usePosts';
import { CATALOGUE } from '../../lib/reseaux/catalogue';
import { nomFichier, partager, copier, telecharger } from '../../lib/reseaux/publier';
import type { Lot } from '../../lib/reseaux/programme';
import { RESEAUX, texteComplet, type Reseau, type Montage, type Proposition } from '../../lib/reseaux/types';
import { avecCredit, INSTAGRAM } from '../../lib/reseaux/musiques';
import { etatParution, local, prochain, quandLisible, tropJuste } from '../../lib/reseaux/parution';
import { uploadPostImage } from '../../lib/storage';
import { attempt, Button, ConfirmButton, FIELD, MUTED, Sheet, toast, toastError } from '../ui/kit';
import Apercu from './Apercu';
import Atelier from './Atelier';

export interface Ouverte { post?: Post; proposition?: Proposition; date?: string; heure?: string; son?: string }
type Posts = ReturnType<typeof usePosts>;

// One publication: watch it, change the words or the shots, approve it, publish it
export default function Fiche({ o, posts, lots, today, onClose }: { o: Ouverte; posts: Posts; lots: Lot[]; today: string; onClose: () => void }) {
  const { post, proposition } = o, origine = proposition ?? CATALOGUE.find(c => c.id === post?.proposition);
  const [texte, setTexte] = useState(post?.texte ?? (proposition ? texteComplet(proposition) : '')), [now] = useState(() => new Date());
  const [date, setDate] = useState(post?.date ?? o.date ?? ''), [heure, setHeure] = useState(post?.heure ?? o.heure ?? '12:30'), [plates, setPlates] = useState<string[]>(post?.plateformes ?? (proposition?.tiktok ? ['TikTok'] : ['Facebook', 'Instagram', 'TikTok']));
  const [montage, setMontage] = useState<Montage | undefined>(post?.montage ?? (proposition?.video || proposition?.photos ? undefined : proposition?.montage)), [sonInsta, setSonInsta] = useState(post?.sonInstagram ?? o.son ?? '');
  const [fichier, setFichier] = useState<File | null>(null), [lien, setLien] = useState<string | null>(null), [avance, setAvance] = useState<number | null>(null), [probleme, setProbleme] = useState(''), [atelier, setAtelier] = useState(false), [occupe, setOccupe] = useState(false);
  const titre = post?.titre ?? proposition?.titre ?? 'Publication', video = post?.video ?? (post?.montage ? undefined : origine?.video), photos = video || montage ? [] : post?.media ?? proposition?.photos ?? [], [images, setImages] = useState<File[]>([]), [silence, setSilence] = useState(false), refait = useRef(false), arret = useRef<AbortController | null>(null);
  const poser = (b: Blob) => { const f = new File([b], nomFichier(titre), { type: 'video/mp4' }); setFichier(f); setLien(l => { if (l) URL.revokeObjectURL(l); return URL.createObjectURL(f); }); };

  const fabriquer = async (m: Montage) => {
    arret.current?.abort(); const a = new AbortController(); arret.current = a; setAvance(0); setProbleme('');
    try { const { fabriquer: faire } = await import('../../lib/reseaux/montage'), r = await faire(m, { avance: setAvance, arret: a.signal }); if (!a.signal.aborted) { poser(r.blob); setSilence(!!m.musique && !r.son); } }
    catch (e) { if ((e as Error).name !== 'AbortError') setProbleme((e as Error).message || 'Fabrication impossible'); }
    finally { if (arret.current === a) setAvance(null); }
  };
  // The file is loaded ahead: the phone only opens the share sheet right after the tap
  useEffect(() => {
    let vivant = true; const depart = setTimeout(() => {
      if (video) fetch(video).then(r => { if (!r.ok) throw new Error(); return r.blob(); }).then(b => { if (vivant) poser(b); }).catch(() => { if (vivant && !montage) setProbleme('Vidéo introuvable. Vérifie la connexion.'); });
      else if (montage) fabriquer(montage);
      else if (photos.length) Promise.all(photos.map(async (u, i) => new File([await (await fetch(u)).blob()], nomFichier(`${titre} ${i + 1}`).replace('.mp4', '.jpg'), { type: 'image/jpeg' }))).then(f => { if (vivant) setImages(f); }).catch(() => undefined);
    });
    return () => { vivant = false; clearTimeout(depart); arret.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per publication, later changes go through the workshop
  }, []);

  const [ecran, setEcran] = useState<Reseau | null>(null), choix = RESEAUX.filter(x => plates.includes(x)), vu = ecran && choix.includes(ecran) ? ecran : null, pret = avance == null && (photos.length > 0 || !!lien), piste = INSTAGRAM.find(t => t.id === sonInsta);
  const etat = post ? etatParution(post, now) : 'a_valider', fige = etat === 'publie' || etat === 'parti', valide = etat === 'valide' || etat === 'programme' || etat === 'change', quand = date && heure ? `${date}T${heure}` : '';
  const bloque = !quand ? 'Choisis une date et une heure.' : quand <= local(now) ? 'Cette heure est déjà passée.' : tropJuste(quand, now) ? `Trop juste pour partir tout seul : choisis une heure après ${prochain(now)}, ou publie à la main.` : !plates.length ? 'Choisis au moins un réseau.' : !texte.trim() ? 'Il manque le texte.' : !video && !montage && !photos.length && plates.some(p => p !== 'Facebook') ? 'Instagram et TikTok demandent une vidéo ou une image.' : '';
  const garder = async (extra: Partial<Omit<Post, 'id'>>, ok: string) => {
    setOccupe(true);
    try {
      let lienVideo: string | undefined;
      // A video made here is kept online: the networks fetch it from there
      if (montage && (refait.current || !post?.video)) { if (!fichier) { toastError('Attends la fin du montage'); return false; } try { lienVideo = (await uploadPostImage(fichier)).url; } catch { toastError('La vidéo n\'a pas pu être envoyée. Vérifie la connexion et recommence.'); return false; } }
      const donnees = { texte, plateformes: plates, date: date || undefined, heure, sonInstagram: sonInsta, ...(montage ? { montage } : {}), ...(lienVideo ? { video: lienVideo, media: [lienVideo] } : {}), ...extra };
      return await attempt(() => (post ? posts.update(post.id, donnees) : posts.add({ statut: 'a_valider', creeLe: new Date().toISOString(), titre, proposition: proposition?.id, affiche: proposition?.affiche, ...(proposition?.video && !montage ? { video: proposition.video } : {}), ...(proposition?.photos ? { media: proposition.photos } : {}), ...donnees })), ok);
    } finally { setOccupe(false); }
  };
  const puisFermer = (extra: Partial<Omit<Post, 'id'>>, ok: string) => async () => { if (await garder(extra, ok)) onClose(); };
  // Metricool may still hold it: the next run takes it back before the post disappears for good
  const retirer = async () => { if (post && await attempt(() => (post.relais?.etat === 'programme' && !fige ? posts.update(post.id, { retire: true, statut: 'a_valider' }) : posts.remove(post.id)), 'Retirée')) onClose(); };
  const main = async () => { const r = await partager(fichier ? [fichier] : images, texte); if (r === 'partage') toast('Texte copié : colle-le dans la légende'); };
  const prete = !!fichier || (!video && !montage && images.length === photos.length), arreter = !!post?.relais && post.relais.etat === 'programme' && !!post.relais.quand && tropJuste(post.relais.quand, now);

  return (
    <Sheet size="lg" title={atelier ? 'Modifier la vidéo' : titre} icon={Megaphone} tone="pink" onClose={onClose} footer={atelier ? undefined : fige ? (post && <ConfirmButton onConfirm={retirer}>Retirer de la liste</ConfirmButton>) : <>
      <Button kind="primary" icon={Check} disabled={occupe || avance != null || !!bloque} onClick={puisFermer({ statut: 'programme', auto: true, valideLe: new Date().toISOString() }, `Validée, elle partira ${quandLisible(date, heure)}`)}>{occupe ? 'Enregistrement…' : valide ? 'Enregistrer' : 'Valider la parution'}</Button>
      {valide ? <Button icon={Ban} disabled={occupe} onClick={puisFermer({ statut: 'a_valider' }, 'Elle ne partira pas')}>Ne plus publier</Button> : <Button disabled={occupe || avance != null} onClick={puisFermer({ statut: 'a_valider' }, 'Gardée, à valider plus tard')}>Garder sans valider</Button>}
      {post && <span className="ml-auto"><ConfirmButton onConfirm={retirer}>Retirer</ConfirmButton></span>}
    </>}>
      {atelier ? <Atelier depart={montage ?? origine?.montage ?? { plans: [] }} lots={lots} onAnnuler={() => setAtelier(false)} onFini={m => { refait.current = true; setMontage(m); setTexte(t => avecCredit(t, m.musique)); setAtelier(false); setFichier(null); fabriquer(m); }} /> : (
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[290px_minmax(0,1fr)] gap-5">
          <div className="min-w-0">
            {choix.length > 0 && (photos.length > 0 || video || montage) && <div role="group" aria-label="Aperçu" className="flex flex-wrap justify-center gap-1.5 sm:gap-1 mb-3">{[null, ...choix].map(x => <button type="button" key={x ?? 'v'} aria-pressed={vu === x} disabled={!pret} onClick={() => setEcran(x)} className={`px-3 sm:px-2.5 py-2 rounded-full text-xs font-semibold disabled:opacity-40 ${vu === x ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>{x ?? (photos.length ? 'Photos' : 'Vidéo')}</button>)}</div>}
            {vu && pret ? <div className="mx-auto w-[280px] sm:w-full"><Apercu key={vu} r={vu} video={lien} photos={photos} texte={texte} son={vu === 'Instagram' && piste ? `${piste.artiste} · ${piste.titre}` : ''} /><p className={`text-xs text-center ${MUTED} mt-2`}>{photos.length ? (vu === 'TikTok' ? 'Photos à faire défiler, avec une musique choisie par TikTok.' : `Publication de ${photos.length} photo${photos.length > 1 ? 's' : ''}, dans le fil.`) : vu === 'TikTok' ? 'Publiée en vidéo TikTok.' : `Publiée en Reel ${vu}.`} Aperçu proche du vrai : l'affichage change un peu selon le téléphone.</p></div>
              : photos.length ? <><ul aria-label="Photos de la publication" tabIndex={0} className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2">{photos.map((u, i) => <li key={u} className="snap-center flex-shrink-0 w-[230px]"><img src={u} alt={`Photo ${i + 1}`} className="w-full aspect-[4/5] object-cover rounded-[18px]" /></li>)}</ul>{photos.length > 1 && <p className={`text-xs text-center ${MUTED}`}>{photos.length} images à faire défiler</p>}</> : <div className="relative mx-auto w-[230px] sm:w-full aspect-[9/16] rounded-[22px] overflow-hidden bg-[#1F5039]">
              {lien && avance == null ? <video key={lien} src={lien} controls playsInline loop className="absolute inset-0 w-full h-full" />
                : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center text-white text-sm">{probleme ? <><p>{probleme}</p>{montage && <Button onClick={() => fabriquer(montage)}>Réessayer</Button>}</> : avance != null ? <><p className="font-semibold">Je monte la vidéo…</p><span className="w-full h-2 rounded-full bg-white/25 overflow-hidden"><span className="block h-full bg-white" style={{ width: `${Math.round(avance * 100)}%` }} /></span><p>{Math.round(avance * 100)} %, garde cette page ouverte</p></> : video || montage ? <p>Chargement…</p> : <p>Texte seul</p>}</div>}
            </div>}
            {silence && <p className="text-xs text-center text-[#A80016] mt-2">Ce navigateur n'a pas pu ajouter la musique.</p>}
            {(montage || (origine && !photos.length)) && avance == null && <div className="text-center mt-3"><Button icon={SlidersHorizontal} onClick={() => setAtelier(true)}>Musique, textes et plans</Button></div>}
          </div>
          <div className="min-w-0 space-y-4">
            {origine && <p className="text-sm rounded-2xl bg-[#FF2D55]/[0.08] px-3.5 py-3">{origine.pourquoi}</p>}
            <fieldset disabled={fige} className="space-y-4">
              <div>
                <p className={`text-xs font-medium ${MUTED} mb-1.5`}>Date et heure de parution</p>
                <div className="flex flex-wrap items-center gap-2"><input type="date" aria-label="Date de parution" value={date} min={today} onChange={e => setDate(e.target.value)} className={`${FIELD} !w-[160px]`} /><input type="time" aria-label="Heure de parution" value={heure} onChange={e => setHeure(e.target.value)} className={`${FIELD} !w-[120px]`} /></div>
                {!fige && <p role="status" className={`text-sm mt-2 ${bloque ? 'text-[#A80016] font-medium' : MUTED}`}>{bloque || (valide ? `Elle part toute seule ${quandLisible(date, heure)}.` : `Si tu valides, elle part toute seule ${quandLisible(date, heure)}.`)}</p>}
                {post?.relais?.etat === 'erreur' && etat === 'erreur' && <p className="text-sm mt-2 text-[#A80016] font-medium">Metricool l'a refusée : {post.relais.message}. Corrige puis valide à nouveau.</p>}
                {arreter && !fige && <p className="text-sm mt-2 text-[#A80016]">Elle est déjà prête à partir chez Metricool. Pour la changer ou l'arrêter maintenant, fais-le aussi dans <a href="https://app.metricool.com/planner" target="_blank" rel="noreferrer" className="underline">Metricool</a>.</p>}
              </div>
              <div className="flex flex-wrap gap-2">{PLATEFORMES.filter(p => p !== 'LinkedIn').map(p => <button type="button" key={p} aria-pressed={plates.includes(p)} onClick={() => setPlates(x => (x.includes(p) ? x.filter(y => y !== p) : [...x, p]))} className={`px-3.5 py-2 rounded-full text-xs font-semibold ${plates.includes(p) ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>{p}</button>)}</div>
              {(video || montage) && plates.includes('Instagram') && <label className="block"><span className={`block text-xs font-medium ${MUTED} mb-1.5`}>Son sur Instagram</span>
                <select value={sonInsta} onChange={e => setSonInsta(e.target.value)} className={FIELD}><option value="">La musique de la vidéo</option>{[...new Set(INSTAGRAM.map(t => t.genre))].map(g => <optgroup key={g} label={`Catalogue Instagram, ${g.toLowerCase()}`}>{INSTAGRAM.filter(t => t.genre === g).map(t => <option key={t.id} value={t.id}>{t.titre}, {t.artiste}</option>)}</optgroup>)}</select>
                {sonInsta && <span className={`block text-xs mt-1.5 ${MUTED}`}>Il remplace la musique de la vidéo, sur Instagram seulement. Pour l'écouter, cherche le titre dans Instagram.</span>}</label>}
              {!video && !montage && photos.length > 0 && plates.includes('TikTok') && <p className={`text-xs ${MUTED}`}>TikTok ajoutera lui-même une musique sur les photos.</p>}
              <textarea aria-label="Texte de la publication" value={texte} onChange={e => setTexte(e.target.value)} rows={11} className={`${FIELD} leading-relaxed`} />
            </fieldset>
            <details className="rounded-2xl bg-black/[0.04] px-3.5 py-3"><summary className="text-sm font-semibold cursor-pointer">Publier à la main</summary>
              <p className={`text-sm ${MUTED} mt-2`}>Utile pour mettre un son du moment, choisi dans Instagram ou TikTok. Le texte est copié et le partage du téléphone s'ouvre avec la vidéo.</p>
              <div className="flex flex-wrap gap-2 mt-3"><Button icon={Send} disabled={!prete || occupe} onClick={main}>Partager</Button>{fichier && <Button icon={Download} onClick={() => telecharger(fichier, fichier.name)}>Vidéo</Button>}<Button icon={Copy} onClick={async () => { if (await copier(texte)) toast('Texte copié'); else toastError('Copie refusée'); }}>Copier le texte</Button>{!fige && <Button disabled={occupe || avance != null} onClick={puisFermer({ statut: 'publie', date: today }, 'Notée comme publiée, elle ne partira pas une deuxième fois')}>C'est publié</Button>}</div>
            </details>
          </div>
        </div>)}
    </Sheet>
  );
}
