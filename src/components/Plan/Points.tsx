import { useState } from 'react';
import { AlarmClock, Check, ChevronDown, Copy, ExternalLink, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { OutilsPlan } from '../../hooks/usePlan';
import { ecartJours, plusJours } from '../../lib/factures';
import type { Point } from '../../lib/plan';
import { mailto } from '../../lib/print';
import { Button, MUTED, Pill, toast, toastError } from '../ui/kit';

export const COULEUR = ['bg-[#E0231C]', 'bg-[#FF9500]', 'bg-[#0A6CFF]'];
export function Echeance({ date, today }: { date: string; today: string }) {
  const n = ecartJours(today, date), d = format(new Date(`${date}T12:00`), 'd MMM', { locale: fr });
  return <Pill tone={n < 0 ? 'red' : n <= 7 ? 'orange' : 'gray'}>{n < 0 ? `Dépassé, ${d}` : n === 0 ? 'Aujourd\'hui' : n === 1 ? 'Demain' : n <= 7 ? `${n} jours` : `Avant le ${d}`}</Pill>;
}

// One thing worth knowing: what it is, what to do, and the button that does it
export function PointLigne({ p, o, ouvertAuDepart = false }: { p: Point; o: OutilsPlan; ouvertAuDepart?: boolean }) {
  const [ouvert, setOuvert] = useState(ouvertAuDepart);
  const externe = p.lien?.startsWith('http');
  const copier = () => navigator.clipboard.writeText(p.mail!.texte).then(() => toast('Réponse copiée'), () => toastError('Copie refusée par le navigateur'));
  return (
    <li className="py-1">
      <button type="button" aria-expanded={ouvert} onClick={() => setOuvert(x => !x)} className="w-full text-left flex items-start gap-3 py-2">
        <span className={`w-2.5 h-2.5 mt-1.5 rounded-full flex-shrink-0 ${COULEUR[p.urgence]}`} />
        <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold leading-snug">{p.titre}</span><span className={`block text-[13px] ${MUTED} mt-0.5`}>{p.detail}</span>{p.echeance && <span className="block mt-1"><Echeance date={p.echeance} today={o.today} /></span>}</span>
        <ChevronDown size={16} className={`mt-1 text-[#7B8580] flex-shrink-0 transition-transform ${ouvert ? 'rotate-180' : ''}`} />
      </button>
      {ouvert && (
        <div className="ml-[22px] mb-2 rounded-2xl bg-black/[0.04] p-3.5">
          <p className="text-sm leading-relaxed">{p.quoiFaire}</p>
          {p.mail && <details className="mt-2.5 text-sm"><summary className="cursor-pointer font-semibold text-[#0A5BD6]">Lire la réponse préparée</summary><p className="whitespace-pre-wrap mt-2 rounded-xl bg-white/80 p-3 leading-relaxed">{p.mail.texte}</p></details>}
          <div className="flex flex-wrap gap-2 mt-3">
            {p.mail && <><a href={mailto(p.mail.a, p.mail.objet, p.mail.texte)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-[#0A6CFF] text-white"><Mail size={15} />Répondre</a><Button icon={Copy} onClick={copier}>Copier</Button></>}
            {p.lien && <a href={p.lien} {...(externe ? { target: '_blank', rel: 'noreferrer' } : {})} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${p.mail ? 'bg-black/[0.06]' : 'bg-[#0A6CFF] text-white'}`}>{p.lienTexte ?? 'Ouvrir'}{externe && <ExternalLink size={14} />}</a>}
            <Button icon={Check} onClick={() => o.cocher(p.id, 'Marqué comme fait')}>C'est fait</Button>
            <Button icon={AlarmClock} onClick={() => o.reporter(p.id, plusJours(o.today, 7))}>Dans 7 jours</Button>
          </div>
          <p className={`text-xs ${MUTED} mt-2.5`}>D'après : {p.source}</p>
        </div>)}
    </li>
  );
}
