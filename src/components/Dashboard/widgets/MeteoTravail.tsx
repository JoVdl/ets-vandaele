import { useMemo, useState } from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from 'lucide-react';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Chantier } from '../../../types';
import { useMeteo } from '../../../hooks/useMeteo';
import { DEPOT_LAT, DEPOT_LON } from '../../../lib/constants';
import { getEffectiveEtat } from '../../../lib/etat';
import { milieuDe, MILIEUX, verdict, type Milieu, type Verdict } from '../../../lib/joursTravail';
import Segmented from '../../ui/Segmented';
import { MUTED, num, Pill } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

function ciel(code: number) {
  if (code === 0) return { Icon: Sun, label: 'Grand soleil', c: '#F59E0B' };
  if (code <= 2) return { Icon: CloudSun, label: 'Éclaircies', c: '#D98A06' };
  if (code === 3) return { Icon: Cloud, label: 'Couvert', c: '#6B7F8C' };
  if (code <= 48) return { Icon: CloudFog, label: 'Brouillard', c: '#6B7F8C' };
  if (code <= 57) return { Icon: CloudDrizzle, label: 'Bruine', c: '#2E86C1' };
  if (code <= 67 || (code >= 80 && code <= 82)) return { Icon: CloudRain, label: 'Pluie', c: '#1E78C8' };
  if (code <= 86) return { Icon: CloudSnow, label: 'Neige', c: '#5AA7D6' };
  return { Icon: CloudLightning, label: 'Orage', c: '#7C5CD6' };
}
const PASTILLE: Record<Verdict['niveau'], { fond: string; mot: string; tone: 'green' | 'orange' | 'red' }> = { bon: { fond: 'bg-[#34C759]', mot: 'Bon', tone: 'green' }, moyen: { fond: 'bg-[#FF9500]', mot: 'Limite', tone: 'orange' }, mauvais: { fond: 'bg-[#E0231C]', mot: 'Non', tone: 'red' } };
const jourCourt = (d: string) => format(new Date(`${d}T12:00`), 'EEE', { locale: fr }).replace('.', '');

export default function MeteoTravail({ chantiers, today, o }: { chantiers: Chantier[]; today: string; o: Ouverture }) {
  // Jobs under way first, then the next ones, then the depot
  const lieux = useMemo(() => [...chantiers.filter(c => c.status === 'confirme' && c.latitude != null && c.longitude != null && c.dateFin >= today && getEffectiveEtat(c) !== 'termine').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)).slice(0, 5).map(c => ({ id: c.id, nom: c.nom, lat: c.latitude!, lon: c.longitude!, milieu: milieuDe(c.type), debut: c.dateDebut })), { id: 'depot', nom: 'Tortefontaine', lat: DEPOT_LAT, lon: DEPOT_LON, milieu: 'terre' as Milieu, debut: '' }], [chantiers, today]);
  const [choix, setChoix] = useState<string | null>(null), [force, setForce] = useState<Milieu | null>(null);
  const L = lieux.find(l => l.id === choix) ?? lieux[0], milieu = force ?? L.milieu, { meteo, erreur } = useMeteo(L.lat, L.lon);
  const jours = meteo?.jours.filter(j => j.date >= today) ?? [], v = (d: string) => verdict(meteo!.jours, d, milieu), now = meteo && ciel(meteo.code);
  const [maintenant] = useState(() => Date.now() - 36e5), pluie = meteo?.heures.find(h => h.pluie >= 0.3 && Date.parse(h.ts) > maintenant), bons = jours.filter(j => v(j.date)?.niveau === 'bon');
  return (
    <Carte id="meteo" title="Météo du chantier" icon={CloudSun} tone="teal" o={o} detail={!meteo ? <Vide>{erreur ? 'Le service météo ne répond pas. Nouvel essai dans 30 minutes.' : 'Chargement…'}</Vide> : <>
      <div className="overflow-x-auto pb-1 mb-3"><Segmented light value={L.id} onChange={x => { setChoix(x); setForce(null); }} options={lieux.map(l => ({ value: l.id, label: l.nom.length > 28 ? `${l.nom.slice(0, 27)}…` : l.nom }))} /></div>
      <div className="flex items-center gap-4 mb-4">{now && <now.Icon size={52} style={{ color: now.c }} />}<div><p className="text-4xl font-bold tracking-tight tabular-nums">{Math.round(meteo.temp)}°</p><p className={`text-sm ${MUTED}`}>{now?.label}, vent {Math.round(meteo.vent)} km/h</p></div></div>
      <p className="rounded-2xl bg-black/[0.04] p-3.5 text-sm mb-4">{pluie ? <>Pluie prévue vers <b>{format(new Date(pluie.ts), "HH'h'", { locale: fr })}</b>{isToday(new Date(pluie.ts)) ? '' : ` ${format(new Date(pluie.ts), 'EEEE', { locale: fr })}`}.</> : 'Pas de pluie dans les 36 heures.'} {bons.length ? <>Meilleurs jours : <b>{bons.slice(0, 4).map(b => format(new Date(`${b.date}T12:00`), 'EEEE', { locale: fr })).join(', ')}</b>.</> : 'Aucun jour vraiment favorable dans les 10 jours.'}</p>
      <div className="mb-2"><Segmented light value={milieu} onChange={setForce} options={(Object.keys(MILIEUX) as Milieu[]).map(m => ({ value: m, label: MILIEUX[m] }))} /></div>
      <ul className="divide-y divide-black/[0.07]">{jours.map(j => { const s = ciel(j.code), d = new Date(`${j.date}T12:00`), x = v(j.date); return (
        <li key={j.date} className="flex items-center gap-3 py-2.5 text-sm tabular-nums"><span className="w-[84px] font-medium capitalize">{isToday(d) ? 'Aujourd\'hui' : format(d, 'EEEE d', { locale: fr })}</span><s.Icon size={20} style={{ color: s.c }} className="flex-shrink-0" /><span className="w-14">{Math.round(j.max)}° <span className={MUTED}>{Math.round(j.min)}°</span></span>
          <span className={`flex-1 min-w-0 text-[13px] ${MUTED}`}>{x?.raison}</span>{x && <Pill tone={PASTILLE[x.niveau].tone}>{PASTILLE[x.niveau].mot}</Pill>}</li>); })}</ul>
      <p className={`text-xs ${MUTED} mt-3`}>Sur l'eau : vent et gel. À terre : vent et pluie tombée sur trois jours. Prévisions Open-Meteo de {format(new Date(meteo.le), 'HH:mm')}.</p>
    </>}>
      {!meteo ? <Vide>{erreur ? 'Météo indisponible' : 'Chargement…'}</Vide> : (
        <div className="h-full flex flex-col">
          <div className="flex items-center gap-2.5">{now && <now.Icon size={28} style={{ color: now.c }} />}<p className="text-2xl font-bold tracking-tight tabular-nums">{Math.round(meteo.temp)}°</p><p className={`text-xs ${MUTED} min-w-0 flex-1 truncate text-right`}>{L.nom}</p></div>
          <ul className="grid grid-cols-5 gap-1 mt-2.5 text-center">{jours.slice(0, 5).map(j => { const s = ciel(j.code), x = v(j.date); return <li key={j.date} title={x?.raison} className="text-xs tabular-nums"><span className="block capitalize">{jourCourt(j.date)}</span><s.Icon size={18} style={{ color: s.c }} className="mx-auto my-1" /><span className="block font-semibold">{Math.round(j.max)}°</span><span className={`block text-[11px] ${j.pluie >= 0.5 ? 'text-[#0A5BD6]' : MUTED}`}>{j.pluie >= 0.5 ? `${num(j.pluie)} mm` : 'sec'}</span>{x && <span role="img" aria-label={PASTILLE[x.niveau].mot} className={`block h-1.5 rounded-full mt-1.5 mx-1 ${PASTILLE[x.niveau].fond}`} />}</li>; })}</ul>
          {(() => { const x = v(today); return x && <p className="text-xs mt-2 truncate"><b>{x.niveau === 'bon' ? 'Bon pour travailler.' : x.niveau === 'moyen' ? 'Travail possible.' : 'Déconseillé.'}</b> <span className={MUTED}>{x.raison}</span></p>; })()}
        </div>)}
    </Carte>
  );
}
