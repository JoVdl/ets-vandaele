// Music of the videos. Every file here may be used by a company, as long as its author is named in the post.
import { racine } from './bibliotheque';
import type { Montage } from './types';
export interface Musique { nom: string; titre: string; bpm?: number }   // bpm: shots are cut on the beat
export const AUTEUR = 'Kevin MacLeod (incompetech.com)';
export const MUSIQUES: Record<string, Musique> = {
  tambours: { nom: 'Tambours, puissant', titre: 'Undaunted', bpm: 95 }, energie: { nom: 'Énergique', titre: 'Nonstop', bpm: 128 }, funk: { nom: 'Funk', titre: 'Funky Chunk', bpm: 115 },
  banjo: { nom: 'Banjo, campagne', titre: 'Still Pickin', bpm: 100 }, swing: { nom: 'Banjo rapide', titre: 'Hillbilly Swing', bpm: 145 }, malice: { nom: 'Malicieux', titre: 'March of the Spoons', bpm: 85 },
  ukulele: { nom: 'Ukulélé, joyeux', titre: 'Carpe Diem', bpm: 96 }, elan: { nom: 'Élan, calme', titre: 'Inspired', bpm: 120 }, detente: { nom: 'Détente', titre: 'Vibing Over Venus', bpm: 94 }, guitare: { nom: 'Guitare douce', titre: 'Evening' },
};
export const fichierMusique = (id: string) => racine(`musiques/${id}.m4a`);
const MARQUE = '🎵 Musique : ';
export const credit = (id?: string) => (id && MUSIQUES[id] ? `${MARQUE}« ${MUSIQUES[id].titre} » (extrait), ${AUTEUR}, licence CC BY 4.0` : '');
// Keeps the author's name in step with the music, without touching the rest of the text
export function avecCredit(texte: string, id?: string): string {
  const t = texte.split('\n').filter(l => !l.startsWith(MARQUE)).join('\n').trimEnd(), c = credit(id); return c ? `${t}\n\n${c}` : t;
}
// Lengths rounded to whole beats, so that the picture changes on the music
export function caler(m: Montage): Montage {
  const bpm = m.musique && MUSIQUES[m.musique]?.bpm; if (!bpm) return m; const b = 60 / bpm;
  return { ...m, plans: m.plans.map(p => ({ ...p, duree: Math.round(Math.max(1, Math.round(p.duree / b)) * b * 1000) / 1000 })) };
}

// Tracks Instagram lets a company use, found through Metricool. Only Instagram plays them, from their first second.
export interface Titre { id: string; titre: string; artiste: string; genre: string }
export const INSTAGRAM: Titre[] = [
  { id: '1276293710124582', titre: 'Landscapes (Instrumental)', artiste: 'Alex Blue', genre: 'Country' },
  { id: '1018682932882496', titre: 'Made It Out (Instrumental)', artiste: 'Robin-Huws', genre: 'Country' },
  { id: '2249484511917953', titre: 'Life Is Good (Instrumental)', artiste: 'Jonny Houlihan', genre: 'Country' },
  { id: '536113000332712', titre: 'Hometown', artiste: 'Global Genius', genre: 'Country' },
  { id: '1781482885196088', titre: 'Gotta Go Faster', artiste: 'Kolektivo', genre: 'Épique' },
  { id: '1744948239772680', titre: 'Greatness', artiste: 'Jordan Olmos', genre: 'Épique' },
  { id: '920231970522157', titre: 'Open Air', artiste: 'Tokay', genre: 'Épique' },
  { id: '263212660001549', titre: 'It\'s All Good (Instrumental)', artiste: 'Global Genius', genre: 'Rythmé' },
  { id: '4319336215018695', titre: 'This What We Doin (Instrumental)', artiste: 'Sbvce', genre: 'Rythmé' },
  { id: '1060743318649873', titre: 'Climb', artiste: 'Maxsickboy', genre: 'Rythmé' },
  { id: '619028247864759', titre: 'Lazy River', artiste: 'Phury', genre: 'Acoustique' },
  { id: '1811160616915036', titre: 'Warm Memories', artiste: 'Vestevent', genre: 'Acoustique' },
];
