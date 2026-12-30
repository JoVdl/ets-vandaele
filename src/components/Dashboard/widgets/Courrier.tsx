import { useMemo, useState } from 'react';
import { EyeOff, Mail, SlidersHorizontal } from 'lucide-react';
import { format, isSameDay } from 'date-fns';
import type { FicheClient } from '../../../lib/clients';
import type { MailItem } from '../../../lib/dashboardApi';
import { categorie, CATEGORIES, cleMail, type Categorie } from '../../../lib/mails';
import MailsPanel, { Lecture } from '../../Gestion/MailsPanel';
import { useTriMails } from '../../../hooks/useTriMails';
import KeyForm from '../../ui/KeyForm';
import { MUTED } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

const NOMS: Record<Categorie, string> = { client: 'Clients', paiement: 'Paiements', facture: 'Factures', marche: "Appels d'offres", autre: 'Autres', pub: 'Infos, pub' };
// Personal choice of this device: which kinds to show, and senders never to show again
const lire = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } }, garder = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const RANG = { client: 0, marche: 1, paiement: 1, facture: 2, autre: 3, pub: 9 } as const;
export default function Courrier({ mails, erreur, cle, onCle, fiches, o }: { mails: MailItem[] | null; erreur: string | null; cle: string; onCle: (k: string) => void; fiches: FicheClient[]; o: Ouverture }) {
  const [lu, setLu] = useState<MailItem | null>(null);
  const adresses = useMemo(() => new Set(fiches.map(f => f.email?.toLowerCase()).filter((x): x is string => !!x)), [fiches]);
  const [choix, setChoix] = useState<Categorie[]>(() => lire('mails_choix', ['client', 'paiement', 'facture'])), [muets, setMuets] = useState<string[]>(() => lire('mails_muets', [])), [regler, setRegler] = useState(false), { tri } = useTriMails();
  const changerChoix = (l: Categorie[]) => { setChoix(l); garder('mails_choix', l); }, changerMuets = (l: string[]) => { setMuets(l); garder('mails_muets', l); };
  // Unread first, customers before invoices
  const { tries, reste, combien } = useMemo(() => { const l = (mails ?? []).filter(m => !muets.includes(cleMail(m))).map(m => ({ m, cat: categorie(m, adresses, tri) })), n: Partial<Record<Categorie, number>> = {}; l.forEach(x => { n[x.cat] = (n[x.cat] ?? 0) + 1; }); const v = l.filter(x => choix.includes(x.cat)); return { tries: v.sort((a, b) => Number(b.m.unseen) - Number(a.m.unseen) || RANG[a.cat] - RANG[b.cat] || b.m.date.localeCompare(a.m.date)), reste: (mails ?? []).length - v.length, combien: n }; }, [mails, adresses, choix, muets, tri]);
  return (
    <>
      <Carte id="mails" title="Mails" icon={Mail} tone="teal" href="#gestion" linkLabel="Plein écran" count={tries.filter(x => x.m.unseen).length} o={o} large detail={<MailsPanel />}>
        {!cle || erreur === 'clé invalide' ? <KeyForm light error={cle ? erreur : null} onSubmit={onCle} /> : erreur && !mails ? <p className="text-[#A80016] text-[13px]">{erreur}</p> : mails === null ? <Vide>Chargement…</Vide> : (
          <>
          <div className="flex items-center gap-1.5 mb-1.5"><p className={`flex-1 min-w-0 truncate text-xs ${MUTED}`}>{choix.length ? choix.map(c => NOMS[c]).join(', ') : 'Rien de choisi'}</p><button type="button" aria-expanded={regler} onClick={() => setRegler(x => !x)} className="inline-flex items-center gap-1 rounded-full bg-black/[0.06] hover:bg-black/[0.1] px-2.5 py-1 text-xs font-semibold"><SlidersHorizontal size={13} />{regler ? 'Terminé' : 'Choisir'}</button></div>
          {regler && <div className="mb-2 rounded-2xl bg-white/60 p-2.5"><div className="flex flex-wrap gap-1.5">{(Object.keys(NOMS) as Categorie[]).map(c => { const on = choix.includes(c); return <button key={c} type="button" aria-pressed={on} onClick={() => changerChoix(on ? choix.filter(x => x !== c) : [...choix, c])} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${on ? 'bg-[#0B5568] text-white' : 'bg-black/[0.06]'}`}>{NOMS[c]} <span className="opacity-70">{combien[c] ?? 0}</span></button>; })}</div>{muets.length > 0 && <button type="button" onClick={() => changerMuets([])} className="mt-2 text-xs font-semibold text-[#0A5BD6]">Réafficher les {muets.length} expéditeur{muets.length > 1 ? 's' : ''} masqué{muets.length > 1 ? 's' : ''}</button>}</div>}
          {!tries.length && <Vide>{reste ? 'Rien dans ces catégories.' : 'Aucun mail'}</Vide>}
          <ul>{tries.map(({ m, cat }, i) => <li key={m.uid ?? i} className="flex items-center"><button type="button" onClick={() => setLu(m)} className="flex-1 min-w-0 text-left flex gap-2 py-1.5 rounded-lg hover:bg-black/[0.04]"><span className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${m.unseen ? 'bg-[#0A6CFF]' : ''}`} /><span className="flex-1 min-w-0"><span className="flex gap-2 text-[13px] items-baseline"><span className={`truncate ${m.unseen ? 'font-semibold' : ''}`}>{m.from}</span>{cat !== 'autre' && <span className={`text-[11px] font-semibold whitespace-nowrap ${cat === 'client' ? 'text-[#14602A]' : cat === 'marche' ? 'text-[#A80016]' : MUTED}`}>{CATEGORIES[cat].label}</span>}<span className={`ml-auto text-xs ${MUTED} tabular-nums`}>{m.date ? format(new Date(m.date), isSameDay(new Date(m.date), new Date()) ? 'HH:mm' : 'dd/MM') : ''}</span></span><span className={`block text-xs ${MUTED} truncate`}>{m.subject}</span></span></button>{regler && <button type="button" onClick={() => changerMuets([...muets, cleMail(m)])} aria-label={`Ne plus montrer ${m.from}`} title="Ne plus montrer cet expéditeur" className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-[#6B7671] hover:bg-black/[0.07]"><EyeOff size={15} /></button>}</li>)}{reste > 0 && <li className={`text-xs ${MUTED} pt-1 pl-4`}>{reste} autre{reste > 1 ? 's' : ''} mis de côté</li>}</ul></>)}
      </Carte>
      {lu && <Lecture m={lu} connu={adresses.has((lu.address ?? '').toLowerCase())} cat={categorie(lu, adresses, tri)} onClose={() => setLu(null)} />}
    </>
  );
}
