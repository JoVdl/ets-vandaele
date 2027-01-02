// What to publish and when: one to three publications a week, ranked on what worked on the accounts, the season and variety
import { addDays, format, startOfWeek } from 'date-fns';
import { CATALOGUE } from './catalogue';
import { choisirPassages } from './montage-passages';
import { caler } from './musiques';
import { dureeMontage, type Format, type Plan, type Proposition, type Style, type Theme } from './types';
import type { Post } from '../../hooks/usePosts';

export type Rythme = 1 | 2 | 3;
// Best moments measured by Metricool: Wednesday midday for Facebook and Instagram, Sunday evening for Instagram, Friday midday for all three
export const CRENEAUX: Record<Rythme, { jour: number; heure: string }[]> = { 1: [{ jour: 2, heure: '12:30' }], 2: [{ jour: 2, heure: '12:30' }, { jour: 6, heure: '20:00' }], 3: [{ jour: 2, heure: '12:30' }, { jour: 4, heure: '12:30' }, { jour: 6, heure: '20:00' }] };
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
const RESERVE = 60; // when everything has been used: the least recent one, never sooner than this
const ecart = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00Z`) - Date.parse(`${a}T12:00Z`)) / 864e5);
// How much two publications look alike: nobody should feel they have already seen it
export function ressemblance(a: Proposition, b?: Proposition): number {
  if (!b) return 0; const photos = !!a.photos || !!b.photos, da = dureeMontage(a.montage), db = dureeMontage(b.montage);
  return (a.theme === b.theme ? 30 : 0) + (a.format && a.format === b.format ? 24 : 0) + (a.genre === b.genre ? 6 : 0) + (photos ? 0 : ((a.montage.style ?? 'cartouche') === (b.montage.style ?? 'cartouche') ? 12 : 0) + (a.montage.musique && a.montage.musique === b.montage.musique ? 12 : 0) + (Math.abs(da - db) < 4 ? 8 : 0));
}
export interface Prevu { date: string; heure: string; proposition: Proposition; reprise?: string }
type Passe = Pick<Post, 'date' | 'proposition' | 'creeLe'> & { plateformes?: string[] };
export const seulTikTok = (p: { plateformes?: string[] }) => p.plateformes?.length === 1 && p.plateformes[0] === 'TikTok';
// Fills the free slots. Content added by the patron goes first, then neighbours that differ: theme, format, look, music and length.
export function programmer({ today, rythme, nb, posts, lots = [], ecartees = [] }: { today: string; rythme: Rythme; nb: number; posts: Passe[]; lots?: Proposition[]; ecartees?: string[] }): Prevu[] {
  posts = posts.filter(p => !seulTikTok(p)); // the daily TikTok trial lives beside the usual rhythm
  const dates = posts.flatMap(p => (p.date ? [p.date.slice(0, 10)] : [])), libres = creneaux(today, rythme, nb, dates), vus = new Map<string, string>();
  for (const p of posts) if (p.proposition) { const d = (p.date ?? p.creeLe).slice(0, 10); if (d > (vus.get(p.proposition) ?? '')) vus.set(p.proposition, d); }
  const toutes = [...lots, ...CATALOGUE].filter(p => !p.tiktok && !ecartees.includes(p.id)), prises = new Set<string>(), out: Prevu[] = [], parId = new Map(toutes.map(p => [p.id, p]));
  const voisins: { date: string; p: Proposition }[] = posts.flatMap(p => { const q = p.proposition && parId.get(p.proposition); return q && p.date ? [{ date: p.date.slice(0, 10), p: q }] : []; });
  for (const c of libres) {
    const mois = Number(c.date.slice(5, 7)), avant = [...voisins].filter(v => v.date < c.date).sort((a, b) => b.date.localeCompare(a.date));
    const note = (p: Proposition) => {
      const vu = vus.get(p.id); if (prises.has(p.id) || (vu && Math.abs(ecart(vu, c.date)) < REVOIR) || (p.mois && !p.mois.includes(mois))) return -1;
      // Short season: publish before it closes
      const finSaison = p.mois && !p.mois.includes(mois === 12 ? 1 : mois + 1) ? 14 : 0;
      return p.force + (p.lot ? 40 : 0) + (p.mois ? 8 : 0) + finSaison - ressemblance(p, avant[0]?.p) - ressemblance(p, avant[1]?.p) * .4;
    };
    const neuf = toutes.map(p => ({ p, n: note(p) })).filter(x => x.n >= 0).sort((a, b) => b.n - a.n)[0];
    // Nothing new left: the one seen the longest ago comes back rather than an empty week
    const ancien = neuf ? undefined : toutes.filter(p => !prises.has(p.id) && vus.has(p.id) && Math.abs(ecart(vus.get(p.id)!, c.date)) >= RESERVE && (!p.mois || p.mois.includes(mois))).sort((a, b) => vus.get(a.id)!.localeCompare(vus.get(b.id)!))[0];
    const choix = neuf ?? (ancien && { p: ancien });
    if (!choix) break;
    prises.add(choix.p.id); voisins.push({ date: c.date, p: choix.p }); out.push({ ...c, proposition: choix.p, ...(ancien ? { reprise: vus.get(ancien.id) } : {}) });
  }
  return out;
}

// ── Trial: one TikTok a day ──
export interface Essai { debut: string; fin: string }
export const JOURS_ESSAI = 28;
const jourPlus = (d: string, n: number) => format(addDays(new Date(`${d}T12:00`), n), 'yyyy-MM-dd');
export const nouvelEssai = (today: string): Essai => ({ debut: jourPlus(today, 1), fin: jourPlus(today, JOURS_ESSAI) });
// Best TikTok hours measured by Metricool: 18 h on weekdays, 10 h at the weekend
const heureTikTok = (d: string) => ([0, 6].includes(new Date(`${d}T12:00`).getDay()) ? '10:00' : '18:00');
// Days of a month kept for a short video when the plan is limited: always the one farthest from the others
function repartir(libres: string[], occupes: string[], n: number): string[] {
  const t = (d: string) => Date.parse(d) / 864e5, pris = occupes.map(t), out: string[] = [], reste = [...libres];
  while (out.length < n && reste.length) { const ecart = (d: string) => Math.min(99, ...pris.map(x => Math.abs(x - t(d)))), d = reste.reduce((a, b) => (ecart(b) > ecart(a) ? b : a)); reste.splice(reste.indexOf(d), 1); out.push(d); pris.push(t(d)); }
  return out;
}
// A short video on every day of the trial without another TikTok, each used once. reste: what the plan still allows in a month.
export function programmerCourtes({ today, essai, posts, prevus, ecartees = [], reste }: { reste?: (mois: string) => number; today: string; essai?: Essai | null; posts: Passe[]; prevus: Prevu[]; ecartees?: string[] }): Prevu[] {
  if (!essai) return [];
  const prises = new Set([...ecartees, ...posts.flatMap(p => p.proposition ?? [])]), occupes = new Set([...prevus.map(p => p.date), ...posts.flatMap(p => (p.date && (!p.plateformes || p.plateformes.includes('TikTok')) ? [p.date.slice(0, 10)] : []))]), out: Prevu[] = [];
  const gardes = new Set<string>();
  if (reste) {
    const libres: Record<string, string[]> = {}; for (let d = essai.debut > today ? essai.debut : today; d <= essai.fin; d = jourPlus(d, 1)) if (!occupes.has(d)) (libres[d.slice(0, 7)] ??= []).push(d);
    for (const m of Object.keys(libres)) for (const d of repartir(libres[m], [...occupes, ...gardes], Math.max(0, reste(m)))) gardes.add(d);
  }
  let avant: Proposition | undefined;
  for (let d = essai.debut > today ? essai.debut : today; d <= essai.fin; d = jourPlus(d, 1)) {
    if (occupes.has(d)) { avant = CATALOGUE.find(c => posts.some(p => p.date?.slice(0, 10) === d && p.proposition === c.id)) ?? prevus.find(p => p.date === d)?.proposition ?? avant; continue; }
    if (reste && !gardes.has(d)) continue;
    const choix = CATALOGUE.filter(p => p.tiktok && !prises.has(p.id)).map(p => ({ p, n: p.force - ressemblance(p, avant) })).sort((a, b) => b.n - a.n)[0]?.p; if (!choix) break;
    prises.add(choix.id); avant = choix; out.push({ date: d, heure: heureTikTok(d), proposition: choix });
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
// Each batch gets its own look and music, always the same for a given batch
const ALLURES: { style: Style; musique: string }[] = [{ style: 'affiche', musique: 'tambours' }, { style: 'epure', musique: 'detente' }, { style: 'cartouche', musique: 'funk' }, { style: 'affiche', musique: 'banjo' }, { style: 'carnet', musique: 'ukulele' }, { style: 'epure', musique: 'elan' }, { style: 'cartouche', musique: 'energie' }];
const CONTACT = '👉 Estimation gratuite en ligne : curagevandaele.fr\n📞 06 32 44 11 17';
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Turns a batch of photos and clips into one or two publications, already cut and written
export function propositionsDuLot(lot: Lot): Proposition[] {
  const m = MOTS[lot.theme], ordre: Record<Moment, number> = { avant: 0, pendant: 1, apres: 2 }, f = [...lot.fichiers].sort((a, b) => ordre[a.moment] - ordre[b.moment]), ou = lot.lieu?.trim() ? `, ${lot.lieu.trim()}` : '', note = lot.note?.trim() ? `${majuscule(lot.note.trim())}\n\n` : '';
  if (!f.length) return [];
  const avant = f.filter(x => x.moment === 'avant'), apres = f.filter(x => x.moment === 'apres'), pendant = f.filter(x => x.moment === 'pendant'), fin: Plan = { duree: 2.6, fin: true, titre: m.fin };
  const passages = (x: FichierLot, nb: number, d: number): Plan[] => (x.type === 'photo' ? [{ duree: Math.min(d, 2.8), media: x.url, zoom: [1, 1.1] as [number, number] }] : choisirPassages(x.mouvements ?? [], x.duree ?? d, nb, d).map(debut => ({ duree: Math.min(d, Math.max(1, x.duree ?? d)), media: x.url, debut, son: true })));
  const allure = (d: number) => ALLURES[([...lot.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) + d) % ALLURES.length], format = (n: number): Format => (n > 5 ? 'histoire' : 'court');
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
  return out.map((p, i) => ({ ...p, format: format(p.montage.plans.length), montage: caler({ ...p.montage, ...allure(i * 2) }) }));
}
