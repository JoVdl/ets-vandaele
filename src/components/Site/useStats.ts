import { useEffect, useState } from 'react';
import type { SessionOutil, Visite } from '../../lib/statsSite';

export interface Lu { nb: number; le: Date; visites: Visite[]; sessions: SessionOutil[] }
const GARDE = new Map<string, Lu>(); // ten minutes: the same figures are not read again each time the tile is opened
export const compare = (nb: number) => nb <= 30;
// Visits of the last days, twice as far when they are compared. outil: also the use of the estimation tool
export function useStats(uid: string | undefined, nb: number, outil: boolean) {
  const [lu, setLu] = useState<Lu | null>(null), [err, setErr] = useState(''), cle = `${uid}-${nb}-${outil}`;
  useEffect(() => {
    if (!uid) return; let fini = false;
    (async () => {
      const g = GARDE.get(cle); if (g && Date.now() - g.le.getTime() < 6e5) return g;
      const m = await import('../../lib/siteVitrine'), le = new Date(), depuis = (n: number) => new Date(le.getTime() - n * 864e5);
      const [visites, sessions] = await Promise.all([m.lireVisites(depuis(compare(nb) ? nb * 2 : nb)), outil ? m.lireSessions(depuis(nb)) : []]), x = { nb, le, visites, sessions }; GARDE.set(cle, x); return x;
    })().then(x => { if (!fini) { setLu(x); setErr(''); } }).catch(() => { if (!fini) setErr('Statistiques illisibles. Vérifie la connexion.'); });
    return () => { fini = true; };
  }, [uid, nb, outil, cle]);
  return { lu: lu?.nb === nb ? lu : null, err };
}
