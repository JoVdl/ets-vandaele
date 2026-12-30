import { useCallback, useEffect, useMemo, useState } from 'react';
import { chargerAvis, type Avis } from '../lib/marches';
import { ecartJours, plusJours } from '../lib/factures';
import { lireCle } from '../lib/coffre';
import { toastError } from '../components/ui/kit';
import { useRelances } from './useRelances';
import { useSuiviPlan } from './usePlan';

export type EtatMarche = 'etudier' | 'repondu' | 'ecarte';
export function useMarches() {
  const [r, setR] = useState<{ le: number; avis: Avis[] } | null>(null), [erreur, setErreur] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const o = useSuiviPlan(), { items: relances, add } = useRelances();
  const charger = useCallback(async (force = false) => { setBusy(true); setErreur(null); try { setR(await chargerAvis(force)); } catch (e) { setErreur(e instanceof Error ? e.message : 'Marchés indisponibles'); } finally { setBusy(false); } }, []);
  useEffect(() => { charger(); }, [charger]); // eslint-disable-line react-hooks/set-state-in-effect
  const { suivi, changer, today } = o;
  const avis = useMemo(() => (r?.avis ?? []).filter(a => a.limite.slice(0, 10) >= today).sort((a, b) => b.score - a.score || a.limite.localeCompare(b.limite)), [r, today]);
  // A tender to study also gets a reminder one week before its deadline
  const poser = async (a: Pick<Avis, 'id' | 'objet' | 'acheteur' | 'limite' | 'url'>, etat: EtatMarche | null) => {
    if (!lireCle()) { toastError('Ouvre d\'abord ton lien privé, dans Plan'); return; }
    const ok = await changer(s => { const marches = { ...s.marches }; if (etat) marches[a.id] = { ...(marches[a.id]?.pieces ? { pieces: marches[a.id].pieces } : {}), etat, le: today, objet: a.objet.slice(0, 300), acheteur: a.acheteur, limite: a.limite, url: a.url }; else delete marches[a.id]; return { ...s, marches }; }, etat === 'etudier' ? 'À étudier, avec un rappel avant la date limite' : etat === 'repondu' ? 'Réponse envoyée, bravo' : etat === 'ecarte' ? 'Écarté' : undefined);
    const sujet = `Appel d'offres ${a.id}, à rendre le ${a.limite.slice(8, 10)}/${a.limite.slice(5, 7)}`;
    if (ok && etat === 'etudier' && !relances.some(x => x.sujet === sujet)) { const j = plusJours(a.limite.slice(0, 10), -7); await add({ client: a.acheteur.slice(0, 60), sujet, dateRappel: j > today ? j : today, statut: 'a_faire', creeLe: new Date().toISOString() }).catch(() => undefined); }
  };
  const piece = (id: string, p: string) => changer(s => { const m = s.marches[id]; if (!m) return s; const x = m.pieces ?? []; return { ...s, marches: { ...s.marches, [id]: { ...m, pieces: x.includes(p) ? x.filter(y => y !== p) : [...x, p] } } }; });
  const jours = (a: { limite: string }) => ecartJours(today, a.limite.slice(0, 10));
  return { avis, le: r?.le, erreur, busy, charger, etats: suivi.marches, poser, piece, jours, today };
}
