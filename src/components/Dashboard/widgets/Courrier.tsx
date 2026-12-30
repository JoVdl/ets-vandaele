import { useMemo, useState } from 'react';
import { Mail } from 'lucide-react';
import { format, isSameDay } from 'date-fns';
import type { FicheClient } from '../../../lib/clients';
import type { MailItem } from '../../../lib/dashboardApi';
import { categorie, CATEGORIES } from '../../../lib/mails';
import MailsPanel, { Lecture } from '../../Gestion/MailsPanel';
import KeyForm from '../../ui/KeyForm';
import { MUTED } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

const RANG = { client: 0, marche: 1, paiement: 1, facture: 2, autre: 3, pub: 9 } as const;
export default function Courrier({ mails, erreur, cle, onCle, fiches, o }: { mails: MailItem[] | null; erreur: string | null; cle: string; onCle: (k: string) => void; fiches: FicheClient[]; o: Ouverture }) {
  const [lu, setLu] = useState<MailItem | null>(null);
  const adresses = useMemo(() => new Set(fiches.map(f => f.email?.toLowerCase()).filter((x): x is string => !!x)), [fiches]);
  // Unread first, customers before invoices, advertising out of the way
  const { tries, pub } = useMemo(() => { const l = (mails ?? []).map(m => ({ m, cat: categorie(m, adresses) })); return { tries: l.filter(x => x.cat !== 'pub').sort((a, b) => Number(b.m.unseen) - Number(a.m.unseen) || RANG[a.cat] - RANG[b.cat] || b.m.date.localeCompare(a.m.date)), pub: l.filter(x => x.cat === 'pub').length }; }, [mails, adresses]);
  return (
    <>
      <Carte id="mails" title="Mails" icon={Mail} tone="teal" href="#gestion" linkLabel="Plein écran" count={tries.filter(x => x.m.unseen).length} o={o} large detail={<MailsPanel />}>
        {!cle || erreur === 'clé invalide' ? <KeyForm light error={cle ? erreur : null} onSubmit={onCle} /> : erreur && !mails ? <p className="text-[#A80016] text-[13px]">{erreur}</p> : mails === null ? <Vide>Chargement…</Vide> : !tries.length ? <Vide>{pub ? 'Rien d\'important, seulement de la pub.' : 'Aucun mail'}</Vide> : (
          <ul>{tries.map(({ m, cat }, i) => <li key={m.uid ?? i}><button type="button" onClick={() => setLu(m)} className="w-full text-left flex gap-2 py-1.5 rounded-lg hover:bg-black/[0.04]"><span className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${m.unseen ? 'bg-[#0A6CFF]' : ''}`} /><span className="flex-1 min-w-0"><span className="flex gap-2 text-[13px] items-baseline"><span className={`truncate ${m.unseen ? 'font-semibold' : ''}`}>{m.from}</span>{cat !== 'autre' && <span className={`text-[11px] font-semibold whitespace-nowrap ${cat === 'client' ? 'text-[#14602A]' : cat === 'marche' ? 'text-[#A80016]' : MUTED}`}>{CATEGORIES[cat].label}</span>}<span className={`ml-auto text-xs ${MUTED} tabular-nums`}>{m.date ? format(new Date(m.date), isSameDay(new Date(m.date), new Date()) ? 'HH:mm' : 'dd/MM') : ''}</span></span><span className={`block text-xs ${MUTED} truncate`}>{m.subject}</span></span></button></li>)}{pub > 0 && <li className={`text-xs ${MUTED} pt-1 pl-4`}>{pub} pub{pub > 1 ? 's' : ''} mise{pub > 1 ? 's' : ''} de côté</li>}</ul>)}
      </Carte>
      {lu && <Lecture m={lu} connu={adresses.has((lu.address ?? '').toLowerCase())} onClose={() => setLu(null)} />}
    </>
  );
}
