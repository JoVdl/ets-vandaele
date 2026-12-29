import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

// Replaces the native dropdown: a pill that opens a rounded list, with a coloured dot when the option has one
export default function PopSelect<T extends string>({ value, options, onChange, label, dark = false, block = false }: {
  value: T; options: { value: T; label: string; dot?: string }[]; onChange: (v: T) => void; label: string; dark?: boolean; block?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  const cur = options.find(o => o.value === value);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  const toggle = () => { const r = ref.current!.getBoundingClientRect(); setUp(innerHeight - r.bottom < 300 && r.top > 300); setOpen(o => !o); };
  const c = dark
    ? { btn: 'bg-white/[0.08] text-white', list: 'bg-[#1B2E25] text-white ring-1 ring-white/10', item: 'hover:bg-white/10' }
    : { btn: 'bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100', list: 'bg-white text-slate-800 ring-1 ring-black/5 dark:bg-slate-800 dark:text-slate-100', item: 'hover:bg-slate-100 dark:hover:bg-slate-700' };
  return (
    <div ref={ref} className={`relative ${block ? 'w-full' : ''}`}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label} : ${cur?.label ?? ''}`} onClick={toggle} className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-[.98] ${c.btn} ${block ? 'w-full' : ''}`}>
        {cur?.dot && <span className="w-2.5 h-2.5 rounded-full" style={{ background: cur.dot }} />}<span className="truncate flex-1 text-left">{cur?.label ?? label}</span><ChevronDown size={14} className={`opacity-60 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className={`ui-toast absolute z-[60] ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} left-0 min-w-full w-max max-w-[280px] max-h-[290px] overflow-y-auto rounded-2xl shadow-2xl p-1.5 ${c.list}`}>
          {options.map(o => (
            <li key={o.value} role="option" aria-selected={o.value === value}><button type="button" onClick={() => { onChange(o.value); setOpen(false); }} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-left ${c.item}`}>
              {o.dot && <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: o.dot }} />}<span className="flex-1">{o.label}</span>{o.value === value && <Check size={15} className="text-[#0A6CFF]" />}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
