import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, HardHat, LockKeyhole, Mail, Navigation, Phone, Play, Radio, SquareCheckBig, TriangleAlert } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { deleteField, doc, setDoc } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import type { Chantier } from '../../../types';
import type { Materiel } from '../../../types/materiel';
import type { FicheClient } from '../../../lib/clients';
import type { EndEstimate } from '../../../lib/estimateEnd';
import { cleClient, nomClient } from '../../../lib/clients';
import { ecartJours } from '../../../lib/factures';
import { getEffectiveEtat } from '../../../lib/etat';
import { controles, kmDepot, pret } from '../../../lib/preparation';
import { useCollection } from '../../../hooks/useCollection';
import { clientsAPrevenir, textePlanning, type ClientPlanning } from '../../../lib/planningClient';
import { mailto } from '../../../lib/print';
import Segmented from '../../ui/Segmented';
import { attempt, Button, ConfirmButton, eur, MUTED, Pill, toast, toastError } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

export interface LigneChantier { c: Chantier; heures: number; aFacturer: number; fin: EndEstimate | null; pct: number | null }
interface Prepa { id: string; coches?: Record<string, string> }

function Anneau({ pct, tone = '#34C759', taille = 40 }: { pct: number; tone?: string; taille?: number }) {
  const r = 16, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return <svg width={taille} height={taille} viewBox="0 0 44 44" className="flex-shrink-0 -rotate-90" role="img" aria-label={`${Math.round(v)} %`}><circle cx="22" cy="22" r={r} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth="5" /><circle cx="22" cy="22" r={r} fill="none" stroke={tone} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className="transition-[stroke-dashoffset] duration-700" /><text x="22" y="22" dominantBaseline="central" textAnchor="middle" fill="#1C1C1E" fontSize="11" fontWeight="600" transform="rotate(90 22 22)">{Math.round(v)}</text></svg>;
}
const quand = (n: number) => (n < 0 ? `prévu depuis ${-n} j` : n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : `dans ${n} jours`);

// The message a client expects: its dates, with a fallback for each
function PlanningClient({ clients, fiches, today, onMaj }: { clients: ClientPlanning[]; fiches: FicheClient[]; today: string; onMaj: (id: string, p: Partial<Chantier>) => Promise<void> }) {
  const [nom, setNom] = useState<string | null>(null), [delai, setDelai] = useState(7), [texte, setTexte] = useState('');
  const p = clients.find(c => c.nom === nom), choisir = (c: ClientPlanning, d = delai) => { setNom(c.nom); setDelai(d); setTexte(textePlanning(c, d, today)); };
  const libres = p?.chantiers.filter(c => !c.datesVerrouillees) ?? [];
  const mail = p && fiches.find(f => cleClient(f.nom) === cleClient(p.nom))?.email;
  return (
    <div className="mt-6"><h3 className="font-bold text-[15px]">Envoyer son planning à un client</h3><p className={`text-[13px] ${MUTED} mb-2`}>Le message est écrit pour toi, avec une date de repli par chantier.</p>
      <div className="flex flex-wrap gap-2">{clients.slice(0, 8).map(c => <Button key={c.nom} className={c.nom === nom ? '!bg-[#2B6B4E] !text-white' : ''} onClick={() => (c.nom === nom ? setNom(null) : choisir(c))}>{c.nom} ({c.chantiers.length})</Button>)}</div>
      {p && <div className="mt-3 rounded-2xl bg-black/[0.04] p-3.5">
        <div className="flex flex-wrap items-center gap-2 mb-2.5 text-[13px]">Repli après la fin prévue :<Segmented light value={String(delai)} onChange={v => choisir(p, Number(v))} options={[{ value: '7', label: '1 semaine' }, { value: '14', label: '2 semaines' }, { value: '21', label: '3 semaines' }]} /></div>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={12} aria-label="Message au client" className="w-full rounded-xl bg-white/90 p-3 text-base sm:text-sm leading-relaxed outline-none focus:ring-2 focus:ring-[#0A6CFF]/40" />
        <div className="flex flex-wrap gap-2 mt-2.5"><a href={mailto(mail, 'Planning de vos chantiers', texte)} className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6CFF] text-white px-4 py-2 text-sm font-semibold"><Mail size={15} />Ouvrir le mail</a><Button icon={Copy} onClick={() => navigator.clipboard.writeText(texte).then(() => toast('Message copié'), () => toastError('Copie refusée par le navigateur'))}>Copier</Button></div>
        {libres.length > 0 ? <div className="mt-3 rounded-xl bg-[#FF9500]/[0.12] p-3 text-[13px]"><p><b>Une fois le message envoyé, verrouille ces dates.</b> Sinon le planning peut les décaler tout seul quand tu l'ouvres.</p><Button icon={LockKeyhole} className="mt-2" onClick={() => attempt(() => Promise.all(libres.map(c => onMaj(c.id, { datesVerrouillees: true }))), 'Dates verrouillées')}>Verrouiller {libres.length > 1 ? `ces ${libres.length} dates` : 'cette date'}</Button></div> : <p className="mt-3 text-[13px] font-semibold text-[#14602A]">Ces dates sont verrouillées dans le planning.</p>}
        {!mail && <p className={`text-xs ${MUTED} mt-2`}>Ajoute son adresse dans Clients pour qu'elle se remplisse toute seule.</p>}
      </div>}
    </div>
  );
}

export default function ChantiersPrets({ enCours, chantiers, materiel, fiches, today, onMaj, o }: { enCours: LigneChantier[]; chantiers: Chantier[]; materiel: Materiel[]; fiches: FicheClient[]; today: string; onMaj: (id: string, p: Partial<Chantier>) => Promise<void>; o: Ouverture }) {
  const { items: prepas } = useCollection<Prepa>('preparations'), [deplie, setDeplie] = useState<string | null>(null);
  const venir = useMemo(() => chantiers.filter(c => c.status === 'confirme' && getEffectiveEtat(c) === 'a_venir').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)).slice(0, 6).map(c => { const cs = controles(c, materiel, fiches, prepas.find(p => p.id === c.id)?.coches); return { c, cs, pct: pret(cs), dans: ecartJours(today, c.dateDebut) }; }), [chantiers, materiel, fiches, prepas, today]);
  const cocher = (c: Chantier, id: string, fait: boolean) => attempt(() => setDoc(doc(db, 'preparations', c.id), { coches: { [id]: fait ? today : deleteField() } }, { merge: true }));
  const teinte = (pct: number, dans: number) => (pct >= 85 ? '#34C759' : dans <= 7 ? '#E0231C' : '#FF9500');
  const outils = (c: Chantier) => { const f = fiches.find(x => cleClient(x.nom) === cleClient(nomClient(c) ?? '\u0000')); return <>
    {c.latitude != null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Navigation size={15} />Y aller</a>}
    {f?.tel && <a href={`tel:${f.tel.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Phone size={15} />Appeler</a>}</>; };
  return (
    <Carte id="chantiers" title={enCours.length ? 'Chantiers en cours' : 'Prochains chantiers'} icon={HardHat} tone="green" href="#planning" linkLabel="Planning" o={o} large detail={<>
      {enCours.length > 0 && <><h3 className="font-bold text-[15px] mb-1">En cours</h3><ul className="divide-y divide-black/[0.07] mb-6">{enCours.map(l => <li key={l.c.id} className="py-3">
        <div className="flex items-center gap-3">{l.pct != null && <Anneau pct={l.pct} taille={48} />}<div className="flex-1 min-w-0"><p className="text-[15px] font-semibold">{l.c.nom}</p><p className={`text-[13px] ${MUTED} tabular-nums`}>{Math.round(l.heures)} h faites{l.c.dureeEstimeeH ? ` sur ${l.c.dureeEstimeeH}` : ''}{l.fin ? `, fin vers le ${format(l.fin.date, 'd MMMM', { locale: fr })}` : `, fin prévue le ${format(new Date(`${l.c.dateFin}T12:00`), 'd MMMM', { locale: fr })}`}{l.aFacturer > 1 ? `, ${eur(Math.round(l.aFacturer))} à facturer` : ''}</p></div></div>
        <div className="flex flex-wrap gap-2 mt-2.5"><a href="#suivi" className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6CFF] text-white px-4 py-2 text-sm font-semibold"><Radio size={15} />Suivre</a>{outils(l.c)}<ConfirmButton className="!bg-black/[0.06] !text-[#1C1C1E]" confirm="Confirmer la fin" onConfirm={() => attempt(() => onMaj(l.c.id, { etat: 'termine' }), 'Chantier terminé. Il est prêt à facturer')}>Terminé</ConfirmButton></div>
      </li>)}</ul></>}
      <h3 className="font-bold text-[15px] mb-1">Prêts à partir ?</h3>
      {!venir.length ? <Vide>Aucun chantier confirmé à venir.</Vide> : <ul className="divide-y divide-black/[0.07]">{venir.map(({ c, cs, pct, dans }) => { const vu = deplie === c.id, km = kmDepot(c); return (
        <li key={c.id} className="py-1.5">
          <button type="button" aria-expanded={vu} onClick={() => setDeplie(vu ? null : c.id)} className="w-full flex items-center gap-3 py-2 text-left"><Anneau pct={pct} tone={teinte(pct, dans)} taille={46} /><span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold truncate">{c.nom}</span><span className={`block text-[13px] ${MUTED}`}>{format(new Date(`${c.dateDebut}T12:00`), 'EEEE d MMMM', { locale: fr })}, {quand(dans)}{km != null ? `, ${km} km` : ''}</span></span><ChevronDown size={17} className={`text-[#7B8580] transition-transform ${vu ? 'rotate-180' : ''}`} /></button>
          {vu && <div className="ml-1 sm:ml-[58px] mb-3">
            <ul className="grid sm:grid-cols-2 gap-x-6">{cs.map(x => <li key={x.id}>{x.manuel ? <button type="button" role="checkbox" aria-checked={x.ok} onClick={() => cocher(c, x.id, !x.ok)} className="w-full flex items-center gap-2.5 py-2 text-sm text-left"><span className={`w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center ${x.ok ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0]'}`}>{x.ok && <Check size={12} strokeWidth={3.5} />}</span>{x.label}</button>
              : <a href={x.href} className="flex items-start gap-2.5 py-2 text-sm"><span className={`w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center ${x.ok ? 'bg-[#34C759]/20 text-[#14602A]' : 'bg-[#E0231C]/[0.12] text-[#A80016]'}`}>{x.ok ? <Check size={12} strokeWidth={3} /> : <TriangleAlert size={12} />}</span><span><span className={x.ok ? '' : 'font-semibold'}>{x.label}</span>{x.detail && <span className={`block text-xs ${MUTED}`}>{x.detail}</span>}</span></a>}</li>)}</ul>
            <div className="flex flex-wrap gap-2 mt-2">{outils(c)}<a href={`#planning/${c.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><SquareCheckBig size={15} />Fiche</a>{dans <= 1 && <Button icon={Play} onClick={() => attempt(() => onMaj(c.id, { etat: 'en_cours' }), 'Chantier démarré')}>Démarrer</Button>}</div>
          </div>}
        </li>); })}</ul>}
      <PlanningClient clients={clientsAPrevenir(chantiers)} fiches={fiches} today={today} onMaj={onMaj} />
    </>}>
      {enCours.length > 0 && <ul className="mb-1">{enCours.map(l => <li key={l.c.id} className="flex items-center gap-3 py-1.5"><Anneau pct={l.pct ?? 0} /><div className="flex-1 min-w-0"><p className="text-[15px] font-semibold tracking-tight truncate">{l.c.nom}</p><p className={`text-xs ${MUTED} tabular-nums truncate`}>{Math.round(l.heures)} h{l.c.dureeEstimeeH ? ` sur ${l.c.dureeEstimeeH}` : ''}{l.fin ? `, fin vers le ${format(l.fin.date, 'd MMM', { locale: fr })}` : ''}</p></div></li>)}</ul>}
      {venir.length === 0 && !enCours.length && <Vide>Aucun chantier prévu</Vide>}
      <ul>{venir.map(({ c, cs, pct, dans }) => { const manque = cs.find(x => !x.ok && !x.manuel) ?? cs.find(x => !x.ok); return (
        <li key={c.id}><button type="button" onClick={() => { setDeplie(c.id); o.ouvrir('chantiers'); }} className="w-full flex items-center gap-3 py-1 text-left"><Anneau pct={pct} tone={teinte(pct, dans)} taille={36} /><span className="flex-1 min-w-0"><span className="flex items-center gap-2"><span className="text-[13px] font-semibold truncate">{c.nom}</span>{dans <= 7 && <Pill tone={dans < 0 ? 'red' : pct >= 85 ? 'green' : 'orange'}>{quand(dans)}</Pill>}</span><span className={`block text-xs ${MUTED} truncate`}>{dans > 7 ? `${format(new Date(`${c.dateDebut}T12:00`), 'd MMMM', { locale: fr })}, ` : ''}{dans < 0 ? 'Démarré ou reporté ?' : manque ? `manque : ${manque.label.toLowerCase()}` : 'tout est prêt'}</span></span></button></li>); })}</ul>
    </Carte>
  );
}
