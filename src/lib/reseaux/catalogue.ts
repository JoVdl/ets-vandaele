// Publications written and edited in advance, from the real clips of the site and the animated drawings
import type { Plan, Proposition } from './types';
import { racine } from './bibliotheque';
import { caler } from './musiques';
import { COURTES } from './courtes';
const fin = (titre?: string, texte?: string): Plan => ({ duree: 2.6, fin: true, titre, texte });
const CONTACT = '👉 Estimation gratuite en ligne : curagevandaele.fr\n📞 06 32 44 11 17';
const TAGS = '#etang #curage #vase #entretien #nature';

const LISTE: Proposition[] = [
  {
    id: 'haut-bas', titre: 'En haut ça aspire, en bas ça sort', theme: 'aspiration', genre: 'chantier', force: 98, format: 'boucle',
    pourquoi: 'Deux images en même temps, et la vidéo recommence sans qu\'on s\'en rende compte : on la regarde plusieurs fois.',
    texte: 'En haut, ça aspire. En bas, ça sort. 👇\n\ncuragevandaele.fr', court: 'En haut ça aspire, en bas ça sort.', tags: '#curage #vase #etang #satisfaisant',
    montage: { style: 'affiche', musique: 'funk', plans: [{ duree: 4, media: 'drague-douves', media2: 'sortie-vase', debut: 0, debut2: .5, cadre: [.45, .6], zoom: [1.2, 1.2], titre: 'En haut ça aspire, en bas ça sort' }, { duree: 4, media: 'drague-douves', media2: 'sortie-vase', debut: 4, debut2: 4.5, cadre: [.45, .6], zoom: [1.2, 1.2] }] },
  },
  {
    id: 'boucle-vase', titre: 'Sept secondes de vase', theme: 'aspiration', genre: 'chantier', force: 93, format: 'boucle',
    pourquoi: 'Un seul plan, presque pas de mots. Très court, donc vu en entier : c\'est ce que les réseaux mettent en avant.',
    texte: 'On pourrait regarder ça des heures. 😌\n\ncuragevandaele.fr', court: 'On pourrait regarder ça des heures.', tags: '#satisfaisant #vase #etang',
    montage: { style: 'epure', musique: 'detente', plans: [{ duree: 7, media: 'sortie-vase', debut: 4.5, texte: 'On pourrait regarder ça des heures' }] },
  },
  {
    id: 'million-de-vues', titre: '1,9 million de vues pour de la vase', theme: 'entreprise', genre: 'promotion', force: 87, format: 'court',
    pourquoi: 'Ta vraie réussite, racontée avec le sourire. Les gens veulent voir ce que les autres ont regardé.',
    texte: '1,9 million de vues. Pour de la vase. 😅\n\nEn mai, notre vidéo des douves a fait le tour d\'Instagram. On ne s\'y attendait pas, merci à vous.\n\nQu\'est-ce que vous voulez voir ensuite ? Dites-le en commentaire.\ncuragevandaele.fr', court: '1,9 million de vues. Pour de la vase.', tags: '#curage #vase #merci #coulisses',
    montage: { style: 'affiche', musique: 'swing', plans: [{ duree: 2.4, media: 'drague-douves', debut: 5, cadre: [.42, .8], zoom: [1.34, 1.42], titre: '1,9 million de vues' }, { duree: 2.4, media: 'sortie-vase', debut: 3, titre: 'Pour de la vase' }, { duree: 2.8, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Merci !' }, { duree: 2.8, media: 'faucardage-drone', debut: 4, texte: 'On vous montre quoi ensuite ?' }] },
  },
  {
    id: 'vrai-ou-faux', titre: 'Vrai ou faux : vider l\'étang pour le curer ?', theme: 'conseil', genre: 'conseil', force: 90, format: 'quiz',
    pourquoi: 'On joue, on attend la réponse, et on répond en commentaire. Les commentaires font monter la vidéo.',
    texte: 'Vrai ou faux ? Vous avez trois secondes. ⏱️\n\nAlors, combien de bonnes réponses ? Sans tricher.\n\ncuragevandaele.fr', court: 'Vrai ou faux ? Vous avez trois secondes.', tags: '#quiz #etang #vase #nature #vraioufaux',
    montage: { style: 'affiche', musique: 'malice', plans: [{ duree: 4.2, media: 'pelle', debut: 10.2, titre: 'Il faut vider un étang pour le curer ?', compte: true }, { duree: 3, media: 'drague-etang', debut: 4, titre: 'Faux', texte: 'La drague aspire sous l\'eau' }, { duree: 4.2, media: 'bassin', zoom: [1, 1.15], titre: 'La vase peut servir dans les champs ?', compte: true }, { duree: 3.2, media: 'bassin-nivele', zoom: [1.1, 1], titre: 'Vrai', texte: 'Après analyse et autorisation' }, fin('Combien de bonnes réponses ?', 'Dites-le en commentaire')] },
  },
  {
    id: 'pas-tant-de-vase', titre: '« Y\'a pas tant de vase que ça »', theme: 'pelle', genre: 'chantier', force: 88, format: 'court',
    pourquoi: 'Une phrase que tu as sûrement déjà entendue. L\'humour se partage entre gens du métier et propriétaires d\'étang.',
    texte: '« Y\'a pas tant de vase que ça. » 🙃\n\nIdentifiez celui qui dit toujours ça.\n\ncuragevandaele.fr', court: '« Y\'a pas tant de vase que ça. »', tags: '#humour #tp #pelleteuse #vase #chantier',
    montage: { style: 'affiche', musique: 'malice', plans: [{ duree: 2.8, media: 'nenuphars', zoom: [1, 1.08], titre: '« Y\'a pas tant de vase que ça »' }, { duree: 2.8, media: 'pelle', debut: 0, etiquette: 'La vase' }, { duree: 2.8, media: 'pelle-vase', zoom: [1.35, 1.1] }, { duree: 2.1, media: 'sortie-vase', debut: 2, texte: 'Ah.' }] },
  },
  {
    id: 'a-quoi-sert-ce-bateau', titre: 'À quoi sert ce bateau ?', theme: 'faucardage', genre: 'chantier', force: 85, format: 'quiz',
    pourquoi: 'Une machine que peu de gens connaissent, trois réponses au choix : on reste pour savoir.',
    texte: 'À quoi sert ce drôle de bateau ? 🤔\n\nA. À nourrir les poissons\nB. À couper les plantes sous l\'eau\nC. À mesurer la profondeur\n\nRéponse dans la vidéo.\ncuragevandaele.fr', court: 'À quoi sert ce bateau ? A, B ou C ?', tags: '#devinette #bateau #machine #etang #faucardage',
    montage: { style: 'affiche', musique: 'swing', plans: [{ duree: 2.5, media: 'faucardage-bateau', debut: 3.5, titre: 'À quoi sert ce bateau ?' }, { duree: 4.2, media: 'faucardage-drone', debut: 9, texte: 'A. Nourrir\nB. Couper\nC. Mesurer', compte: true }, { duree: 3.3, media: 'faucardage-bateau', debut: 0, titre: 'Réponse B', texte: 'Il coupe et il ramasse' }, fin('Vous aviez trouvé ?', 'Dites-le en commentaire')] },
  },
  {
    id: 'friche-a-la-pelle', titre: 'La friche disparaît', theme: 'broyage', genre: 'chantier', force: 78, format: 'boucle', mois: [10, 11, 12, 1, 2],
    pourquoi: 'De la machine et du rythme, rien d\'autre. Un format court qui change des explications.',
    texte: 'Bras, tête de broyage, et ça avance. 🌲\n\ncuragevandaele.fr', court: 'La friche ne fait pas long feu.', tags: '#broyage #pelle #komatsu #debroussaillage #tp',
    montage: { style: 'affiche', musique: 'tambours', plans: [{ duree: 1.9, media: 'broyage-forestier', debut: 0, titre: 'La friche' }, { duree: 1.9, media: 'broyage-forestier', debut: 4, vitesse: 1.5 }, { duree: 1.9, media: 'broyage-forestier', debut: 6.5, vitesse: 1.5, titre: 'N\'a aucune chance' }, { duree: 1.9, media: 'broyage-forestier', debut: 8.6, vitesse: 1.2 }] },
  },
  {
    id: 'pelle-acceleree', titre: 'La pelle en accéléré', theme: 'pelle', genre: 'chantier', force: 72, format: 'boucle',
    pourquoi: 'L\'accéléré rend hypnotique un geste qu\'on ne regarderait pas à vitesse normale.',
    texte: 'Le même geste, trois fois plus vite. 🚜\n\ncuragevandaele.fr', court: 'La pelle, trois fois plus vite.', tags: '#pelleteuse #accelere #tp #terrassement',
    montage: { style: 'epure', musique: 'energie', plans: [{ duree: 5.8, media: 'terrassement', debut: .4, vitesse: 3, texte: 'Trois fois plus vite' }] },
  },
  {
    id: 'trois-erreurs', titre: 'Trois erreurs avec un étang', theme: 'conseil', genre: 'conseil', force: 86, format: 'histoire',
    pourquoi: 'Les listes d\'erreurs s\'enregistrent et s\'envoient. Et chaque point amène à ton métier.',
    texte: 'Trois erreurs qu\'on voit souvent avec un étang 👇\n\n❌ Attendre qu\'il n\'y ait plus d\'eau. Plus il y a de vase, plus le chantier est gros.\n❌ Couper les plantes sans les ramasser. Elles pourrissent au fond et font de la vase.\n❌ Vidanger sans se renseigner. C\'est encadré : voyez avant avec la mairie ou la DDTM.\n\nVous en voyez une quatrième ?\n' + CONTACT, court: 'Trois erreurs qu\'on voit souvent avec un étang.', tags: '#etang #conseil #erreurs #peche #entretien',
    montage: { style: 'carnet', musique: 'ukulele', plans: [{ duree: 3, media: 'nenuphars', zoom: [1, 1.1], titre: 'Trois erreurs avec un étang' }, { duree: 4.4, media: 'lagune', zoom: [1.15, 1], etiquette: 'Erreur 1', titre: 'Attendre', texte: 'Plus il y a de vase, plus le chantier est gros' }, { duree: 4.4, media: 'faucardage-drone', debut: 1, etiquette: 'Erreur 2', titre: 'Couper sans ramasser', texte: 'Les plantes pourrissent et font de la vase' }, { duree: 4.4, media: 'assec-1', zoom: [1, 1.12], etiquette: 'Erreur 3', titre: 'Vider sans se renseigner', texte: 'Voyez avant avec la mairie ou la DDTM' }, fin('Vous en voyez une quatrième ?', 'Dites-le en commentaire')] },
  },
  {
    id: 'du-debut-a-la-fin', titre: 'Un curage, du début à la fin', theme: 'aspiration', genre: 'explication', force: 92, format: 'long',
    pourquoi: 'Plus longue, pour ceux qui ont un vrai projet : ils voient tout le chantier avant de t\'appeler.',
    texte: 'Un curage par aspiration, du début à la fin. 🎬\n\nOn met la drague à l\'eau, elle avance lentement et aspire le fond. Le tuyau emmène la vase jusqu\'au bassin. Là, elle se dépose, et l\'eau claire retourne à l\'étang.\n\nUne fois le bassin sec, on remet le terrain à plat. Il ne reste que l\'étang, avec sa profondeur retrouvée.\n\nUne question sur une étape ? Posez-la en commentaire, on répond.\n' + CONTACT, court: 'Un curage par aspiration, du début à la fin.', tags: '#curage #etang #chantier #documentaire #hydrocurage #vase',
    montage: { style: 'epure', musique: 'elan', plans: [{ duree: 4, media: 'lagune', zoom: [1, 1.12], titre: 'Un curage, du début à la fin' }, { duree: 4, media: 'drague-etang', debut: 0, texte: 'La drague est mise à l\'eau' }, { duree: 4, media: 'drague-etang', debut: 6, texte: 'Elle avance lentement' }, { duree: 4.5, media: 'drague-douves', debut: 7, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Et aspire la vase au fond' }, { duree: 6, media: 'tuyau', debut: 2, texte: 'Un tuyau l\'emmène plus loin' }, { duree: 4.5, media: 'sortie-vase', debut: 1, texte: 'Elle arrive dans un bassin' }, { duree: 4, media: 'eau-claire', debut: 0, texte: 'L\'eau claire repart à l\'étang' }, { duree: 3, media: 'bassin-nivele', zoom: [1.1, 1], texte: 'Le terrain est remis à plat' }, { duree: 3, media: 'berge-finie', zoom: [1, 1.1], texte: 'Et l\'étang respire' }, { ...fin('Un projet comme celui-là ?'), media: 'berge-finie', duree: 3 }] },
  },
  {
    id: 'photos-berge', titre: 'Une berge en quatre photos', theme: 'berges', genre: 'chantier', force: 77, format: 'photos',
    pourquoi: 'Des photos à faire défiler : chaque glissement compte comme de l\'intérêt, et ça repose des vidéos.',
    texte: 'Une berge qui partait dans l\'eau, en quatre photos. ➡️\n\nVous préférez le bois ou les palplanches ?\n' + CONTACT, court: 'Une berge en quatre photos.', tags: '#berges #etang #palplanches #travaux',
    montage: { plans: [{ duree: 3, media: 'berge-battage', titre: 'La berge partait dans l\'eau' }, { duree: 3, media: 'berge-battage', titre: 'On enfonce', texte: 'Les palplanches, une par une' }, { duree: 3, media: 'palplanche-fixation', titre: 'On fixe', texte: 'Elles tiennent entre elles' }, { duree: 3, media: 'palplanche-remblai', titre: 'On remblaie', texte: 'La terre revient derrière' }, { duree: 3, media: 'berge-finie', titre: 'Ça tient', texte: 'La berge ne bouge plus' }, fin('Une berge à retenir ?')] },
  },
  {
    id: 'photos-signes', titre: 'Votre étang a-t-il besoin d\'un curage ?', theme: 'conseil', genre: 'conseil', force: 84, format: 'photos',
    pourquoi: 'Le type de publication qu\'on enregistre pour plus tard. Chaque photo est un signe à vérifier chez soi.',
    texte: 'Quatre signes à vérifier chez vous. ➡️\n\nÀ partir de deux, ça vaut le coup d\'en parler.\n\n🔖 Gardez cette publication pour votre prochain tour d\'étang.\n' + CONTACT, court: 'Quatre signes que votre étang a besoin d\'un curage.', tags: '#etang #conseil #curage #peche #nature',
    montage: { plans: [{ duree: 3, media: 'lagune', titre: 'Votre étang a besoin d\'un curage ?', texte: '4 signes à vérifier' }, { duree: 3, media: 'nenuphars', titre: 'Les plantes gagnent partout', texte: 'Le fond est devenu trop riche' }, { duree: 3, media: 'douve-arbres', debut: 3, titre: 'L\'eau reste grise', texte: 'Même hors saison' }, { duree: 3, media: 'berge-bois', cadre: [.6, .7], titre: 'Le niveau paraît bas', texte: 'C\'est souvent le fond qui monte' }, { duree: 3, media: 'pelle-vase', titre: 'Ça sent la vase', texte: 'Surtout quand il fait chaud' }, fin('Deux signes ou plus ?')] },
  },
  {
    id: 'photos-pelle', titre: 'La pelle au travail, en photos', theme: 'pelle', genre: 'chantier', force: 71, format: 'photos',
    pourquoi: 'De belles images de machine, sans explication. Les passionnés d\'engins adorent.',
    texte: 'Laquelle vous préférez ? 1, 2, 3 ou 4 ? 📸\n\ncuragevandaele.fr', court: 'Laquelle vous préférez ?', tags: '#pelleteuse #komatsu #tp #engins #chantier',
    montage: { plans: [{ duree: 3, media: 'hero', cadre: [.5, .4], titre: 'Laquelle vous préférez ?', texte: '4 photos, un commentaire' }, { duree: 3, media: 'hero', titre: 'Au lever du jour' }, { duree: 3, media: 'pelle-chargement', titre: 'Le chargement' }, { duree: 3, media: 'assec-3', titre: 'Au fond de l\'étang' }, { duree: 3, media: 'pelle-dumper', titre: 'À deux, ça va plus vite' }] },
  },
  {
    id: 'douves-aspiration', titre: 'La drague aspire la vase des douves', theme: 'aspiration', genre: 'chantier', force: 100,
    pourquoi: 'Ces images viennent de ta vidéo à 1,94 million de vues. Nouveau montage : on voit tout de suite la vase qui sort.',
    texte: 'D\'un côté, la vase au fond. De l\'autre, la vase dans le bassin. 💪\n\nLa drague avance, aspire le fond et envoie tout par le tuyau. Pas besoin de vider le plan d\'eau.\n\nVous avez des douves, un étang ou une lagune à curer ?\n' + CONTACT,
    court: 'La vase sort, l\'eau reste. Curage par aspiration, sans vidange.', tags: '#curage #hydrocurage #douves #etang #vase',
    format: 'court', montage: { style: 'affiche', musique: 'tambours', plans: [{ duree: 2.5, media: 'sortie-vase', debut: .5, titre: 'Tout ça était au fond' }, { duree: 2.5, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'La drague aspire' }, { duree: 2.5, media: 'drague-douves', debut: 8, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'L\'eau reste' }, { duree: 2.5, media: 'sortie-vase', debut: 7.5, texte: 'La vase s\'en va' }, fin('Des douves ou un étang envasés ?')] },
  },
  {
    id: 'explication-aspiration', titre: 'Enlever la vase sans vider l\'étang : comment ça marche', theme: 'aspiration', genre: 'explication', force: 96,
    pourquoi: 'L\'aspiration est ton sujet le plus fort. Le dessin répond à la question que tout le monde se pose, et se garde pour plus tard.',
    texte: 'Comment enlever la vase d\'un étang sans le vider ? 🤔\n\n1️⃣ La drague aspire la vase au fond\n2️⃣ Elle part par un tuyau vers un bassin\n3️⃣ La vase se dépose, l\'eau claire repart dans l\'étang\n4️⃣ Le niveau ne baisse pas\n\nGardez cette vidéo si vous avez un étang à entretenir.\n' + CONTACT,
    court: 'Enlever la vase sans vider l\'étang, expliqué en 25 secondes.', tags: TAGS + ' #explication',
    format: 'histoire', montage: { musique: 'elan', plans: [{ duree: 3, schema: 'envase', titre: 'Enlever la vase sans vider l\'étang ?' }, { duree: 4.5, schema: 'aspiration', texte: '1. La drague aspire la vase au fond' }, { duree: 3, media: 'drague-etang', debut: .5, texte: 'En vrai, ça donne ça' }, { duree: 3.2, media: 'sortie-vase', debut: 1, texte: '2. Elle sort dans un bassin' }, { duree: 4.5, schema: 'retour', texte: '3. La vase se dépose, l\'eau claire repart' }, { duree: 2.8, media: 'eau-claire', debut: .4, texte: 'L\'eau qui repart' }, { duree: 3, schema: 'propre', texte: 'L\'étang retrouve sa profondeur' }, fin()] },
  },
  {
    id: 'faucardage-drone', titre: 'Le bateau faucardeur vu du ciel', theme: 'faucardage', genre: 'chantier', force: 90, mois: [3, 4, 5, 6, 7, 8, 9],
    pourquoi: 'Le faucardage avec ramassage fait plus de 50 000 vues sur Facebook quand on voit les plantes remonter.',
    texte: 'Regardez le tapis : tout ce qui est coupé remonte à bord. 🌿\n\nC\'est le faucardage avec ramassage. Les plantes ne restent pas dans l\'eau, donc elles ne pourrissent pas au fond.\n\nUn étang envahi ?\n' + CONTACT,
    court: 'Tout ce qui est coupé remonte à bord. Faucardage avec ramassage.', tags: '#faucardage #etang #plantesaquatiques #entretien #drone',
    format: 'court', montage: { style: 'epure', musique: 'detente', plans: [{ duree: 3.5, media: 'faucardage-drone', debut: 0, titre: 'Regardez ce qui remonte' }, { duree: 4, media: 'faucardage-drone', debut: 4, texte: 'Il coupe et il ramasse' }, { duree: 4, media: 'faucardage-drone', debut: 9, texte: 'Rien ne reste à pourrir dans l\'eau' }, fin('Un étang envahi par les plantes ?')] },
  },
  {
    id: 'promo-outil', titre: 'Le prix de votre curage, depuis le téléphone', theme: 'outil', genre: 'promotion', force: 60,
    pourquoi: 'L\'outil filmé en train de servir, du premier geste jusqu\'au prix. À publier quand l\'outil est ouvert sur ton site.',
    texte: 'Curer un étang, ça coûte combien ? 💧\n\nAvec notre outil en ligne, vous avez une première fourchette de prix en quelques minutes :\n1️⃣ Choisissez votre plan d\'eau et ce qui ne va pas\n2️⃣ Touchez votre étang sur la carte, il se mesure tout seul\n3️⃣ Réglez l\'épaisseur de vase\n4️⃣ Laissez vos coordonnées, le prix s\'affiche\n\nC\'est gratuit. Le montant est indicatif : le devis définitif suit la visite. Les chiffres de la vidéo sont un exemple.\n\n👉 curagevandaele.fr, rubrique Estimation\n📞 06 32 44 11 17',
    court: 'Combien pour curer votre étang ? La réponse depuis votre téléphone, gratuitement. Prix indicatif, exemple.', tags: '#etang #devis #estimation #curage #vase',
    format: 'histoire', montage: { musique: 'funk', plans: [{ duree: 2.6, media: 'sortie-vase', debut: 1, titre: 'Curer un étang, ça coûte combien ?' }, { duree: 2.1, ecran: { image: 'outil-zone', film: true }, debut: .6, cadre: [.5, .2], texte: 'Choisissez votre plan d\'eau' }, { duree: 2.1, ecran: { image: 'outil-prob', film: true }, debut: .5, cadre: [.5, .2], texte: 'Dites ce qui ne va pas' }, { duree: 3.1, ecran: { image: 'outil-adresse', film: true }, debut: .9, cadre: [.5, 0], texte: 'Tapez votre commune' }, { duree: 4.2, ecran: { image: 'outil-carte', film: true }, debut: .5, cadre: [.5, .3], texte: 'Touchez l\'étang : il se mesure seul' }, { duree: 3.1, ecran: { image: 'outil-vase', film: true }, debut: .5, cadre: [.5, 0], zoom: [1, 1.12], texte: 'Réglez l\'épaisseur de vase' }, { duree: 4.2, ecran: { image: 'outil-prix', film: true }, debut: .3, cadre: [.5, .4], zoom: [1, 1.14], texte: 'Votre fourchette de prix (exemple)' }, { duree: 2.1, media: 'drague-douves', debut: 2, cadre: [.42, .8], texte: 'Puis on vient voir sur place', place: 'bas' }, fin('Et le vôtre, combien ?', 'Estimation gratuite en ligne')] },
  },
  {
    id: 'outil-estimation', titre: 'Estimer ses travaux depuis son téléphone', theme: 'outil', genre: 'promotion', force: 82,
    pourquoi: 'Montre l\'outil de ton site, étape par étape. C\'est ce qui transforme une vue en demande de devis.',
    texte: 'Combien coûterait le curage de votre étang ? 💧\n\nL\'outil de notre site vous donne une première idée, gratuitement :\n1️⃣ Choisissez votre plan d\'eau\n2️⃣ Indiquez le problème\n3️⃣ Sélectionnez-le sur la carte, la surface se calcule\n4️⃣ Donnez l\'épaisseur de vase\n\nLes montants sont indicatifs, le devis précis suit la visite.\n👉 curagevandaele.fr, rubrique Estimation\n📞 06 32 44 11 17',
    court: 'Estimez vos travaux d\'étang depuis votre téléphone. Gratuit.', tags: '#etang #devis #estimation #curage #berges',
    format: 'histoire', montage: { musique: 'energie', plans: [{ duree: 2.6, media: 'drague-etang', debut: 1, titre: 'Combien pour curer votre étang ?' }, { duree: 3, ecran: { image: 'ecran-zone', touche: [.26, .39] }, texte: '1. Choisissez votre plan d\'eau' }, { duree: 3, ecran: { image: 'ecran-probleme', touche: [.26, .55] }, texte: '2. Dites ce qui ne va pas' }, { duree: 3, ecran: { image: 'ecran-travaux', touche: [.26, .6] }, texte: '3. Les travaux sont proposés' }, { duree: 3.6, ecran: { image: 'ecran-carte', touche: [.46, .6] }, texte: '4. La surface se calcule seule' }, { duree: 3, ecran: { image: 'ecran-vase', touche: [.19, .43] }, texte: '5. Donnez l\'épaisseur de vase' }, fin('Essayez, c\'est gratuit', 'Rubrique « Estimation »')] },
  },
  {
    id: 'mesurer-vase', titre: 'Mesurer la vase avec un simple bâton', theme: 'conseil', genre: 'conseil', force: 88,
    pourquoi: 'Une astuce que chacun peut essayer chez soi : le genre de vidéo qu\'on enregistre et qu\'on envoie à un ami.',
    texte: 'Combien de vase dans votre étang ? Un bâton suffit pour avoir une idée. 📏\n\n1️⃣ Posez-le doucement : il s\'arrête sur la vase. Notez la hauteur.\n2️⃣ Enfoncez-le jusqu\'au fond dur. Notez encore.\n➖ La différence, c\'est l\'épaisseur de vase.\n\nFaites-le à plusieurs endroits, du bord au centre. Au-delà d\'environ 20 cm, la vase commence souvent à gêner.\n⚠️ Ne le faites pas seul, et jamais en marchant dans la vase.\n\nDonnez ensuite cette épaisseur à notre outil : curagevandaele.fr',
    court: 'Mesurer la vase de son étang avec un bâton. Essayez !', tags: '#etang #astuce #vase #peche #conseil',
    format: 'histoire', montage: { musique: 'ukulele', plans: [{ duree: 2.8, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], titre: 'Combien de vase dans votre étang ?' }, { duree: 7.5, schema: 'mesure', texte: 'Posez le bâton, puis enfoncez-le jusqu\'au fond dur' }, { duree: 3, schema: 'envase', texte: 'Plus de 20 cm ? La vase gêne souvent' }, { duree: 2.8, ecran: { image: 'ecran-vase', touche: [.19, .43] }, texte: 'Entrez le chiffre dans l\'outil' }, fin('Une première estimation ?')] },
  },
  {
    id: 'suivre-tuyau', titre: 'On suit la vase dans le tuyau', theme: 'aspiration', genre: 'chantier', force: 91,
    pourquoi: 'La caméra suit le tuyau jusqu\'au jet de vase : on reste jusqu\'au bout pour voir ce qui sort.',
    texte: 'Où part la vase quand on cure un étang ? On a suivi le tuyau. 👀\n\nDe la drague au bassin, elle voyage toute seule, parfois sur plusieurs centaines de mètres. Pas de camions sur les berges.\n\n' + CONTACT,
    court: 'On a suivi le tuyau jusqu\'au bout 👀', tags: '#curage #hydrocurage #etang #vase #chantier',
    format: 'court', montage: { style: 'affiche', musique: 'funk', plans: [{ duree: 2.5, media: 'tuyau', debut: 0, titre: 'Où part la vase ?' }, { duree: 6.5, media: 'tuyau', debut: 2.5, texte: 'On suit le tuyau' }, { duree: 3, media: 'tuyau', debut: 9.4, texte: 'Et voilà' }, { duree: 3, media: 'sortie-vase', debut: 2 }, fin()] },
  },
  {
    id: 'pourquoi-envase', titre: 'Pourquoi un étang se remplit de vase', theme: 'conseil', genre: 'explication', force: 84,
    pourquoi: 'Parle à tous ceux qui ont un étang, pas seulement à ceux qui cherchent déjà une entreprise.',
    texte: 'Un étang ne reste pas profond tout seul. 🍂\n\nFeuilles, plantes mortes, terre des berges : tout se dépose. La vase monte, l\'eau chauffe plus vite l\'été et les poissons manquent d\'oxygène.\n\nLes signes à surveiller :\n• moins de profondeur\n• une eau trouble même hors saison\n• des plantes qui gagnent partout\n• une odeur de vase\n\nVous en voyez un ? ' + 'curagevandaele.fr\n📞 06 32 44 11 17',
    court: 'Pourquoi votre étang perd sa profondeur.', tags: TAGS + ' #peche',
    format: 'histoire', montage: { musique: 'malice', plans: [{ duree: 2.8, media: 'lagune', zoom: [1.12, 1], titre: 'Votre étang se remplit chaque année' }, { duree: 6, schema: 'envasement', texte: 'Feuilles et plantes mortes deviennent de la vase' }, { duree: 3.5, schema: 'envase', texte: 'Moins d\'eau, moins d\'oxygène pour les poissons' }, { duree: 3.5, media: 'drague-douves', debut: 1, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'La solution : retirer la vase' }, { duree: 2.8, schema: 'propre', texte: 'Et l\'étang respire' }, fin('Le vôtre en est où ?')] },
  },
  {
    id: 'roseaux-chenillette', titre: 'La chenillette dans les roseaux', theme: 'broyage', genre: 'chantier', force: 76, mois: [11, 12, 1, 2],
    pourquoi: 'La machine surprend, et c\'est le moment de l\'année où ces travaux se font.',
    texte: 'Là où un tracteur s\'enfonce, la chenillette passe. 🚜\n\nSes larges chenilles répartissent le poids : on broie les roseaux sans abîmer le marais.\n\n' + CONTACT,
    court: 'Là où un tracteur s\'enfonce, elle passe.', tags: '#marais #roseaux #broyage #zonehumide #chenillette',
    format: 'court', montage: { style: 'affiche', musique: 'banjo', plans: [{ duree: 2.8, media: 'roseaux', debut: .9, titre: 'Un tracteur s\'enfoncerait ici' }, { duree: 3, media: 'roseaux', debut: 6.4, texte: 'La chenillette passe' }, { duree: 1.8, media: 'roseaux', debut: 12, texte: 'Le marais est rouvert' }, fin('Des roseaux à broyer ?')] },
  },
  {
    id: 'aspiration-ou-pelle', titre: 'Aspiration ou pelle : que choisir ?', theme: 'conseil', genre: 'explication', force: 83,
    pourquoi: 'Deux méthodes face à face : les gens donnent leur avis en commentaire, et ça fait monter la vidéo.',
    texte: 'Aspiration ou pelle ? 🤔\n\n💧 Par aspiration : on garde l\'eau, on n\'abîme pas les berges, on atteint le milieu de l\'étang.\n🏗️ À la pelle : plus rapide, parfait quand l\'étang peut être vidé ou que les berges sont accessibles.\n\nVous prendriez laquelle chez vous ? Dites-le en commentaire.\n' + CONTACT,
    court: 'Aspiration ou pelle, vous choisiriez quoi ?', tags: '#curage #etang #pelleteuse #drague #chantier',
    format: 'quiz', montage: { style: 'affiche', musique: 'energie', plans: [{ duree: 3, media: 'drague-etang', media2: 'pelle', debut: 0, debut2: 7, cadre: [.3, .6], titre: 'Aspiration ou pelle ?' }, { duree: 3.4, media: 'drague-etang', debut: 4, etiquette: 'Aspiration', texte: 'L\'étang reste en eau' }, { duree: 3, media: 'douve-arbres', debut: 1, cadre: [.56, .5], etiquette: 'Aspiration', texte: 'Les berges ne bougent pas' }, { duree: 3.2, media: 'pelle', debut: .3, etiquette: 'Pelle', texte: 'Plus rapide, étang vidé' }, { duree: 3, media: 'assec-2', zoom: [1, 1.1], etiquette: 'Pelle', texte: 'On remodèle le fond' }, fin('Et chez vous, laquelle ?', 'Dites-le en commentaire')] },
  },
  {
    id: 'faucardage-avant-apres', titre: 'Faucardage : avant et après', theme: 'faucardage', genre: 'chantier', force: 89, mois: [3, 4, 5, 6, 7, 8, 9],
    pourquoi: 'L\'avant / après se comprend en une seconde, et le faucardage est ton deuxième sujet le plus vu.',
    texte: 'Avant : on ne voit plus l\'eau. Après : on peut pêcher. 🎣\n\nLe bateau coupe les plantes et les ramasse dans la foulée, sans vider l\'étang.\n\nPlus on s\'y prend tôt dans la saison, moins ça repousse.\n' + CONTACT,
    court: 'Avant / après faucardage. Sans vider l\'étang.', tags: '#faucardage #avantapres #etang #peche #entretien',
    format: 'court', montage: { musique: 'funk', plans: [{ duree: 2.2, media: 'faucardage-bateau', debut: 8.72, vitesse: .5, etiquette: 'Avant', texte: 'Les herbiers ont\ntout envahi', place: 'bas' }, { duree: 3.6, media: 'faucardage-bateau', debut: 0, titre: 'On coupe et on ramasse' }, { duree: 3, media: 'faucardage-drone', debut: 5, texte: 'Tout remonte à bord' }, { duree: 2.1, media: 'faucardage-bateau', debut: 10.47, vitesse: .5, etiquette: 'Après', texte: 'L\'étang est\nenfin dégagé', place: 'bas' }, fin('Votre étang cet été ?')] },
  },
  {
    id: 'devenir-vase', titre: 'Que devient la vase ensuite ?', theme: 'aspiration', genre: 'explication', force: 80,
    pourquoi: 'C\'est la question qui revient sous tes vidéos de curage. Y répondre rassure avant d\'appeler.',
    texte: 'Et la vase, on en fait quoi ? 🌱\n\nElle se dépose dans un bassin, l\'eau claire repart. Puis elle sèche : son volume peut baisser jusqu\'à 70 %.\n\nEnsuite elle peut servir d\'engrais naturel sur les champs, après analyse et avec les autorisations.\n\n' + CONTACT,
    court: 'Et la vase, elle devient quoi ?', tags: TAGS + ' #agriculture',
    format: 'histoire', montage: { musique: 'detente', plans: [{ duree: 2.8, media: 'bassin', zoom: [1.3, 1.1], titre: 'Toute cette vase, on en fait quoi ?' }, { duree: 2.8, media: 'sortie-vase', debut: 6, texte: 'Elle se dépose dans un bassin' }, { duree: 5, schema: 'sechage', texte: 'Elle sèche : jusqu\'à 70 % de volume en moins' }, { duree: 3.4, media: 'bassin-nivele', zoom: [1, 1.1], texte: 'Elle peut nourrir les champs, après analyse' }, fin()] },
  },
  {
    id: 'berges-etapes', titre: 'Retenir une berge qui s\'effondre', theme: 'berges', genre: 'chantier', force: 66,
    pourquoi: 'Les berges font moins de vues, mais amènent de vrais chantiers. Raconté en étapes, ça se regarde mieux.',
    texte: 'Une berge qui part dans l\'eau, ça ne s\'arrête pas tout seul.\n\n1️⃣ On enfonce les palplanches\n2️⃣ On les fixe entre elles\n3️⃣ On remblaie derrière\n4️⃣ La berge tient\n\n' + CONTACT,
    court: 'Une berge qui s\'effondre, tenue en 4 étapes.', tags: '#berges #etang #palplanches #travaux #amenagement',
    format: 'histoire', montage: { style: 'carnet', musique: 'ukulele', plans: [{ duree: 2.8, media: 'berge-battage', zoom: [1, 1.08], titre: 'La berge part dans l\'eau ?' }, { duree: 2.6, media: 'berge-battage', zoom: [1.12, 1.24], texte: '1. On enfonce les palplanches' }, { duree: 2.6, media: 'palplanche-fixation', zoom: [1, 1.1], texte: '2. On les fixe' }, { duree: 2.6, media: 'palplanche-remblai', zoom: [1.08, 1], texte: '3. On remblaie derrière' }, { duree: 3, media: 'berge-finie', zoom: [1, 1.1], texte: '4. La berge tient' }, fin('Une berge à retenir ?')] },
  },
  {
    id: 'pelle-etang-vide', titre: 'Un étang vidé, curé à la pelle', theme: 'pelle', genre: 'chantier', force: 70,
    pourquoi: 'La pelle seule fait peu de vues. Ici, on montre le fond de l\'étang : ce qu\'on ne voit jamais d\'habitude.',
    texte: 'Vous avez déjà vu le fond d\'un étang ? 👀\n\nUne fois l\'eau partie, la pelle retire la vase, retrouve le fond dur et redessine les berges.\n\n' + CONTACT,
    court: 'Voilà à quoi ressemble le fond d\'un étang.', tags: '#pelleteuse #curage #etang #tp #chantier',
    format: 'court', montage: { style: 'carnet', musique: 'banjo', plans: [{ duree: 3.2, media: 'pelle', debut: 0, titre: 'Le fond d\'un étang, vous l\'avez déjà vu ?' }, { duree: 2.6, media: 'pelle-dumper', zoom: [1, 1.1], texte: 'La vase est chargée' }, { duree: 2.6, media: 'assec-3', zoom: [1.1, 1], texte: 'On retrouve le fond dur' }, { duree: 2.8, media: 'assec-2', zoom: [1, 1.1], texte: 'Et l\'étang peut se remplir' }, fin()] },
  },
  {
    id: 'curer-ou-faucarder', titre: 'Curer ou faucarder ? La différence', theme: 'conseil', genre: 'explication', force: 79,
    pourquoi: 'Beaucoup de gens confondent les deux. Une réponse simple en dessin se partage bien.',
    texte: 'Curage ou faucardage ? On nous pose la question toutes les semaines. 🙋\n\n🌿 Faucarder, c\'est couper et retirer les plantes.\n💧 Curer, c\'est retirer la vase au fond.\n\nSi les plantes reviennent vite chaque année, la cause est souvent au fond.\n' + CONTACT,
    court: 'Curer ou faucarder, c\'est quoi la différence ?', tags: '#etang #faucardage #curage #conseil #entretien',
    format: 'histoire', montage: { musique: 'ukulele', plans: [{ duree: 2.6, media: 'nenuphars', zoom: [1, 1.1], titre: 'Curer ou faucarder ?' }, { duree: 4.2, schema: 'faucardage', etiquette: 'Faucarder', texte: 'On retire les plantes' }, { duree: 2.8, media: 'faucardage-drone', debut: 2, etiquette: 'Faucarder' }, { duree: 4.2, schema: 'aspiration', etiquette: 'Curer', texte: 'On retire la vase du fond' }, { duree: 2.8, media: 'drague-douves', debut: 3, cadre: [.42, .8], zoom: [1.34, 1.42], etiquette: 'Curer' }, fin('Un doute ? On vous conseille')] },
  },
  {
    id: 'passer-entre-arbres', titre: 'La drague entre les arbres', theme: 'aspiration', genre: 'chantier', force: 86,
    pourquoi: 'De l\'aspiration, avec un passage qui a l\'air impossible : la curiosité fait rester.',
    texte: 'Aucune pelle ne passerait ici. La drague, si. 🌳\n\nElle flotte entre les arbres, aspire la vase et l\'envoie plus loin par le tuyau. On ne coupe rien, on n\'abîme pas les berges.\n\n' + CONTACT,
    court: 'Une pelle ne passerait pas. Elle, si.', tags: '#drague #douves #curage #chateau #arbres',
    format: 'court', montage: { style: 'epure', musique: 'elan', plans: [{ duree: 3, media: 'douve-arbres', debut: 0, cadre: [.5, .5], titre: 'Une pelle ne passe pas ici' }, { duree: 3.2, media: 'douve-arbres', debut: 3.1, cadre: [.57, .6], texte: 'La drague, si' }, { duree: 3.2, media: 'drague-douves', debut: 3, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Elle aspire, les arbres restent' }, { duree: 2.8, media: 'sortie-vase', debut: 7, texte: 'La vase sort plus loin' }, fin('Un endroit difficile d\'accès ?')] },
  },
  {
    id: 'depuis-1953', titre: 'Trois générations les mains dans la vase', theme: 'entreprise', genre: 'promotion', force: 74,
    pourquoi: 'Les histoires de famille donnent confiance, et vous êtes peu dans le métier à pouvoir dire « depuis 1953 ».',
    texte: 'Depuis 1953, on a les mains dans la vase. 💚\n\nTrois générations, et toujours le même métier : redonner vie aux étangs, aux douves et aux marais.\n\nLes machines ont changé. Pas la façon de travailler.\n\nVous nous avez déjà croisés sur un chantier ? Racontez-nous en commentaire.\n🌐 curagevandaele.fr',
    court: 'Trois générations, un seul métier. Depuis 1953.', tags: '#entreprisefamiliale #savoirfaire #hautsdefrance #pasdecalais #etang',
    format: 'histoire', montage: { style: 'carnet', musique: 'guitare', plans: [{ duree: 3, media: 'histoire-pelle', zoom: [1, 1.1], titre: 'Depuis 1953' }, { duree: 3, media: 'histoire-drague', zoom: [1.1, 1], texte: 'Trois générations' }, { duree: 3, media: 'drague-douves', debut: 0, cadre: [.42, .8], zoom: [1.34, 1.42], texte: 'Le même métier' }, { duree: 2.8, media: 'faucardage-drone', debut: 6, texte: 'Avec d\'autres machines' }, { duree: 2.8, media: 'hero', zoom: [1, 1.1], texte: 'Et la même envie' }, fin('ETS Vandaele Marcel & Fils', 'Étangs, douves, marais, berges')] },
  },
];
export const CATALOGUE: Proposition[] = [...LISTE, ...COURTES].map(p => {
  if (p.format === 'photos') { const photos = p.montage.plans.map((_, i) => racine(`diapos/${p.id}-${i + 1}.jpg`)); return { ...p, photos, affiche: photos[0] }; }
  return { ...p, montage: caler(p.montage), video: racine(`videos/${p.id}.mp4`), affiche: racine(`videos/${p.id}.jpg`) };
});
