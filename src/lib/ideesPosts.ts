import type { Chantier } from '../types';
import { CHANTIER_TYPES } from './constants';
import { getEffectiveEtat } from './etat';

const TAGS: Partial<Record<Chantier['type'], string>> = {
  curage_aspiration: '#curage #drague #étang #zoneshumides', curage_mecanique: '#curage #pelleteuse #étang #fossé', faucardage: '#faucardage #rivière #milieuxaquatiques',
  broyage_chenillette_sans: '#broyage #marais #zoneshumides', broyage_chenillette_avec: '#broyage #marais #zoneshumides', broyage_forestier: '#broyageforestier #entretien', defenses_berges: '#berges #géniecologique #rivière',
};

// Draft texts made from the real jobs; brackets are left for what only the patron knows
export function idees(chantiers: Chantier[]): { titre: string; texte: string }[] {
  const ok = chantiers.filter(c => c.status === 'confirme');
  const cours = ok.find(c => getEffectiveEtat(c) === 'en_cours');
  const fini = ok.filter(c => getEffectiveEtat(c) === 'termine').sort((a, b) => b.dateFin.localeCompare(a.dateFin))[0];
  const venir = ok.filter(c => getEffectiveEtat(c) === 'a_venir').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0];
  const t = (c: Chantier) => CHANTIER_TYPES[c.type]?.label.toLowerCase() ?? 'travaux';
  const lieu = (c: Chantier) => c.lieu || c.adresse?.split(',').pop()?.trim() || '[lieu]';
  return [
    ...(cours ? [{ titre: `En ce moment : ${cours.nom}`, texte: `Chantier de ${t(cours)} en cours à ${lieu(cours)}.\n\n[Ce qu'on voit sur la photo, l'avancement.]\n\n${TAGS[cours.type] ?? '#travaux'} #Vandaele` }] : []),
    ...(fini ? [{ titre: `Avant / après : ${fini.nom}`, texte: `Avant / après : chantier de ${t(fini)} terminé à ${lieu(fini)}.\n\n[Le résultat, ce que ça change pour le site.]\n\nUn étang, un fossé ou des berges à remettre en état ? Contactez-nous : curagevandaele.fr\n\n${TAGS[fini.type] ?? '#travaux'} #Vandaele` }] : []),
    ...(venir ? [{ titre: `Bientôt : ${venir.nom}`, texte: `Prochain départ : chantier de ${t(venir)} à ${lieu(venir)}.\n\n[Les engins qui partent, la préparation.]\n\n${TAGS[venir.type] ?? '#travaux'} #Vandaele` }] : []),
    { titre: 'Un engin à la loupe', texte: 'Zoom sur [engin] : [poids, largeur, ce qu\'il sait faire là où les autres ne passent pas].\n\n#matériel #TP #zoneshumides #Vandaele' },
    { titre: 'Conseil', texte: 'Pourquoi curer un étang ? [Vase, eau qui verdit, poissons qui manquent d\'oxygène : les signes à surveiller.]\n\n#étang #curage #conseil #Vandaele' },
  ];
}

