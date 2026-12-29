import { useMemo, useState } from 'react';
import { Trash2, Check, Copy, ImagePlus, X, Megaphone, Share2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { usePosts, PLATEFORMES, type Post, type StatutPost } from '../../hooks/usePosts';
import { useChantiers } from '../../hooks/useChantiers';
import { useToday } from '../../hooks/useMetier';
import { uploadPostImage } from '../../lib/storage';
import { CHANTIER_TYPES } from '../../lib/constants';
import { getEffectiveEtat } from '../../lib/etat';
import type { Chantier } from '../../types';
import Segmented from '../ui/Segmented';
import ReseauxWidget from '../Dashboard/ReseauxWidget';
import { attempt, Button, ConfirmButton, Empty, FIELD, MUTED, Pill, Section, toast, toastError } from '../ui/kit';

const STATUTS: Record<StatutPost, { label: string; tone: 'gray' | 'orange' | 'blue' | 'green'; suivant?: { to: StatutPost; label: string } }> = {
  brouillon: { label: 'Brouillon', tone: 'gray', suivant: { to: 'programme', label: 'Prêt à publier' } },
  a_valider: { label: 'À valider', tone: 'orange', suivant: { to: 'programme', label: 'Prêt à publier' } },
  programme: { label: 'Prêt', tone: 'blue', suivant: { to: 'publie', label: 'Publié' } },
  publie: { label: 'Publié', tone: 'green' },
};
const TAGS: Partial<Record<Chantier['type'], string>> = {
  curage_aspiration: '#curage #drague #étang #zoneshumides', curage_mecanique: '#curage #pelleteuse #étang #fossé', faucardage: '#faucardage #rivière #milieuxaquatiques',
  broyage_chenillette_sans: '#broyage #marais #zoneshumides', broyage_chenillette_avec: '#broyage #marais #zoneshumides', broyage_forestier: '#broyageforestier #entretien', defenses_berges: '#berges #géniecologique #rivière',
};

// Draft texts made from the real jobs; brackets are left for what only the patron knows
function idees(chantiers: Chantier[]): { titre: string; texte: string }[] {
  const ok = chantiers.filter(c => c.status === 'confirme');
  const cours = ok.find(c => getEffectiveEtat(c) === 'en_cours');
  const fini = ok.filter(c => getEffectiveEtat(c) === 'termine').sort((a, b) => b.dateFin.localeCompare(a.dateFin))[0];
  const venir = ok.filter(c => getEffectiveEtat(c) === 'a_venir').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0];
  const t = (c: Chantier) => CHANTIER_TYPES[c.type]?.label.toLowerCase() ?? 'travaux';
  const lieu = (c: Chantier) => c.lieu || c.adresse?.split(',').pop()?.trim() || '[lieu]';
  return [
    ...(cours ? [{ titre: `En ce moment : ${cours.nom}`, texte: `Chantier de ${t(cours)} en cours à ${lieu(cours)}.\n\n[Ce qu'on voit sur la photo, l'avancement.]\n\n${TAGS[cours.type] ?? '#travaux'} #Vandaele` }] : []),
    ...(fini ? [{ titre: `Avant / après : ${fini.nom}`, texte: `Avant / après : chantier de ${t(fini)} terminé à ${lieu(fini)}.\n\n[Le résultat, ce que ça change pour le site.]\n\nUn étang, un fossé ou des berges à remettre en état ? Contactez-nous : curagevandaele.fr\n\n${TAGS[fini.type] ?? '#travaux'} #Vandaele` }] : []),
    ...(venir ? [{ titre: `Bientôt : ${venir.nom}`, texte: `Prochain départ : chantier de ${t(venir)} à ${lieu(venir)}.\n\n[Les engins qui partent, la préparation.]\n\n${TAGS[venir.type] ?? '#travaux'} #Vandaele` }] : []),
    { titre: 'Un engin à la loupe', texte: 'Zoom sur [engin] : [poids, largeur, ce qu\'il sait faire là où les autres ne passent pas].\n\n#matériel #TP #zoneshumides #Vandaele' },
    { titre: 'Conseil', texte: 'Pourquoi curer un étang ? [Vase, eau qui verdit, poissons qui manquent d\'oxygène : les signes à surveiller.]\n\n#étang #curage #conseil #Vandaele' },
  ];
}

export default function PostsPanel() {
  const { items, add, update, remove } = usePosts();
  const { chantiers } = useChantiers();
  const today = useToday();
  const [vue, setVue] = useState<'encours' | 'publies'>('encours');
  const [texte, setTexte] = useState('');
  const [plates, setPlates] = useState<string[]>(['Facebook', 'Instagram']);
  const [date, setDate] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const suggestions = useMemo(() => idees(chantiers), [chantiers]);
  const visibles = items.filter(p => (p.statut === 'publie') === (vue === 'publies')).sort((a, b) => (vue === 'publies' ? -1 : 1) * (a.date ?? '9999').localeCompare(b.date ?? '9999'));

  const choisir = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { setImage((await uploadPostImage(file)).url); } catch { toastError('Envoi de la photo impossible'); } finally { setBusy(false); }
  };
  const enregistrer = async () => {
    const ok = await attempt(() => add({ texte: texte.trim(), plateformes: plates, date: date || undefined, media: image ? [image] : undefined, statut: 'brouillon', creeLe: new Date().toISOString() }), 'Post enregistré');
    if (ok) { setTexte(''); setDate(''); setImage(null); setVue('encours'); }
  };
  // Text and photo in one go through the phone's share sheet, else the text is copied
  const partager = async (p: Post) => {
    try {
      const files: File[] = [];
      if (p.media?.[0]) { try { const b = await (await fetch(p.media[0])).blob(); files.push(new File([b], 'photo.jpg', { type: b.type })); } catch { /* photo kept in the app only */ } }
      await navigator.clipboard?.writeText(p.texte).catch(() => undefined);
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share(files.length && navigator.canShare?.({ files }) ? { files, text: p.texte } : { text: p.texte }); return; }
      toast('Texte copié, colle-le dans ton réseau');
    } catch { /* the person closed the share sheet */ }
  };
  return (
    <div className="space-y-4">
      <Section title="Nouveau post">
        <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">{suggestions.map(i => <button key={i.titre} onClick={() => setTexte(i.texte)} className="flex-shrink-0 text-xs font-medium px-3 py-1.5 rounded-full bg-[#FF2D55]/10 text-[#A8123A]">{i.titre}</button>)}</div>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={texte ? 7 : 3} placeholder="Choisis une idée ou écris ton texte" className={`${FIELD} leading-relaxed`} />
        {image && <div className="relative mt-2 w-32"><img src={image} alt="" className="w-32 h-24 object-cover rounded-xl" /><button aria-label="Retirer la photo" onClick={() => setImage(null)} className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"><X size={13} /></button></div>}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          {PLATEFORMES.map(p => <button key={p} aria-pressed={plates.includes(p)} onClick={() => setPlates(x => (x.includes(p) ? x.filter(y => y !== p) : [...x, p]))} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${plates.includes(p) ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>{p}</button>)}
          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.06] text-xs font-semibold cursor-pointer"><ImagePlus size={14} />{busy ? 'Envoi…' : 'Photo'}<input type="file" accept="image/*" className="hidden" onChange={e => { choisir(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <input type="date" aria-label="Date de publication" min={today} value={date} onChange={e => setDate(e.target.value)} className={`${FIELD} !w-40 !py-1.5`} />
          <Button kind="primary" className="ml-auto" disabled={busy || !texte.trim()} onClick={enregistrer}>Enregistrer</Button>
        </div>
        {plates.some(p => p === 'Instagram' || p === 'TikTok') && texte && !image && <p className={`text-xs ${MUTED} mt-2`}>Instagram et TikTok demandent une photo.</p>}
      </Section>
      <Segmented light value={vue} onChange={setVue} options={[{ value: 'encours', label: 'À publier' }, { value: 'publies', label: 'Publiés' }]} />
      <Section flush>
        {visibles.length === 0 ? <Empty icon={Megaphone} title={vue === 'encours' ? 'Aucun post en préparation' : 'Rien de publié pour l\'instant'}>{vue === 'encours' && 'Les idées ci-dessus partent de tes vrais chantiers.'}</Empty> : (
          <ul className="divide-y divide-black/[0.07]">{visibles.map(p => { const s = STATUTS[p.statut]; return (
            <li key={p.id} className="p-4 flex gap-3">
              {p.media?.[0] && <img src={p.media[0]} alt="" loading="lazy" className="w-20 h-20 object-cover rounded-xl flex-shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="flex flex-wrap gap-1.5 mb-1.5"><Pill tone={s.tone}>{s.label}</Pill>{p.date && <Pill tone={p.statut !== 'publie' && p.date <= today ? 'orange' : 'gray'}>{format(new Date(`${p.date}T12:00`), 'EEE d MMM', { locale: fr })}</Pill>}<span className={`text-xs ${MUTED}`}>{p.plateformes.join(', ')}</span></p>
                <p className="text-sm whitespace-pre-wrap line-clamp-5">{p.texte}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {p.statut !== 'publie' && <Button icon={Share2} onClick={() => partager(p)}>Publier</Button>}
                  {s.suivant && <Button icon={Check} onClick={() => attempt(() => update(p.id, { statut: s.suivant!.to }), s.suivant!.to === 'publie' ? 'Bravo, publié' : 'Prêt')}>{s.suivant.label}</Button>}
                  {p.statut === 'publie' && <Button icon={Copy} onClick={() => { navigator.clipboard?.writeText(p.texte).then(() => toast('Texte copié'), () => toastError('Copie refusée')); }}>Copier</Button>}
                  <ConfirmButton onConfirm={() => attempt(() => remove(p.id), 'Supprimé')}><Trash2 size={14} /></ConfirmButton>
                </div>
              </div></li>); })}</ul>)}
      </Section>
      <Section title="Rythme et abonnés"><ReseauxWidget /></Section>
    </div>
  );
}
