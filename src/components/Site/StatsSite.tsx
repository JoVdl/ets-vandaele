import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Demande } from '../../lib/siteVitrine';
import { duree, entonnoir, statsSite, visitesDuJour, type Ligne } from '../../lib/statsSite';
import { Kpi, MUTED, num, Section } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { compare, useStats } from './useStats';

const BLEU = '#0B7285';
const ecart = (n: number, avant?: number) => (avant === undefined ? undefined : !avant ? undefined : n === avant ? 'comme avant' : `${n > avant ? '+' : '−'}${num(Math.abs(n - avant) / avant * 100)} %, ${num(avant)} avant`);
function Barres({ l }: { l: Ligne[] }) {
  const total = l.reduce((a, x) => a + x.n, 0) || 1;
  return !l.length ? <p className={`text-sm ${MUTED}`}>Rien sur cette période.</p> : <ul className="space-y-2.5">{l.map(x => <li key={x.nom}><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 break-words">{x.nom}{x.detail && <span className={`block text-xs ${MUTED}`}>{x.detail}</span>}</span><b className="tabular-nums font-semibold">{num(x.n)}</b></div><div className="h-2 rounded-full bg-black/[0.07] mt-1"><div className="h-full rounded-full" style={{ width: `${Math.max(1, x.n / total * 100)}%`, background: BLEU }} /></div></li>)}</ul>;
}
const auBout = (e: HTMLDivElement | null) => { if (e) e.scrollLeft = e.scrollWidth; };
export default function StatsSite({ uid, demandes }: { uid: string; demandes: Demande[] | null }) {
  const [nb, setNb] = useState(30), [quoi, setQuoi] = useState<'visiteurs' | 'visites'>('visiteurs'), [jour, setJour] = useState<string | null>(null), { lu, err } = useStats(uid, nb, true);
  const choix = <Segmented light value={String(nb)} onChange={v => { setNb(Number(v)); setJour(null); }} options={[{ value: '7', label: '7 jours' }, { value: '30', label: '30 jours' }, { value: '90', label: '90 jours' }]} />;
  if (err || !lu) return <div className="space-y-4">{choix}<Section><p role={err ? 'alert' : undefined} className={`text-sm ${err ? 'text-[#A80016]' : MUTED}`}>{err || 'Chargement…'}</p></Section></div>;
  const s = statsSite(lu.visites, nb, lu.le, compare(nb)), max = Math.max(1, ...s.jours.map(j => j[quoi])), hMax = Math.max(1, ...s.heures), recues = (demandes ?? []).filter(d => d.date && d.date.getTime() >= lu.le.getTime() - nb * 864e5).length;
  const quand = (d: string) => format(parseISO(d), 'EEEE d MMMM', { locale: fr }), vu = s.jours.find(j => j.jour === jour), etapes = entonnoir(lu.sessions), ouvert = etapes[0].n;
  return (
    <div className="space-y-4">
      {choix}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <Kpi label="Visiteurs" value={num(s.visiteurs)} hint={ecart(s.visiteurs, s.avant)} /><Kpi label="Demandes reçues" value={num(recues)} hint={recues ? `1 pour ${num(s.visiteurs / recues)} visiteurs` : undefined} /><Kpi label="Visites" value={num(s.visites)} hint={`${num(s.pages)} pages vues`} />
        <Kpi label="Nouveaux visiteurs" value={num(s.nouveaux)} /><Kpi label="Pages par visite" value={num(s.pages / Math.max(1, s.visites), 1)} /><Kpi label="Temps par page" value={duree(s.secondes)} />
      </div>
      <Section title={`${quoi === 'visiteurs' ? 'Visiteurs' : 'Visites'} par jour`} action={<Segmented light value={quoi} onChange={setQuoi} options={[{ value: 'visiteurs', label: 'Visiteurs' }, { value: 'visites', label: 'Visites' }]} />}>
        {/* Each day keeps the width of its figure: a long period scrolls, starting from today */}
        <div key={nb} ref={auBout} className="overflow-x-auto"><div className="flex items-end h-40" style={{ minWidth: nb * 20 }}>{s.jours.map(j => <button key={j.jour} type="button" onClick={() => setJour(x => (x === j.jour ? null : j.jour))} aria-pressed={jour === j.jour} title={`${quand(j.jour)} : ${j.visiteurs} visiteur${j.visiteurs > 1 ? 's' : ''}, ${j.visites} visite${j.visites > 1 ? 's' : ''}`} aria-label={`${quand(j.jour)}, ${j.visiteurs} visiteurs, ${j.visites} visites`} className="group flex-1 min-w-0 h-full flex flex-col items-center">
          <span className="flex-1 min-h-0 w-full flex flex-col justify-end items-center px-px border-b border-black/20"><span className={`text-xs leading-none tabular-nums mb-1 ${j[quoi] ? 'font-semibold' : MUTED}`}>{j[quoi]}</span><span className="block w-full max-w-[26px] rounded-t-[4px] group-hover:opacity-70" style={{ height: `${j[quoi] / max * 84}%`, background: jour === j.jour ? '#1C1C1E' : BLEU }} /></span>
          <span className={`text-[11px] leading-none tabular-nums pt-1.5 pb-1 ${jour === j.jour ? 'font-bold' : MUTED}`}>{format(parseISO(j.jour), 'd')}</span></button>)}</div></div>
        <p className={`text-xs mt-1.5 ${MUTED}`}>Du {format(parseISO(s.jours[0].jour), 'd MMMM', { locale: fr })} au {format(parseISO(s.jours[nb - 1].jour), 'd MMMM', { locale: fr })}{nb > 30 ? ' (fais glisser pour remonter)' : ''}. Touche un jour pour voir ses visites.</p>
        {vu && <div className="mt-4 pt-3 border-t border-black/[0.08]"><p className="font-semibold text-sm first-letter:uppercase">{quand(vu.jour)} : {vu.visiteurs} visiteur{vu.visiteurs > 1 ? 's' : ''}, {vu.visites} visite{vu.visites > 1 ? 's' : ''}, {vu.pages} page{vu.pages > 1 ? 's' : ''}</p>
          <ul className="mt-2 space-y-2 max-h-72 overflow-y-auto">{visitesDuJour(lu.visites, vu.jour).map(v => <li key={v.cle} className="text-[13px]"><b className="tabular-nums font-semibold">{format(v.t, 'HH:mm')}</b> {v.source}, {v.mobile ? 'téléphone' : 'ordinateur'}, {duree(v.secondes)}<span className={`block ${MUTED}`}>{v.pages.join(' › ')}</span></li>)}</ul></div>}
      </Section>
      <div className="grid sm:grid-cols-2 gap-4">
        <Section title="Comment ils arrivent"><Barres l={s.sources} /></Section><Section title="Pages les plus vues"><Barres l={s.parPage} /></Section>
        <Section title="Page d'arrivée"><Barres l={s.entrees} /></Section><Section title="Sites qui les envoient"><Barres l={s.sites} /></Section>
        <Section title="Appareils"><Barres l={s.appareils} /></Section>
        <Section title="Heure des visites"><div className="flex items-end gap-px h-24 border-b border-black/20">{s.heures.map((n, h) => <span key={h} title={`${h} h : ${n} visite${n > 1 ? 's' : ''}`} className="flex-1 rounded-t-[3px]" style={{ height: `${n / hMax * 100}%`, background: BLEU }} />)}</div><p className={`flex justify-between text-xs mt-1.5 ${MUTED}`}><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></p></Section>
      </div>
      <Section title="Outil d'estimation">{!ouvert ? <p className={`text-sm ${MUTED}`}>Personne ne l'a ouvert sur cette période.</p> : <><p className="text-sm mb-3">Ouvert {num(ouvert)} fois, terminé {num(etapes[5].n)} fois ({num(etapes[5].n / ouvert * 100)} %).</p>
        <ul className="space-y-2">{etapes.map(e => <li key={e.nom} className="grid grid-cols-[96px_1fr_40px] items-center gap-3 text-sm"><span>{e.nom}</span><span className="h-2 rounded-full bg-black/[0.07]"><span className="block h-full rounded-full" style={{ width: `${e.n / ouvert * 100}%`, background: BLEU }} /></span><b className="tabular-nums text-right font-semibold">{num(e.n)}</b></li>)}</ul></>}</Section>
      <p className={`text-xs ${MUTED} px-1`}>Mêmes chiffres que dans l'administration du site. Tes propres visites ne comptent pas{s.equipe ? ` (${num(s.equipe)} sur la période)` : ''}.</p>
    </div>
  );
}
