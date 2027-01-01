// Test on Instagram: one video out of two goes with a track of the Instagram library, the other keeps its own music
import type { Post } from '../../hooks/usePosts';
import { evenements, plus } from './calendrier';
import { INSTAGRAM } from './musiques';
import type { Prevu } from './programme';
import { PUBLIES } from './publies';

const GENRE: Record<string, string> = { banjo: 'Country', swing: 'Country', ukulele: 'Country', tambours: 'Épique', energie: 'Épique', funk: 'Rythmé', malice: 'Rythmé', elan: 'Acoustique', detente: 'Acoustique', guitare: 'Acoustique' };
type Lu = Pick<Post, 'auto' | 'video' | 'plateformes' | 'sonInstagram'>;
const compte = (p: Lu) => !!p.auto && !!p.video && p.plateformes.includes('Instagram');
// Track of each suggested video, '' for its own music. Two days are kept to send it again if Instagram refuses the track.
export function sonsDuTest(prevus: Prevu[], posts: Lu[], today: string): Record<string, string> {
  const faits = posts.filter(compte), out: Record<string, string> = {}, usage = new Map<string, number>(); let ecart = 0;
  for (const p of faits) { if (p.sonInstagram) { ecart--; usage.set(p.sonInstagram, (usage.get(p.sonInstagram) ?? 0) + 1); } else ecart++; }
  for (const { date, proposition: p } of prevus) {
    if (p.tiktok || p.photos || !p.video) continue;
    const choix = ecart > 0 && date >= plus(today, 2) ? INSTAGRAM.filter(t => t.genre === GENRE[p.montage.musique ?? '']).sort((a, b) => (usage.get(a.id) ?? 0) - (usage.get(b.id) ?? 0))[0]?.id ?? '' : '';
    out[p.id] = choix; if (choix) { ecart--; usage.set(choix, (usage.get(choix) ?? 0) + 1); } else ecart++;
  }
  return out;
}
const milieu = (l: number[]) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
export interface Cote { nb: number; mesures: number; vues: number | null }
// Approved videos on each side, and the usual Instagram views of those whose figures are known
export function bilanSon(posts: Post[], now: Date, publies = PUBLIES): { catalogue: Cote; origine: Cote } {
  const l = evenements(posts.filter(compte), [], now, publies).filter(e => e.post), cote = (avec: boolean): Cote => { const x = l.filter(e => !!e.post!.sonInstagram === avec), v = x.flatMap(e => e.publie?.instagram?.vues ?? []); return { nb: x.length, mesures: v.length, vues: milieu(v) }; };
  return { catalogue: cote(true), origine: cote(false) };
}
