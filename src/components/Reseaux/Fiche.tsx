import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Megaphone, Send, SlidersHorizontal } from 'lucide-react';
import { PLATEFORMES, type Post, type usePosts } from '../../hooks/usePosts';
import { CATALOGUE } from '../../lib/reseaux/catalogue';
import { nomFichier, partager, copier, telecharger } from '../../lib/reseaux/publier';
import type { Lot } from '../../lib/reseaux/programme';
import { texteComplet, type Montage, type Proposition } from '../../lib/reseaux/types';
import { uploadPostImage } from '../../lib/storage';
import { attempt, Button, ConfirmButton, FIELD, MUTED, Sheet, toast, toastError } from '../ui/kit';
import Segmented from '../ui/Segmented';
import Atelier from './Atelier';

export interface Ouverte { post?: Post; proposition?: Proposition; date?: string; heure?: string }
type Posts = ReturnType<typeof usePosts>;

// One publication: watch it, change the words or the shots, approve it, publish it
export default function Fiche({ o, posts, lots, today, onClose }: { o: Ouverte; posts: Posts; lots: Lot[]; today: string; onClose: () => void }) {
  const { post, proposition } = o, origine = proposition ?? CATALOGUE.find(c => c.id === post?.proposition);
  const [texte, setTexte] = useState(post?.texte ?? (proposition ? texteComplet(proposition) : '')), [court, setCourt] = useState(post?.court ?? (proposition ? `${proposition.court} ${proposition.tags}` : ''));
  const [date, setDate] = useState(post?.date ?? o.date ?? ''), [heure, setHeure] = useState(post?.heure ?? o.heure ?? '12:30'), [plates, setPlates] = useState<string[]>(post?.plateformes ?? ['Facebook', 'Instagram', 'TikTok']);
  const [version, setVersion] = useState<'long' | 'court'>('long'), [montage, setMontage] = useState<Montage | undefined>(post?.montage ?? (proposition?.video ? undefined : proposition?.montage));
  const [fichier, setFichier] = useState<File | null>(null), [lien, setLien] = useState<string | null>(null), [avance, setAvance] = useState<number | null>(null), [probleme, setProbleme] = useState(''), [atelier, setAtelier] = useState(false), [occupe, setOccupe] = useState(false);
  const titre = post?.titre ?? proposition?.titre ?? 'Publication', video = post?.video ?? (post?.montage ? undefined : origine?.video), refait = useRef(false), arret = useRef<AbortController | null>(null);
  const poser = useCallback((b: Blob) => { const f = new File([b], nomFichier(titre), { type: 'video/mp4' }); setFichier(f); setLien(l => { if (l) URL.revokeObjectURL(l); return URL.createObjectURL(f); }); }, [titre]);

  const fabriquer = useCallback(async (m: Montage) => {
    arret.current?.abort(); const a = new AbortController(); arret.current = a; setAvance(0); setProbleme('');
    try { const { fabriquer: faire } = await import('../../lib/reseaux/montage'), r = await faire(m, { avance: setAvance, arret: a.signal }); if (!a.signal.aborted) poser(r.blob); }
    catch (e) { if ((e as Error).name !== 'AbortError') setProbleme((e as Error).message || 'Fabrication impossible'); }
    finally { if (arret.current === a) setAvance(null); }
  }, [poser]);
  // The file is loaded ahead: the phone only opens the share sheet right after the tap
  useEffect(() => {
    let vivant = true; const depart = setTimeout(() => {
      if (video) fetch(video).then(r => { if (!r.ok) throw new Error(); return r.blob(); }).then(b => { if (vivant) poser(b); }).catch(() => { if (vivant && !montage) setProbleme('Vidéo introuvable. Vérifie la connexion.'); });
      else if (montage) fabriquer(montage);
    });
    return () => { vivant = false; clearTimeout(depart); arret.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per publication, later changes go through the workshop
  }, []);

  const champs = (): Partial<Omit<Post, 'id'>> => ({ texte, court, plateformes: plates, date: date || undefined, heure });
  const garder = async (extra: Partial<Omit<Post, 'id'>>, ok: string) => {
    setOccupe(true);
    try {
      let lienVideo: string | undefined;
      // A video made here is kept online, so that it can be published from any device
      if (fichier && montage && (refait.current || !post?.video)) { try { lienVideo = (await uploadPostImage(fichier)).url; } catch { toastError('Vidéo gardée dans l\'application, elle sera refaite à l\'ouverture'); } }
      const donnees = { ...champs(), ...(montage ? { montage } : {}), ...(lienVideo ? { video: lienVideo, media: [lienVideo] } : {}), ...extra };
      return await attempt(() => (post ? posts.update(post.id, donnees) : posts.add({ texte, plateformes: plates, statut: 'programme', creeLe: new Date().toISOString(), titre, proposition: proposition?.id, affiche: proposition?.affiche, ...(proposition?.video && !montage ? { video: proposition.video } : {}), ...donnees })), ok);
    } finally { setOccupe(false); }
  };
  const publier = async () => { const r = await partager(fichier, version === 'court' ? court : texte); if (r === 'partage') toast('Texte copié : colle-le dans la légende'); };
  const publie = post?.statut === 'publie', photo = !video && !montage ? post?.media?.[0] : undefined, prete = !!fichier || (!video && !montage);

  return (
    <Sheet size="lg" title={atelier ? 'Modifier la vidéo' : titre} icon={Megaphone} tone="pink" onClose={onClose} footer={atelier ? undefined : <>
      {!publie && <Button kind="primary" icon={Check} disabled={occupe || avance != null || !texte.trim()} onClick={async () => { if (await garder({ statut: 'programme' }, post?.statut === 'programme' ? 'Enregistré' : 'Publication validée')) onClose(); }}>{occupe ? 'Enregistrement…' : post?.statut === 'programme' ? 'Enregistrer' : 'Valider'}</Button>}
      <Button icon={Send} disabled={!prete || occupe} onClick={publier}>Publier</Button>
      {fichier && <Button icon={Download} onClick={() => telecharger(fichier, fichier.name)}>Vidéo</Button>}
      {post && !publie && <Button disabled={occupe} onClick={async () => { if (await garder({ statut: 'publie', date: today }, 'Noté comme publié')) onClose(); }}>C'est publié</Button>}
      {post && <span className="ml-auto"><ConfirmButton onConfirm={async () => { if (await attempt(() => posts.remove(post.id), 'Retiré')) onClose(); }}>Retirer</ConfirmButton></span>}
    </>}>
      {atelier ? <Atelier depart={montage ?? origine?.montage ?? { plans: [] }} lots={lots} onAnnuler={() => setAtelier(false)} onFini={m => { refait.current = true; setMontage(m); setAtelier(false); setFichier(null); fabriquer(m); }} /> : (
        <div className="grid sm:grid-cols-[250px_1fr] gap-5">
          <div>
            <div className="relative mx-auto w-[230px] sm:w-full aspect-[9/16] rounded-[22px] overflow-hidden bg-[#1F5039]">
              {photo ? <img src={photo} alt="" className="absolute inset-0 w-full h-full object-cover" /> : lien && avance == null ? <video key={lien} src={lien} controls playsInline loop className="absolute inset-0 w-full h-full" />
                : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center text-white text-sm">{probleme ? <><p>{probleme}</p>{montage && <Button onClick={() => fabriquer(montage)}>Réessayer</Button>}</> : avance != null ? <><p className="font-semibold">Je monte la vidéo…</p><span className="w-full h-2 rounded-full bg-white/25 overflow-hidden"><span className="block h-full bg-white" style={{ width: `${Math.round(avance * 100)}%` }} /></span><p>{Math.round(avance * 100)} %, garde cette page ouverte</p></> : video || montage ? <p>Chargement…</p> : <p>Texte seul</p>}</div>}
            </div>
            {(montage || origine) && avance == null && <div className="text-center mt-3"><Button icon={SlidersHorizontal} onClick={() => setAtelier(true)}>Modifier la vidéo</Button></div>}
          </div>
          <div className="min-w-0 space-y-4">
            {origine && <p className="text-sm rounded-2xl bg-[#FF2D55]/[0.08] px-3.5 py-3">{origine.pourquoi}</p>}
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2"><Segmented light value={version} onChange={setVersion} options={[{ value: 'long', label: 'Facebook et Instagram' }, { value: 'court', label: 'TikTok' }]} /><Button icon={Copy} className="ml-auto !px-3 !py-1.5" onClick={async () => { if (await copier(version === 'long' ? texte : court)) toast('Texte copié'); else toastError('Copie refusée'); }}>Copier</Button></div>
              <textarea aria-label="Texte de la publication" value={version === 'long' ? texte : court} onChange={e => (version === 'long' ? setTexte : setCourt)(e.target.value)} rows={version === 'long' ? 11 : 4} className={`${FIELD} leading-relaxed`} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} className={`${FIELD} !w-[150px]`} /><input type="time" aria-label="Heure" value={heure} onChange={e => setHeure(e.target.value)} className={`${FIELD} !w-[110px]`} />
              {PLATEFORMES.map(p => <button type="button" key={p} aria-pressed={plates.includes(p)} onClick={() => setPlates(x => (x.includes(p) ? x.filter(y => y !== p) : [...x, p]))} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${plates.includes(p) ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>{p}</button>)}
            </div>
            <p className={`text-xs ${MUTED}`}>« Publier » ouvre le partage du téléphone avec la vidéo, et copie le texte. Ajoute une musique dans Instagram ou TikTok : ça aide à être vu.</p>
          </div>
        </div>)}
    </Sheet>
  );
}
