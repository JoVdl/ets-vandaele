import { useState } from 'react';
import { Globe } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useSite } from '../../../hooks/useSite';
import { aFaire, archivee, lireDemande, statutDe } from '../../../lib/demandesSite';
import { statsSite } from '../../../lib/statsSite';
import ConnexionSite from '../../Site/ConnexionSite';
import DemandesSite from '../../Site/DemandesSite';
import StatsSite from '../../Site/StatsSite';
import { useStats } from '../../Site/useStats';
import Segmented from '../../ui/Segmented';
import { Button, MUTED, num } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

type Vue = 'demandes' | 'stats';
// The website in one place: who writes, and who comes
export default function Site({ o }: { o: Ouverture }) {
  const site = useSite(), { compte, demandes, err } = site, { lu } = useStats(compte?.uid, 7, false), [vue, setVue] = useState<Vue>('demandes'), [depart, setDepart] = useState<string>();
  const nouvelles = demandes?.filter(d => !archivee(d) && statutDe(d) === 'nouveau').length ?? 0, faire = demandes?.filter(aFaire) ?? [], s = lu && statsSite(lu.visites, 7, lu.le, true), max = Math.max(1, ...(s?.jours.map(j => j.visiteurs) ?? [])), suite = (faire.length ? faire : demandes?.filter(d => !archivee(d)) ?? []).slice(0, 6);
  const voir = (v: Vue, id?: string) => { setVue(v); setDepart(id); o.ouvrir('site'); }, suivi: Ouverture = { ...o, ouvrir: id => { if (!id) setDepart(undefined); o.ouvrir(id); } };
  const detail = compte === undefined ? <p className={`text-sm ${err ? 'text-[#A80016]' : MUTED}`}>{err || 'Connexion au site…'}</p> : !compte ? <ConnexionSite /> : (
    <div className="space-y-4">
      <Segmented<Vue> light value={vue} onChange={setVue} options={[{ value: 'demandes', label: 'Demandes' }, { value: 'stats', label: 'Statistiques' }]} />
      {vue === 'demandes' ? <DemandesSite key={`${demandes ? 1 : 0}${depart ?? ''}`} site={site} depart={depart} /> : <StatsSite uid={compte.uid} demandes={site.clients} />}
      <p className="text-center pt-2"><button type="button" onClick={() => import('../../../lib/siteVitrine').then(m => m.deconnecter())} className={`text-[13px] font-medium underline underline-offset-2 py-1 ${MUTED}`}>Se déconnecter du site</button></p>
    </div>);
  return (
    <Carte id="site" title="Mon site" icon={Globe} tone="teal" o={suivi} large count={nouvelles} detail={detail}>
      {compte === undefined ? <Vide>{err || 'Connexion au site…'}</Vide> : !compte ? <><Vide>Les demandes et les visites de curagevandaele.fr s'affichent ici.</Vide><Button kind="primary" className="mt-3" onClick={() => o.ouvrir('site')}>Connecter mon site</Button></> : <>
        <button type="button" onClick={() => voir('stats')} className="w-full flex items-end gap-3 rounded-xl bg-white/45 px-3 py-2 mb-2 text-left">
          <span className="min-w-0"><b className="block text-lg leading-tight tabular-nums">{s ? num(s.visiteurs) : '…'}</b><span className={`block text-[11px] leading-tight ${MUTED}`}>visiteurs en 7 jours{s?.avant ? `, ${num(s.avant)} avant` : ''}</span></span>
          <span aria-hidden className="flex-1 flex items-end justify-end gap-[3px] h-8">{s?.jours.map(j => <i key={j.jour} className="w-2.5 rounded-t-[3px] bg-[#0B7285]" style={{ height: `${Math.max(6, j.visiteurs / max * 100)}%` }} />)}</span>
        </button>
        {err ? <p className="text-[13px] text-[#A80016]">{err}</p> : !demandes ? <Vide>Chargement…</Vide> : !suite.length ? <Vide>Aucune demande pour le moment.</Vide> : <>
          <p className="text-xs font-semibold">{faire.length ? `${faire.length} demande${faire.length > 1 ? 's' : ''} à traiter` : 'Tout est traité. Les dernières :'}</p>
          <ul>{suite.map(d => { const l = lireDemande(d); return <li key={d.id}><button type="button" onClick={() => { voir('demandes', d.id); if (statutDe(d) === 'nouveau') import('../../../lib/siteVitrine').then(m => m.changerDemande(d.id, { statut: 'a_traiter' })).catch(() => undefined); }} className="w-full text-left flex items-baseline gap-2 py-1.5 text-[13px]"><span className="flex-1 min-w-0"><span className="block font-semibold truncate">{statutDe(d) === 'nouveau' && <span className="inline-block w-2 h-2 rounded-full bg-[#0A4FC0] mr-1.5" aria-label="Nouvelle" />}{l.nom}</span><span className={`block text-xs truncate ${MUTED}`}>{l.resume || l.origine}</span></span><span className={`text-xs whitespace-nowrap ${MUTED}`}>{d.date && format(d.date, 'd MMM', { locale: fr })}</span></button></li>; })}</ul></>}
      </>}
    </Carte>
  );
}
