// The sealed plan, the watch list and what the patron did with them, ready to use
import { useCallback, useMemo, useState } from 'react';
import { useCoffre } from '../lib/coffre';
import { pointsOuverts, suiviDe, type Plan, type Reglages, type Suivi, type Veille } from '../lib/plan';
import { toast, toastError } from '../components/ui/kit';
import { useToday } from './useMetier';

export function useSuiviPlan() {
  const { valeur, modifier } = useCoffre<Suivi>('etat');
  // Shown at once; replaced by the stored version as soon as it comes back
  const [local, setLocal] = useState<{ base: Suivi | null; v: Suivi } | null>(null);
  const suivi = useMemo(() => (local && local.base === valeur ? local.v : suiviDe(valeur)), [local, valeur]);
  const changer = useCallback(async (f: (s: Suivi) => Suivi, ok?: string) => {
    setLocal(l => ({ base: valeur, v: f(l && l.base === valeur ? l.v : suiviDe(valeur)) }));
    try { await modifier(v => f(suiviDe(v))); if (ok) toast(ok); return true; }
    catch { setLocal(null); toastError('Non enregistré. Vérifie la connexion.'); return false; }
  }, [modifier, valeur]);
  const today = useToday();
  const cocher = useCallback((id: string, ok?: string) => changer(s => { const faits = { ...s.faits }; if (faits[id]) delete faits[id]; else faits[id] = today; return { ...s, faits }; }, ok), [changer, today]);
  const reporter = useCallback((id: string, date: string) => changer(s => ({ ...s, reports: { ...s.reports, [id]: date } }), 'Reporté'), [changer]);
  const regler = useCallback((r: Partial<Reglages>) => changer(s => ({ ...s, reglages: { ...s.reglages, ...r } })), [changer]);
  return { suivi, changer, cocher, reporter, regler, today };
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
