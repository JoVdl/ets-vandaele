import { useMemo, useState } from 'react';
import { Trash2, Check, Send, ImagePlus, X } from 'lucide-react';
import { format } from 'date-fns';
import Segmented from '../ui/Segmented';
import { usePosts, PLATEFORMES, type Post, type StatutPost } from '../../hooks/usePosts';
import { uploadPostImage } from '../../lib/storage';
import { scheduleOnMetricool } from '../../lib/dashboardApi';

const STATUTS: { key: StatutPost; label: string }[] = [
  { key: 'brouillon', label: 'Brouillon' }, { key: 'a_valider', label: 'À valider' },
  { key: 'programme', label: 'Programmé' }, { key: 'publie', label: 'Publié' },
];
const SUIVANT: Partial<Record<StatutPost, { to: StatutPost; label: string }>> = {
  brouillon: { to: 'a_valider', label: 'Prêt à valider' },
  a_valider: { to: 'programme', label: 'Valider' },
  programme: { to: 'publie', label: 'Marquer publié' },
};

// Starting points for an earthworks company; the text is edited before saving.
const IDEES = [
  'Chantier en cours : où en est-on cette semaine ? [lieu], [avancement].',
  'Avant / après : la zone curée sur [lieu], le résultat en photos.',
  'Notre équipe et nos engins sur le terrain aujourd\'hui.',
  'Recrutement : nous recherchons [poste] pour renforcer l\'équipe.',
];

export default function PostsPanel() {
  const { items, add, update, remove } = usePosts();
  const [filtre, setFiltre] = useState<StatutPost | 'tous'>('tous');
  const [texte, setTexte] = useState('');
  const [plates, setPlates] = useState<string[]>(['Facebook', 'Instagram']);
  const [date, setDate] = useState('');
  const [image, setImage] = useState<{ url: string; storagePath: string; name: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ id: string; text: string; ok: boolean } | null>(null);

  const visibles = useMemo(() => items
    .filter(p => filtre === 'tous' || p.statut === filtre)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')), [items, filtre]);

  const choisirImage = async (file: File | undefined) => {
    if (!file) return;
    setBusy('image');
    try {
      const up = await uploadPostImage(file);
      setImage({ ...up, name: file.name });
    } catch {
      setMsg({ id: 'form', text: 'Envoi de la photo impossible. Réessayez.', ok: false });
    } finally { setBusy(null); }
  };

  const enregistrer = async () => {
    if (!texte.trim()) return;
    setBusy('save');
    try {
      await add({
        texte: texte.trim(), plateformes: plates, date: date || undefined,
        media: image ? [image.url] : undefined, statut: 'brouillon', creeLe: new Date().toISOString(),
      });
      setTexte(''); setDate(''); setImage(null);
    } finally { setBusy(null); }
  };

  const envoyerMetricool = async (p: Post) => {
    if (!p.date) { setMsg({ id: p.id, text: 'Indiquez une date avant d\'envoyer.', ok: false }); return; }
    setBusy(p.id); setMsg(null);
    try {
      const r = await scheduleOnMetricool({ texte: p.texte, plateformes: p.plateformes, date: p.date, media: p.media });
      await update(p.id, { metricoolId: r.id ?? 'envoyé' });
      setMsg({ id: p.id, text: 'Envoyé à Metricool : validez-le dans l\'application Metricool.', ok: true });
    } catch (e) {
      setMsg({ id: p.id, text: e instanceof Error ? e.message : 'Envoi impossible', ok: false });
    } finally { setBusy(null); }
  };

  const togglePlate = (p: string) => setPlates(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  const needsImage = plates.some(p => p === 'Instagram' || p === 'TikTok');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white/[0.05] p-3 space-y-2.5">
        <p className="text-xs text-slate-400">Idées à adapter</p>
        <div className="flex flex-wrap gap-1.5">
          {IDEES.map(i => (
            <button key={i} onClick={() => setTexte(i)} className="text-left text-[11px] px-2.5 py-1.5 rounded-full bg-white/[0.07] text-slate-200 hover:bg-white/15">
              {i.length > 48 ? i.slice(0, 48) + '…' : i}
            </button>
          ))}
        </div>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={3} placeholder="Texte de la publication"
          className="w-full rounded-xl bg-[#0F1C16] text-slate-100 text-sm p-2.5 border border-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-400" />
        <div className="flex flex-wrap items-center gap-2">
          {PLATEFORMES.map(p => (
            <button key={p} type="button" onClick={() => togglePlate(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${plates.includes(p) ? 'bg-emerald-300 text-[#0E1914]' : 'bg-white/[0.07] text-slate-300'}`}>{p}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.07] text-xs text-slate-200 cursor-pointer hover:bg-white/15">
            <ImagePlus size={13} /> {image ? image.name : 'Ajouter une photo'}
            <input type="file" accept="image/*" className="hidden" onChange={e => choisirImage(e.target.files?.[0])} />
          </label>
          {image && <button onClick={() => setImage(null)} className="p-1 text-slate-400 hover:text-white"><X size={14} /></button>}
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="ml-auto rounded-xl bg-[#0F1C16] text-slate-100 text-xs px-2.5 py-1.5 border border-white/10" />
          <button onClick={enregistrer} disabled={busy !== null || !texte.trim()}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-400 text-[#0E1914] text-xs font-semibold disabled:opacity-40">Ajouter</button>
        </div>
        {needsImage && !image && <p className="text-[11px] text-amber-200">Instagram et TikTok demandent une photo ou une vidéo.</p>}
        {msg?.id === 'form' && <p className="text-[11px] text-red-300">{msg.text}</p>}
        <p className="text-[10px] text-slate-500">Rien n'est publié sans votre accord : Metricool vous demande de valider chaque post.</p>
      </div>

      <Segmented<StatutPost | 'tous'> size="sm" value={filtre} onChange={setFiltre}
        options={[{ value: 'tous', label: 'Tous' }, ...STATUTS.map(s => ({ value: s.key, label: s.label }))]} />

      {visibles.length === 0 && <p className="text-sm text-slate-400">Aucun post dans cette étape.</p>}
      <ul className="space-y-2">
        {visibles.map((p: Post) => {
          const next = SUIVANT[p.statut];
          const aEnvoyer = p.statut === 'programme' && !p.metricoolId;
          return (
            <li key={p.id} className="rounded-2xl bg-white/[0.05] p-3">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>{p.date ? format(new Date(p.date), 'dd/MM/yyyy') : 'Sans date'}</span>
                <span className="text-slate-600">·</span>
                <span className="truncate">{p.plateformes.join(', ') || '—'}</span>
                <span className="ml-auto px-2 py-0.5 rounded-full bg-white/10 text-slate-200">{STATUTS.find(s => s.key === p.statut)?.label}</span>
              </div>
              {p.media?.[0] && <img src={p.media[0]} alt="" className="mt-2 w-full max-h-48 object-cover rounded-xl" />}
              <p className="text-sm text-slate-100 whitespace-pre-wrap mt-2">{p.texte}</p>
              {msg?.id === p.id && <p className={`text-[11px] mt-2 ${msg.ok ? 'text-emerald-200' : 'text-red-300'}`}>{msg.text}</p>}
              <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                {next && (
                  <button onClick={() => update(p.id, { statut: next.to })}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-400/20 text-emerald-200 text-xs hover:bg-emerald-400/30">
                    <Check size={12} /> {next.label}
                  </button>
                )}
                {aEnvoyer && (
                  <button onClick={() => envoyerMetricool(p)} disabled={busy === p.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-400/20 text-sky-200 text-xs hover:bg-sky-400/30 disabled:opacity-50">
                    <Send size={12} /> {busy === p.id ? 'Envoi…' : 'Envoyer à Metricool'}
                  </button>
                )}
                {p.metricoolId && <span className="text-[11px] text-slate-400">Dans Metricool</span>}
                <button onClick={() => remove(p.id)} className="ml-auto p-1.5 text-slate-500 hover:text-red-300"><Trash2 size={14} /></button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
