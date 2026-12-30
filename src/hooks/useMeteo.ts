import { useEffect, useState } from 'react';
import type { JourMeteo } from '../lib/joursTravail';

export type { JourMeteo };
export interface Heure { ts: string; temp: number; pluie: number; vent: number }
// `jours` starts two days ago (the rain already fallen matters); `heures` covers the next hours
export interface Meteo { temp: number; code: number; vent: number; jours: JourMeteo[]; heures: Heure[]; le: number }

const GARDE_MS = 60 * 60 * 1000, PERIME_MS = 18 * 60 * 60 * 1000;
const lire = (k: string): Meteo | null => { try { const m = JSON.parse(localStorage.getItem(k) ?? 'null') as Meteo | null; return m && Date.now() - m.le < PERIME_MS ? m : null; } catch { return null; } };

// Open-Meteo, no account. The position is rounded to about 10 km: enough for a forecast, not a site address.
// The last forecast is kept on the device: shown at once, and still there without network.
export function useMeteo(lat: number, lon: number): { meteo: Meteo | null; erreur: boolean } {
  const la = lat.toFixed(1), lo = lon.toFixed(1), k = `meteo2_${la}_${lo}`;
  const [s, set] = useState<{ k: string; meteo: Meteo | null; erreur: boolean }>(() => ({ k, meteo: lire(k), erreur: false }));
  useEffect(() => {
    let stale = false;
    const load = () => {
      const m = lire(k);
      if (m) set({ k, meteo: m, erreur: false });
      if (m && Date.now() - m.le < GARDE_MS) return;
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max&timezone=Europe%2FParis&past_days=2&forecast_days=10`)
        .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then(d => {
          const mt: Meteo = {
            le: Date.now(), temp: d.current.temperature_2m, code: d.current.weather_code, vent: d.current.wind_speed_10m,
            jours: d.daily.time.map((date: string, i: number) => ({ date, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], pluie: d.daily.precipitation_sum[i] ?? 0, vent: d.daily.wind_gusts_10m_max[i] ?? 0 })),
            heures: (d.hourly?.time ?? []).map((ts: string, i: number) => ({ ts, temp: d.hourly.temperature_2m[i], pluie: d.hourly.precipitation[i] ?? 0, vent: d.hourly.wind_gusts_10m[i] ?? 0 })).filter((h: Heure) => Date.parse(h.ts) > Date.now() - 36e5 && Date.parse(h.ts) < Date.now() + 36 * 36e5),
          };
          try { localStorage.setItem(k, JSON.stringify(mt)); } catch { /* storage unavailable */ }
          if (!stale) set({ k, erreur: false, meteo: mt });
        }).catch(() => { if (!stale) set(x => ({ k, meteo: x.k === k ? x.meteo : null, erreur: true })); });
    };
    load();
    const t = setInterval(load, 30 * 60 * 1000);
    return () => { stale = true; clearInterval(t); };
  }, [la, lo, k]);
  return s.k === k ? s : { meteo: null, erreur: false };
}
