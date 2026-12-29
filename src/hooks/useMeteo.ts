import { useEffect, useState } from 'react';

export interface JourMeteo { date: string; code: number; max: number; min: number; pluie: number; vent: number }
export interface Meteo { temp: number; code: number; vent: number; jours: JourMeteo[] }

// Open-Meteo, no account. The position is rounded to about 10 km: enough for a forecast, not a site address.
export function useMeteo(lat: number, lon: number): { meteo: Meteo | null; erreur: boolean } {
  const [s, set] = useState<{ meteo: Meteo | null; erreur: boolean }>({ meteo: null, erreur: false });
  const la = lat.toFixed(1), lo = lon.toFixed(1);
  useEffect(() => {
    let stale = false;
    const load = () => fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=7`)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => {
        if (stale) return;
        set({ erreur: false, meteo: {
          temp: d.current.temperature_2m, code: d.current.weather_code, vent: d.current.wind_speed_10m,
          jours: d.daily.time.map((date: string, i: number) => ({ date, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], pluie: d.daily.precipitation_sum[i], vent: d.daily.wind_gusts_10m_max[i] })),
        } });
      }).catch(() => { if (!stale) set(x => ({ ...x, erreur: true })); });
    load();
    const t = setInterval(load, 30 * 60 * 1000);
    return () => { stale = true; clearInterval(t); };
  }, [la, lo]);
  return s;
}
