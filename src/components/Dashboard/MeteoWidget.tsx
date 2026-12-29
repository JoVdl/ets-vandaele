import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun, Wind, Droplets } from 'lucide-react';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMeteo } from '../../hooks/useMeteo';
import { MUTED, Pill } from '../ui/kit';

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

export default function MeteoWidget({ lat, lon, lieu, compact = false }: { lat: number; lon: number; lieu: string; compact?: boolean }) {
  const { meteo, erreur } = useMeteo(lat, lon);
  if (!meteo) return <p className={`text-[13px] ${MUTED}`}>{erreur ? 'Météo indisponible' : 'Chargement…'}</p>;
  const now = ciel(meteo.code), jours = meteo.jours;
  if (compact) return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2"><now.Icon size={26} style={{ color: now.c }} /><p className="text-2xl font-bold tracking-tight tabular-nums">{Math.round(meteo.temp)}°</p></div>
      <p className={`text-xs ${MUTED} truncate`}>{lieu}</p>
      <ul className="mt-2 space-y-1">{jours.slice(1, 4).map(j => { const s = ciel(j.code); return <li key={j.date} className="flex items-center gap-1.5 text-xs tabular-nums"><span className="w-7 capitalize">{format(new Date(`${j.date}T12:00`), 'EEE', { locale: fr }).replace('.', '')}</span><s.Icon size={14} style={{ color: s.c }} /><span className="flex-1">{Math.round(j.max)}°</span>{j.pluie >= 0.5 && <span className="text-[#0A5BD6]">{Math.round(j.pluie)} mm</span>}</li>; })}</ul>
    </div>
  );
  return (
    <>
      <div className="flex items-center gap-4 mb-4"><now.Icon size={48} style={{ color: now.c }} /><div><p className="text-4xl font-bold tracking-tight tabular-nums">{Math.round(meteo.temp)}°</p><p className={`text-sm ${MUTED}`}>{now.label}, {lieu}</p></div></div>
      <ul className="divide-y divide-black/[0.07]">{jours.map(j => { const s = ciel(j.code), d = new Date(`${j.date}T12:00`); return (
        <li key={j.date} className="flex items-center gap-3 py-2.5 text-sm tabular-nums">
          <span className="w-24 font-medium capitalize">{isToday(d) ? "Aujourd'hui" : format(d, 'EEEE', { locale: fr })}</span><s.Icon size={20} style={{ color: s.c }} />
          <span className="w-16">{Math.round(j.max)}° <span className={MUTED}>{Math.round(j.min)}°</span></span>
          <span className="flex items-center gap-1 w-16 text-[#0A5BD6]"><Droplets size={13} />{j.pluie < 0.5 ? 0 : Math.round(j.pluie)} mm</span><span className={`flex items-center gap-1 flex-1 ${MUTED}`}><Wind size={13} />{Math.round(j.vent)} km/h</span>
          {(j.pluie >= 10 || j.vent >= 60 || j.min <= -2) && <Pill tone="orange">{j.vent >= 60 ? 'Vent fort' : j.pluie >= 10 ? 'Forte pluie' : 'Gel'}</Pill>}
        </li>); })}</ul>
      <p className={`text-xs ${MUTED} mt-3`}>Prévisions Open-Meteo, rafales maximales.</p>
    </>
  );
}
