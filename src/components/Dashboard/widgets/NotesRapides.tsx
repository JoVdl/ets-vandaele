import { useState } from 'react';
import { Check, Plus, Sparkles, StickyNote } from 'lucide-react';
import type { useNotes } from '../../../hooks/useNotes';
import { analyser } from '../../../lib/assistant';
import { attempt, toast } from '../../ui/kit';
import NotesWidget from '../NotesWidget';
import { CE_QUI_EST_PRET, type Contexte } from '../Preparation';
import { Carte, Vide, type Ouverture } from './Carte';

export default function NotesRapides({ notes, ctx, o }: { notes: ReturnType<typeof useNotes>; ctx: Contexte; o: Ouverture }) {
  const [t, setT] = useState(''), [ouvrir, setOuvrir] = useState<string | null>(null);
  const lire = (x: string) => analyser(x, ctx).intentions;
  const voir = (id: string | null) => { setOuvrir(id); o.ouvrir('notes'); };
  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault(); const x = t.trim(); if (!x) return;
    let id = ''; if (!await attempt(async () => { id = await notes.add(x); })) return;
    setT(''); if (lire(x).length) voir(id); else toast('Note ajoutée');
  };
  return (
    <Carte id="notes" title="Notes" icon={StickyNote} tone="yellow" o={o} large detail={<NotesWidget key={ouvrir ?? ''} ctx={ctx} depart={ouvrir} />}>
      <form onSubmit={ajouter} className="flex gap-1.5 mb-2"><input value={t} onChange={e => setT(e.target.value)} placeholder="Une note, une tâche…" aria-label="Nouvelle note" className="flex-1 min-w-0 bg-black/[0.06] placeholder:text-[#6B7671] text-base sm:text-[13px] rounded-xl px-3 py-1.5 outline-none focus:ring-2 focus:ring-[#0A6CFF]/40" /><button type="submit" aria-label="Ajouter la note" className="w-9 rounded-xl bg-[#0A6CFF] text-white flex items-center justify-center active:scale-95 transition-transform"><Plus size={16} /></button></form>
      {notes.items.length === 0 ? <Vide>Écris « facturer… », « devis pour… » ou « appeler… » : l'app prépare la suite.</Vide> : <ul className="space-y-1.5">{notes.items.map(n => { const pret = lire(n.texte); return <li key={n.id} style={{ backgroundColor: n.couleur }} className="rounded-xl pl-3 pr-1.5 py-1.5 flex items-center gap-2"><button type="button" onClick={() => voir(null)} className="flex-1 min-w-0 text-left text-[13px] leading-snug line-clamp-2">{n.texte}</button>{pret.length > 0 && <button type="button" onClick={() => voir(n.id)} title={pret.map(i => CE_QUI_EST_PRET[i]).join(', ')} className="flex-shrink-0 inline-flex items-center gap-1 rounded-full bg-black/[0.1] hover:bg-black/[0.18] px-2 py-1 text-[11px] font-semibold"><Sparkles size={11} />{CE_QUI_EST_PRET[pret[0]]}</button>}<button type="button" onClick={() => attempt(() => notes.remove(n.id), 'Note terminée')} aria-label={`Terminer la note : ${n.texte.slice(0, 40)}`} title="C'est fait" className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/[0.12] flex-shrink-0"><Check size={14} /></button></li>; })}</ul>}
    </Carte>
  );
}
