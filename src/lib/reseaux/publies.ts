// Reels already published, with their public figures. Copied from Metricool on RELEVE; asked again on request.
import type { Theme } from './types';
export const RELEVE = '2027-01-01';
export const ABONNES = { Instagram: 1073, Facebook: 746, TikTok: 359 };
interface Chiffres { vues: number; aimes: number; lien: string; partages?: number; gardes?: number; secondes?: number }
export interface Publie { date: string; titre: string; theme: Theme; vignette: string; facebook?: Chiffres; instagram?: Chiffres }
export const PUBLIES: Publie[] = [
  { date: '2026-08-13', titre: 'Faucardage avec ramassage, myriophylle', theme: 'faucardage', vignette: 'vignettes/20260813.jpg', facebook: { vues: 52069, aimes: 352, lien: 'https://www.facebook.com/reel/1612189547100734/' }, instagram: { vues: 12974, aimes: 67, partages: 5, gardes: 4, secondes: 8.1, lien: 'https://www.instagram.com/reel/Db-bng_IcHi/' } },
  { date: '2026-05-19', titre: 'Faucardage des plantes invasives', theme: 'faucardage', vignette: 'vignettes/20260519.jpg', instagram: { vues: 9677, aimes: 87, partages: 13, gardes: 12, secondes: 6.7, lien: 'https://www.instagram.com/reel/DYhxdc-IoFW/' } },
  { date: '2026-05-13', titre: 'Aspiration de la vase dans les douves', theme: 'aspiration', vignette: 'vignettes/20260513.jpg', facebook: { vues: 125657, aimes: 687, lien: 'https://www.facebook.com/reel/1858243514848798/' }, instagram: { vues: 1940132, aimes: 7167, partages: 626, gardes: 883, secondes: 10.8, lien: 'https://www.instagram.com/reel/DYSwI3poJlT/' } },
  { date: '2026-05-07', titre: 'Étang très envasé, curage par aspiration', theme: 'aspiration', vignette: 'vignettes/20260507.jpg', facebook: { vues: 61924, aimes: 227, lien: 'https://www.facebook.com/reel/1698352831514067/' }, instagram: { vues: 216143, aimes: 960, partages: 48, gardes: 71, secondes: 10.7, lien: 'https://www.instagram.com/reel/DYCh4sio01u/' } },
  { date: '2026-04-18', titre: 'Mare et nénuphars à la mini-pelle', theme: 'pelle', vignette: 'vignettes/20260418.jpg', facebook: { vues: 1993, aimes: 11, lien: 'https://www.facebook.com/reel/2294908044369692/' }, instagram: { vues: 5370, aimes: 39, partages: 3, gardes: 1, secondes: 9.8, lien: 'https://www.instagram.com/reel/DXRlV8uI8kJ/' } },
  { date: '2026-03-26', titre: 'Faucardage : on ramasse et on évacue', theme: 'faucardage', vignette: 'vignettes/20260326.jpg', facebook: { vues: 51108, aimes: 151, lien: 'https://www.facebook.com/reel/1282843320617755/' } },
  { date: '2026-03-05', titre: 'Curage par aspiration d\'un étang', theme: 'aspiration', vignette: 'vignettes/20260305.jpg', facebook: { vues: 49351, aimes: 177, lien: 'https://www.facebook.com/reel/903762242282724/' }, instagram: { vues: 8630, aimes: 84, partages: 4, gardes: 6, secondes: 9.7, lien: 'https://www.instagram.com/reel/DVgKdeXiEYa/' } },
  { date: '2026-03-03', titre: 'Curage d\'une rivière', theme: 'aspiration', vignette: 'vignettes/20260303.jpg', facebook: { vues: 3573, aimes: 38, lien: 'https://www.facebook.com/reel/905528832261983/' }, instagram: { vues: 6213, aimes: 28, partages: 0, gardes: 0, secondes: 6.3, lien: 'https://www.instagram.com/reel/DVbwfRGiETL/' } },
  { date: '2026-02-27', titre: 'Étrépage d\'une zone humide', theme: 'pelle', vignette: 'vignettes/20260227.jpg', facebook: { vues: 1370, aimes: 17, lien: 'https://www.facebook.com/reel/4457336537925184/' }, instagram: { vues: 3942, aimes: 22, partages: 2, gardes: 2, secondes: 6.2, lien: 'https://www.instagram.com/reel/DVQdR3uCLrz/' } },
  { date: '2026-01-28', titre: 'Réaménagement de berges', theme: 'berges', vignette: 'vignettes/20260128.jpg', facebook: { vues: 1051, aimes: 12, lien: 'https://www.facebook.com/reel/1151806863695542/' } },
  { date: '2026-01-22', titre: 'Douves d\'un château', theme: 'aspiration', vignette: 'vignettes/20260122.jpg', facebook: { vues: 2111, aimes: 37, lien: 'https://www.facebook.com/reel/890343280213489/' } },
  { date: '2026-01-19', titre: 'Terrassement et aménagement', theme: 'pelle', vignette: 'vignettes/20260119.jpg', facebook: { vues: 1894, aimes: 34, lien: 'https://www.facebook.com/reel/1379943316700601/' } },
  { date: '2025-06-18', titre: 'Faucardage vu du ciel', theme: 'faucardage', vignette: 'vignettes/20250618.jpg', facebook: { vues: 3080, aimes: 47, lien: 'https://www.facebook.com/reel/1915431962578257/' } },
  { date: '2025-06-17', titre: 'Faucardage avec ramassage', theme: 'faucardage', vignette: 'vignettes/20250617.jpg', facebook: { vues: 1894, aimes: 26, lien: 'https://www.facebook.com/reel/1212645546801299/' } },
  { date: '2025-06-03', titre: 'Faucardage avec ramassage', theme: 'faucardage', vignette: 'vignettes/20250603.jpg', facebook: { vues: 1596, aimes: 20, lien: 'https://www.facebook.com/reel/1713213252613831/' } },
  { date: '2025-03-05', titre: 'Étang envahi de nénuphars', theme: 'faucardage', vignette: 'vignettes/20250305.jpg', facebook: { vues: 1283, aimes: 15, lien: 'https://www.facebook.com/reel/1341079267091062/' } },
  { date: '2025-02-26', titre: 'Terrassement', theme: 'pelle', vignette: 'vignettes/20250226.jpg', facebook: { vues: 1321, aimes: 15, lien: 'https://www.facebook.com/reel/651558537554085/' } },
  { date: '2025-02-25', titre: 'Curage de douves', theme: 'aspiration', vignette: 'vignettes/20250225.jpg', facebook: { vues: 2053, aimes: 40, lien: 'https://www.facebook.com/reel/653040570536620/' } },
  { date: '2024-02-21', titre: 'Curage d\'une rivière', theme: 'aspiration', vignette: 'vignettes/20240221.jpg', facebook: { vues: 2970, aimes: 41, lien: 'https://www.facebook.com/reel/349581707912523/' } },
  { date: '2024-02-06', titre: 'Épandage de vase', theme: 'pelle', vignette: 'vignettes/20240206.jpg', facebook: { vues: 1781, aimes: 24, lien: 'https://www.facebook.com/reel/799337282212522/' } },
  { date: '2024-01-17', titre: 'Des glaçons sur l\'étang', theme: 'entreprise', vignette: 'vignettes/20240117.jpg', facebook: { vues: 744, aimes: 5, lien: 'https://www.facebook.com/reel/288607290894526/' } },
  { date: '2024-01-13', titre: 'Curage pour réactiver des sources', theme: 'aspiration', vignette: 'vignettes/20240113.jpg', facebook: { vues: 11957, aimes: 91, lien: 'https://www.facebook.com/reel/220511114450397/' } },
  { date: '2023-10-13', titre: 'Pelle en plaine', theme: 'pelle', vignette: 'vignettes/20231013.jpg', facebook: { vues: 954, aimes: 13, lien: 'https://www.facebook.com/reel/625611249549325/' } },
  { date: '2023-03-03', titre: 'Hortillonnages d\'Amiens', theme: 'aspiration', vignette: 'vignettes/20230303.jpg', facebook: { vues: 3086, aimes: 48, lien: 'https://www.facebook.com/reel/662709379194201/' } },
];
export const vues = (p: Publie) => (p.facebook?.vues ?? 0) + (p.instagram?.vues ?? 0);
const mediane = (l: number[]) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
// Typical Facebook views by subject: the middle value, so that one very popular video does not hide the rest
export function parTheme(liste = PUBLIES): { theme: Theme; nb: number; vues: number }[] {
  const t = new Map<Theme, number[]>(); for (const p of liste) if (p.facebook) t.set(p.theme, [...(t.get(p.theme) ?? []), p.facebook.vues]);
  return [...t].filter(([, l]) => l.length > 1).map(([theme, l]) => ({ theme, nb: l.length, vues: mediane(l) })).sort((a, b) => b.vues - a.vues);
}
