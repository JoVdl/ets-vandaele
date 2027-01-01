// Publications written and edited in advance, from the real clips of the site and the animated drawings
import type { Plan, Proposition } from './types';
import { racine } from './bibliotheque';
const fin = (titre?: string, texte?: string): Plan => ({ duree: 2.6, fin: true, titre, texte });
const CONTACT = '👉 Estimation gratuite en ligne : curagevandaele.fr\n📞 06 32 44 11 17';
const TAGS = '#etang #curage #vase #entretien #nature';

const LISTE: Proposition[] = [
  {
    id: 'douves-aspiration', titre: 'La drague aspire la vase des douves', theme: 'aspiration', genre: 'chantier', force: 100,
    pourquoi: 'Ces images viennent de ta vidéo à 1,94 million de vues. Nouveau montage : on voit tout de suite la vase qui sort.',
    texte: 'D\'un côté, la vase au fond. De l\'autre, la vase dans le bassin. 💪\n\nLa drague avance, aspire le fond et envoie tout par le tuyau. Pas besoin de vider le plan d\'eau.\n\nVous avez des douves, un étang ou une lagune à curer ?\n' + CONTACT,
    court: 'La vase sort, l\'eau reste. Curage par aspiration, sans vidange.', tags: '#curage #hydrocurage #douves #etang #vase',
    montage: { plans: [{ duree: 3, media: 'sortie-vase', debut: .5, titre: 'Tout ça était au fond de l\'eau' }, { duree: 4, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'La drague aspire la vase' }, { duree: 3.4, media: 'drague-douves', debut: 6.5, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Sans vider le plan d\'eau' }, { duree: 4, media: 'sortie-vase', debut: 5.5, texte: 'La vase part dans un bassin' }, fin('Des douves ou un étang envasés ?')] },
  },
  {
    id: 'explication-aspiration', titre: 'Enlever la vase sans vider l\'étang : comment ça marche', theme: 'aspiration', genre: 'explication', force: 96,
    pourquoi: 'L\'aspiration est ton sujet le plus fort. Le dessin répond à la question que tout le monde se pose, et se garde pour plus tard.',
    texte: 'Comment enlever la vase d\'un étang sans le vider ? 🤔\n\n1️⃣ La drague aspire la vase au fond\n2️⃣ Elle part par un tuyau vers un bassin\n3️⃣ La vase se dépose, l\'eau claire repart dans l\'étang\n4️⃣ Le niveau ne baisse pas\n\nGardez cette vidéo si vous avez un étang à entretenir.\n' + CONTACT,
    court: 'Enlever la vase sans vider l\'étang, expliqué en 25 secondes.', tags: TAGS + ' #explication',
    montage: { plans: [{ duree: 3, schema: 'envase', titre: 'Enlever la vase sans vider l\'étang ?' }, { duree: 4.5, schema: 'aspiration', texte: '1. La drague aspire la vase au fond' }, { duree: 3, media: 'drague-etang', debut: .5, texte: 'En vrai, ça donne ça' }, { duree: 3.2, media: 'sortie-vase', debut: 1, texte: '2. Elle sort dans un bassin' }, { duree: 4.5, schema: 'retour', texte: '3. La vase se dépose, l\'eau claire repart' }, { duree: 2.8, media: 'eau-claire', debut: .4, texte: 'L\'eau qui repart' }, { duree: 3, schema: 'propre', texte: 'L\'étang retrouve sa profondeur' }, fin()] },
  },
  {
    id: 'faucardage-drone', titre: 'Le bateau faucardeur vu du ciel', theme: 'faucardage', genre: 'chantier', force: 90, mois: [3, 4, 5, 6, 7, 8, 9],
    pourquoi: 'Le faucardage avec ramassage fait plus de 50 000 vues sur Facebook quand on voit les plantes remonter.',
    texte: 'Regardez le tapis : tout ce qui est coupé remonte à bord. 🌿\n\nC\'est le faucardage avec ramassage. Les plantes ne restent pas dans l\'eau, donc elles ne pourrissent pas au fond.\n\nUn étang envahi ?\n' + CONTACT,
    court: 'Tout ce qui est coupé remonte à bord. Faucardage avec ramassage.', tags: '#faucardage #etang #plantesaquatiques #entretien #drone',
    montage: { plans: [{ duree: 3.5, media: 'faucardage-drone', debut: 0, titre: 'Regardez ce qui remonte' }, { duree: 4, media: 'faucardage-drone', debut: 4, texte: 'Il coupe et il ramasse' }, { duree: 4, media: 'faucardage-drone', debut: 9, texte: 'Rien ne reste à pourrir dans l\'eau' }, fin('Un étang envahi par les plantes ?')] },
  },
  {
    id: 'outil-estimation', titre: 'Estimer ses travaux depuis son téléphone', theme: 'outil', genre: 'promotion', force: 82,
    pourquoi: 'Montre l\'outil de ton site, étape par étape. C\'est ce qui transforme une vue en demande de devis.',
    texte: 'Combien coûterait le curage de votre étang ? 💧\n\nL\'outil de notre site vous donne une première idée, gratuitement :\n1️⃣ Choisissez votre plan d\'eau\n2️⃣ Indiquez le problème\n3️⃣ Sélectionnez-le sur la carte, la surface se calcule\n4️⃣ Donnez l\'épaisseur de vase\n\nLes montants sont indicatifs, le devis précis suit la visite.\n👉 curagevandaele.fr, rubrique Estimation\n📞 06 32 44 11 17',
    court: 'Estimez vos travaux d\'étang depuis votre téléphone. Gratuit.', tags: '#etang #devis #estimation #curage #berges',
    montage: { plans: [{ duree: 2.6, media: 'drague-etang', debut: 1, titre: 'Combien pour curer votre étang ?' }, { duree: 3, ecran: { image: 'ecran-zone', touche: [.26, .39] }, texte: '1. Choisissez votre plan d\'eau' }, { duree: 3, ecran: { image: 'ecran-probleme', touche: [.26, .55] }, texte: '2. Dites ce qui ne va pas' }, { duree: 3, ecran: { image: 'ecran-travaux', touche: [.26, .6] }, texte: '3. Les travaux sont proposés' }, { duree: 3.6, ecran: { image: 'ecran-carte', touche: [.46, .6] }, texte: '4. La surface se calcule seule' }, { duree: 3, ecran: { image: 'ecran-vase', touche: [.19, .43] }, texte: '5. Donnez l\'épaisseur de vase' }, fin('Essayez, c\'est gratuit', 'Rubrique « Estimation »')] },
  },
  {
    id: 'mesurer-vase', titre: 'Mesurer la vase avec un simple bâton', theme: 'conseil', genre: 'conseil', force: 88,
    pourquoi: 'Une astuce que chacun peut essayer chez soi : le genre de vidéo qu\'on enregistre et qu\'on envoie à un ami.',
    texte: 'Combien de vase dans votre étang ? Un bâton suffit pour avoir une idée. 📏\n\n1️⃣ Posez-le doucement : il s\'arrête sur la vase. Notez la hauteur.\n2️⃣ Enfoncez-le jusqu\'au fond dur. Notez encore.\n➖ La différence, c\'est l\'épaisseur de vase.\n\nFaites-le à plusieurs endroits, du bord au centre. Au-delà d\'environ 20 cm, la vase commence souvent à gêner.\n⚠️ Ne le faites pas seul, et jamais en marchant dans la vase.\n\nDonnez ensuite cette épaisseur à notre outil : curagevandaele.fr',
    court: 'Mesurer la vase de son étang avec un bâton. Essayez !', tags: '#etang #astuce #vase #peche #conseil',
    montage: { plans: [{ duree: 2.8, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], titre: 'Combien de vase dans votre étang ?' }, { duree: 7.5, schema: 'mesure', texte: 'Posez le bâton, puis enfoncez-le jusqu\'au fond dur' }, { duree: 3, schema: 'envase', texte: 'Plus de 20 cm ? La vase gêne souvent' }, { duree: 2.8, ecran: { image: 'ecran-vase', touche: [.19, .43] }, texte: 'Entrez le chiffre dans l\'outil' }, fin('Une première estimation ?')] },
  },
  {
    id: 'suivre-tuyau', titre: 'On suit la vase dans le tuyau', theme: 'aspiration', genre: 'chantier', force: 91,
    pourquoi: 'La caméra suit le tuyau jusqu\'au jet de vase : on reste jusqu\'au bout pour voir ce qui sort.',
    texte: 'Où part la vase quand on cure un étang ? On a suivi le tuyau. 👀\n\nDe la drague au bassin, elle voyage toute seule, parfois sur plusieurs centaines de mètres. Pas de camions sur les berges.\n\n' + CONTACT,
    court: 'On a suivi le tuyau jusqu\'au bout 👀', tags: '#curage #hydrocurage #etang #vase #chantier',
    montage: { plans: [{ duree: 2.5, media: 'tuyau', debut: 0, titre: 'Où part la vase ?' }, { duree: 6.5, media: 'tuyau', debut: 2.5, texte: 'On suit le tuyau' }, { duree: 3, media: 'tuyau', debut: 9.4, texte: 'Et voilà' }, { duree: 3, media: 'sortie-vase', debut: 2 }, fin()] },
  },
  {
    id: 'pourquoi-envase', titre: 'Pourquoi un étang se remplit de vase', theme: 'conseil', genre: 'explication', force: 84,
    pourquoi: 'Parle à tous ceux qui ont un étang, pas seulement à ceux qui cherchent déjà une entreprise.',
    texte: 'Un étang ne reste pas profond tout seul. 🍂\n\nFeuilles, plantes mortes, terre des berges : tout se dépose. La vase monte, l\'eau chauffe plus vite l\'été et les poissons manquent d\'oxygène.\n\nLes signes à surveiller :\n• moins de profondeur\n• une eau trouble même hors saison\n• des plantes qui gagnent partout\n• une odeur de vase\n\nVous en voyez un ? ' + 'curagevandaele.fr\n📞 06 32 44 11 17',
    court: 'Pourquoi votre étang perd sa profondeur.', tags: TAGS + ' #peche',
    montage: { plans: [{ duree: 2.8, media: 'lagune', zoom: [1.12, 1], titre: 'Votre étang se remplit chaque année' }, { duree: 6, schema: 'envasement', texte: 'Feuilles et plantes mortes deviennent de la vase' }, { duree: 3.5, schema: 'envase', texte: 'Moins d\'eau, moins d\'oxygène pour les poissons' }, { duree: 3.5, media: 'drague-douves', debut: 1, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'La solution : retirer la vase' }, { duree: 2.8, schema: 'propre', texte: 'Et l\'étang respire' }, fin('Le vôtre en est où ?')] },
  },
  {
    id: 'roseaux-chenillette', titre: 'La chenillette dans les roseaux', theme: 'broyage', genre: 'chantier', force: 76, mois: [11, 12, 1, 2],
    pourquoi: 'C\'est la saison : le broyage se fait de novembre à mars, avant les nids. À publier maintenant ou jamais.',
    texte: 'Là où un tracteur s\'enfonce, la chenillette passe. 🚜\n\nSes larges chenilles répartissent le poids : on broie les roseaux sans abîmer le marais.\n\nLe bon moment, c\'est de novembre à mars, avant la nidification des oiseaux.\n\n' + CONTACT,
    court: 'Là où un tracteur s\'enfonce, elle passe.', tags: '#marais #roseaux #broyage #zonehumide #chenillette',
    montage: { plans: [{ duree: 2.8, media: 'roseaux', debut: .9, titre: 'Un tracteur s\'enfoncerait ici' }, { duree: 3, media: 'roseaux', debut: 6.4, texte: 'La chenillette passe' }, { duree: 2.5, media: 'roseaux', debut: 11.3, texte: 'Le marais est rouvert' }, fin('Des roseaux à broyer ?', 'De novembre à mars')] },
  },
  {
    id: 'aspiration-ou-pelle', titre: 'Aspiration ou pelle : que choisir ?', theme: 'conseil', genre: 'explication', force: 83,
    pourquoi: 'Deux méthodes face à face : les gens donnent leur avis en commentaire, et ça fait monter la vidéo.',
    texte: 'Aspiration ou pelle ? 🤔\n\n💧 Par aspiration : on garde l\'eau, on n\'abîme pas les berges, on atteint le milieu de l\'étang.\n🏗️ À la pelle : plus rapide, parfait quand l\'étang peut être vidé ou que les berges sont accessibles.\n\nVous prendriez laquelle chez vous ? Dites-le en commentaire.\n' + CONTACT,
    court: 'Aspiration ou pelle, vous choisiriez quoi ?', tags: '#curage #etang #pelleteuse #drague #chantier',
    montage: { plans: [{ duree: 2.4, media: 'sortie-vase', debut: 2, titre: 'Aspiration ou pelle ?' }, { duree: 3.4, media: 'drague-etang', debut: 4, etiquette: 'Aspiration', texte: 'L\'étang reste en eau' }, { duree: 3, media: 'douve-arbres', debut: 1, cadre: [.56, .5], etiquette: 'Aspiration', texte: 'Les berges ne bougent pas' }, { duree: 3.2, media: 'pelle', debut: .3, etiquette: 'Pelle', texte: 'Plus rapide, étang vidé' }, { duree: 3, media: 'assec-2', zoom: [1, 1.1], etiquette: 'Pelle', texte: 'On remodèle le fond' }, fin('Et chez vous, laquelle ?', 'Dites-le en commentaire')] },
  },
  {
    id: 'faucardage-avant-apres', titre: 'Faucardage : avant et après', theme: 'faucardage', genre: 'chantier', force: 89, mois: [3, 4, 5, 6, 7, 8, 9],
    pourquoi: 'L\'avant / après se comprend en une seconde, et le faucardage est ton deuxième sujet le plus vu.',
    texte: 'Avant : on ne voit plus l\'eau. Après : on peut pêcher. 🎣\n\nLe bateau coupe les plantes et les ramasse dans la foulée, sans vider l\'étang.\n\nPlus on s\'y prend tôt dans la saison, moins ça repousse.\n' + CONTACT,
    court: 'Avant / après faucardage. Sans vider l\'étang.', tags: '#faucardage #avantapres #etang #peche #entretien',
    montage: { plans: [{ duree: 2.2, media: 'faucardage-bateau', debut: 8.72, vitesse: .5, etiquette: 'Avant', texte: 'Les herbiers ont\ntout envahi', place: 'bas' }, { duree: 3.6, media: 'faucardage-bateau', debut: 0, titre: 'On coupe et on ramasse' }, { duree: 3, media: 'faucardage-drone', debut: 5, texte: 'Tout remonte à bord' }, { duree: 2.1, media: 'faucardage-bateau', debut: 10.47, vitesse: .5, etiquette: 'Après', texte: 'L\'étang est\nenfin dégagé', place: 'bas' }, fin('Votre étang cet été ?')] },
  },
  {
    id: 'devenir-vase', titre: 'Que devient la vase ensuite ?', theme: 'aspiration', genre: 'explication', force: 80,
    pourquoi: 'C\'est la question qui revient sous tes vidéos de curage. Y répondre rassure avant d\'appeler.',
    texte: 'Et la vase, on en fait quoi ? 🌱\n\nElle se dépose dans un bassin, l\'eau claire repart. Puis elle sèche : son volume peut baisser jusqu\'à 70 %.\n\nEnsuite elle peut servir d\'engrais naturel sur les champs, après analyse et avec les autorisations.\n\n' + CONTACT,
    court: 'Et la vase, elle devient quoi ?', tags: TAGS + ' #agriculture',
    montage: { plans: [{ duree: 3, media: 'sortie-vase', debut: 4, titre: 'Et après, on en fait quoi ?' }, { duree: 2.8, media: 'bassin', zoom: [1, 1.1], texte: 'Elle se dépose dans un bassin' }, { duree: 5, schema: 'sechage', texte: 'Elle sèche : jusqu\'à 70 % de volume en moins' }, { duree: 3.4, media: 'bassin-nivele', zoom: [1, 1.1], texte: 'Elle peut nourrir les champs, après analyse' }, fin()] },
  },
  {
    id: 'berges-etapes', titre: 'Retenir une berge qui s\'effondre', theme: 'berges', genre: 'chantier', force: 66,
    pourquoi: 'Les berges font moins de vues, mais amènent de vrais chantiers. Raconté en étapes, ça se regarde mieux.',
    texte: 'Une berge qui part dans l\'eau, ça ne s\'arrête pas tout seul.\n\n1️⃣ On enfonce les palplanches\n2️⃣ On les fixe entre elles\n3️⃣ On remblaie derrière\n4️⃣ La berge tient\n\n' + CONTACT,
    court: 'Une berge qui s\'effondre, tenue en 4 étapes.', tags: '#berges #etang #palplanches #travaux #amenagement',
    montage: { plans: [{ duree: 2.8, media: 'berge-battage', zoom: [1, 1.08], titre: 'La berge part dans l\'eau ?' }, { duree: 2.6, media: 'berge-battage', zoom: [1.12, 1.24], texte: '1. On enfonce les palplanches' }, { duree: 2.6, media: 'palplanche-fixation', zoom: [1, 1.1], texte: '2. On les fixe' }, { duree: 2.6, media: 'palplanche-remblai', zoom: [1.08, 1], texte: '3. On remblaie derrière' }, { duree: 3, media: 'berge-finie', zoom: [1, 1.1], texte: '4. La berge tient' }, fin('Une berge à retenir ?')] },
  },
  {
    id: 'pelle-etang-vide', titre: 'Un étang vidé, curé à la pelle', theme: 'pelle', genre: 'chantier', force: 70,
    pourquoi: 'La pelle seule fait peu de vues. Ici, on montre le fond de l\'étang : ce qu\'on ne voit jamais d\'habitude.',
    texte: 'Vous avez déjà vu le fond d\'un étang ? 👀\n\nUne fois l\'eau partie, la pelle retire la vase, retrouve le fond dur et redessine les berges.\n\n' + CONTACT,
    court: 'Voilà à quoi ressemble le fond d\'un étang.', tags: '#pelleteuse #curage #etang #tp #chantier',
    montage: { plans: [{ duree: 3.2, media: 'pelle', debut: 0, titre: 'Le fond d\'un étang, vous l\'avez déjà vu ?' }, { duree: 2.6, media: 'pelle-dumper', zoom: [1, 1.1], texte: 'La vase est chargée' }, { duree: 2.6, media: 'assec-3', zoom: [1.1, 1], texte: 'On retrouve le fond dur' }, { duree: 2.8, media: 'assec-2', zoom: [1, 1.1], texte: 'Et l\'étang peut se remplir' }, fin()] },
  },
  {
    id: 'curer-ou-faucarder', titre: 'Curer ou faucarder ? La différence', theme: 'conseil', genre: 'explication', force: 79,
    pourquoi: 'Beaucoup de gens confondent les deux. Une réponse simple en dessin se partage bien.',
    texte: 'Curage ou faucardage ? On nous pose la question toutes les semaines. 🙋\n\n🌿 Faucarder, c\'est couper et retirer les plantes.\n💧 Curer, c\'est retirer la vase au fond.\n\nSi les plantes reviennent vite chaque année, la cause est souvent au fond.\n' + CONTACT,
    court: 'Curer ou faucarder, c\'est quoi la différence ?', tags: '#etang #faucardage #curage #conseil #entretien',
    montage: { plans: [{ duree: 2.6, media: 'nenuphars', zoom: [1, 1.1], titre: 'Curer ou faucarder ?' }, { duree: 4.2, schema: 'faucardage', etiquette: 'Faucarder', texte: 'On retire les plantes' }, { duree: 2.8, media: 'faucardage-drone', debut: 2, etiquette: 'Faucarder' }, { duree: 4.2, schema: 'aspiration', etiquette: 'Curer', texte: 'On retire la vase du fond' }, { duree: 2.8, media: 'drague-douves', debut: 3, cadre: [.42, .8], zoom: [1.34, 1.42], etiquette: 'Curer' }, fin('Un doute ? On vous conseille')] },
  },
  {
    id: 'passer-entre-arbres', titre: 'La drague entre les arbres', theme: 'aspiration', genre: 'chantier', force: 86,
    pourquoi: 'De l\'aspiration, avec un passage qui a l\'air impossible : la curiosité fait rester.',
    texte: 'Aucune pelle ne passerait ici. La drague, si. 🌳\n\nElle flotte entre les arbres, aspire la vase et l\'envoie plus loin par le tuyau. On ne coupe rien, on n\'abîme pas les berges.\n\n' + CONTACT,
    court: 'Une pelle ne passerait pas. Elle, si.', tags: '#drague #douves #curage #chateau #arbres',
    montage: { plans: [{ duree: 3, media: 'douve-arbres', debut: 0, cadre: [.5, .5], titre: 'Une pelle ne passe pas ici' }, { duree: 3.2, media: 'douve-arbres', debut: 3.1, cadre: [.57, .6], texte: 'La drague, si' }, { duree: 3.2, media: 'drague-douves', debut: 3, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Elle aspire, les arbres restent' }, { duree: 2.8, media: 'sortie-vase', debut: 7, texte: 'La vase sort plus loin' }, fin('Un endroit difficile d\'accès ?')] },
  },
  {
    id: 'depuis-1953', titre: 'Trois générations les mains dans la vase', theme: 'entreprise', genre: 'promotion', force: 74,
    pourquoi: 'Les histoires de famille donnent confiance, et vous êtes peu dans le métier à pouvoir dire « depuis 1953 ».',
    texte: 'Depuis 1953, on a les mains dans la vase. 💚\n\nTrois générations, et toujours le même métier : redonner vie aux étangs, aux douves et aux marais.\n\nLes machines ont changé. Pas la façon de travailler.\n\nVous nous avez déjà croisés sur un chantier ? Racontez-nous en commentaire.\n🌐 curagevandaele.fr',
    court: 'Trois générations, un seul métier. Depuis 1953.', tags: '#entreprisefamiliale #savoirfaire #hautsdefrance #pasdecalais #etang',
    montage: { plans: [{ duree: 3, media: 'histoire-pelle', zoom: [1, 1.1], titre: 'Depuis 1953' }, { duree: 3, media: 'histoire-drague', zoom: [1.1, 1], texte: 'Trois générations' }, { duree: 3, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Le même métier' }, { duree: 2.8, media: 'faucardage-drone', debut: 6, texte: 'Avec d\'autres machines' }, { duree: 2.8, media: 'hero', zoom: [1, 1.1], texte: 'Et la même envie' }, fin('ETS Vandaele Marcel & Fils', 'Étangs, douves, marais, berges')] },
  },
];
export const CATALOGUE: Proposition[] = LISTE.map(p => ({ ...p, video: racine(`videos/${p.id}.mp4`), affiche: racine(`videos/${p.id}.jpg`) }));
