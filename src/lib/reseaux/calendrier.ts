// Publications day by day: what went out with its figures, what is approved, what is only suggested
import { addDays, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import type { Post } from '../../hooks/usePosts';
import { racine } from './bibliotheque';
import { CATALOGUE } from './catalogue';
import { etatParution, type Etat } from './parution';
import { CRENEAUX, seulTikTok, type Essai, type Prevu, type Rythme } from './programme';
import { PUBLIES, type Publie } from './publies';

export interface Evenement { cle: string; date: string; heure?: string; titre: string; affiche?: string; etat: Etat; post?: Post; prevu?: Prevu; publie?: Publie; tiktok?: boolean }
export interface Semaine { debut: string; jours: { date: string; posts: Evenement[] }[]; sortis: number; valides: number; aValider: number; manque: number }

const jour = (d: Date) => format(d, 'yyyy-MM-dd');
export const lundi = (d: string) => jour(startOfWeek(parseISO(d), { weekStartsOn: 1 }));
export const plus = (d: string, n: number) => jour(addDays(parseISO(d), n));
export const afficheDe = (p: Post) => p.affiche ?? CATALOGUE.find(c => c.id === p.proposition)?.affiche ?? (p.video ? undefined : p.media?.[0]);
// Gone out, or on its way without anything left to do
export const sorti = (e: Etat) => e === 'publie' || e === 'parti';
export const valide = (e: Etat) => e === 'valide' || e === 'programme' || e === 'change';

export function evenements(posts: Post[], prevus: Prevu[], now: Date, publies = PUBLIES): Evenement[] {
  const pris = new Set<Publie>(), out: Evenement[] = [];
  for (const post of posts) {
    const date = (post.date ?? (post.statut === 'publie' ? post.creeLe : '')).slice(0, 10); if (!date) continue;
    const etat = etatParution(post, now), publie = sorti(etat) ? publies.find(x => x.date === date && !pris.has(x)) : undefined; if (publie) pris.add(publie);
    out.push({ cle: post.id, date, heure: post.heure, titre: post.titre ?? post.texte.slice(0, 70), affiche: afficheDe(post) ?? (publie && racine(publie.vignette)), etat, post, publie, tiktok: seulTikTok(post) });
  }
  for (const p of publies) if (!pris.has(p)) out.push({ cle: `p-${p.date}-${p.titre}`, date: p.date, titre: p.titre, affiche: racine(p.vignette), etat: 'publie', publie: p });
  for (const prevu of prevus) out.push({ cle: `i-${prevu.proposition.id}`, date: prevu.date, heure: prevu.heure, titre: prevu.proposition.titre, affiche: prevu.proposition.affiche, etat: 'a_valider', prevu, tiktok: !!prevu.proposition.tiktok });
  return out.sort((a, b) => `${a.date}${a.heure ?? ''}`.localeCompare(`${b.date}${b.heure ?? ''}`));
}

// A hole: fewer posts out or approved than the chosen rhythm. Past weeks are never holes, nothing can be done there.
export function semaine(debut: string, liste: Evenement[], rythme: number, today: string, essai?: Essai | null): Semaine {
  const jours = Array.from({ length: 7 }, (_, i) => { const date = plus(debut, i); return { date, posts: liste.filter(e => e.date === date) }; }), tous = jours.flatMap(j => j.posts);
  const sortis = tous.filter(e => sorti(e.etat)).length, valides = tous.filter(e => valide(e.etat)).length;
  const fait = (e: Evenement) => sorti(e.etat) || valide(e.etat), usuels = tous.filter(e => !e.tiktok && fait(e)).length;
  // Days already gone cannot be filled any more
  const restants = CRENEAUX[rythme as Rythme].filter(c => plus(debut, c.jour) >= today).length - tous.filter(e => !e.tiktok && fait(e) && e.date >= today).length;
  // During the trial, each suggested TikTok still has to be approved
  const courtes = essai ? jours.filter(j => j.date >= today && j.date >= essai.debut && j.date <= essai.fin && j.posts.some(e => e.tiktok && e.etat === 'a_valider') && !j.posts.some(fait)).length : 0;
  return { debut, jours, sortis, valides, aValider: tous.filter(e => e.etat === 'a_valider').length, manque: plus(debut, 6) < today ? 0 : Math.max(0, Math.min(rythme - usuels, restants)) + courtes };
}
export function mois(ym: string, liste: Evenement[], rythme: number, today: string, essai?: Essai | null): Semaine[] {
  const out: Semaine[] = []; for (let d = jour(startOfWeek(startOfMonth(parseISO(`${ym}-01`)), { weekStartsOn: 1 })); d.slice(0, 7) <= ym; d = plus(d, 7)) out.push(semaine(d, liste, rythme, today, essai));
  return out;
}
// "Il manque 1 post", in the words of the patron
export function bilan(s: Semaine, today: string): { mot: string; alerte: boolean } {
  const n = (x: number, m: string) => `${x} ${m}${x > 1 ? 's' : ''}`, parts = [s.sortis && n(s.sortis, 'publié'), s.valides && n(s.valides, 'validé'), s.aValider && `${s.aValider} à valider`].filter(Boolean) as string[];
  if (plus(s.debut, 6) < today) return { mot: s.sortis ? n(s.sortis, 'publié') : 'Rien publié', alerte: false };
  return { mot: parts.length ? parts.join(', ') : 'Rien de prévu', alerte: s.manque > 0 };
}
export const court = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} M` : v >= 1e4 ? `${Math.round(v / 1e3)} k` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace('.', ',').replace(',0', '')} k` : String(v));
