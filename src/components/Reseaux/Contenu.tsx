import { useState } from 'react';
import { ImagePlus, Trash2, Upload, Wand2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { useMedias } from '../../hooks/useMedias';
import { propositionsDuLot, type FichierLot, type Lot, type Moment } from '../../lib/reseaux/programme';
import { reduirePhoto, reduireVideo } from '../../lib/reseaux/publier';
import { THEMES, type Proposition, type Theme } from '../../lib/reseaux/types';
import { uploadPostImage } from '../../lib/storage';
import { attempt, Button, ConfirmButton, Empty, Field, FIELD, MUTED, Section, toastError } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { Affiche } from './Vignette';

interface Choisi { id: string; f: File; apercu: string; video: boolean; moment: Moment }
const MOMENTS: { value: Moment; label: string }[] = [{ value: 'avant', label: 'Avant' }, { value: 'pendant', label: 'Pendant' }, { value: 'apres', label: 'Après' }];
const estVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name);

export default function Contenu({ medias, ouvrir }: { medias: ReturnType<typeof useMedias>; ouvrir: (p: Proposition) => void }) {
  const [choisis, setChoisis] = useState<Choisi[]>([]), [theme, setTheme] = useState<Theme>('aspiration'), [lieu, setLieu] = useState(''), [note, setNote] = useState(''), [etat, setEtat] = useState<{ quoi: string; k: number } | null>(null);
  const prendre = (l: FileList | null) => { if (l) setChoisis(c => [...c, ...[...l].map(f => ({ id: crypto.randomUUID(), f, apercu: URL.createObjectURL(f), video: estVideo(f), moment: 'pendant' as Moment }))].slice(0, 20)); };
  const envoyer = async () => {
    const fichiers: FichierLot[] = [], rates: string[] = [];
    for (const [i, c] of choisis.entries()) {
      const quoi = `${i + 1} sur ${choisis.length}`, pas = (base: number, part: number) => (k: number) => setEtat({ quoi, k: base + part * k });
      try {
        setEtat({ quoi, k: 0 });
        if (!c.video) { const u = await uploadPostImage(await reduirePhoto(c.f), pas(0, 1)); fichiers.push({ url: u.url, chemin: u.storagePath, type: 'photo', moment: c.moment, affiche: u.url }); continue; }
        const { analyser } = await import('../../lib/reseaux/montage'), f = await reduireVideo(c.f, pas(0, .5)), a = await analyser(f);
        if (!a.lisible) throw new Error('format non lu');
        const aff = a.affiche ? await uploadPostImage(new File([a.affiche], 'affiche.jpg', { type: 'image/jpeg' })) : null, u = await uploadPostImage(f, pas(.5, .5));
        fichiers.push({ url: u.url, chemin: u.storagePath, type: 'video', moment: c.moment, duree: a.duree, mouvements: a.mouvements, affiche: aff?.url });
      } catch (e) { console.error(e); rates.push(c.id); }
    }
    setEtat(null);
    if (rates.length) toastError(`${rates.length} fichier${rates.length > 1 ? 's n\'ont' : ' n\'a'} pas pu être envoyé${rates.length > 1 ? 's' : ''}`);
    if (!fichiers.length) return;
    const lot: Omit<Lot, 'id'> = { theme, lieu: lieu.trim() || undefined, note: note.trim() || undefined, fichiers, creeLe: new Date().toISOString() }; let id = '';
    if (await attempt(async () => { id = await medias.ajouter(lot); }, 'Contenu ajouté, ta publication est prête')) { choisis.forEach(c => { if (!rates.includes(c.id)) URL.revokeObjectURL(c.apercu); }); setChoisis(c => c.filter(x => rates.includes(x.id))); setLieu(''); setNote(''); ouvrir(propositionsDuLot({ ...lot, id })[0]); }
  };
  return (
    <div className="space-y-4">
      <Section title="Ajouter des photos et des vidéos">
        <label className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-black/15 px-4 py-7 text-center cursor-pointer hover:bg-black/[0.03]" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); prendre(e.dataTransfer.files); }}>
          <ImagePlus size={26} className="text-[#C2185B]" /><span className="font-semibold text-[15px]">Choisir dans le téléphone ou l'ordinateur</span><span className={`text-sm ${MUTED}`}>Filme debout, 10 secondes par plan. Une image avant et une après, et le montage est tout trouvé.</span>
          <input type="file" accept="image/*,video/*" multiple className="sr-only" disabled={!!etat} onChange={e => { prendre(e.target.files); e.target.value = ''; }} />
        </label>
        {choisis.length > 0 && <>
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">{choisis.map(c => (
            <li key={c.id}>
              <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-black/10">{c.video ? <video src={`${c.apercu}#t=0.5`} muted playsInline preload="metadata" className="w-full h-full object-cover" /> : <img src={c.apercu} alt="" className="w-full h-full object-cover" />}<button type="button" aria-label="Retirer" disabled={!!etat} onClick={() => { URL.revokeObjectURL(c.apercu); setChoisis(l => l.filter(x => x.id !== c.id)); }} className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"><Trash2 size={14} /></button></div>
              <div className="mt-1.5 flex rounded-full bg-black/[0.07] p-0.5">{MOMENTS.map(m => <button type="button" key={m.value} aria-pressed={c.moment === m.value} onClick={() => setChoisis(l => l.map(x => (x.id === c.id ? { ...x, moment: m.value } : x)))} className={`flex-1 py-1.5 rounded-full text-[11px] font-semibold ${c.moment === m.value ? 'bg-white shadow-sm' : MUTED}`}>{m.label}</button>)}</div>
            </li>))}</ul>
          <div className="mt-4"><p className={`text-xs font-medium ${MUTED} mb-1.5`}>Ce qu'on voit</p><Segmented<Theme> light value={theme} onChange={setTheme} options={(Object.keys(THEMES) as Theme[]).filter(t => t !== 'outil').map(t => ({ value: t, label: THEMES[t] }))} /></div>
          <div className="grid sm:grid-cols-2 gap-3 mt-4"><Field label="Lieu (si tu veux le dire)" hint="Un secteur suffit. Pas de nom de client sans son accord."><input value={lieu} onChange={e => setLieu(e.target.value)} placeholder="Baie de Somme" className={FIELD} /></Field><Field label="Un détail à raconter"><input value={note} onChange={e => setNote(e.target.value)} placeholder="80 cm de vase, 3 semaines de travail" className={FIELD} /></Field></div>
          <div className="flex flex-wrap items-center gap-3 mt-4"><Button kind="primary" icon={Wand2} disabled={!!etat} onClick={envoyer}>{etat ? 'Envoi en cours…' : 'Préparer la publication'}</Button>{etat && <span className="flex-1 min-w-[160px]"><span className={`block text-xs ${MUTED} mb-1`}>Fichier {etat.quoi}, garde cette page ouverte</span><span className="block h-2 rounded-full bg-black/[0.08] overflow-hidden"><span className="block h-full bg-[#0A6CFF]" style={{ width: `${Math.round(etat.k * 100)}%` }} /></span></span>}</div>
        </>}
      </Section>
      <Section title="Mon contenu" flush>
        {medias.lots.length === 0 ? <Empty icon={Upload} title="Rien d'ajouté pour l'instant">En attendant, les propositions utilisent les images de ton site et les dessins animés.</Empty> : (
          <ul className="divide-y divide-black/[0.07]">{medias.lots.map(l => { const props = propositionsDuLot(l); return (
            <li key={l.id} className="p-4">
              <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><p className="font-semibold text-[15px]">{THEMES[l.theme]}{l.lieu ? `, ${l.lieu}` : ''}</p><p className={`text-xs ${MUTED}`}>{l.fichiers.length} fichier{l.fichiers.length > 1 ? 's' : ''}, ajouté{l.fichiers.length > 1 ? 's' : ''} le {format(new Date(l.creeLe), 'd MMMM', { locale: fr })}</p></div><ConfirmButton confirm="Effacer" onConfirm={() => attempt(() => medias.supprimer(l), 'Contenu effacé')}><Trash2 size={14} /></ConfirmButton></div>
              <div className="flex gap-2 overflow-x-auto mt-2.5">{l.fichiers.map(f => <Affiche key={f.chemin} src={f.affiche ?? (f.type === 'photo' ? f.url : undefined)} lecture={f.type === 'video'} className="w-16 h-24 rounded-xl" />)}</div>
              <div className="flex flex-wrap gap-2 mt-3">{props.map(p => <Button key={p.id} icon={Wand2} onClick={() => ouvrir(p)}>{p.titre}</Button>)}</div>
            </li>); })}</ul>)}
      </Section>
    </div>
  );
}
