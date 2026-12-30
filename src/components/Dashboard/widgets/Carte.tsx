import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Badge, Sheet, type Tone } from '../../ui/kit';

export interface Ouverture { ouvert: string | null; ouvrir: (id: string | null) => void; range: boolean }

// A widget: the tile shows the essentials and carries its quick actions, a tap elsewhere opens the full tool.
// While arranging, the tile itself is the drag handle and its content is inert.
export function Carte({ id, title, icon: Icon, children, detail, href, linkLabel, tone, count, action, o, large = false }: {
  id: string; title: string; icon: LucideIcon; children: ReactNode; detail?: ReactNode;
  href?: string; linkLabel?: string; tone: Tone; count?: number; action?: ReactNode; o: Ouverture; large?: boolean;
}) {
  const voir = () => { if (detail) o.ouvrir(id); else if (href) location.hash = href; };
  const onTile = (e: React.MouseEvent) => { if (!o.range && !(e.target as HTMLElement).closest('button, a, input, textarea, form, [data-actif]')) voir(); };
  return (
    <>
      <section data-ton={tone} onClick={onTile} className={`dash-tile ui-tile h-full rounded-[24px] p-4 flex flex-col min-h-0 text-[#1C1C1E] ${o.range ? 'widget-handle cursor-move select-none touch-none' : 'cursor-pointer'}`}>
        <header className="flex items-center gap-2 mb-2.5 flex-shrink-0 h-7">
          <Badge icon={Icon} tone={tone} size={27} />
          <h2 className="flex-1 min-w-0 text-[15px] font-bold tracking-tight">{/* plain text while arranging: a disabled button swallows the press and the tile would not move */}{o.range ? <span className="block truncate">{title}</span> : <button type="button" onClick={voir} className="block w-full text-left truncate">{title}</button>}</h2>
          {!!count && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E0231C] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">{count}</span>}
          {!o.range && action}
        </header>
        <div className={`dash-fade flex-1 min-h-0 overflow-hidden ${o.range ? 'pointer-events-none' : ''}`}>{children}</div>
      </section>
      {detail && o.ouvert === id && <Sheet size={large ? 'lg' : 'md'} title={title} icon={Icon} tone={tone} onClose={() => o.ouvrir(null)} actions={href && <a href={href} className="px-3.5 py-2 rounded-full bg-[#0A6CFF] text-white text-sm font-semibold whitespace-nowrap">{linkLabel ?? 'Ouvrir'}</a>}>{detail}</Sheet>}
    </>
  );
}
// Small round button of a tile header
export function Rond({ icon: Icon, label, onClick, href }: { icon: LucideIcon; label: string; onClick?: () => void; href?: string }) {
  const c = 'w-8 h-8 -my-1 rounded-full bg-black/[0.06] hover:bg-black/[0.12] flex items-center justify-center text-[#25332D] active:scale-90 transition flex-shrink-0';
  return href ? <a href={href} aria-label={label} title={label} className={c}><Icon size={16} /></a> : <button type="button" onClick={onClick} aria-label={label} title={label} className={c}><Icon size={16} /></button>;
}
export const Vide = ({ children }: { children: ReactNode }) => <p className="text-[#47544E] text-[13px]">{children}</p>;
