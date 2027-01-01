// A short vertical video is a list of shots; the same description is previewed, edited and turned into an MP4
import { avecCredit } from './musiques';
export type NomSchema = 'envasement' | 'envase' | 'aspiration' | 'retour' | 'propre' | 'faucardage' | 'mesure' | 'sechage';
export interface Plan {
  duree: number;               // seconds
  media?: string;              // id of the library, or URL of a file the patron added
  debut?: number;              // where the clip starts, seconds
  vitesse?: number;            // 1 = real speed
  cadre?: [number, number];    // point kept in view when cropping, 0..1
  zoom?: [number, number];     // slow move on a photo
  schema?: NomSchema;
  ecran?: { image: string; touche?: [number, number]; film?: true };   // phone with a page of the site, and where the finger taps; film: the page itself is a clip
  fin?: true;                  // closing card with the contact
  titre?: string;              // large hook
  texte?: string;              // caption
  etiquette?: string;          // small label: Avant, Après…
  place?: 'haut' | 'bas';
  son?: boolean;               // keep the sound of the clip
  media2?: string;             // second picture: the screen is split, the first one above
  debut2?: number;
  compte?: true;               // quiz: counts down on the picture
}
// Look of the words: boxes, bare white text, huge capitals, or a picture set on paper
export type Style = 'cartouche' | 'epure' | 'affiche' | 'carnet';
export const STYLES: Record<Style, string> = { cartouche: 'Bandeaux', epure: 'Discret', affiche: 'Gros titres', carnet: 'Carnet' };
export interface Montage { plans: Plan[]; style?: Style; musique?: string }
export const dureeMontage = (m: Montage) => m.plans.reduce((a, p) => a + p.duree, 0);
export function planA(m: Montage, t: number): { plan: Plan; i: number; dans: number; debut: number } {
  let debut = 0;
  for (let i = 0; i < m.plans.length; i++) { const plan = m.plans[i]; if (t < debut + plan.duree || i === m.plans.length - 1) return { plan, i, dans: Math.min(plan.duree, Math.max(0, t - debut)), debut }; debut += plan.duree; }
  return { plan: { duree: 0 }, i: 0, dans: 0, debut: 0 };
}

export type Theme = 'aspiration' | 'faucardage' | 'pelle' | 'berges' | 'broyage' | 'conseil' | 'outil' | 'entreprise';
export const THEMES: Record<Theme, string> = { aspiration: 'Curage par aspiration', faucardage: 'Faucardage', pelle: 'Curage à la pelle', berges: 'Berges', broyage: 'Broyage de roseaux', conseil: 'Conseil', outil: 'Outil du site', entreprise: 'L\'entreprise' };
export type Genre = 'chantier' | 'explication' | 'conseil' | 'promotion';
export const GENRES: Record<Genre, string> = { chantier: 'Chantier filmé', explication: 'Vidéo d\'explication', conseil: 'Conseil', promotion: 'Promotion' };

export type Format = 'boucle' | 'court' | 'histoire' | 'quiz' | 'long' | 'photos';
export const FORMATS: Record<Format, string> = { boucle: 'Boucle', court: 'Courte', histoire: 'Histoire', quiz: 'Quiz', long: 'Longue', photos: 'Photos à faire défiler' };

export interface Proposition {
  id: string;
  titre: string;
  theme: Theme;
  genre: Genre;
  pourquoi: string;            // why it should work, from the results of the accounts
  texte: string;               // Facebook and Instagram
  court: string;               // TikTok
  tags: string;
  mois?: number[];             // months (1-12) when it makes sense; none = all year
  force: number;               // 0..100
  montage: Montage;            // for photos: one shot per picture
  format?: Format;
  photos?: string[];           // ready pictures, instead of a video
  video?: string;              // ready file
  affiche?: string;            // picture of the video
  tiktok?: true;               // short video made for TikTok only
  lot?: string;                // comes from content added by the patron
}
export const texteComplet = (p: Pick<Proposition, 'texte' | 'tags' | 'montage' | 'photos'>) => avecCredit(`${p.texte}\n\n${p.tags}`, p.photos ? undefined : p.montage.musique);
export type Reseau = 'Instagram' | 'Facebook' | 'TikTok';
export const RESEAUX: Reseau[] = ['Instagram', 'Facebook', 'TikTok'];
