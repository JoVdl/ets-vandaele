// Data shared by several tools
import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import type { Chantier } from '../types';
import type { SuiviSession } from '../types/suivi';
import type { FicheClient } from '../lib/clients';
import type { Chiffrage } from '../lib/chiffrage';
import type { SaisieHeures } from '../lib/heures';
import { cleClient, nomClient } from '../lib/clients';
import { DELAI_JOURS } from '../lib/factures';
import { computeBilling } from '../lib/billing';
import { useCollection } from './useCollection';
import { fetchAllChantierSessions } from './useSuiviSessions';

export const useClients = () => useCollection<FicheClient>('clients');
export const useChiffrages = () => useCollection<Chiffrage>('chiffrages');
export const useSaisies = () => useCollection<SaisieHeures>('heures');

// Today, refreshed when the app comes back to the screen the next morning
export function useToday(): string {
  const [today, setToday] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  useEffect(() => {
    const f = () => setToday(format(new Date(), 'yyyy-MM-dd'));
    const t = setInterval(f, 60000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, []);
  return today;
}

export function useDelai(fiches: FicheClient[]) {
  return useMemo(() => {
    const m = new Map(fiches.filter(f => f.delaiJours).map(f => [cleClient(f.nom), f.delaiJours!]));
    return (c: Chantier) => m.get(cleClient(nomClient(c) ?? '')) ?? DELAI_JOURS;
  }, [fiches]);
}

// Recorded sessions of the given chantiers; fetched again only when the list of chantiers changes
export function useSessionsDe(chantiers: Chantier[]): Record<string, SuiviSession[]> {
  const [map, setMap] = useState<Record<string, SuiviSession[]>>({});
  const ids = chantiers.map(c => c.id).sort().join(',');
  useEffect(() => {
    if (!ids) return;
    let stale = false;
    Promise.all(ids.split(',').map(async id => [id, await fetchAllChantierSessions(id)] as const))
      .then(p => { if (!stale) setMap(Object.fromEntries(p)); }).catch(() => { /* offline — keep last */ });
    return () => { stale = true; };
  }, [ids]);
  return map;
}

// Amount earned (tax included) on the chantiers billed pro rata of the hours
export function useFacturable(chantiers: Chantier[]) {
  const suivis = useMemo(() => chantiers.filter(c => c.facturation?.prorata), [chantiers]);
  const sessions = useSessionsDe(suivis);
  return useMemo(() => (c: Chantier) => (c.facturation?.prorata && sessions[c.id] ? computeBilling(c, sessions[c.id]).facturable : undefined), [sessions]);
}
