// The sealed plan, the watch list and what the patron did with them, ready to use
import { useCallback, useMemo, useRef, useState } from 'react';
import { useCoffre } from '../lib/coffre';
import { pointsOuverts, suiviDe, type Plan, type Reglages, type Suivi, type Veille } from '../lib/plan';
import { toast, toastError } from '../components/ui/kit';
import { useToday } from './useMetier';

export function useSuiviPlan() {
  const { etat, valeur, modifier } = useCoffre<Suivi>('etat');
  // Shown at once; dropped a moment after the last write, once the stored version has come back
  const [local, setLocal] = useState<Suivi | null>(null), attente = useRef(0);
  const suivi = useMemo(() => local ?? suiviDe(valeur), [local, valeur]);
  const changer = useCallback(async (f: (s: Suivi) => Suivi, ok?: string) => {
    attente.current++;
    setLocal(l => f(l ?? suiviDe(valeur)));
    const fini = (garder: boolean) => { attente.current--; if (!garder) setLocal(null); else setTimeout(() => { if (!attente.current) setLocal(null); }, 1200); };
    try { await modifier(v => f(suiviDe(v))); fini(true); if (ok) toast(ok); return true; }
    catch { fini(false); toastError('Non enregistré. Vérifie la connexion.'); return false; }
  }, [modifier, valeur]);
  const today = useToday();
  // The target comes from what is on screen: a second tap never undoes a write still on its way
  const cocher = useCallback((id: string, ok?: string) => { const fait = !suivi.faits[id]; return changer(s => { const faits = { ...s.faits }; if (fait) faits[id] = s.faits[id] ?? today; else delete faits[id]; return { ...s, faits }; }, ok); }, [changer, today, suivi.faits]);
  const reporter = useCallback((id: string, date: string) => changer(s => ({ ...s, reports: { ...s.reports, [id]: date } }), 'Reporté'), [changer]);
  const regler = useCallback((r: Partial<Reglages>) => changer(s => ({ ...s, reglages: { ...s.reglages, ...r } })), [changer]);
  return { suivi, changer, cocher, reporter, regler, today, pret: etat !== 'chargement' };
}
export type OutilsPlan = ReturnType<typeof useSuiviPlan>;

export function usePlan() {
  const { etat, valeur: plan } = useCoffre<Plan>('plan');
  return { etat, plan, ...useSuiviPlan() };
}
export function useVeille() {
  const { valeur } = useCoffre<Veille>('veille');
  const outils = useSuiviPlan();
  const points = useMemo(() => pointsOuverts(valeur, outils.suivi, outils.today), [valeur, outils.suivi, outils.today]);
  return { veille: valeur, points, ...outils };
}
