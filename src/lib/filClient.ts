// One person or organisation, everything that happened with them, and where things stand
import { calculer, type Chiffrage } from './chiffrage';
import { cleClient } from './clients';
import { archivee, lireDemande, normaliser, parClient, reperes, statutDe } from './demandesSite';
import { estimationClient } from './estimationDevis';
import type { Demande } from './siteVitrine';

export type Genre = 'appel' | 'visite' | 'note';
export interface Evenement { id: string; le: string; genre: Genre; texte: string }
// Kept in "suivis": what the patron notes by hand. Requests, quotes and mails are read where they already are
export interface Suivi { id: string; reperes: string[]; nom: string; evenements?: Evenement[]; prochaine?: { le: string; quoi: string }; clos?: 'gagne' | 'perdu'; majLe: string }
export interface Envoi { id: string; a: string; objet: string; texte: string; le: string; de: string; etat: string; messageId?: string }
export interface Echange { id: string; le: string; sens: 'recu' | 'envoye'; objet: string; texte: string; boite: string; pieces: string[]; messageId?: string }
export type Activite = Record<string, { recu?: string; envoye?: string }>;
export interface Contact { cle: string; nom: string; reperes: string[]; mail?: string; tel?: string; demandes: Demande[]; devis: Chiffrage[]; suivi?: Suivi }

const rep = (x: { mail?: string; tel?: string; nom?: string }) => [normaliser(x.mail ?? ''), normaliser(x.tel ?? ''), x.nom && cleClient(x.nom) ? `cli:${cleClient(x.nom)}` : ''].filter(Boolean);
export const repDevis = (c: Chiffrage) => rep({ mail: c.email, tel: c.tel, nom: c.client });
const commun = (a: string[], b: string[]) => a.some(x => b.includes(x));
export function contactDe(x: { nom: string; mail?: string; tel?: string; demandes?: Demande[] }, devis: Chiffrage[], suivis: Suivi[]): Contact {
  const ds = x.demandes ?? [], r = [...new Set([...ds.flatMap(reperes), ...rep(x)])], su = suivis.find(s => commun(s.reperes, r)), tous = [...new Set([...r, ...(su?.reperes ?? [])])], ids = ds.map(d => d.id);
  return { cle: r[0], nom: x.nom, reperes: tous, mail: x.mail || tous.find(y => y.includes('@')), tel: x.tel, demandes: ds, devis: devis.filter(c => (c.demandeId && ids.includes(c.demandeId)) || commun(repDevis(c), tous)), suivi: su };
}
// Everyone being talked with: requests of the site, quotes sent, and anyone with a note
export function contacts(demandes: Demande[], devis: Chiffrage[], suivis: Suivi[]): Contact[] {
  const out = parClient(demandes.filter(d => !archivee(d))).map(g => { const l = lireDemande(g.d); return contactDe({ nom: l.nom, mail: l.mail, tel: l.tel, demandes: [g.d, ...g.autres] }, devis, suivis); }), pris = new Set(out.flatMap(c => c.devis.map(x => x.id))), su = new Set(out.map(c => c.suivi?.id).filter(Boolean));
  for (const c of devis) { if (pris.has(c.id) || c.statut === 'brouillon' || !c.client) continue; const x = contactDe({ nom: c.client, mail: c.email, tel: c.tel }, devis, suivis); x.devis.forEach(y => pris.add(y.id)); if (x.suivi) { if (su.has(x.suivi.id)) continue; su.add(x.suivi.id); } out.push(x); }
  for (const s of suivis) if (!su.has(s.id)) { const t = s.reperes.find(r => /^\d{9}$/.test(r)); out.push(contactDe({ nom: s.nom, mail: s.reperes.find(r => r.includes('@')), tel: t && `0${t}` }, devis, [s])); }
  return out;
}

export type Etape = 'rappel' | 'repondre' | 'relancer' | 'estimation' | 'visite' | 'attente' | 'devis' | 'gagne' | 'perdu';
export const ETAPES: Record<Etape, { nom: string; ton: 'red' | 'orange' | 'blue' | 'green' | 'gray' }> = { rappel: { nom: 'À faire', ton: 'red' }, repondre: { nom: 'À répondre', ton: 'red' }, relancer: { nom: 'À relancer', ton: 'orange' }, estimation: { nom: 'Juste une estimation', ton: 'gray' }, visite: { nom: 'Rendez-vous prévu', ton: 'blue' }, devis: { nom: 'Devis envoyé', ton: 'blue' }, attente: { nom: 'En attente du client', ton: 'gray' }, gagne: { nom: 'Gagné', ton: 'green' }, perdu: { nom: 'Sans suite', ton: 'gray' } };
export const ORDRE: Etape[] = ['rappel', 'repondre', 'relancer', 'estimation', 'visite', 'devis', 'attente', 'gagne', 'perdu'];
export interface Etat { etape: Etape; phrase: string; jours?: number; recu?: string; envoye?: string; delai?: Date }
const max = (l: (string | undefined)[]) => l.filter((x): x is string => !!x).sort().at(-1), ecart = (d: string, now: Date) => Math.max(0, Math.floor((now.getTime() - Date.parse(d)) / 864e5)), dj = (n: number) => (n === 0 ? 'aujourd\'hui' : n === 1 ? 'depuis hier' : `depuis ${n} jours`), fr = (d: string) => d.slice(0, 10).split('-').reverse().join('/');
export function etatDe(c: Contact, now: Date, act: Activite = {}, envois: Envoi[] = [], mails: Echange[] = []): Etat {
  const s = c.suivi, jour = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, ms = c.reperes.filter(r => r.includes('@')), st = c.demandes.map(statutDe), envoyes = c.devis.filter(d => d.statut === 'envoye');
  const recu = max([...c.demandes.map(d => d.date?.toISOString()), ...ms.map(m => act[m]?.recu), ...mails.filter(m => m.sens === 'recu').map(m => m.le)]);
  const envoye = max([...ms.map(m => act[m]?.envoye), ...mails.filter(m => m.sens === 'envoye').map(m => m.le), ...envois.filter(e => e.etat === 'envoye' && ms.includes(e.a)).map(e => e.le), ...(s?.evenements ?? []).filter(e => e.genre !== 'note' && e.le.slice(0, 10) <= jour).map(e => e.le), ...envoyes.flatMap(d => [d.envoyeLe, ...(d.relances ?? [])]).map(d => d && `${d}T12:00:00.000Z`)]), x = { recu, envoye };
  if (s?.clos === 'gagne' || (!s?.clos && (st[0] === 'chantier_gagne' || c.devis.some(d => d.statut === 'accepte')))) return { etape: 'gagne', phrase: 'Accord du client', ...x };
  if (s?.clos === 'perdu' || st[0] === 'sans_suite') return { etape: 'perdu', phrase: 'Plus rien à faire', ...x };
  if (s?.prochaine) { if (s.prochaine.le <= jour) return { etape: 'rappel', phrase: `${s.prochaine.quoi}${s.prochaine.le < jour ? `, prévu le ${fr(s.prochaine.le)}` : ', aujourd\'hui'}`, ...x }; if (!recu || (envoye && envoye >= recu)) return { etape: 'visite', phrase: `${s.prochaine.quoi}, le ${fr(s.prochaine.le)}`, ...x }; }
  // Marked as contacted on the site, by a way the app cannot see
  if (!envoye && ['contacte', 'devis_envoye'].includes(st[0])) return { etape: st[0] === 'devis_envoye' ? 'devis' : 'attente', phrase: 'Contacté, sans mail retrouvé', ...x };
  // Everyone who used the tool said no to being contacted, and nobody has written since
  if (!envoye && !c.devis.length && c.demandes.length && c.demandes.every(d => lireDemande(d).recontact === 'non') && recu === max(c.demandes.map(d => d.date?.toISOString()))) { const j = recu ? ecart(recu, now) : 0; return { etape: 'estimation', phrase: `Pas de rappel demandé, ${dj(j)}`, jours: j, ...x }; }
  if (recu && (!envoye || recu > envoye)) { const j = ecart(recu, now); return { etape: 'repondre', phrase: `${envoye ? 'Il a répondu' : j ? 'Sans réponse' : 'Reçue'} ${dj(j)}`, jours: j, ...x, ...(!envoye && c.demandes[0]?.date ? { delai: c.demandes[0].date } : {}) }; }
  const j = envoye ? ecart(envoye, now) : undefined; if (envoyes.length) return { etape: (j ?? 0) >= 10 ? 'relancer' : 'devis', phrase: `Devis sans réponse ${dj(j ?? 0)}`, jours: j, ...x };
  return { etape: (j ?? 0) >= 7 ? 'relancer' : 'attente', phrase: j === undefined ? 'Aucun échange' : `Dernier message de ta part ${j === 0 ? 'aujourd\'hui' : j === 1 ? 'hier' : `il y a ${j} jours`}`, jours: j, ...x };
}

export interface Ligne { id: string; le: string; sens: 'recu' | 'envoye' | 'interne'; genre: 'demande' | 'mail' | 'devis' | Genre; titre: string; texte?: string; lien?: string; demande?: Demande; pieces?: string[]; messageId?: string; via?: string }
// Oldest first, like a conversation
export function fil(c: Contact, mails: Echange[], envois: Envoi[]): Ligne[] {
  const l: Ligne[] = [], ids = new Set(mails.map(m => m.messageId).filter(Boolean)), ms = c.reperes.filter(r => r.includes('@')), midi = (d: string) => `${d}T12:00:00.000Z`;
  for (const d of c.demandes) { const x = lireDemande(d), e = estimationClient(d); l.push({ id: `d${d.id}`, le: d.date?.toISOString() ?? '', sens: 'recu', genre: 'demande', titre: x.origine, texte: [x.travaux.length ? [x.travaux.join(', '), x.surface, x.lieu].filter(Boolean).join(' · ') : '', x.message, e && `Prix vu : ${Math.round(e.min).toLocaleString('fr-FR')} à ${Math.round(e.max).toLocaleString('fr-FR')} € ${e.ttc ? 'TTC' : 'HT'}`].filter(Boolean).join('\n'), demande: d }); }
  for (const m of mails) l.push({ id: m.id, le: m.le, sens: m.sens, genre: 'mail', titre: m.objet, texte: sansCitation(m.texte), pieces: m.pieces, messageId: m.messageId, via: m.boite });
  for (const e of envois) if (e.etat === 'envoye' && ms.includes(e.a) && !(e.messageId && ids.has(e.messageId))) l.push({ id: `e${e.id}`, le: e.le, sens: 'envoye', genre: 'mail', titre: e.objet, texte: e.texte, messageId: e.messageId, via: e.de });
  for (const q of c.devis) { const t = `${Math.round(calculer(q).totalTTC).toLocaleString('fr-FR')} € TTC`, a = { sens: 'interne' as const, genre: 'devis' as const, lien: `#devis/${q.id}` }; l.push({ id: `q${q.id}`, le: q.creeLe, titre: 'Devis préparé', texte: `${q.nom}, ${t}`, ...a }); if (q.envoyeLe) l.push({ id: `q${q.id}e`, le: midi(q.envoyeLe), titre: `Devis${q.numero ? ` ${q.numero}` : ''} envoyé`, texte: q.nom, ...a }); q.relances?.forEach((r, i) => l.push({ id: `q${q.id}r${i}`, le: midi(r), titre: 'Devis relancé', texte: q.nom, ...a })); }
  for (const e of c.suivi?.evenements ?? []) l.push({ id: e.id, le: e.le, sens: 'interne', genre: e.genre, titre: { appel: 'Appel', visite: 'Visite', note: 'Note' }[e.genre], texte: e.texte });
  return l.sort((a, b) => a.le.localeCompare(b.le));
}
// Only what the person wrote, without the earlier messages repeated underneath
export function sansCitation(t: string): string {
  const l = t.replace(/\r/g, '').split('\n'), i = l.findIndex((x, k) => /^\s*>/.test(x) || /^\s*(-{2,}|_{5,}).*(message|original|transf|forward|$)/i.test(x) && /-{3,}|_{5,}/.test(x) || /^\s*(le|on) .{5,200}(a [ée]crit|wrote)\s*:?\s*$/i.test(`${x}${/(a [ée]crit|wrote)/i.test(x) ? '' : ` ${l[k + 1] ?? ''}`}`.trim()) || /^\s*(de|from)\s*:.*@/i.test(x));
  const r = (i > 0 ? l.slice(0, i) : l).join('\n').replace(/\n{3,}/g, '\n\n').trim(); return r || t.trim();
}
