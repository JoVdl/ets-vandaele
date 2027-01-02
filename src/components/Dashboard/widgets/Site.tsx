import { useState } from 'react';
import { Check, Globe, Phone, Reply } from 'lucide-react';
import { useActivite, useEnvois, useSuivis } from '../../../hooks/useCourrier';
import { useCreerDevis } from '../../../hooks/useCreerDevis';
import { useSite } from '../../../hooks/useSite';
import { archivee, lireDemande, parClient, statutDe } from '../../../lib/demandesSite';
import { estimationClient } from '../../../lib/estimationDevis';
import { contactDe, ETAPES, etatDe, ORDRE, type Contact, type Etat } from '../../../lib/filClient';
import type { Demande } from '../../../lib/siteVitrine';
import FilClient from '../../Echanges/FilClient';
import Apercu from '../../Site/Apercu';
import ConnexionSite from '../../Site/ConnexionSite';
import DemandesSite from '../../Site/DemandesSite';
import StatsSite from '../../Site/StatsSite';
import Segmented from '../../ui/Segmented';
import { attempt, Button, eur, MUTED, Pill } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

type Vue = 'demandes' | 'stats';
interface Client { c: Contact; d: Demande; e: Etat }
const ATTEND = ['rappel', 'repondre', 'relancer'], prix = (d: Demande) => { const e = estimationClient(d); return e && `${Math.round(e.min).toLocaleString('fr-FR')} à ${eur(Math.round(e.max))}`; };
// The website in one place. The tile answers one question: who is waiting for an answer, and for what work
export default function Site({ o }: { o: Ouverture }) {
  const site = useSite(), { compte, demandes, err, moiAussi } = site, devis = useCreerDevis(), { items: suivis } = useSuivis(), { items: envois } = useEnvois(), [vue, setVue] = useState<Vue>('demandes'), [ouvert, setOuvert] = useState<{ id: string; ecrire: boolean } | null>(null), [now] = useState(() => new Date());
  const actives = (demandes ?? []).filter(d => !archivee(d)), mails = actives.map(d => lireDemande(d).mail.toLowerCase()).filter(Boolean), act = useActivite(mails);
  const tous: Client[] = parClient(actives).map(g => { const l = lireDemande(g.d), c = contactDe({ nom: l.nom, mail: l.mail, tel: l.tel, demandes: [g.d, ...g.autres] }, devis.items, suivis); return { c, d: g.d, e: etatDe(c, now, act, envois) }; }).sort((a, b) => ORDRE.indexOf(a.e.etape) - ORDRE.indexOf(b.e.etape) || (b.e.recu ?? '').localeCompare(a.e.recu ?? ''));
  const attend = tous.filter(x => ATTEND.includes(x.e.etape)), cours = tous.filter(x => ['visite', 'devis', 'attente'].includes(x.e.etape)), [une, ...suite] = attend, sel = tous.find(x => x.d.id === ouvert?.id);
  const ouvrir = (x: Client, ecrire = false) => { setOuvert({ id: x.d.id, ecrire }); if (statutDe(x.d) === 'nouveau') import('../../../lib/siteVitrine').then(m => m.changerDemande(x.d.id, { statut: 'a_traiter' })).catch(() => undefined); };
  const detail = compte === undefined ? <p className={`text-sm ${err ? 'text-[#A80016]' : MUTED}`}>{err || 'Connexion au site…'}</p> : !compte ? <ConnexionSite /> : (
    <div className="space-y-4">
      <Segmented<Vue> light value={vue} onChange={setVue} options={[{ value: 'demandes', label: 'Demandes' }, { value: 'stats', label: 'Statistiques' }]} />
      {vue === 'demandes' ? <DemandesSite key={demandes ? 1 : 0} site={site} /> : <StatsSite uid={compte.uid} demandes={site.clients} />}
      <p className="text-center pt-2"><button type="button" onClick={() => import('../../../lib/siteVitrine').then(m => m.deconnecter())} className={`text-[13px] font-medium underline underline-offset-2 py-1 ${MUTED}`}>Se déconnecter du site</button></p>
    </div>);
  return (
    <>
      <Carte id="site" title="Mon site" icon={Globe} tone="teal" o={o} large count={attend.length} detail={detail}>
        {compte === undefined ? <Vide>{err || 'Connexion au site…'}</Vide> : !compte ? <><Vide>Les demandes de curagevandaele.fr s'affichent ici.</Vide><Button kind="primary" className="mt-3" onClick={() => o.ouvrir('site')}>Connecter mon site</Button></> : err ? <p className="text-[13px] text-[#A80016]">{err}</p> : !demandes ? <Vide>Chargement…</Vide> : (
          <div className="site-tuile h-full flex flex-col">
            {moiAussi && <div className="rounded-2xl bg-white/60 px-3 py-2 mb-2.5 flex-shrink-0 text-[13px] flex flex-wrap items-center gap-x-2 gap-y-1"><p className="flex-1 min-w-[130px]"><b>{moiAussi.nom}</b>, {moiAussi.fois} demandes. C'est toi ?</p>{([['Oui', true], ['Non', false]] as const).map(([t, oui]) => <button key={t} type="button" onClick={() => attempt(() => site.nomEstMoi(moiAussi.cle, oui), oui ? 'Ces demandes sont masquées' : 'Ces demandes restent affichées')} className={`rounded-full px-3 py-1.5 font-semibold ${oui ? 'bg-[#0B5A68] text-white' : 'bg-black/[0.07]'}`}>{t}</button>)}</div>}
            <div className="site-corps flex-1 min-h-0 flex gap-2.5">
            {une ? <Vedette x={une} onOuvrir={() => ouvrir(une)} onEcrire={() => ouvrir(une, true)} /> : <div className="site-une rounded-[18px] bg-white/60 px-3.5 py-3 flex items-center gap-3"><span className="w-9 h-9 flex-shrink-0 rounded-full bg-[#14602A] text-white flex items-center justify-center"><Check size={18} /></span><p className="text-sm font-semibold">{tous.length ? 'Tout le monde a sa réponse' : 'Aucune demande pour le moment'}</p></div>}
            <div className="flex-1 min-w-0 min-h-0">
              <ul className="site-suite">{(une ? suite : cours).slice(0, 8).map(x => <Rang key={x.d.id} x={x} onOuvrir={() => ouvrir(x)} />)}</ul>
            </div>
          </div></div>)}
      </Carte>
      {sel && <FilClient key={sel.d.id} c={sel.c} devis={devis} ecrire={ouvert?.ecrire} onClose={() => setOuvert(null)} />}
    </>
  );
}

// The next customer to answer: the place seen from the air, the work and the two useful gestures
function Vedette({ x, onOuvrir, onEcrire }: { x: Client; onOuvrir: () => void; onEcrire: () => void }) {
  const l = lireDemande(x.d), carte = l.lat != null && l.lng != null, p = prix(x.d), quoi = l.travaux.join(', ') || l.message;
  return (
    <article className={`site-une ${carte ? 'site-vue' : ''} relative rounded-[18px] overflow-hidden bg-white/75 flex flex-col`}>
      <button type="button" onClick={onOuvrir} className="flex-1 min-h-0 w-full text-left flex flex-col">
        {carte && <span className="site-photo relative block w-full overflow-hidden bg-[#DDE9E4]"><Apercu d={x.d} lat={l.lat!} lng={l.lng!} /></span>}
        <span className="site-texte block w-full px-3.5 pt-2.5"><span className="flex items-center gap-2"><b className="flex-1 min-w-0 truncate text-[15px] tracking-tight">{l.nom}</b><Pill tone={ETAPES[x.e.etape].ton}>{ETAPES[x.e.etape].nom}</Pill></span>
          <span className={`block text-[13px] leading-snug mt-0.5 ${carte ? 'truncate' : 'line-clamp-3'}`}>{quoi}</span>
          <span className={`block text-xs truncate mt-0.5 ${MUTED}`}>{[l.lieu, x.e.phrase].filter(Boolean).join(' · ')}</span>{p && <b className="block text-[17px] tracking-tight tabular-nums mt-1">{p}</b>}</span>
      </button>
      <div className="site-gestes flex items-center gap-2 px-3.5 pt-2 pb-3"><button type="button" onClick={onEcrire} className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5A68] text-white text-[13px] font-semibold px-4 py-2 active:scale-95 transition"><Reply size={15} />{x.e.etape === 'relancer' ? 'Relancer' : 'Répondre'}</button>{l.tel && <a href={`tel:${l.tel.replace(/[^\d+]/g, '')}`} aria-label={`Appeler ${l.nom}`} title={l.tel} className="w-9 h-9 rounded-full bg-black/[0.07] flex items-center justify-center"><Phone size={16} /></a>}</div>
    </article>
  );
}

function Rang({ x, onOuvrir }: { x: Client; onOuvrir: () => void }) {
  const l = lireDemande(x.d), p = prix(x.d);
  return (
    <li><button type="button" onClick={onOuvrir} className="w-full text-left flex items-center gap-2.5 py-1.5">
      <span className="site-vignette relative w-11 h-11 flex-shrink-0 rounded-xl overflow-hidden bg-white/70 flex items-center justify-center text-[13px] font-bold text-[#0B5A68]">{l.lat != null && l.lng != null ? <span className="absolute left-1/2 top-1/2 w-0 h-0 scale-[.3]"><Apercu d={x.d} lat={l.lat} lng={l.lng} /></span> : l.nom.replace(/^(M\.|Mme|Mr)\s+/i, '').slice(0, 1).toUpperCase()}</span>
      <span className="flex-1 min-w-0"><b className="block text-[13px] leading-tight truncate">{l.nom}</b><span className="block text-xs truncate">{p ?? l.resume}</span><span className={`site-phrase block text-xs truncate ${MUTED}`}>{x.e.phrase}</span></span>
    </button></li>
  );
}
