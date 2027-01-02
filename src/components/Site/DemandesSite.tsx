import { useState } from 'react';
import { Archive, Calculator, ChevronDown, Globe, Mail, MapPin, Phone, User, X } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useCreerDevis } from '../../hooks/useCreerDevis';
import type { SiteSuivi } from '../../hooks/useSite';
import { aFaire, archivee, lireDemande, normaliser, STATUTS, statutDe, type Statut } from '../../lib/demandesSite';
import type { Demande } from '../../lib/siteVitrine';
import { attempt, Button, Empty, FIELD, MUTED, Pill, Section, toastError } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { versVisite } from '../../lib/devisAuto';
import FicheSite from './FicheSite';

const TON: Record<Statut, 'blue' | 'orange' | 'gray' | 'green'> = { nouveau: 'blue', a_traiter: 'orange', contacte: 'gray', devis_envoye: 'gray', chantier_gagne: 'green', sans_suite: 'gray' };
type Filtre = 'faire' | 'toutes' | 'archives';
const LIEN = 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/[0.06] hover:bg-black/[0.1] text-sm font-semibold';
const changer = (id: string, x: { statut?: Statut; archived?: boolean }) => import('../../lib/siteVitrine').then(m => m.changerDemande(id, x));

export default function DemandesSite({ site, depart }: { site: SiteSuivi; depart?: string }) {
  const { demandes, err } = site, [adresses, setAdresses] = useState(false), [ajout, setAjout] = useState('');
  const [filtre, setFiltre] = useState<Filtre>(() => (!demandes || demandes.some(aFaire) ? 'faire' : 'toutes')), [ouverte, setOuverte] = useState<string | null>(depart ?? null), [nb, setNb] = useState(20), devis = useCreerDevis(), [illisible, setIllisible] = useState(false);
  if (err) return <Section><p role="alert" className="text-sm text-[#A80016]">{err}</p></Section>;
  if (!demandes) return <Section><p className={`text-sm ${MUTED}`}>Chargement…</p></Section>;
  // An estimation opens as on the site; if the site does not answer, the short version below is used
  const surSite = (d: Demande) => !illisible && d.donnees.type === 'estimation', fiche = demandes.find(d => d.id === ouverte && surSite(d));
  // The one being read stays on screen when its status changes
  const liste = demandes.filter(d => d.id === ouverte || (filtre === 'archives' ? archivee(d) : filtre === 'faire' ? aFaire(d) : !archivee(d)));
  const marquer = async (d: Demande) => { const oui = !site.mienne(d); if (await attempt(() => site.marquer(d, oui), oui ? 'Notée comme venant de toi, avec les autres du même mail ou téléphone' : 'Remise avec les demandes de clients') && oui && site.masquer) setOuverte(null); };
  const ajouter = async (e: React.FormEvent) => { e.preventDefault(); if (!normaliser(ajout)) { toastError('Il faut un mail ou un numéro de téléphone complet.'); return; } if (await attempt(() => site.changerMoi([...site.moi, ajout]))) setAjout(''); };
  // Reading a new request marks it as seen, as the administration of the site does
  const ouvrir = (d: Demande) => { if (ouverte === d.id) { setOuverte(null); return; } setOuverte(d.id); if (statutDe(d) === 'nouveau') changer(d.id, { statut: 'a_traiter' }).catch(() => undefined); };
  return (
    <div className="space-y-4">
      {fiche && <FicheSite key={fiche.id} d={statutDe(fiche) === 'nouveau' ? { ...fiche, donnees: { ...fiche.donnees, statut: 'a_traiter' } } : fiche} devis={devis} mienne={site.mienne(fiche)} onMienne={() => marquer(fiche)} onClose={() => setOuverte(null)} onIllisible={() => setIllisible(true)} />}
      <Segmented<Filtre> light value={filtre} onChange={f => { setFiltre(f); setOuverte(null); }} options={[{ value: 'faire', label: `À traiter (${demandes.filter(aFaire).length})` }, { value: 'toutes', label: 'Toutes' }, { value: 'archives', label: 'Archivées' }]} />
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><label className="inline-flex items-center gap-2.5 font-medium py-1 cursor-pointer"><input type="checkbox" checked={site.masquer} onChange={e => attempt(() => site.regler(e.target.checked))} className="w-5 h-5 accent-[#0B7285]" />Masquer les miennes{site.miennes ? ` (${site.miennes})` : ''}</label><button type="button" aria-expanded={adresses} onClick={() => setAdresses(a => !a)} className="font-semibold text-[#0A5BD6] py-1">Mes mails et téléphones</button></div>
        {adresses && <Section><p className={`text-sm ${MUTED}`}>Une demande envoyée avec un de ces mails ou téléphones est considérée comme la tienne.</p>
          <ul className="flex flex-wrap gap-2 my-3">{site.moi.map(m => <li key={m} className="inline-flex items-center gap-1 rounded-full bg-black/[0.06] pl-3.5 pr-1 py-1 text-sm max-w-full"><span className="truncate">{m.startsWith('id:') ? 'Une demande sans coordonnées' : m.includes('@') ? m : `0${m}`}</span><button type="button" aria-label={`Retirer ${m}`} onClick={() => attempt(() => site.changerMoi(site.moi.filter(x => x !== m)))} className="w-8 h-8 flex-shrink-0 rounded-full hover:bg-black/[0.08] flex items-center justify-center"><X size={15} /></button></li>)}</ul>
          <form onSubmit={ajouter} className="flex gap-2 max-w-md"><input value={ajout} onChange={e => setAjout(e.target.value)} aria-label="Mail ou téléphone à ajouter" placeholder="Mail ou téléphone" className={FIELD} /><Button type="submit" disabled={!ajout.trim()}>Ajouter</Button></form></Section>}
      </div>
      <Section flush>{!liste.length ? <Empty icon={Globe} title={filtre === 'faire' ? 'Rien à traiter' : 'Aucune demande'} /> : <ul className="divide-y divide-black/[0.07]">{liste.slice(0, nb).map(d => {
        const l = lireDemande(d), s = statutDe(d), vu = ouverte === d.id && !surSite(d), fait = devis.items.find(x => x.demandeId === d.id); return (
          <li key={d.id}>
            <button type="button" aria-expanded={surSite(d) ? undefined : vu} onClick={() => ouvrir(d)} className="w-full text-left flex items-start gap-3 px-4 py-3">
              <span className="flex-1 min-w-0"><span className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="font-semibold text-[15px]">{l.nom}</b><Pill tone={TON[s]}>{STATUTS[s]}</Pill>{site.mienne(d) && <Pill>De moi</Pill>}{fait && <Pill tone="green">Devis fait</Pill>}</span>
                <span className={`block text-xs mt-0.5 ${MUTED}`}>{l.origine}{d.date && `, ${format(d.date, 'd MMMM à HH:mm', { locale: fr })}`}</span>{!vu && l.resume && <span className="block text-[13px] mt-1 line-clamp-2">{l.resume}</span>}</span>
              <ChevronDown size={18} className={`mt-1 flex-shrink-0 transition-transform ${surSite(d) ? '-rotate-90' : vu ? 'rotate-180' : ''} ${MUTED}`} />
            </button>
            {vu && <div className="px-4 pb-4 space-y-3.5">
              {l.message && <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words rounded-2xl bg-black/[0.04] p-3.5">{l.message}</p>}
              {l.faits.length > 0 && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">{l.faits.map(([k, v]) => <div key={k} className="contents"><dt className={MUTED}>{k}</dt><dd className="font-medium break-words min-w-0">{v}</dd></div>)}</dl>}
              <div className="flex flex-wrap gap-2">
                {l.tel && <a className={LIEN} href={`tel:${l.tel.replace(/[^\d+]/g, '')}`}><Phone size={15} />{l.tel}</a>}{l.mail && <a className={`${LIEN} max-w-full`} href={`mailto:${l.mail}`}><Mail size={15} className="flex-shrink-0" /><span className="truncate">{l.mail}</span></a>}{l.carte && <a className={LIEN} href={l.carte} target="_blank" rel="noreferrer"><MapPin size={15} />Carte</a>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Où en est cette demande" value={s} onChange={e => attempt(() => changer(d.id, { statut: e.target.value as Statut }), 'Enregistré, aussi sur le site')} className={`${FIELD} !w-auto`}>{(Object.keys(STATUTS) as Statut[]).map(k => <option key={k} value={k}>{STATUTS[k]}</option>)}</select>
                {fait ? <Button icon={Calculator} onClick={() => { location.hash = `devis/${fait.id}`; }}>Ouvrir le devis</Button> : <Button kind="primary" icon={Calculator} disabled={devis.busy} onClick={() => (l.chiffrable ? devis.depuisDemande(d) : versVisite([`Client : ${l.nom}`, l.tel, l.mail, ...l.faits.map(([k, v]) => `${k} : ${v}`), l.message].filter(Boolean).join('\n')))}>{devis.busy ? 'Calcul…' : 'Faire le devis'}</Button>}
                <Button icon={User} onClick={() => marquer(d)}>{site.mienne(d) ? 'Pas de moi' : 'Vient de moi'}</Button>
                <Button icon={Archive} onClick={async () => { if (await attempt(() => changer(d.id, { archived: !archivee(d) }), archivee(d) ? 'Remise dans la liste' : 'Archivée')) setOuverte(null); }}>{archivee(d) ? 'Désarchiver' : 'Archiver'}</Button>
              </div>
            </div>}
          </li>); })}</ul>}
        {liste.length > nb && <div className="p-3 text-center"><Button onClick={() => setNb(n => n + 30)}>Voir plus</Button></div>}</Section>
    </div>
  );
}
