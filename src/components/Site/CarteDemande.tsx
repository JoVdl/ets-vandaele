import { useState } from 'react';
import { Archive, ArrowRight, Calculator, ChevronDown, MapPin, Megaphone, MessagesSquare, Phone, User } from 'lucide-react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { CreerDevis } from '../../hooks/useCreerDevis';
import type { SiteSuivi } from '../../hooks/useSite';
import { DELAIS, archivee, distanceKm, lireDemande, STATUTS, statutDe, type Statut } from '../../lib/demandesSite';
import { versVisite } from '../../lib/devisAuto';
import { ETAPES, type Etat } from '../../lib/filClient';
import { estimationClient, partsDuPrix } from '../../lib/estimationDevis';
import type { Demande } from '../../lib/siteVitrine';
import { attempt, Button, eur, MUTED, num, Pill } from '../ui/kit';
import Apercu from './Apercu';
import Compte48 from './Compte48';
import Recontact from './Recontact';

const TON: Record<Statut, string> = { nouveau: 'bg-[#0A4FC0] text-white', a_traiter: 'bg-[#FFE3B8] text-[#7A4000]', contacte: 'bg-[#D3E4FF] text-[#0A4FC0]', devis_envoye: 'bg-[#E4DBFF] text-[#4B2FA8]', chantier_gagne: 'bg-[#CDF2D3] text-[#14602A]', sans_suite: 'bg-black/[0.07] text-[#3B4943]' };
const ROND = 'w-10 h-10 flex-shrink-0 rounded-full bg-black/[0.06] hover:bg-black/[0.11] flex items-center justify-center transition', e0 = (n: number) => eur(Math.round(n));
const changer = (id: string, x: { statut?: Statut; archived?: boolean }) => import('../../lib/siteVitrine').then(m => m.changerDemande(id, x));

export default function CarteDemande({ d, autres, site, devis, ouverte, fiche, pub = false, etat, onSuivi, onOuvrir, onMienne }: { d: Demande; autres: Demande[]; site: SiteSuivi; devis: CreerDevis; ouverte: boolean; fiche: boolean; pub?: boolean; etat?: Etat; onSuivi: () => void; onOuvrir: (d: Demande) => void; onMienne: () => void }) {
  const [suite, setSuite] = useState(false), l = lireDemande(d), s = statutDe(d), e = estimationClient(d), fait = devis.items.find(x => x.demandeId === d.id), carte = l.lat != null && l.lng != null, mesures = [l.surface, l.vase && `${num(l.vase)} cm de vase`, l.berge && `${num(l.berge)} m de berge`].filter(Boolean);
  const faire = () => (l.chiffrable ? devis.depuisDemande(d) : versVisite([`Client : ${l.nom}`, l.tel, l.mail, ...l.faits.map(([k, v]) => `${k} : ${v}`), l.message].filter(Boolean).join('\n')));
  return (
    <li className="ui-card rounded-[22px] overflow-hidden">
      <div className="sm:flex">
        {carte && <button type="button" onClick={() => onOuvrir(d)} aria-label={`Ouvrir la demande de ${l.nom}`} className="relative block w-full h-32 sm:w-52 sm:h-auto sm:min-h-[168px] flex-shrink-0 overflow-hidden bg-[#DDE9E4]">
          <Apercu d={d} lat={l.lat!} lng={l.lng!} /><span className="absolute left-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 text-white text-[11px] font-semibold px-2.5 py-1"><MapPin size={11} />{distanceKm(l.lat!, l.lng!)} km à vol d'oiseau</span>
        </button>}
        <div className="flex-1 min-w-0 p-4">
          <div className="flex items-start gap-3">
            {!carte && <span aria-hidden className="w-10 h-10 flex-shrink-0 rounded-full bg-[#D5ECEA] text-[#0B5A68] font-bold text-sm flex items-center justify-center">{pub ? <Megaphone size={17} /> : l.nom.split(/\s+/).slice(0, 2).map(m => m[0]?.toUpperCase()).join('')}</span>}
            <button type="button" onClick={() => onOuvrir(d)} aria-expanded={fiche ? undefined : ouverte} className="flex-1 min-w-0 text-left"><b className="block text-[17px] leading-snug font-bold tracking-tight break-words">{l.nom}</b><span className={`block text-xs mt-0.5 ${MUTED}`} title={d.date && format(d.date, 'd MMMM yyyy à HH:mm', { locale: fr })}>{[d.date && `Il y a ${formatDistanceToNowStrict(d.date, { locale: fr })}`, l.profil || l.origine].filter(Boolean).join(' · ')}</span></button>
            {!pub && <span className={`relative inline-flex items-center gap-1 rounded-full pl-3 pr-2 py-1 text-xs font-semibold whitespace-nowrap focus-within:ring-2 ring-[#0A6CFF] ${TON[s]}`}>{STATUTS[s]}<ChevronDown size={13} /><select aria-label={`Où en est la demande de ${l.nom}`} value={s} onChange={x => attempt(() => changer(d.id, { statut: x.target.value as Statut }), 'Enregistré, aussi sur le site')} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">{(Object.keys(STATUTS) as Statut[]).map(k => <option key={k} value={k}>{STATUTS[k]}</option>)}</select></span>}
          </div>
          {l.travaux.length > 0 && <p className="font-semibold text-sm mt-3">{l.travaux.join(', ')}</p>}
          {(mesures.length > 0 || l.lieu) && <p className={`text-[13px] mt-0.5 ${MUTED}`}>{[...mesures, l.lieu].filter(Boolean).join(' · ')}</p>}
          {l.message && <p className={`text-sm leading-relaxed mt-2.5 whitespace-pre-wrap break-words ${ouverte ? '' : 'line-clamp-2'}`}>{l.message}</p>}
          {(l.delai || l.recontact || fait || site.mienne(d)) && <div className="flex flex-wrap gap-1.5 mt-2.5">{!pub && <Recontact d={d} demander />}{l.delai && <Pill>{DELAIS[l.delai] ?? l.delai}</Pill>}{fait && <Pill tone="green">Devis fait</Pill>}{site.mienne(d) && <Pill>De moi</Pill>}</div>}
          {!pub && etat?.delai && <div className="mt-2.5"><Compte48 recue={etat.delai} /></div>}
          {!pub && etat && !etat.delai && <p className="text-[13px] mt-2.5 flex flex-wrap items-center gap-2"><Pill tone={ETAPES[etat.etape].ton}>{ETAPES[etat.etape].nom}</Pill>{etat.phrase}</p>}
          {ouverte && !fiche && l.faits.length > 0 && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm mt-3">{l.faits.map(([k, v]) => <div key={k} className="contents"><dt className={MUTED}>{k}</dt><dd className="font-medium break-words min-w-0">{v}</dd></div>)}</dl>}
          {e && !pub && partsDuPrix(d, e).length > 1 && <details className="mt-2.5 group"><summary className="inline-flex items-center gap-1 cursor-pointer list-none text-[13px] font-semibold text-[#0A5BD6] py-1">Ce qui fait ce prix<ChevronDown size={14} className="transition-transform group-open:rotate-180" /></summary>
            <ul className="mt-1.5 rounded-2xl bg-black/[0.035] px-3 py-1 divide-y divide-black/[0.07]">{partsDuPrix(d, e).map(p => <li key={p.nom} className="py-2 text-[13px]"><div className="flex items-baseline justify-between gap-3"><span className="font-medium">{p.nom}</span><b className="tabular-nums whitespace-nowrap">{p.max > 0 ? `${e0(p.min)} à ${e0(p.max)}` : p.note ? 'Sur devis' : 'Inclus'}</b></div>{p.note && <p className={`text-xs mt-0.5 ${MUTED}`}>{p.note}</p>}</li>)}</ul></details>}
          <div className="flex flex-wrap items-center gap-2 mt-3.5">
            {e && <p className="mr-auto pr-2"><span className={`block text-[11px] ${MUTED}`}>Prix vu par le client</span><b className="text-[17px] tabular-nums tracking-tight">{e0(e.min)} à {e0(e.max)}</b> <span className={`text-xs ${MUTED}`}>{e.ttc ? 'TTC' : 'HT'}</span></p>}
            {l.tel && !pub && <a className={ROND} href={`tel:${l.tel.replace(/[^\d+]/g, '')}`} aria-label={`Appeler ${l.nom}`} title={l.tel}><Phone size={17} /></a>}
            {pub ? <><Button icon={Archive} onClick={() => attempt(() => changer(d.id, { archived: true }), 'Archivée')}>Archiver</Button><Button onClick={() => attempt(() => site.marquerPub(d, false), 'Remise avec les demandes')}>Pas une publicité</Button></>
              : fait ? <Button icon={Calculator} onClick={() => { location.hash = `devis/${fait.id}`; }}>Ouvrir le devis</Button> : <Button icon={Calculator} disabled={devis.busy} onClick={faire}>{devis.busy ? 'Calcul…' : 'Faire le devis'}</Button>}
            {!pub && <Button kind="primary" icon={MessagesSquare} onClick={onSuivi}>{etat?.etape === 'repondre' ? 'Répondre' : etat?.etape === 'relancer' ? 'Relancer' : 'Suivi'}</Button>}
            {fiche && <Button icon={ArrowRight} onClick={() => onOuvrir(d)}>Détail</Button>}
          </div>
          {ouverte && !fiche && !pub && <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-black/[0.07]">{!carte && l.carte && <a href={l.carte} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/[0.06] text-sm font-semibold"><MapPin size={15} />Carte</a>}<Button icon={User} onClick={onMienne}>{site.mienne(d) ? 'Pas de moi' : 'Vient de moi'}</Button><Button icon={Megaphone} onClick={() => attempt(() => site.marquerPub(d, true), 'Rangée avec les publicités')}>Publicité</Button><Button icon={Archive} onClick={() => attempt(() => changer(d.id, { archived: !archivee(d) }), archivee(d) ? 'Remise dans la liste' : 'Archivée')}>{archivee(d) ? 'Désarchiver' : 'Archiver'}</Button></div>}
        </div>
      </div>
      {autres.length > 0 && <div className="border-t border-black/[0.07]"><button type="button" aria-expanded={suite} onClick={() => setSuite(x => !x)} className="w-full flex items-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-[#0A5BD6]">{autres.length} autre{autres.length > 1 ? 's' : ''} demande{autres.length > 1 ? 's' : ''} de ce client<ChevronDown size={15} className={`transition-transform ${suite ? 'rotate-180' : ''}`} /></button>
        {suite && <ul className="px-4 pb-3 space-y-1">{autres.map(x => { const y = lireDemande(x), q = estimationClient(x); return <li key={x.id}><button type="button" onClick={() => onOuvrir(x)} className="w-full text-left rounded-xl px-3 py-2 bg-black/[0.035] hover:bg-black/[0.06] text-[13px] flex items-center gap-3"><span className="flex-1 min-w-0"><span className="block truncate font-medium">{y.resume || y.origine}</span><span className={`block text-xs ${MUTED}`}>{[x.date && format(x.date, 'd MMMM à HH:mm', { locale: fr }), STATUTS[statutDe(x)]].filter(Boolean).join(' · ')}</span></span>{q && <span className="tabular-nums text-right text-xs font-semibold">{e0(q.min)} à {e0(q.max)}</span>}</button></li>; })}</ul>}</div>}
    </li>
  );
}
