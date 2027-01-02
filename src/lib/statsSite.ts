// Audience of curagevandaele.fr, counted exactly like the administration of the site: visits of the team are left out
import { format } from 'date-fns';

export interface Visite { t: Date; path?: string; sid: string; vid?: string; vnew?: boolean; duration?: number; source?: string; referrer?: string; device?: string; entry?: boolean; campaign?: string }
export interface SessionOutil { completed?: boolean; last_panel?: number }
export interface Ligne { nom: string; n: number; detail?: string }
export interface Jour { jour: string; visiteurs: number; visites: number; pages: number }
export interface Stats { visiteurs: number; nouveaux: number; visites: number; pages: number; secondes: number; equipe: number; avant?: number; jours: Jour[]; heures: number[]; parPage: Ligne[]; sources: Ligne[]; sites: Ligne[]; entrees: Ligne[]; appareils: Ligne[] }

const JOUR = 864e5, cle = (d: Date) => format(d, 'yyyy-MM-dd');
const quiEst = (v: Visite) => v.vid || `s:${v.sid}`;
export const duree = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`);
const PAGES: Record<string, string> = { '': 'Accueil', index: 'Accueil', estimation: 'Outil d\'estimation', services: 'Services', chantiers: 'Chantiers', conseils: 'Conseils', 'mentions-legales': 'Mentions légales', 'prix-curage-etang': 'Prix du curage d\'étang', 'curage-par-aspiration': 'Curage par aspiration', hydrocurage: 'Hydrocurage', 'faucardage-etang': 'Faucardage d\'étang', 'etang-envase': 'Étang envasé', 'etang-de-peche': 'Étang de pêche', 'etang-envahi-algues-nenuphars': 'Algues et nénuphars', 'boues-de-curage': 'Boues de curage', 404: 'Page introuvable' };
export const nomPage = (p = '/') => { const x = (p.split('/').pop() ?? '').replace(/\.html$/, ''); return PAGES[x] ?? x; };
const SOURCES: Record<string, string> = { direct: 'Adresse tapée ou favori', interne: 'D\'une page à l\'autre du site', 'moteur de recherche': 'Google et autres moteurs', 'réseau social': 'Réseaux sociaux', 'autre site': 'Un autre site', campagne: 'Campagne' };
export const nomSource = (s?: string) => (s ? SOURCES[s] ?? s : 'Inconnue');

function compter(l: Visite[], f: (v: Visite) => string, max = 8, temps = false): Ligne[] {
  const m = new Map<string, { n: number; s: number }>(); for (const v of l) { const k = f(v); if (k) { const x = m.get(k) ?? { n: 0, s: 0 }; x.n++; x.s += v.duration ?? 0; m.set(k, x); } }
  return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, max).map(([nom, x]) => ({ nom, n: x.n, ...(temps ? { detail: `${duree(Math.round(x.s / x.n))} en moyenne` } : {}) }));
}
// toutes may go back twice as far as nb days: the older half is only used to compare
export function statsSite(toutes: Visite[], nb: number, now: Date, comparer = false): Stats {
  const debut = now.getTime() - nb * JOUR, recentes = toutes.filter(v => v.t.getTime() >= debut), l = recentes.filter(v => v.source !== 'équipe'), nbUniques = (x: Visite[]) => new Set(x.map(quiEst)).size;
  const parJour = new Map<string, Visite[]>(), depart = new Map<string, Date>();
  for (const v of l) { const k = cle(v.t); parJour.set(k, [...(parJour.get(k) ?? []), v]); const d = depart.get(v.sid); if (!d || v.t < d) depart.set(v.sid, v.t); }
  const heures = Array<number>(24).fill(0); for (const d of depart.values()) heures[d.getHours()]++;
  return {
    visiteurs: nbUniques(l), nouveaux: new Set(l.filter(v => v.vid && v.vnew).map(v => v.vid)).size, visites: new Set(l.map(v => v.sid)).size, pages: l.length, secondes: l.length ? Math.round(l.reduce((a, v) => a + (v.duration ?? 0), 0) / l.length) : 0,
    equipe: new Set(recentes.filter(v => v.source === 'équipe').map(v => v.sid)).size, ...(comparer ? { avant: nbUniques(toutes.filter(v => v.source !== 'équipe' && v.t.getTime() < debut && v.t.getTime() >= debut - nb * JOUR)) } : {}),
    jours: Array.from({ length: nb }, (_, i) => { const jour = cle(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (nb - 1 - i), 12)), x = parJour.get(jour) ?? []; return { jour, visiteurs: nbUniques(x), visites: new Set(x.map(v => v.sid)).size, pages: x.length }; }), heures,
    parPage: compter(l, v => nomPage(v.path), 8, true), sources: compter(l, v => nomSource(v.source)), sites: compter(l.filter(v => !/curagevandaele\.fr$/.test(v.referrer ?? '')), v => (v.referrer ?? '').replace(/^www\./, '')), entrees: compter(l.filter(v => v.entry), v => nomPage(v.path)), appareils: compter(l, v => (v.device === 'mobile' ? 'Téléphone ou tablette' : v.device === 'ordinateur' ? 'Ordinateur' : 'Inconnu')),
  };
}
// One line per visit of a day: when, from where, which pages
export function visitesDuJour(l: Visite[], jour: string) {
  const m = new Map<string, Visite[]>(); for (const v of l) if (v.source !== 'équipe' && cle(v.t) === jour) m.set(v.sid, [...(m.get(v.sid) ?? []), v]);
  return [...m.values()].map(x => { x.sort((a, b) => a.t.getTime() - b.t.getTime()); return { cle: x[0].sid, t: x[0].t, source: nomSource(x[0].source), mobile: x[0].device === 'mobile', pages: x.map(v => nomPage(v.path)), secondes: x.reduce((a, v) => a + (v.duration ?? 0), 0) }; }).sort((a, b) => b.t.getTime() - a.t.getTime());
}
const COURT: Record<string, string> = { direct: 'En direct', interne: 'En direct', 'moteur de recherche': 'Recherche web', 'réseau social': 'Réseaux sociaux', 'autre site': 'Autre site', campagne: 'Campagne' };
// The latest visits, newest first, in a few words each. outil: the visitor opened the estimation tool
export function dernieresVisites(l: Visite[], nb: number, now: Date) {
  const m = new Map<string, Visite[]>(); for (const v of l) if (v.source !== 'équipe') m.set(v.sid, [...(m.get(v.sid) ?? []), v]);
  const jour = (d: Date) => { const n = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / JOUR); return n <= 0 ? '' : n === 1 ? 'Hier ' : `${format(d, 'd/MM')} `; };
  return [...m.values()].map(x => [...x].sort((a, b) => a.t.getTime() - b.t.getTime())).sort((a, b) => b[0].t.getTime() - a[0].t.getTime()).slice(0, nb).map(x => { const pages = x.map(v => nomPage(v.path)).filter((y, i, t) => y !== t[i - 1]), s = x[0].source; return { cle: x[0].sid, quand: `${jour(x[0].t)}${format(x[0].t, 'HH:mm')}`, source: s ? COURT[s] ?? s : 'Inconnue', pages, outil: pages.includes(PAGES.estimation) }; });
}
export const ETAPES_OUTIL = ['Zone', 'Problèmes', 'Travaux', 'Détails', 'Coordonnées', 'Terminé'];
export const entonnoir = (s: SessionOutil[]) => ETAPES_OUTIL.map((nom, i) => ({ nom, n: i === 5 ? s.filter(x => x.completed).length : s.filter(x => x.completed || (x.last_panel ?? 1) >= i + 1).length }));
