// A first draft for each answer, written from what the customer said and from what is still missing. The patron rereads and sends.
import { lireDemande } from './demandesSite';
import { depuisSimulateur, lireVisite, TRAVAUX, type Visite } from './devisAuto';
import { estimationClient } from './estimationDevis';
import type { Demande } from './siteVitrine';

export interface Modele { cle: string; titre: string; objet: string; corps: string }
export interface Contexte { demande?: Demande; recus?: string[]; photos?: boolean; attend?: boolean; joursSansReponse?: number; devis?: { numero?: string; nom: string; envoyeLe?: string; fait: boolean }; signature: string; dejaEcrit?: boolean }
const clair = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), fr = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, ' '), et = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
const QUOI: Record<keyof typeof TRAVAUX, string> = { hydrocurage: 'le curage', curage: 'le curage', faucardage: 'le faucardage', berges: 'la protection de berges', 'broyage-forestier': 'le broyage', 'broyage-roseaux': 'le broyage des roseaux' } as Record<keyof typeof TRAVAUX, string>;

export interface Besoin { travaux: string[]; connu: Partial<Visite>; manques: string[]; veut: { visite: boolean; prix: boolean; rappel: boolean } }
export function analyser(c: Contexte): Besoin {
  const d = c.demande, texte = [d && lireDemande(d).message, ...(c.recus ?? [])].filter(Boolean).join('\n'), t = clair(texte), notes = texte ? lireVisite(texte) : {}, site = d?.donnees.type === 'estimation' ? depuisSimulateur(d.donnees) : undefined;
  const connu: Partial<Visite> = { ...notes, ...Object.fromEntries(Object.entries(site ?? {}).filter(([, v]) => v !== undefined && (!Array.isArray(v) || v.length))) }, l = d && lireDemande(d), tr = connu.travaux ?? [], a = (x: string) => (tr as string[]).some(y => y.includes(x)), m: string[] = [], curage = a('curage');
  const lieu = l?.lieu || connu.adresse || l?.lat != null, parle = (r: RegExp) => r.test(t);
  if (!lieu) m.push('l\'adresse ou la commune du site (un point sur une carte suffit)');
  if (!tr.length) m.push('les travaux que vous souhaitez : curage, coupe de végétation, protection de berges…');
  if ((curage || a('faucardage') || a('broyage') || !tr.length) && !connu.surfaceM2 && !connu.lineaireM) m.push('la surface approximative, ou la longueur et la largeur s\'il s\'agit d\'un fossé');
  if (curage && !connu.epaisseurCm) m.push('l\'épaisseur de vase, même à peu près');
  if (curage && !site && !parle(/evacu|epand|sur place|depot|champ|benne/)) m.push('ce que la vase doit devenir : déposée sur place ou à côté, ou évacuée');
  if (a('berges') && !connu.lineaireM) m.push('la longueur de berge à protéger et sa hauteur');
  if (a('faucardage') && !site && !parle(/ramass|evacu|laiss/)) m.push('si les plantes coupées doivent être ramassées');
  if (!site && !parle(/acces|chemin|portail|camion/)) m.push('l\'accès pour les engins : largeur du passage, portail, sol portant ou non');
  if (!c.photos && !parle(/photos? (ci|en) ?-?(joint|piece)|ci-joint|en piece jointe/)) m.push('quelques photos du site et de l\'accès');
  if (!l?.delai && !parle(/urgen|avant (le|la|fin)|printemps|automne|\bete\b|hiver|janvier|fevrier|mars|avril|\bmai\b|juin|juillet|aout|septembre|octobre|novembre|decembre/)) m.push('la période souhaitée pour les travaux');
  if (!l?.tel && !/(?:\+33|0)\s?[1-9](?:[\s.-]?\d{2}){4}/.test(texte)) m.push('un numéro de téléphone pour vous joindre');
  return { travaux: [...new Set(tr.map(x => QUOI[x] ?? TRAVAUX[x].toLowerCase()))], connu, manques: m, veut: { visite: parle(/\bvisite|venir voir|passer voir|passer le voir|vous deplacer|sur place pour|rendez-vous|\brdv\b/), prix: parle(/\bprix|tarif|cout|devis|combien|budget|estimation/), rappel: d?.donnees.recontact === true || parle(/rappel|appelez|me joindre|telephon/) } };
}

// The suited one comes first; the others stay one tap away
export function proposer(c: Contexte): Modele[] {
  const b = analyser(c), d = c.demande, l = d && lireDemande(d), e = d && estimationClient(d), sujet = b.travaux.length ? et(b.travaux) : 'votre projet', lieu = l?.lieu, court = lieu?.replace(/^.*\b\d{5}\s+/, '').trim(), objet = `Votre demande${b.travaux.length ? ` pour ${sujet}` : ''}${court && court.length < 40 ? `, ${court}` : ''}`;
  const fin = `\n\nBien cordialement,\n${c.signature}`, debut = c.dejaEcrit ? 'Bonjour,\n\nMerci pour votre retour.' : `Bonjour,\n\nMerci pour votre demande${b.travaux.length ? ` concernant ${sujet}` : ''}${court && court.length < 40 ? ` (${court})` : ''}.`;
  const vu = [b.connu.surfaceM2 && `environ ${fr(b.connu.surfaceM2)} m²`, b.connu.epaisseurCm && `${fr(b.connu.epaisseurCm)} cm de vase`, b.connu.lineaireM && `${fr(b.connu.lineaireM)} m de linéaire`].filter((x): x is string => !!x), note = vu.length && !c.dejaEcrit ? `\n\nJ'ai bien noté : ${vu.join(', ')}.` : '';
  const liste = (x: string[]) => x.map(y => `- ${y}`).join('\n'), demander = (x: string[], intro: string) => (x.length ? `\n\n${intro}\n${liste(x)}` : ''), prix = e ? `\n\nL'estimation faite sur notre site donne une fourchette de ${fr(e.min)} à ${fr(e.max)} € ${e.ttc ? 'TTC' : 'HT'}. C'est un ordre de grandeur : le prix définitif dépend de l'accès, du volume réel et des conditions sur place.` : '';
  const rappelPrix = c.dejaEcrit ? '' : prix;
  const M: Record<string, Modele> = {
    infos: { cle: 'infos', titre: 'Demander ce qui manque', objet, corps: `${debut}${note}${demander(b.manques, 'Pour vous répondre précisément, il me manque :')}\n\nAvec ces éléments, je pourrai vous dire ce qui est possible et vous proposer la suite.${fin}` },
    visite: { cle: 'visite', titre: 'Proposer une visite', objet, corps: `${debut}${note}${rappelPrix}\n\nLe mieux est que je passe voir le site pour vérifier les accès et prendre les mesures. Quelles sont vos disponibilités dans les prochaines semaines ?${demander(b.manques.filter(x => !/surface|épaisseur|longueur|accès pour/.test(x)), 'D\'ici là, pouvez-vous m\'envoyer :')}${fin}` },
    appel: { cle: 'appel', titre: 'Proposer un appel', objet, corps: `${debut}${note}\n\nJe vous propose d'en parler par téléphone. À quel moment puis-je vous appeler${l?.tel ? ` au ${l.tel}` : ', et à quel numéro'} ?${fin}` },
    ...(e ? { prix: { cle: 'prix', titre: 'Confirmer la fourchette', objet, corps: `${debut}${note}${prix}${demander(b.manques, 'Pour établir un devis, pouvez-vous me préciser :')}\n\nSi ce budget vous convient, je vous propose ensuite une visite sur place.${fin}` } } : {}),
    relance: { cle: 'relance', titre: 'Relancer', objet, corps: `Bonjour,\n\n${c.devis?.envoyeLe ? `Je me permets de revenir vers vous au sujet de notre devis${c.devis.numero ? ` ${c.devis.numero}` : ''} (${c.devis.nom}), envoyé le ${c.devis.envoyeLe.split('-').reverse().join('/')}.\n\nAvez-vous pu en prendre connaissance ? Je peux l'adapter ou en parler avec vous si besoin.` : `Je me permets de revenir vers vous au sujet de ${b.travaux.length ? sujet.replace(/^le /, 'votre projet : le ').replace(/^la /, 'votre projet : la ') : 'votre demande'}.\n\nVotre projet est-il toujours d'actualité ? Je reste disponible pour en parler ou passer voir le site.`}${fin}` },
    ...(c.devis?.fait ? { devis: { cle: 'devis', titre: 'Annoncer le devis', objet: `Notre devis : ${c.devis.nom}`, corps: `Bonjour,\n\nSuite à votre demande, votre devis${c.devis.numero ? ` ${c.devis.numero}` : ''} (${c.devis.nom}) est prêt. Vous le recevrez dans un mail séparé.\n\nJe reste disponible pour toute question ou pour l'adapter à votre besoin.${fin}` } } : {}),
    ...(l?.recontact === 'non' ? { dispo: { cle: 'dispo', titre: 'Rester disponible', objet, corps: `Bonjour,\n\nMerci d'avoir utilisé notre outil d'estimation${b.travaux.length ? ` pour ${sujet}` : ''}${court && court.length < 40 ? ` (${court})` : ''}.${prix}\n\nSi vous souhaitez un devis précis ou une visite, il vous suffit de répondre à ce mail. Sinon, vous n'avez rien à faire.${fin}` } } : {}),
    libre: { cle: 'libre', titre: 'Réponse courte', objet, corps: `${debut}\n\n${fin.trimStart()}` },
    refus: { cle: 'refus', titre: 'Décliner', objet, corps: `${debut}\n\nAprès étude, nous ne pouvons malheureusement pas répondre favorablement à cette demande. Je vous souhaite de trouver rapidement une entreprise pour ces travaux.${fin}` },
  };
  const gros = b.manques.filter(x => !/photos|période|téléphone/.test(x)), une = c.attend && (c.joursSansReponse ?? 0) >= 5 ? 'relance' : c.devis?.fait && !c.devis.envoyeLe ? 'devis' : M.dispo && !c.dejaEcrit ? 'dispo' : c.dejaEcrit ? (gros.length ? 'infos' : 'visite') : b.veut.visite ? 'visite' : gros.length ? 'infos' : e ? 'prix' : b.veut.rappel ? 'appel' : 'visite';
  return [M[une], ...Object.values(M).filter(x => x.cle !== une)].filter((x): x is Modele => !!x);
}
