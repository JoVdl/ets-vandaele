// Clips and photos of real jobs, already public on curagevandaele.fr, plus pages of the site. Files in public/reseaux
import type { Theme } from './types';
export interface Media { type: 'video' | 'photo' | 'ecran'; fichier: string; titre: string; theme: Theme; duree?: number }
export const racine = (f: string) => `${import.meta.env.BASE_URL}${f.startsWith('logo-') ? '' : 'reseaux/'}${f}`;
export const LOGO = 'logo-vandaele.svg';
const v = (f: string, titre: string, theme: Theme, duree: number): Media => ({ type: 'video', fichier: `clips/${f}.mp4`, titre, theme, duree });
const p = (f: string, titre: string, theme: Theme): Media => ({ type: 'photo', fichier: `photos/${f}.jpg`, titre, theme });
const e = (f: string, titre: string): Media => ({ type: 'ecran', fichier: `ecrans/${f}.jpg`, titre, theme: 'outil' });
export const BIBLIOTHEQUE: Record<string, Media> = {
  'drague-douves': v('drague-douves', 'La drague dans les douves', 'aspiration', 13), 'drague-etang': v('drague-etang', 'La drague sur l\'étang', 'aspiration', 10.9), 'sortie-vase': v('sortie-vase', 'La vase sort du tuyau', 'aspiration', 11.9),
  tuyau: v('tuyau', 'Le tuyau, de l\'étang au bassin', 'aspiration', 12.5), 'eau-claire': v('eau-claire', 'L\'eau claire repart', 'aspiration', 4.1), 'douve-arbres': v('douve-arbres', 'La drague entre les arbres', 'aspiration', 6.4),
  'faucardage-bateau': v('faucardage-bateau', 'Le bateau faucardeur, avant et après', 'faucardage', 11.5), 'faucardage-drone': v('faucardage-drone', 'Le bateau vu du ciel', 'faucardage', 14), roseaux: v('roseaux', 'La chenillette dans les roseaux', 'broyage', 18.6),
  pelle: v('pelle', 'La pelle dans l\'étang vidé', 'pelle', 14.2), 'broyage-forestier': v('broyage-forestier', 'Broyage à la pelle', 'broyage', 11), terrassement: v('terrassement', 'Terrassement', 'pelle', 18.2),
  'assec-1': p('assec-1', 'Étang vidé, début', 'pelle'), 'assec-2': p('assec-2', 'Étang vidé, fond propre', 'pelle'), 'assec-3': p('assec-3', 'La pelle trace le fond', 'pelle'), 'pelle-dumper': p('pelle-dumper', 'Pelle et dumper', 'pelle'), 'pelle-vase': p('pelle-vase', 'La pelle dans la vase', 'pelle'), 'pelle-chargement': p('pelle-chargement', 'Chargement', 'pelle'),
  'berge-battage': p('berge-battage', 'Pose des palplanches', 'berges'), 'palplanche-fixation': p('palplanche-fixation', 'Fixation', 'berges'), 'palplanche-remblai': p('palplanche-remblai', 'Remblai derrière la berge', 'berges'), 'berge-bois': p('berge-bois', 'Berge tenue', 'berges'), 'berge-finie': p('berge-finie', 'Berge terminée', 'berges'),
  bassin: p('bassin', 'Bassin rempli de vase', 'aspiration'), 'bassin-nivele': p('bassin-nivele', 'Bassin remis à plat', 'aspiration'), lagune: p('lagune', 'Curage d\'une lagune', 'aspiration'), nenuphars: p('nenuphars', 'Étang couvert de nénuphars', 'faucardage'),
  'histoire-pelle': p('histoire-pelle', 'Archive : la pelle', 'entreprise'), 'histoire-drague': p('histoire-drague', 'Archive : la drague', 'entreprise'), hero: p('hero', 'Pelle au lever du jour', 'pelle'),
  'outil-zone': v('outil-zone', 'Outil filmé : le plan d\'eau', 'outil', 3.2), 'outil-prob': v('outil-prob', 'Outil filmé : le problème', 'outil', 3.2), 'outil-adresse': v('outil-adresse', 'Outil filmé : la commune', 'outil', 4.2), 'outil-carte': v('outil-carte', 'Outil filmé : l\'étang se mesure', 'outil', 6), 'outil-vase': v('outil-vase', 'Outil filmé : l\'épaisseur de vase', 'outil', 4.4), 'outil-prix': v('outil-prix', 'Outil filmé : le prix', 'outil', 4.6),
  'ecran-zone': e('zone', 'Outil : le type de plan d\'eau'), 'ecran-probleme': e('probleme', 'Outil : le problème'), 'ecran-travaux': e('travaux', 'Outil : les travaux'), 'ecran-carte': e('carte', 'Outil : la carte'), 'ecran-vase': e('vase', 'Outil : l\'épaisseur de vase'),
};
