// Pill selector: replaces native dropdowns with a visible, one-tap choice.
export interface SegOption<T extends string> { value: T; label: string; dot?: string }

export default function Segmented<T extends string>({ options, value, onChange, size = 'md' }: {
  options: SegOption<T>[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md';
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-1.5">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={`group relative inline-flex items-center gap-1.5 rounded-full font-medium transition-all duration-200 active:scale-95 ${size === 'sm' ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'} ${
              active
                ? 'bg-[#8DBBA5] text-[#0E1914] shadow-[0_6px_20px_-6px_rgba(141,187,165,.6)]'
                : 'bg-[#1B2E25] text-[#B5CBC0] ring-1 ring-[#2F4A3F] hover:ring-[#4E7D68] hover:text-[#F3F7F5]'
            }`}>
            {o.dot && <span className="w-1.5 h-1.5 rounded-full transition-transform" style={{ background: o.dot, transform: active ? 'scale(1.3)' : 'scale(1)' }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
