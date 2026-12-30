import { useCallback, useEffect, useRef, useState } from 'react';
import { jetonRobot } from '../lib/robotAcces';
import type { usePlan } from './usePlan';
import { adresseValide, champs, interpreter, lireEtangs, type Brut, type Direct, type EtangRobot } from '../lib/robotDirect';

// Reads the robot often while it talks, rarely when it is off, never when the screen is hidden
export function useRobot(p: ReturnType<typeof usePlan>, actif = true, etangs = false) {
  const base = actif ? p.plan?.robot.direct : undefined, dernierP = useRef(p); useEffect(() => { dernierP.current = p; });
  const entete = useCallback(async (): Promise<Record<string, string>> => { const { plan, suivi, changer, pret } = dernierP.current; if (!pret) return {}; const j = await jetonRobot(plan?.robot.cle, suivi.robotAcces, a => changer(s => (s.robotAcces ? s : { ...s, robotAcces: a }))); return j ? { Authorization: `Bearer ${j}` } : {}; }, []);
  const [d, setD] = useState<Direct | null>(null), [erreur, setErreur] = useState(false), [liste, setListe] = useState<EtangRobot[] | null>(null), ok = adresseValide(base), dernier = useRef<{ t: Brut; vu: string } | null>(null);
  const lire = useCallback(async () => {
    const r = await fetch(`${base}/aquabot_telemetry/robot1`, { signal: AbortSignal.timeout(12000), cache: 'no-store', headers: await entete() }); if (!r.ok) throw new Error(String(r.status));
    const x = await r.json(); dernier.current = { t: champs(x.fields), vu: x.updateTime };
    // the server's own clock, so that a phone set wrong does not show the robot as off
    const ici = Date.now(), serveur = Date.parse(r.headers.get('date') ?? '') || ici, v = interpreter(dernier.current.t, x.updateTime, Math.abs(serveur - ici) > 5000 ? serveur : ici); setD(v); setErreur(false); return v.enLigne;
  }, [base, entete]);
  useEffect(() => {
    if (!ok) return; let fini = false, t: ReturnType<typeof setTimeout> | undefined;
    const tour = async () => { clearTimeout(t); if (fini || document.hidden) return; let attente = 45000; try { if (await lire()) attente = 4000; } catch { if (!fini) setErreur(true); } if (!fini) t = setTimeout(tour, attente); };
    tour(); document.addEventListener('visibilitychange', tour);
    return () => { fini = true; clearTimeout(t); document.removeEventListener('visibilitychange', tour); };
  }, [ok, lire]);
  useEffect(() => { if (!ok || !etangs) return; let fini = false; entete().then(h => fetch(`${base}/aquabot_ponds?pageSize=50&${['name', 'area', 'cellLog'].map(c => `mask.fieldPaths=${c}`).join('&')}`, { signal: AbortSignal.timeout(20000), headers: h })).then(r => r.json()).then(x => { if (!fini) setListe(lireEtangs(x.documents ?? [])); }).catch(() => undefined); return () => { fini = true; }; }, [ok, base, etangs, entete]);
  return { branche: ok, d, erreur, etangs: liste };
}
