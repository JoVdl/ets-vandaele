import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { delaiReponse, dureeCourte } from '../../lib/delaiReponse';
import { MUTED } from '../ui/kit';

const COULEUR = { bon: '#1B7F3B', court: '#C25700', retard: '#C4121F' }, R = 15.5, TOUR = 2 * Math.PI * R;
// The 48 hours promised by the site, as a ring that empties. mini: the ring and the time left only
export default function Compte48({ recue, mini = false }: { recue: Date; mini?: boolean }) {
  const [now, setNow] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const d = delaiReponse(recue, now), c = COULEUR[d.ton], retard = d.ton === 'retard', t = dureeCourte(d.reste), fin = d.fin.getHours() + d.fin.getMinutes() === 0 ? `${format(d.fin.getTime() - 1, 'EEEE d MMMM', { locale: fr })} au soir` : format(d.fin, 'EEEE d MMMM à HH:mm', { locale: fr }), titre = retard ? `Le délai de 48 h ouvrées est dépassé depuis ${t} (${fin})` : `Reste ${t} ouvrées pour répondre, avant ${fin}`, px = mini ? 20 : 46;
  const anneau = <svg aria-hidden viewBox="0 0 36 36" width={px} height={px} className="flex-shrink-0"><circle cx={18} cy={18} r={R} fill={retard ? c : 'none'} fillOpacity={.12} stroke={c} strokeOpacity={retard ? 1 : .2} strokeWidth={mini ? 5 : 3.5} />{!retard && <circle cx={18} cy={18} r={R} fill="none" stroke={c} strokeWidth={mini ? 5 : 3.5} strokeLinecap="round" strokeDasharray={`${d.part * TOUR} ${TOUR}`} transform="rotate(-90 18 18)" />}{!mini && <text x={18} y={18} dy=".36em" textAnchor="middle" fontSize={retard ? 15 : 10} fontWeight={700} fill={c}>{retard ? '!' : t.replace(' min', 'mn')}</text>}</svg>;
  if (mini) return <span title={titre} className="inline-flex items-center gap-1 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-bold tabular-nums whitespace-nowrap" style={{ color: c }}>{anneau}<span className="sr-only">{titre}</span><span aria-hidden>{retard ? `+${t}` : t}</span></span>;
  return (
    <div title={titre} className="w-full rounded-2xl px-3 py-2 flex items-center gap-3" style={{ background: `${c}14` }}>{anneau}
      <p className="min-w-0 text-[13px] leading-snug"><b style={{ color: c }}>{retard ? `Délai dépassé de ${t}` : d.ton === 'court' ? `Plus que ${t} pour répondre` : `Encore ${t} pour répondre`}</b><span className={`block text-xs ${MUTED}`}>{retard ? `Promis avant ${fin}` : `Avant ${fin}${d.pause ? ', en pause aujourd\'hui' : ''}`}</span></p></div>
  );
}
