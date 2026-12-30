import { useEffect, useMemo, useState } from 'react';
import { MapPin, Play, Radio } from 'lucide-react';
import { format, isSameDay, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { LiveSession } from '../../../hooks/useLiveSessions';
import { fetchSessionsBetween } from '../../../hooks/useSuiviSessions';
import type { SuiviSession } from '../../../types/suivi';
import { plusJours } from '../../../lib/factures';
import { Kpi, MUTED, num, Pill } from '../../ui/kit';
import { Carte, Rond, Vide, type Ouverture } from './Carte';

const duree = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;

// A dredge cannot pump that fast: the GPS zone of the session is wrong, so its volume is not shown as a fact
const volume = (s: SuiviSession) => (s.volumeM3! > (s.dureeMinutes / 60) * 90 ? 'volume à vérifier' : `${num(s.volumeM3!)} m³`);

// Hours recorded each day over the last two weeks. Read only: the recording screen is never touched from here.
export default function Direct({ live, today, o }: { live: LiveSession[]; today: string; o: Ouverture }) {
  const [sessions, setSessions] = useState<SuiviSession[] | null>(null), [echec, setEchec] = useState(0), n = live.length;
  useEffect(() => { let stale = false, t: ReturnType<typeof setTimeout> | undefined; fetchSessionsBetween(plusJours(today, -30), today).then(s => { if (!stale) setSessions(s.sort((a, b) => b.dateDebut.localeCompare(a.dateDebut))); }).catch(() => { if (!stale) t = setTimeout(() => setEchec(x => x + 1), 30000); }); return () => { stale = true; clearTimeout(t); }; }, [today, n, echec]);
  const jours = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = subDays(new Date(`${today}T12:00`), 13 - i); return { d, min: (sessions ?? []).filter(s => isSameDay(new Date(s.dateDebut), d)).reduce((a, s) => a + s.dureeMinutes, 0) }; }), [sessions, today]);
  const max = Math.max(480, ...jours.map(j => j.min)), sem = jours.slice(7).reduce((a, j) => a + j.min, 0), avant = jours.slice(0, 7).reduce((a, j) => a + j.min, 0), dernier = sessions?.[0];
  const barres = (js: typeof jours, h: number) => <div className="flex items-end gap-1.5" style={{ height: h }} role="img" aria-label={`Heures par jour : ${js.map(j => `${format(j.d, 'EEEE', { locale: fr })} ${num(j.min / 60, 1)}`).join(', ')}`}>{js.map(j => <span key={j.d.toISOString()} title={`${format(j.d, 'EEEE d MMMM', { locale: fr })} : ${duree(j.min)}`} className="flex-1 flex flex-col justify-end items-center gap-1 h-full"><span className="w-full rounded-[4px]" style={{ height: `${Math.max(j.min ? 6 : 2, (j.min / max) * (h - 18))}px`, background: j.min ? '#3F8A67' : 'rgba(0,0,0,.1)' }} /><span className={`text-[10px] leading-none ${MUTED}`}>{format(j.d, 'EEEEE', { locale: fr })}</span></span>)}</div>;
  const enCours = (l: LiveSession, grand = false) => { const muet = Date.now() - Date.parse(l.lastUpdate) > 5 * 60000; return (
    <li key={l.sessionId} className="py-1">
      <p className="flex items-baseline gap-2"><span className={`${grand ? 'text-4xl' : 'text-2xl'} font-bold tracking-tight tabular-nums`}>{duree(l.dureeMinutes)}</span>{l.paused ? <Pill tone="orange">En pause</Pill> : muet ? <Pill tone="gray">Sans nouvelles depuis {Math.round((Date.now() - Date.parse(l.lastUpdate)) / 60000)} min</Pill> : <Pill tone="green">En cours</Pill>}</p>
      <p className="text-[13px] font-medium truncate">{l.chantierNom}</p>
      <p className={`text-xs ${MUTED} tabular-nums`}>{l.volumeM3 ? `${num(l.volumeM3)} m³` : `${num(l.areaM)} m²`}{l.debitM3h ? `, ${num(l.debitM3h, 1)} m³/h` : ''}{l.progressPct != null ? `, ${Math.round(l.progressPct)} %` : ''}</p>
      {grand && <a href={`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-2 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><MapPin size={15} />Voir où il est</a>}
    </li>); };
  return (
    <Carte id="live" title="En direct" icon={Radio} tone="orange" href="#suivi" linkLabel={n ? 'Ouvrir le suivi' : 'Démarrer'} o={o} action={<Rond icon={Play} label="Ouvrir le suivi" href="#suivi" />} detail={<>
      {n > 0 && <ul className="mb-5">{live.map(l => enCours(l, true))}</ul>}
      <div className="grid grid-cols-2 gap-2.5 mb-4"><Kpi label="7 derniers jours" value={duree(sem)} /><Kpi label="7 jours d'avant" value={duree(avant)} /></div>
      {sem + avant > 0 && barres(jours, 120)}
      <h3 className="font-bold text-[15px] mt-6 mb-1">Dernières sessions</h3>
      {!sessions ? <Vide>{echec ? 'Sessions illisibles pour l\'instant. Nouvel essai dans 30 secondes.' : 'Chargement…'}</Vide> : !sessions.length ? <Vide>Aucune session depuis un mois.</Vide> : <ul className="divide-y divide-black/[0.07]">{sessions.slice(0, 12).map(s => { const arret = s.incidents?.reduce((a, i) => a + i.dureeMinutes, 0) ?? 0; return <li key={s.id} className="py-2.5 flex items-start gap-3 text-sm"><span className="flex-1 min-w-0"><b className="block truncate">{s.chantierNom}</b><span className={`text-[13px] ${MUTED}`}>{format(new Date(s.dateDebut), "EEEE d MMMM, HH'h'mm", { locale: fr })}</span></span><span className="text-right tabular-nums"><b className="block">{duree(s.dureeMinutes)}</b><span className={`text-[13px] ${MUTED}`}>{s.volumeM3 ? volume(s) : `${num(s.surfaceCoveredM2)} m²`}{arret ? `, ${arret} min d'arrêt` : ''}</span></span></li>; })}</ul>}
    </>}>
      {n > 0 ? <ul>{live.map(l => enCours(l))}</ul> : (
        <div className="h-full flex flex-col">{sem > 0 ? <><p className="text-xl font-bold tracking-tight tabular-nums">{duree(sem)}</p><p className={`text-xs ${MUTED} mb-2 truncate`}>sur 7 jours. Dernière : {dernier?.chantierNom}</p><div className="mt-auto">{barres(jours.slice(7), 62)}</div></> : dernier ? <><p className={`text-xs ${MUTED}`}>Dernière session, {format(new Date(dernier.dateDebut), 'EEEE d MMMM', { locale: fr })}</p><p className="text-[15px] font-semibold truncate mt-0.5">{dernier.chantierNom}</p><p className="text-xl font-bold tracking-tight tabular-nums mt-1">{duree(dernier.dureeMinutes)}</p><p className={`text-[13px] ${MUTED} tabular-nums`}>{dernier.volumeM3 ? volume(dernier) : `${num(dernier.surfaceCoveredM2)} m² couverts`}</p></> : <Vide>{sessions ? 'Aucune session depuis un mois. Le bouton lecture ouvre le suivi.' : echec ? 'Pas de réseau pour lire les sessions' : 'Chargement…'}</Vide>}</div>)}
    </Carte>
  );
}
