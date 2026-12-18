import { useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, Plus } from 'lucide-react';
import { useNotes, type Note } from '../../hooks/useNotes';

function NoteItem({ n, onRemove, onEdit }: { n: Note; onRemove: () => void; onEdit: (t: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: n.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, backgroundColor: n.couleur }}
      className={`group relative rounded-2xl p-3 text-slate-900 shadow-sm min-h-[88px] cursor-grab active:cursor-grabbing touch-none ${isDragging ? 'opacity-70 shadow-lg scale-[1.02]' : ''}`}
      {...attributes} {...listeners}>
      <textarea
        defaultValue={n.texte}
        onPointerDown={e => e.stopPropagation()}
        onBlur={e => e.target.value.trim() !== n.texte && onEdit(e.target.value.trim())}
        className="w-full h-full bg-transparent resize-none text-xs leading-snug outline-none cursor-text pr-4" rows={3} />
      <button onPointerDown={e => e.stopPropagation()} onClick={onRemove}
        className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-60 hover:!opacity-100"><X size={12} /></button>
    </div>
  );
}

export default function NotesWidget() {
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
  const ajouter = () => { if (texte.trim()) { add(texte.trim()); setTexte(''); } };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input value={texte} onChange={e => setTexte(e.target.value)} onKeyDown={e => e.key === 'Enter' && ajouter()}
          placeholder="Une idée, un rappel…" className="flex-1 min-w-0 bg-white/[0.05] text-slate-200 text-xs rounded-xl px-3 py-2 outline-none ring-1 ring-white/[0.06] focus:ring-white/20" />
        <button onClick={ajouter} className="w-9 rounded-xl bg-white/[0.08] text-slate-200 flex items-center justify-center hover:bg-white/[0.14]"><Plus size={14} /></button>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map(n => n.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-2 gap-2">
            {items.map(n => <NoteItem key={n.id} n={n} onRemove={() => remove(n.id)} onEdit={t => update(n.id, { texte: t })} />)}
          </div>
        </SortableContext>
      </DndContext>
      {items.length === 0 && <p className="text-slate-600 text-xs">Aucune note. Glisse-les pour les réordonner.</p>}
    </div>
  );
}
