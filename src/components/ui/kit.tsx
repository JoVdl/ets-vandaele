// Shared building blocks of the light screens (dashboard, factures, devis, clients, heures…)
import { useEffect, useState, type ReactNode, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { accueil } from '../../lib/accueil';
import { ArrowLeft, Home, X, type LucideIcon } from 'lucide-react';

export const MUTED = 'text-[#47544E]';
export const FIELD = 'w-full min-w-0 bg-black/[0.06] text-[#1C1C1E] placeholder:text-[#6B7671] text-base sm:text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0A6CFF]/40 disabled:opacity-60';

export const TONES = {
  orange: 'from-[#FFB340] to-[#FF9500]', green: 'from-[#5DDB7C] to-[#30B853]', indigo: 'from-[#7D7AFF] to-[#5856D6]',
  purple: 'from-[#D07BF5] to-[#AF52DE]', blue: 'from-[#4DA3FF] to-[#007AFF]', red: 'from-[#FF6961] to-[#FF3B30]',
  yellow: 'from-[#FFDD55] to-[#FFC400]', teal: 'from-[#5AC8FA] to-[#1E9BE0]', pink: 'from-[#FF6F8E] to-[#FF2D55]',
  gray: 'from-[#A5ADA9] to-[#7B8580]', brand: 'from-[#5FA986] to-[#2B6B4E]',
} as const;
export type Tone = keyof typeof TONES;

export const eur = (n: number, dp = 0) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: dp, maximumFractionDigits: dp })}\u00a0€`;
export const num = (n: number, dp = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: dp });
// "1 234,5" or "1234.5" → 1234.5; empty or invalid → undefined
export const parseNum = (t: string): number | undefined => {
  const n = parseFloat(t.replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

export function Badge({ icon: Icon, tone, size = 28 }: { icon: LucideIcon; tone: Tone; size?: number }) {
  return (
    <span className={`bg-gradient-to-b ${TONES[tone]} text-white flex items-center justify-center flex-shrink-0`} style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      <Icon size={size * 0.55} strokeWidth={2.2} />
    </span>
  );
}

export const ROND = 'w-10 h-10 rounded-full bg-white/60 hover:bg-white/90 flex items-center justify-center active:scale-95 transition';
// Full light screen with a header; `actions` sit on the right
export function Page({ title, subtitle, icon, tone, actions, toolbar, children, wide = false, retour = '#' }: {
  retour?: string;
  title: string; subtitle?: ReactNode; icon: LucideIcon; tone: Tone; actions?: ReactNode; toolbar?: ReactNode; children: ReactNode; wide?: boolean;
}) {
  const width = wide ? 'max-w-[1400px]' : 'max-w-5xl';
  return (
    <div data-ton={tone} className="ui ui-wall fixed inset-0 flex flex-col">
      <header className="flex-shrink-0 px-4 sm:px-6 pt-4 pb-3">
        <div className={`mx-auto ${width} flex flex-wrap items-center gap-x-3 gap-y-2.5`}>
          <span className="flex items-center gap-1.5 -ml-1">{retour !== '#' && <a href={retour} aria-label="Retour" className={ROND}><ArrowLeft size={19} /></a>}<a href="#" aria-label="Accueil" title="Accueil" className={ROND}><Home size={18} /></a></span>
          <span className="hidden sm:block"><Badge icon={icon} tone={tone} size={36} /></span>
          <div className="flex-1 min-w-[90px]">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight">{title}</h1>
            {subtitle && <p className="text-[#40504A] text-xs sm:text-sm">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
          {toolbar && <div className="w-full">{toolbar}</div>}
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pb-[max(28px,env(safe-area-inset-bottom))]">
        <div className={`mx-auto ${width} space-y-4`}>{children}</div>
      </main>
    </div>
  );
}

export function Section({ title, action, children, flush = false }: { title?: ReactNode; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1 mb-1.5">
          <h2 className="text-[13px] font-semibold text-[#3B4943]">{title}</h2>{action}
        </div>
      )}
      <div className={`ui-card rounded-[20px] overflow-hidden ${flush ? '' : 'p-4'}`}>{children}</div>
    </section>
  );
}

type Kind = 'primary' | 'soft' | 'plain' | 'danger';
const KINDS: Record<Kind, string> = {
  primary: 'bg-[#0A6CFF] text-white hover:bg-[#005CE6]', soft: 'bg-white/70 hover:bg-white text-[#1C1C1E]',
  plain: 'bg-black/[0.06] hover:bg-black/[0.1] text-[#1C1C1E]', danger: 'bg-[#C4001A]/10 hover:bg-[#C4001A]/20 text-[#A80016]',
};
export function Button({ kind = 'plain', icon: Icon, children, className = '', ...p }: { kind?: Kind; icon?: LucideIcon } & ComponentProps<'button'>) {
  return (
    <button type="button" {...p} className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition active:scale-[.97] disabled:opacity-40 disabled:pointer-events-none ${KINDS[kind]} ${className}`}>
      {Icon && <Icon size={15} strokeWidth={2.2} />}{children}
    </button>
  );
}

export function Field({ label, hint, suffix, children, className = '' }: { label: string; hint?: ReactNode; suffix?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={`block text-xs font-medium ${MUTED} mb-1`}>{label}</span>
      <span className="relative block">{children}{suffix && <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs ${MUTED} pointer-events-none`}>{suffix}</span>}</span>
      {hint && <span className={`block text-xs ${MUTED} mt-1`}>{hint}</span>}
    </label>
  );
}

// Number typed freely (comma or dot); the parsed value is sent on every change
export function NumInput({ value, onChange, placeholder, className = '', ...p }: { value: number | undefined; onChange: (v: number | undefined) => void; placeholder?: string; className?: string } & Omit<ComponentProps<'input'>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','));
  useEffect(() => {
    setText(t => (parseNum(t) === value ? t : value == null ? '' : String(Math.round(value * 1000) / 1000).replace('.', ',')));
  }, [value]);
  return <input {...p} inputMode="decimal" placeholder={placeholder} value={text} onChange={e => { setText(e.target.value); onChange(parseNum(e.target.value)); }} className={`${FIELD} tabular-nums ${className}`} />;
}

export function Pill({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'red' | 'orange' | 'green' | 'blue' }) {
  const c = { gray: 'bg-white/75 text-[#3B4943] shadow-[inset_0_0_0_1px_rgba(0,0,0,.07)]', red: 'bg-[#FFDAD6] text-[#A80016]', orange: 'bg-[#FFE3B8] text-[#7A4000]', green: 'bg-[#CDF2D3] text-[#14602A]', blue: 'bg-[#D3E4FF] text-[#0A4FC0]' }[tone];
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${c}`}>{children}</span>;
}

export function Kpi({ label, value, hint, tone = '', onClick, active = false }: { label: string; value: string; hint?: string; tone?: string; onClick?: () => void; active?: boolean }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`ui-card rounded-[18px] px-4 py-3 text-left min-w-0 ${onClick ? 'active:scale-[.98] transition' : ''} ${active ? 'ring-2 ring-[#0A6CFF]' : ''}`}>
      <p className={`text-xs ${MUTED} truncate`}>{label}</p>
      <p className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums truncate ${tone}`}>{value}</p>
      {hint && <p className={`text-xs ${MUTED} truncate`}>{hint}</p>}
    </Tag>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="py-10 px-6 text-center">
      {Icon && <Icon size={30} strokeWidth={1.6} className="mx-auto mb-3 text-[#7B8580]" />}
      <p className="font-semibold text-[15px]">{title}</p>
      {children && <p className={`text-sm ${MUTED} mt-1 max-w-md mx-auto`}>{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Heights are a share of the backdrop, not of the screen: on a phone the browser bar would otherwise push the title out of sight.
// Panel over the screen: centred on a computer, bottom sheet on a phone. Escape or a tap outside closes it.
export function Sheet({ title, icon, tone = 'blue', onClose, children, footer, actions, size = 'md' }: {
  title: string; icon?: LucideIcon; tone?: Tone; onClose: () => void; children: ReactNode; footer?: ReactNode; actions?: ReactNode; size?: 'md' | 'lg' | 'full';
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="ui ui-backdrop fixed inset-0 z-[700] bg-black/30 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-6" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} data-ton={tone} className={`ui-sheet overflow-hidden w-full ${size === 'full' ? 'sm:max-w-6xl h-[94%]' : `max-h-[92%] ${size === 'lg' ? 'sm:max-w-4xl' : 'sm:max-w-2xl'}`} flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[#F6F9F7] shadow-2xl`}>
        <header className="flex items-center gap-2 sm:gap-3 px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 flex-shrink-0">
          {icon && <Badge icon={icon} tone={tone} size={36} />}
          <h2 className="text-lg leading-[1.15] sm:text-xl font-bold tracking-tight flex-1 min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{title}</h2>
          {actions}
          {!/^#suivi/.test(location.hash) && <button onClick={accueil} aria-label="Accueil" title="Accueil" className="w-9 h-9 rounded-full bg-black/[0.07] flex items-center justify-center text-[#4A5751] flex-shrink-0"><Home size={16} /></button>}
          <button onClick={onClose} aria-label="Fermer" className="w-9 h-9 rounded-full bg-black/[0.07] flex items-center justify-center text-[#4A5751] flex-shrink-0"><X size={17} /></button>
        </header>
        <div className={size === 'full' ? 'flex-1 min-h-0 overflow-hidden' : 'flex-1 min-h-0 overflow-y-auto px-5 pt-3 pb-6'}>{children}</div>
        {footer && <footer className="flex-shrink-0 flex flex-wrap items-center gap-2 px-5 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] border-t border-black/[0.07]">{footer}</footer>}
      </div>
    </div>, document.body);
}

// Two taps to confirm: the first one turns the button red
export function ConfirmButton({ children, confirm = 'Confirmer', onConfirm, className = '' }: { children: ReactNode; confirm?: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3500); return () => clearTimeout(t); }, [armed]);
  return <Button kind="danger" className={`${armed ? '!bg-[#C4001A] !text-white' : ''} ${className}`} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>{armed ? confirm : children}</Button>;
}

// ── Toasts ──
type Toast = { id: number; text: string; error?: boolean };
let push: (t: Omit<Toast, 'id'>) => void = () => undefined;
export const toast = (text: string) => push({ text });
export const toastError = (text: string) => push({ text, error: true });
// Runs a write; says so when it fails instead of staying silent
export async function attempt(action: () => Promise<unknown>, ok?: string): Promise<boolean> {
  try { await action(); if (ok) toast(ok); return true; }
  catch (e) { console.error(e); toastError('Enregistrement impossible. Vérifie la connexion, puis réessaie.'); return false; }
}
export function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    let n = 0;
    push = t => { const id = ++n; setList(l => [...l.slice(-2), { ...t, id }]); setTimeout(() => setList(l => l.filter(x => x.id !== id)), t.error ? 6000 : 2600); };
    return () => { push = () => undefined; };
  }, []);
  return createPortal(
    <div className="ui fixed inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))] z-[900] flex flex-col items-center gap-2 px-4 pointer-events-none" role="status">
      {list.map(t => <p key={t.id} className={`ui-toast px-4 py-2.5 rounded-full text-sm font-medium shadow-xl text-white ${t.error ? 'bg-[#A80016]' : 'bg-[#1C1C1E]/90'}`}>{t.text}</p>)}
    </div>, document.body);
}
