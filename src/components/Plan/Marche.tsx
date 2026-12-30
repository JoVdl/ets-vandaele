import { useState } from 'react';
import { Copy, Search } from 'lucide-react';
import type { OutilsPlan } from '../../hooks/usePlan';
import type { Contact, Plan } from '../../lib/plan';
import Segmented from '../ui/Segmented';
import { Button, eur, FIELD, MUTED, num, Pill, Section, toast, toastError } from '../ui/kit';

const ETATS = { contacte: { t: 'Contacté', tone: 'blue' }, interesse: { t: 'Intéressé', tone: 'green' }, non: { t: 'Pas intéressé', tone: 'gray' } } as const;

function Ligne({ c, o }: { c: Contact; o: OutilsPlan }) {
  const s = o.suivi.contacts[c.id], [note, setNote] = useState(s?.note ?? '');
  const poser = (etat: keyof typeof ETATS | null) => o.changer(x => { const contacts = { ...x.contacts }; if (etat) contacts[c.id] = { ...contacts[c.id], etat, le: o.today }; else delete contacts[c.id]; return { ...x, contacts }; });
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1"><div className="flex-1 min-w-[180px]"><p className="text-[15px] font-semibold">{c.nom} <span className={`font-normal text-sm ${MUTED}`}>{c.ville}</span></p><p className={`text-sm ${MUTED}`}>{c.quoi}. {c.pourquoi}.</p></div>
        {s && <Pill tone={ETATS[s.etat].tone}>{ETATS[s.etat].t} le {s.le.slice(8)}/{s.le.slice(5, 7)}</Pill>}</div>
      <div className="flex flex-wrap gap-2 mt-2">
        <a href={`https://www.google.com/search?q=${encodeURIComponent(`${c.nom} ${c.ville} téléphone`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-black/[0.06]"><Search size={14} />Trouver le numéro</a>
        {(Object.keys(ETATS) as (keyof typeof ETATS)[]).map(e => <Button key={e} aria-pressed={s?.etat === e} className={s?.etat === e ? '!bg-[#2B6B4E] !text-white' : ''} onClick={() => poser(s?.etat === e ? null : e)}>{ETATS[e].t}</Button>)}
      </div>
      {s && <input value={note} onChange={e => setNote(e.target.value)} onBlur={() => note.trim() !== (s.note ?? '') && o.changer(x => ({ ...x, contacts: { ...x.contacts, [c.id]: { ...x.contacts[c.id], note: note.trim() } } }))} placeholder="Qui, téléphone, ce qu'il a dit" aria-label={`Note sur ${c.nom}`} className={`${FIELD} mt-2`} />}
    </li>
  );
}

export default function Marche({ plan, o }: { plan: Plan; o: OutilsPlan }) {
  const M = plan.marche, [voir, setVoir] = useState<'tous' | 'a_appeler' | 'suivis'>('a_appeler');
  const max = Math.max(...M.plansEau.map(z => z.petits)), faits = M.contacts.filter(c => o.suivi.contacts[c.id]).length;
  const visibles = M.contacts.filter(c => voir === 'tous' || (voir === 'suivis') === !!o.suivi.contacts[c.id]);
  const presentation = `Bonjour,\n\nNous sommes une entreprise de curage basée à Tortefontaine (62). Nous louons avec chauffeur une drague aspiratrice et une pelle marais, à la journée, pour vos chantiers en étang, canal, lagune ou zone humide.\n\nPrix de base : ${eur(plan.base.prixJour)} HT la journée, transport en plus selon la distance.\n\nAvez-vous des travaux prévus où nous pourrions vous aider ?\n\nCordialement,\nETS Vandaele Marcel et Fils\nwww.curagevandaele.fr`;
  return (
    <>
      <Section><p className="text-lg font-semibold tracking-tight leading-snug max-w-3xl">{M.resume}</p></Section>
      <Section title={`Entreprises à appeler : ${faits} sur ${M.contacts.length}`} action={<Button kind="soft" icon={Copy} onClick={() => navigator.clipboard.writeText(presentation).then(() => toast('Présentation copiée'), () => toastError('Copie refusée'))}>Message type</Button>}>
        <Segmented light value={voir} onChange={setVoir} options={[{ value: 'a_appeler', label: `À appeler (${M.contacts.length - faits})` }, { value: 'suivis', label: `Suivies (${faits})` }, { value: 'tous', label: 'Toutes' }]} />
        <ul className="divide-y divide-black/[0.07] mt-2">{visibles.map(c => <Ligne key={c.id} c={c} o={o} />)}</ul>
        {!visibles.length && <p className={`text-sm ${MUTED} py-4`}>{voir === 'suivis' ? 'Aucune entreprise contactée pour l\'instant.' : 'Toutes ont été contactées.'}</p>}
      </Section>
      <div className="grid lg:grid-cols-2 gap-4 items-start">{M.blocs.map(b => <Section key={b.titre} title={b.titre}><ul className="space-y-2.5 text-[15px] leading-relaxed">{b.points.map(x => <li key={x} className="flex gap-2.5"><span className="w-1.5 h-1.5 rounded-full bg-[#2B6B4E] mt-[9px] flex-shrink-0" />{x}</li>)}</ul></Section>)}
        <Section title="Plans d'eau de 1 000 m² et plus"><ul className="space-y-2.5">{M.plansEau.map(z => <li key={z.zone} className="text-[13px]"><span className="flex justify-between mb-1"><span>{z.zone}</span><span className="tabular-nums"><b>{num(z.petits)}</b> <span className={MUTED}>dont {num(z.grands)} de plus d'un hectare</span></span></span><span className="block h-2 rounded-full bg-black/[0.06]"><span className="block h-full rounded-full bg-[#3F8A67]" style={{ width: `${(z.petits / max) * 100}%` }} /></span></li>)}</ul></Section>
        <Section title="Aides"><ul className="divide-y divide-black/[0.07] -my-2">{M.aides.map(a => <li key={a.nom} className="py-2.5"><p className="text-[15px] font-semibold">{a.nom}</p><p className="text-sm">{a.quoi}</p><p className={`text-sm ${MUTED}`}>{a.faire}</p></li>)}</ul></Section>
      </div>
      <Section title="Sources"><ul className={`text-[13px] ${MUTED} space-y-1`}>{M.sources.map(x => <li key={x}>{x}</li>)}</ul></Section>
    </>
  );
}
