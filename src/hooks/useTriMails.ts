import { useCallback, useSyncExternalStore } from 'react';
import type { Categorie, Tri } from '../lib/mails';

// Senders sorted by hand, kept on this device and shared between the tile and the full list
const CLE = 'mails_tri', abonnes = new Set<() => void>(); let texte = '', tri: Tri = {};
const lire = () => { let t = ''; try { t = localStorage.getItem(CLE) ?? ''; } catch { /* storage unavailable */ } if (t !== texte) { texte = t; try { tri = JSON.parse(t || '{}') as Tri; } catch { tri = {}; } } return tri; };
export function useTriMails() {
  const t = useSyncExternalStore(f => { abonnes.add(f); return () => abonnes.delete(f); }, lire);
  const ranger = useCallback((qui: string, c: Categorie) => { try { localStorage.setItem(CLE, JSON.stringify({ ...lire(), [qui]: c })); } catch { /* storage unavailable */ } abonnes.forEach(f => f()); }, []);
  return { tri: t, ranger };
}
