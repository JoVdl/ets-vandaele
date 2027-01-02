import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Globe, Phone, Reply } from 'lucide-react';
import { useActivite, useEnvois, useSuivis } from '../../../hooks/useCourrier';
import { useCreerDevis } from '../../../hooks/useCreerDevis';
import { useSite } from '../../../hooks/useSite';
import { archivee, lireDemande, parClient, statutDe } from '../../../lib/demandesSite';
import { estimationClient } from '../../../lib/estimationDevis';
import { contactDe, ETAPES, etatDe, ORDRE, type Contact, type Etat } from '../../../lib/filClient';
import type { Demande } from '../../../lib/siteVitrine';
import FilClient from '../../Echanges/FilClient';
import Apercu from '../../Site/Apercu';
import Compte48 from '../../Site/Compte48';
import ConnexionSite from '../../Site/ConnexionSite';
import DemandesSite from '../../Site/DemandesSite';
import StatsSite from '../../Site/StatsSite';
import { useStats } from '../../Site/useStats';
import { dernieresVisites, statsSite } from '../../../lib/statsSite';
import Segmented from '../../ui/Segmented';
import { attempt, Button, eur, MUTED, num, Pill } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

type Vue = 'demandes' | 'stats';
interface Client { c: Contact; d: Demande; e: Etat }
const ATTEND = ['rappel', 'repondre', 'relancer'], prix = (d: Demande) => { const e = estimationClient(d); return e && `${Math.round(e.min).toLocaleString('fr-FR')} à ${eur(Math.round(e.max))}`; };
const MOT = { oui: 'Veut être recontacté', non: 'Juste une estimation', inconnu: 'Recontact inconnu' };
// The website in one place. The tile shows who is waiting for an answer, then who came to the site
export default function Site({ o }: { o: Ouverture }) {
  const site = useSite(), { compte, demandes, err, moiAussi } = site, devis = useCreerDevis(), { items: suivis } = useSuivis(), { items: envois } = useEnvois(), [vue, setVue] = useState<Vue>('demandes'), [ouvert, setOuvert] = useState<{ id: string; ecrire: boolean } | null>(null), [now] = useState(() => new Date());
  const actives = (demandes ?? []).filter(d => !archivee(d)), mails = actives.map(d => lireDemande(d).mail.toLowerCase()).filter(Boolean), act = useActivite(mails);
  const tous: Client[] = parClient(actives).map(g => { const l = lireDemande(g.d), c = contactDe({ nom: l.nom, mail: l.mail, tel: l.tel, demandes: [g.d, ...g.autres] }, devis.items, suivis); return { c, d: g.d, e: etatDe(c, now, act, envois) }; }).sort((a, b) => ORDRE.indexOf(a.e.etape) - ORDRE.indexOf(b.e.etape) || (b.e.recu ?? '').localeCompare(a.e.recu ?? ''));
  const attend = tous.filter(x => ATTEND.includes(x.e.etape)), sel = tous.find(x => x.d.id === ouvert?.id);
  const ouvrir = (x: Client, ecrire = false) => { setOuvert({ id: x.d.id, ecrire }); if (statutDe(x.d) === 'nouveau') import('../../../lib/siteVitrine').then(m => m.changerDemande(x.d.id, { statut: 'a_traiter' })).catch(() => undefined); };
  const voir = (v: Vue) => { setVue(v); o.ouvrir('site'); };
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
            <div className="site-gauche min-w-0">
            {!attend.length && <p className="flex-shrink-0 flex items-center gap-2 text-[13px] font-semibold mb-1.5"><span className="w-5 h-5 flex-shrink-0 rounded-full bg-[#14602A] text-white flex items-center justify-center"><Check size={13} /></span>{tous.length ? 'Tout le monde a sa réponse' : 'Aucune demande pour le moment'}</p>}
            {tous.length > 0 && <Defile l={tous} arret={!!o.range || !!sel} onOuvrir={ouvrir} onListe={() => voir('demandes')} />}
              <ul className="site-suite">{tous.slice(1).map(x => <Rang key={x.d.id} x={x} onOuvrir={() => ouvrir(x)} />)}</ul>
            </div>
            <Audience uid={compte.uid} demandes={site.clients} onOuvrir={() => voir('stats')} />
          </div></div>)}
      </Carte>
      {sel && <FilClient key={sel.d.id} c={sel.c} devis={devis} ecrire={ouvert?.ecrire} onClose={() => setOuvert(null)} />}
    </>
  );
}

// Every customer, one card at a time: those who wait first, then the others. Slides under the finger or with the arrows,
// and by itself every few seconds unless someone is on it.
function Defile({ l, arret, onOuvrir, onListe }: { l: Client[]; arret: boolean; onOuvrir: (x: Client, ecrire?: boolean) => void; onListe: () => void }) {
  const rail = useRef<HTMLDivElement>(null), [vu, setVu] = useState(0), i = Math.min(vu, l.length - 1);
  const reprise = useRef(0), total = l.length, attendre = () => { reprise.current = Date.now() + 20000; };
  useEffect(() => {
    if (arret || total < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      const r = rail.current; if (!r || !r.clientWidth || document.hidden || Date.now() < reprise.current || r.querySelector(':focus-visible') || document.querySelector('[role="dialog"]') || (matchMedia('(hover: hover)').matches && r.matches(':hover'))) return;
      const b = r.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return;
      const n = Math.round(r.scrollLeft / r.clientWidth) + 1;
      r.scrollTo(n < total ? { left: n * r.clientWidth, behavior: 'smooth' } : { left: 0, behavior: 'instant' });
    }, 6000);
    return () => clearInterval(t);
  }, [arret, total]);
  const aller = (n: number) => { const r = rail.current; if (r) r.scrollTo({ left: n * r.clientWidth, behavior: 'smooth' }); };
  return (
    <div ref={rail} data-actif onPointerDown={attendre} onWheel={attendre} role="group" aria-label="Demandes et estimations" onScroll={e => { const r = e.currentTarget; if (r.clientWidth) setVu(Math.round(r.scrollLeft / r.clientWidth)); }} className="site-rail flex-shrink-0 flex overflow-x-auto rounded-[18px]">
      {l.map((x, n) => <div key={x.d.id} inert={n !== i} className="site-carte w-full flex-shrink-0 flex"><Vedette x={x} n={n} total={l.length} image={Math.abs(n - i) < 2} aller={aller} onListe={onListe} onOuvrir={() => onOuvrir(x)} onEcrire={() => onOuvrir(x, true)} /></div>)}
    </div>
  );
}

// One customer: the place seen from the air, the work and the useful gestures
function Vedette({ x, n, total, image, aller, onOuvrir, onEcrire, onListe }: { x: Client; n: number; total: number; image: boolean; aller: (n: number) => void; onOuvrir: () => void; onEcrire: () => void; onListe: () => void }) {
  const fleche = 'w-8 h-8 flex-shrink-0 rounded-full bg-black/[0.07] flex items-center justify-center active:scale-95 transition disabled:opacity-30';
  const l = lireDemande(x.d), carte = l.lat != null && l.lng != null, p = prix(x.d), quoi = l.travaux.join(', ') || l.message;
  const nom = <span className="flex items-center gap-2"><b className="flex-1 min-w-0 truncate text-[15px] tracking-tight">{l.nom}</b>{x.e.delai ? <Compte48 mini recue={x.e.delai} /> : <Pill tone={ETAPES[x.e.etape].ton}>{ETAPES[x.e.etape].nom}</Pill>}</span>;
  return (
    <article className="w-full min-w-0 flex flex-col overflow-hidden bg-white/75">
      <button type="button" onClick={onOuvrir} className="w-full text-left flex-1 flex flex-col">
        {carte && <span className="site-photo relative block w-full overflow-hidden bg-[#DDE9E4]"><span className="absolute inset-x-0 top-0 bottom-5">{image && <Apercu d={x.d} lat={l.lat!} lng={l.lng!} />}</span><span className="absolute inset-x-0 bottom-0 px-3 pb-1.5 pt-7 text-white bg-gradient-to-t from-black/85 to-transparent">{nom}</span></span>}
        <span className="block w-full px-3 pt-2">{!carte && nom}
          <span className={`block text-[13px] leading-snug ${carte ? 'truncate' : 'line-clamp-3 mt-0.5'}`}>{quoi}</span>
          <span className={`block text-xs truncate ${MUTED}`}>{l.recontact && <b className={l.recontact === 'oui' ? 'text-[#A34A00]' : 'text-[#1C1C1E]'}>{MOT[l.recontact]} · </b>}{[l.lieu, x.e.phrase].filter(Boolean).join(' · ')}</span>{p && <b className="block text-base leading-snug tracking-tight tabular-nums">{p}</b>}</span>
      </button>
      <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-2.5"><button type="button" onClick={onEcrire} aria-label={`Écrire à ${l.nom}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5A68] text-white text-[13px] font-semibold px-3.5 h-8 active:scale-95 transition"><Reply size={15} className="site-icone" /><span className="site-mot">{x.e.etape === 'relancer' ? 'Relancer' : ATTEND.includes(x.e.etape) ? 'Répondre' : 'Écrire'}</span></button>{l.tel && <a href={`tel:${l.tel.replace(/[^\d+]/g, '')}`} aria-label={`Appeler ${l.nom}`} title={l.tel} className="w-8 h-8 flex-shrink-0 rounded-full bg-black/[0.07] flex items-center justify-center"><Phone size={15} /></a>}
        {total > 1 && <span className="ml-auto flex items-center"><button type="button" aria-label="Précédent" disabled={!n} onClick={() => aller(n - 1)} className={fleche}><ChevronLeft size={17} /></button><button type="button" onClick={onListe} aria-label={`${n + 1} sur ${total}, voir la liste`} className="h-8 px-1.5 text-[13px] font-semibold tabular-nums whitespace-nowrap">{n + 1}/{total}</button><button type="button" aria-label="Suivant" disabled={n === total - 1} onClick={() => aller(n + 1)} className={fleche}><ChevronRight size={17} /></button></span>}</div>
    </article>
  );
}

// Who came to the site this week, and the latest visits
function Audience({ uid, demandes, onOuvrir }: { uid: string; demandes: Demande[] | null; onOuvrir: () => void }) {
  const { lu, err } = useStats(uid, 7, false), s = lu && statsSite(lu.visites, 7, lu.le, true), max = Math.max(1, ...(s?.jours.map(j => j.visiteurs) ?? [])), semaine = lu ? lu.visites.filter(v => v.t.getTime() >= lu.le.getTime() - 7 * 864e5) : [], visites = lu ? dernieresVisites(lu.visites, 12, lu.le) : [];
  const recues = lu ? (demandes ?? []).filter(d => d.date && d.date.getTime() >= lu.le.getTime() - 7 * 864e5).length : 0, outil = lu ? dernieresVisites(semaine, 1e5, lu.le).filter(v => v.outil).length : 0;
  return (
    <button type="button" onClick={onOuvrir} aria-label="Ouvrir les statistiques du site" className="site-droite min-w-0 text-left rounded-[18px] bg-white/50 px-3 py-2 overflow-hidden">
      {!s ? <span className={`text-[13px] ${MUTED}`}>{err || 'Lecture des visites…'}</span> : <>
        <span className="flex items-end gap-2"><span className="flex-shrink-0"><b className="block text-[22px] leading-none tracking-tight tabular-nums">{num(s.visiteurs)}</b><span className="block text-xs leading-tight mt-1">visiteurs, 7 jours</span><span className={`block text-xs leading-tight ${MUTED}`}>{s.avant ? `${num(s.avant)} avant` : ''}</span></span>
          <span aria-hidden className="flex-1 flex items-end justify-end gap-[3px] h-11">{s.jours.map((j, i) => <i key={j.jour} className={`flex-1 max-w-[12px] rounded-t-[3px] ${i === 6 ? 'bg-[#0B5A68]' : 'bg-[#0B7285]/45'}`} style={{ height: `${Math.max(5, j.visiteurs / max * 100)}%` }} />)}</span></span>
        <span className="site-plus gap-1.5 mt-2.5 text-center">{([[s.visites, 'visites'], [outil, 'sur l\'outil'], [recues, recues > 1 ? 'demandes' : 'demande']] as const).map(([n, t]) => <span key={t} className="flex-1 rounded-xl bg-white/60 py-1.5"><b className="block text-[15px] leading-tight tabular-nums">{num(n)}</b><span className={`block text-[11px] ${MUTED}`}>{t}</span></span>)}</span>
        <span className="block text-xs font-bold mt-2 pt-1.5 border-t border-black/[0.08]">Dernières visites</span>
        {visites.length ? visites.map(v => <span key={v.cle} className="block text-xs leading-[1.3] mt-1"><span className="block truncate"><b className="font-semibold tabular-nums">{v.quand}</b> {v.source}</span><span className={`block truncate ${v.outil ? 'text-[#0B5A68] font-semibold' : MUTED}`}>{v.pages.join(' › ')}</span></span>) : <span className={`block text-xs ${MUTED}`}>Aucune depuis 14 jours.</span>}</>}
    </button>
  );
}

function Rang({ x, onOuvrir }: { x: Client; onOuvrir: () => void }) {
  const l = lireDemande(x.d), p = prix(x.d);
  return (
    <li><button type="button" onClick={onOuvrir} className="w-full text-left flex items-center gap-2.5 py-1.5">
      <span className="site-vignette relative w-11 h-11 flex-shrink-0 rounded-xl overflow-hidden bg-white/70 flex items-center justify-center text-[13px] font-bold text-[#0B5A68]">{l.lat != null && l.lng != null ? <span className="absolute left-1/2 top-1/2 w-0 h-0 scale-[.3]"><Apercu d={x.d} lat={l.lat} lng={l.lng} /></span> : l.nom.replace(/^(M\.|Mme|Mr)\s+/i, '').slice(0, 1).toUpperCase()}</span>
      <span className="flex-1 min-w-0"><b className="block text-[13px] leading-tight truncate">{l.nom}</b><span className="block text-xs truncate">{p ?? l.resume}</span><span className={`site-phrase block text-xs truncate ${MUTED}`}>{l.recontact && x.e.etape !== 'estimation' && <b className={l.recontact === 'oui' ? 'text-[#A34A00]' : ''}>{MOT[l.recontact]} · </b>}{x.e.phrase}</span></span>
      {x.e.delai && <Compte48 mini recue={x.e.delai} />}
    </button></li>
  );
}
