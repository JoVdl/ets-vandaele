import { useMemo, useState } from 'react';
import { useChiffrages } from './useMetier';
import { usePlan } from './usePlan';
import { attempt } from '../components/ui/kit';
import type { Chiffrage } from '../lib/chiffrage';
import { chiffrer, PRIX_VIDE, type PrixInternes } from '../lib/chiffrageAuto';
import { avecPrixDuJour, estimationClient } from '../lib/estimationDevis';
import { releveDemande, type Releve } from '../lib/outilSite';
import type { Demande } from '../lib/siteVitrine';

// A survey, or a request of the site, becomes a detailed quote, which then opens
export function useCreerDevis() {
  const { items, add } = useChiffrages(), { plan } = usePlan(), [busy, setBusy] = useState(false);
  const last = useMemo(() => [...items].sort((a, b) => b.majLe.localeCompare(a.majLe)).find(x => x.coutHeure), [items]);
  const prix: PrixInternes = useMemo(() => { const p = plan?.prix ?? PRIX_VIDE; return { ...p, coutHeure: p.coutHeure ?? last?.coutHeure }; }, [plan, last]);
  const garder = async (c: () => Promise<Omit<Chiffrage, 'id'>>, ok: string) => { if (busy) return false; setBusy(true); let id = ''; const r = await attempt(async () => { id = await add(await c()); }, ok); setBusy(false); if (r) location.hash = `devis/${id}`; return r; };
  const creer = (r: Releve | (() => Promise<Releve>), plus: Partial<Chiffrage> = {}) => garder(async () => ({ ...chiffrer(typeof r === 'function' ? await r() : r, prix), ...plus }), 'Devis chiffré, à relire');
  // Calculated again with the prices of today; the range the customer saw stays beside it
  const depuisDemande = (d: Demande) => garder(async () => { const c = chiffrer(await releveDemande(d.donnees), prix); return { ...c, demandeId: d.id, estimation: avecPrixDuJour(estimationClient(d), c.estimation) }; }, 'Devis chiffré, à relire');
  const reprendre = (c: Omit<Chiffrage, 'id'>) => garder(async () => c, 'Devis repris, à relire');
  return { items, prix, busy, creer, depuisDemande, reprendre };
}
export type CreerDevis = ReturnType<typeof useCreerDevis>;
