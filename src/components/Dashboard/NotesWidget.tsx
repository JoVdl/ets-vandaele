import { useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, Plus, Sparkles } from 'lucide-react';
import { useNotes, type Note } from '../../hooks/useNotes';
import { analyser } from '../../lib/assistant';
import { attempt } from '../ui/kit';
import Preparation, { CE_QUI_EST_PRET, type Contexte } from './Preparation';

function NoteItem({ n, pret, onRemove, onEdit, onPrepare }: { n: Note; pret: string; onRemove: () => void; onEdit: (t: string) => void; onPrepare: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: n.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, backgroundColor: n.couleur }}
      className={`group relative rounded-2xl p-3 text-slate-900 shadow-sm min-h-[88px] cursor-grab active:cursor-grabbing touch-none ${isDragging ? 'opacity-70 shadow-lg scale-[1.02]' : ''}`}
      {...attributes} {...listeners}>
      <textarea
        defaultValue={n.texte}
        onPointerDown={e => e.stopPropagation()}
        onBlur={e => e.target.value.trim() !== n.texte && onEdit(e.target.value.trim())}
        className="w-full bg-transparent resize-none text-base sm:text-sm leading-snug outline-none cursor-text pr-4 text-slate-900 placeholder:text-slate-500" rows={3} />
      <button onPointerDown={e => e.stopPropagation()} onClick={onPrepare} className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/[0.08] hover:bg-black/[0.14] px-2.5 py-1 text-xs font-semibold"><Sparkles size={12} />{pret || 'Préparer'}</button>
      <button aria-label="Supprimer la note" onPointerDown={e => e.stopPropagation()} onClick={onRemove}
        className="absolute top-1 right-1 p-1.5 opacity-50 hover:opacity-100"><X size={12} /></button>
    </div>
  );
}

export default function NotesWidget({ ctx, depart = null }: { ctx: Contexte; depart?: string | null }) {
  const [choisie, setChoisie] = useState<string | null>(depart);
  const lire = (t: string) => analyser(t, ctx).intentions;
  const { items, add, update, remove, reorder } = useNotes();
  const [texte, setTexte] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = items.map(n => n.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    reorder(next);
  };
  // A new note that asks for something opens its preparation at once
  const ajouter = async () => {
    const t = texte.trim();
    if (!t) return;
    let id = '';
    if (!await attempt(async () => { id = await add(t); })) return;
    setTexte('');
    if (lire(t).length) setChoisie(id);
  };
  const note = items.find(n => n.id === choisie);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input value={texte} onChange={e => setTexte(e.target.value)} onKeyDown={e => e.key === 'Enter' && ajouter()}
          placeholder="Facturer un chantier, appeler la mairie demain…" aria-label="Nouvelle note" className="flex-1 min-w-0 bg-black/[0.06] text-[#1C1C1E] placeholder:text-[#6B7671] text-base sm:text-sm rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A6CFF]/40" />
        <button onClick={ajouter} aria-label="Ajouter la note" className="w-10 rounded-xl bg-[#0A6CFF] text-white flex items-center justify-center active:scale-95 transition-transform"><Plus size={14} /></button>
      </div>
      {note && <Preparation key={note.id + note.texte} texte={note.texte} ctx={ctx} onClose={() => setChoisie(null)} />}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map(n => n.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {items.map(n => <NoteItem key={n.id} n={n} pret={lire(n.texte).map(i => CE_QUI_EST_PRET[i]).join(' + ')} onPrepare={() => setChoisie(n.id)} onRemove={() => remove(n.id)} onEdit={t => update(n.id, { texte: t })} />)}
          </div>
        </SortableContext>
      </DndContext>
      {items.length === 0 && <p className="text-[#56635D] text-sm">Aucune note pour l'instant.</p>}
    </div>
  );
}
