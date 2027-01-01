// What to publish and when: one or two publications a week, ranked on what worked on the accounts, the season and variety
import { addDays, format, startOfWeek } from 'date-fns';
import { CATALOGUE } from './catalogue';
import { choisirPassages } from './montage-passages';
import type { Plan, Proposition, Theme } from './types';
import type { Post } from '../../hooks/usePosts';

export type Rythme = 1 | 2;
// Best moments measured by Metricool: Wednesday midday for Facebook and Instagram, Sunday evening for Instagram
export const CRENEAUX: Record<Rythme, { jour: number; heure: string }[]> = { 1: [{ jour: 2, heure: '12:30' }], 2: [{ jour: 2, heure: '12:30' }, { jour: 6, heure: '20:00' }] };
export function creneaux(today: string, rythme: Rythme, nb: number, pris: string[] = []): { date: string; heure: string }[] {
  const lundi = startOfWeek(new Date(`${today}T12:00`), { weekStartsOn: 1 }), out: { date: string; heure: string }[] = [];
  for (let s = 0; out.length < nb && s < 60; s++) {
    const jours = CRENEAUX[rythme].map(c => ({ date: format(addDays(lundi, s * 7 + c.jour), 'yyyy-MM-dd'), heure: c.heure })), dim = format(addDays(lundi, s * 7 + 6), 'yyyy-MM-dd'), lun = format(addDays(lundi, s * 7), 'yyyy-MM-dd');
    // A week already holding enough publications is left alone, whatever their day
    let reste = rythme - pris.filter(d => d >= lun && d <= dim).length;
    for (const c of jours) if (c.date >= today && !pris.includes(c.date) && reste > 0 && out.length < nb) { out.push(c); reste--; }
  }
  return out;
}

const REVOIR = 150; // days before the same publication may come back
const ecart = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / 864e5);
export interface Prevu { date: string; heure: string; proposition: Proposition }
// Fills the free slots. Content added by the patron goes first, then no two neighbours on the same theme.
export function programmer({ today, rythme, nb, posts, lots = [], ecartees = [] }: { today: string; rythme: Rythme; nb: number; posts: Pick<Post, 'date' | 'proposition' | 'creeLe'>[]; lots?: Proposition[]; ecartees?: string[] }): Prevu[] {
  const dates = posts.flatMap(p => (p.date ? [p.date.slice(0, 10)] : [])), libres = creneaux(today, rythme, nb, dates), vus = new Map<string, string>();
  for (const p of posts) if (p.proposition) { const d = (p.date ?? p.creeLe).slice(0, 10); if (d > (vus.get(p.proposition) ?? '')) vus.set(p.proposition, d); }
  const toutes = [...lots, ...CATALOGUE].filter(p => !ecartees.includes(p.id)), prises = new Set<string>(), out: Prevu[] = [], parId = new Map(toutes.map(p => [p.id, p]));
  const voisins: { date: string; theme: Theme; genre: string }[] = posts.flatMap(p => { const q = p.proposition && parId.get(p.proposition); return q && p.date ? [{ date: p.date.slice(0, 10), theme: q.theme, genre: q.genre }] : []; });
  for (const c of libres) {
    const mois = Number(c.date.slice(5, 7)), avant = [...voisins].filter(v => v.date < c.date).sort((a, b) => b.date.localeCompare(a.date));
    const note = (p: Proposition) => {
      const vu = vus.get(p.id); if (prises.has(p.id) || (vu && Math.abs(ecart(vu, c.date)) < REVOIR) || (p.mois && !p.mois.includes(mois))) return -1;
      // Short season: publish before it closes
      const finSaison = p.mois && !p.mois.includes(mois === 12 ? 1 : mois + 1) ? 14 : 0;
      return p.force + (p.lot ? 40 : 0) + (p.mois ? 8 : 0) + finSaison - (avant[0]?.theme === p.theme ? 30 : 0) - (avant[1]?.theme === p.theme ? 10 : 0) - (avant[0]?.genre === p.genre ? 9 : 0);
    };
    const choix = toutes.map(p => ({ p, n: note(p) })).filter(x => x.n >= 0).sort((a, b) => b.n - a.n)[0];
    if (!choix) break;
    prises.add(choix.p.id); voisins.push({ date: c.date, theme: choix.p.theme, genre: choix.p.genre }); out.push({ ...c, proposition: choix.p });
  }
  return out;
}

// ── Content added by the patron ──
export type Moment = 'avant' | 'pendant' | 'apres';
export interface FichierLot { url: string; chemin: string; type: 'photo' | 'video'; moment: Moment; duree?: number; affiche?: string; mouvements?: { t: number; v: number }[] }
export interface Lot { id: string; theme: Theme; lieu?: string; note?: string; fichiers: FichierLot[]; creeLe: string }

interface Mots { accroche: string[]; avantApres: string; gestes: string[]; fin: string; intro: string; tags: string }
const MOTS: Record<Theme, Mots> = {
  aspiration: { accroche: ['Tout ça était au fond de l\'eau', 'Regardez ce qui sort'], avantApres: 'La vase est partie', gestes: ['La drague aspire la vase', 'Sans vider le plan d\'eau', 'Tout part par le tuyau'], fin: 'Un étang envasé ?', intro: 'La drague aspire la vase et l\'envoie par le tuyau, sans vider le plan d\'eau.', tags: '#curage #hydrocurage #etang #vase #entretien' },
  faucardage: { accroche: ['Regardez ce qui remonte', 'On ne voyait plus l\'eau'], avantApres: 'On revoit l\'eau', gestes: ['Le bateau coupe les plantes', 'Il ramasse dans la foulée', 'Rien ne reste dans l\'eau'], fin: 'Un étang envahi ?', intro: 'Le bateau coupe les plantes et les ramasse dans la foulée, pour qu\'elles ne pourrissent pas au fond.', tags: '#faucardage #etang #plantesaquatiques #entretien #nature' },
  pelle: { accroche: ['Le fond d\'un étang, à découvert', 'La pelle au travail'], avantApres: 'Le fond est propre', gestes: ['La pelle retire la vase', 'On retrouve le fond dur', 'On redessine les berges'], fin: 'Un étang à curer ?', intro: 'La pelle retire la vase, retrouve le fond dur et redessine les berges.', tags: '#pelleteuse #curage #etang #tp #chantier' },
  berges: { accroche: ['La berge partait dans l\'eau', 'Une berge remise en état'], avantApres: 'La berge tient', gestes: ['On prépare la berge', 'On la renforce', 'On remet en forme'], fin: 'Une berge à retenir ?', intro: 'On renforce la berge et on la remet en forme pour qu\'elle tienne.', tags: '#berges #etang #travaux #amenagement #riviere' },
  broyage: { accroche: ['Là où un tracteur s\'enfonce', 'La chenillette au travail'], avantApres: 'Le marais est rouvert', gestes: ['La chenillette passe partout', 'Les roseaux sont broyés', 'Le sol n\'est pas abîmé'], fin: 'Des roseaux à broyer ?', intro: 'Ses larges chenilles répartissent le poids : on travaille dans le marais sans l\'abîmer.', tags: '#marais #roseaux #broyage #zonehumide #chenillette' },
  conseil: { accroche: ['Un conseil pour votre étang', 'À savoir si vous avez un étang'], avantApres: 'Le résultat', gestes: ['Regardez bien', 'Surveillez ce signe', 'Mieux vaut s\'y prendre tôt'], fin: 'Une question sur votre étang ?', intro: 'Un conseil de terrain, pour garder un étang en bonne santé.', tags: '#etang #conseil #astuce #entretien #nature' },
  outil: { accroche: ['Estimez vos travaux en ligne', 'Combien pour votre étang ?'], avantApres: 'L\'estimation', gestes: ['Ouvrez l\'outil du site', 'Répondez aux questions', 'Une fourchette s\'affiche'], fin: 'Essayez, c\'est gratuit', intro: 'L\'outil de notre site donne une première fourchette de prix. Le devis précis suit la visite.', tags: '#etang #devis #estimation #curage' },
  entreprise: { accroche: ['Dans les coulisses', 'Notre quotidien'], avantApres: 'Et voilà', gestes: ['On prépare le matériel', 'On part en chantier', 'Une affaire de famille'], fin: 'On se voit sur un chantier ?', intro: 'Trois générations, un seul métier : redonner vie aux étangs, aux douves et aux marais.', tags: '#entreprisefamiliale #savoirfaire #hautsdefrance #chantier' },
};
const CONTACT = '👉 Estimation gratuite en ligne : curagevandaele.fr\n📞 06 32 44 11 17';
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Turns a batch of photos and clips into one or two publications, already cut and written
export function propositionsDuLot(lot: Lot): Proposition[] {
  const m = MOTS[lot.theme], ordre: Record<Moment, number> = { avant: 0, pendant: 1, apres: 2 }, f = [...lot.fichiers].sort((a, b) => ordre[a.moment] - ordre[b.moment]), ou = lot.lieu?.trim() ? `, ${lot.lieu.trim()}` : '', note = lot.note?.trim() ? `${majuscule(lot.note.trim())}\n\n` : '';
  if (!f.length) return [];
  const avant = f.filter(x => x.moment === 'avant'), apres = f.filter(x => x.moment === 'apres'), pendant = f.filter(x => x.moment === 'pendant'), fin: Plan = { duree: 2.6, fin: true, titre: m.fin };
  const passages = (x: FichierLot, nb: number, d: number): Plan[] => (x.type === 'photo' ? [{ duree: Math.min(d, 2.8), media: x.url, zoom: [1, 1.1] as [number, number] }] : choisirPassages(x.mouvements ?? [], x.duree ?? d, nb, d).map(debut => ({ duree: Math.min(d, Math.max(1, x.duree ?? d)), media: x.url, debut, son: true })));
  const base = { theme: lot.theme, genre: 'chantier' as const, tags: m.tags, lot: lot.id, affiche: f.find(x => x.affiche)?.affiche }, out: Proposition[] = [];
  if (avant.length && apres.length) {
    const corps = pendant.slice(0, 3).flatMap(x => passages(x, 1, 3)).map((p, i) => ({ ...p, texte: m.gestes[i % m.gestes.length] }));
    out.push({ ...base, id: `${lot.id}-avant-apres`, titre: `Avant / après${ou}`, force: 100, pourquoi: 'L\'avant / après se comprend en une seconde : c\'est le format le plus sûr avec tes images.',
      texte: `Avant / après${ou}. 👀\n\n${note}${m.intro}\n\n${CONTACT}`, court: `Avant / après${ou}. ${m.avantApres}.`,
      montage: { plans: [{ ...passages(apres[0], 1, 2)[0], duree: 1.6, titre: m.avantApres, son: false }, { ...passages(avant[0], 1, 3)[0], etiquette: 'Avant' }, ...corps, ...apres.slice(0, 2).map(x => ({ ...passages(x, 1, 3)[0], etiquette: 'Après' })), fin] } });
  }
  const source = pendant.length ? pendant : f, videos = source.filter(x => x.type === 'video'), nb = source.length === 1 ? 4 : source.length === 2 ? 2 : 1;
  const plans = source.slice(0, 6).flatMap(x => passages(x, x.type === 'video' ? nb : 1, source.length > 3 ? 2.6 : 3.2)).slice(0, 6);
  if (!out.length || videos.length) out.push({ ...base, id: `${lot.id}-chantier`, titre: `${m.accroche[0]}${ou}`, force: videos.length ? 92 : 78, pourquoi: videos.length ? 'Tes propres images filmées : j\'ai gardé les passages où ça bouge le plus.' : 'Tes photos, mises en mouvement avec un texte sur chacune.',
    texte: `${m.accroche[0]}. 💪\n\n${note}${m.intro}${ou ? `\n\n📍 ${lot.lieu!.trim()}` : ''}\n\n${CONTACT}`, court: `${m.accroche[0]}. ${m.gestes[1]}.`,
    montage: { plans: [...plans.map((p, i) => (i === 0 ? { ...p, titre: m.accroche[out.length % m.accroche.length] } : { ...p, texte: m.gestes[(i - 1) % m.gestes.length] })).map((p, i) => (i > m.gestes.length ? { ...p, texte: undefined } : p)), fin] } });
  return out;
}
