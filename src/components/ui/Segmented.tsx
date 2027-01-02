import { useEffect, useRef } from 'react';

// Pill selector: replaces native dropdowns with a visible, one-tap choice.
export interface SegOption<T extends string> { value: T; label: string; dot?: string }

export default function Segmented<T extends string>({ options, value, onChange, size = 'md', light = false }: {
  options: SegOption<T>[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md'; light?: boolean;
}) {
  const on = light ? 'bg-white text-[#1C1C1E] shadow-[0_1px_4px_rgba(0,0,0,.18)]' : 'bg-[#8DBBA5] text-[#0E1914] shadow-[0_6px_20px_-6px_rgba(141,187,165,.6)]';
  const off = light ? 'text-[#4A5751] hover:text-[#1C1C1E]' : 'bg-[#1B2E25] text-[#B5CBC0] ring-1 ring-[#2F4A3F] hover:ring-[#4E7D68] hover:text-[#F3F7F5]';
  // One line on a phone: the row slides under the finger, the chosen one always in view
  const rangee = useRef<HTMLDivElement>(null);
  useEffect(() => { const r = rangee.current, b = r?.querySelector<HTMLElement>('[aria-checked="true"]'); if (r && b && r.scrollWidth > r.clientWidth) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }, [value]);
  return (
    <div ref={rangee} role="radiogroup" className={light ? 'seg-ligne relative inline-flex max-w-full overflow-x-auto sm:flex-wrap gap-0.5 p-0.5 rounded-[19px] bg-black/[0.07]' : 'flex flex-wrap gap-1.5'}>
      {options.map(o => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={`group relative flex-shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full font-medium transition-all duration-200 active:scale-95 ${size === 'sm' ? 'px-2.5 py-1 text-[10px]' : light ? 'px-3 py-1.5 text-[13px] sm:text-xs' : 'px-3 py-1.5 text-[11px]'} ${
              active ? on : off
            }`}>
            {o.dot && <span className="w-1.5 h-1.5 rounded-full transition-transform" style={{ background: o.dot, transform: active ? 'scale(1.3)' : 'scale(1)' }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
