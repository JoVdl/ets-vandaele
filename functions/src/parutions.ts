// Posts approved in the app, handed to Metricool by a scheduled Claude session three times a day.
// Only posts the patron approved for automatic publication (auto + statut "programme") ever leave.
import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { createHash, timingSafeEqual } from 'crypto';

const CLE_SHA256 = 'c77c62ffb664bd891b9fc18a263ed38e1b6f9715ec0cb98a8f7c06b3c0b97d23'; // fingerprint only: the key is known by the scheduled task
const BLOG = '9042407', FUSEAU = 'Europe/Paris', SITE = 'https://jovdl.github.io';
const RESEAUX: Record<string, string> = { Facebook: 'facebook', Instagram: 'instagram', TikTok: 'tiktok' };
const AVANCE_H = 72, MARGE_MIN = 10, ESSAIS = 3;

export interface Relais { etat: 'programme' | 'retire' | 'erreur' | 'publie'; empreinte?: string; quand?: string; uuid?: string; metricoolId?: string; message?: string; le: string; essais?: number }
export interface PostValide { titre?: string; id: string; texte: string; plateformes: string[]; date?: string; heure?: string; statut: string; auto?: boolean; retire?: boolean; video?: string; media?: string[]; sonInstagram?: string; relais?: Relais }
export interface Action { action: 'programmer' | 'modifier' | 'retirer' | 'verifier'; id: string; quand: string; empreinte: string; uuid?: string; metricoolId?: string; blogId: string; info?: Record<string, unknown> }

// "2027-01-06T12:30" in Paris, compared as plain text
export const heureParis = (d: Date) => d.toLocaleString('sv-SE', { timeZone: FUSEAU }).replace(' ', 'T').slice(0, 16);
const minutes = (a: string, b: string) => (Date.parse(`${b}:00Z`) - Date.parse(`${a}:00Z`)) / 60_000;
const adresse = (u: string) => { const x = u.startsWith('/') ? SITE + u : u; if (!/^https:\/\/(jovdl\.github\.io|firebasestorage\.googleapis\.com)\//.test(x)) throw new Error('Adresse du fichier refusée'); return x; };

// Music of the ready videos: its author must be named, also in posts written before the music was added
export const MUSIQUES: Record<string, string[]> = {
  'Funky Chunk': ['promo-outil', 'haut-bas', 'suivre-tuyau', 'faucardage-avant-apres', 'tk-deux-jets', 'tk-godet'],
  'Vibing Over Venus': ['boucle-vase', 'faucardage-drone', 'devenir-vase', 'tk-ralenti', 'tk-douceur'],
  'Hillbilly Swing': ['million-de-vues', 'a-quoi-sert-ce-bateau', 'tk-dameuse'],
  'March of the Spoons': ['vrai-ou-faux', 'pas-tant-de-vase', 'pourquoi-envase', 'tk-eau-claire', 'tk-par-la-fin'],
  'Undaunted': ['friche-a-la-pelle', 'douves-aspiration', 'tk-un-mot', 'tk-arbres', 'tk-friche'],
  'Nonstop': ['pelle-acceleree', 'outil-estimation', 'aspiration-ou-pelle', 'tk-tuyau-vite'],
  'Carpe Diem': ['trois-erreurs', 'mesurer-vase', 'berges-etapes', 'curer-ou-faucarder', 'tk-salade', 'tk-hier'],
  'Inspired': ['du-debut-a-la-fin', 'explication-aspiration', 'passer-entre-arbres', 'tk-tapis', 'tk-bassin'],
  'Still Pickin': ['roseaux-chenillette', 'pelle-etang-vide', 'tk-cabine'],
  'Evening': ['depuis-1953', 'tk-bureau', 'tk-ligne'],
};
export function avecAuteur(p: PostValide): string {
  const t = p.texte.trim(), id = /\/reseaux\/videos\/([\w-]+)\.mp4$/.exec(p.video ?? '')?.[1], titre = id && Object.keys(MUSIQUES).find(k => MUSIQUES[k].includes(id));
  return titre && t && !t.includes('🎵 Musique : ') ? `${t}\n\n🎵 Musique : « ${titre} » (extrait), Kevin MacLeod (incompetech.com), licence CC BY 4.0` : t;
}

// Metricool refuses a TikTok without a title: the one of the publication, or the first line of its text (90 characters at most)
export function titreTikTok(p: Pick<PostValide, 'titre' | 'texte'>): string {
  const t = (p.titre?.trim() || p.texte.split('\n').map(l => l.trim()).find(l => /[\p{L}\d]/u.test(l)) || 'ETS Vandaele').replace(/\s+/g, ' ');
  return t.length <= 90 ? t : `${t.slice(0, 89).replace(/\s+\S*$/, '')}…`;
}

export function contenu(p: PostValide, brouillon = false): Record<string, unknown> {
  const reseaux = p.plateformes.flatMap(n => RESEAUX[n] ?? []), media = (p.video ? [p.video] : p.media ?? []).map(adresse), video = !!p.video;
  if (!reseaux.length) throw new Error('Aucun réseau choisi');
  if (!p.texte.trim()) throw new Error('Le texte est vide');
  if (!media.length && reseaux.some(r => r !== 'facebook')) throw new Error('Il faut une image ou une vidéo pour Instagram et TikTok');
  // A track of the Instagram library replaces the sound of the video, on Instagram only. TikTok adds its own music to photos.
  const son = video && /^\d{6,24}$/.test(p.sonInstagram ?? '') ? { audioConfiguration: { audioId: p.sonInstagram, audioVolume: 100, videoVolume: 0 } } : {};
  return {
    autoPublish: !brouillon, draft: brouillon, text: avecAuteur(p), media, shortener: false, providers: reseaux.map(network => ({ network })), publicationDate: { dateTime: `${p.date}T${p.heure}:00`, timezone: FUSEAU },
    ...(reseaux.includes('facebook') ? { facebookData: { type: video ? 'REEL' : 'POST' } } : {}), ...(reseaux.includes('instagram') ? { instagramData: { type: video ? 'REEL' : 'POST', ...son } } : {}), ...(reseaux.includes('tiktok') ? { tiktokData: { title: titreTikTok(p), privacyOption: 'PUBLIC_TO_EVERYONE', ...(video ? {} : { autoAddMusic: true }) } } : {}),
  };
}

// What is left to do at Metricool, from the approved posts
export function aFaire(posts: PostValide[], maintenant: string): { actions: Action[]; refus: { id: string; message: string; empreinte: string; quand: string }[] } {
  const actions: Action[] = [], refus: { id: string; message: string; empreinte: string; quand: string }[] = [];
  for (const p of posts) {
    if (!p.auto) continue;
    const r = p.relais, chez = r?.etat === 'programme' && !!r.quand, base = { id: p.id, blogId: BLOG, uuid: r?.uuid, metricoolId: r?.metricoolId };
    if (p.statut !== 'programme' || p.retire) { // approval taken back, or already published by hand
      if (chez && r.quand! > maintenant) { let info: Record<string, unknown> | undefined; try { const [date, heure] = r.quand!.split('T'); info = contenu({ ...p, date, heure }, true); } catch { /* the session then uses what Metricool holds */ } actions.push({ ...base, action: 'retirer', quand: r.quand!, empreinte: r.empreinte ?? '', info }); }
      continue;
    }
    if (chez && r.quand! <= maintenant) { if (minutes(r.quand!, maintenant) >= 20) actions.push({ ...base, action: 'verifier', quand: r.quand!, empreinte: r.empreinte ?? '' }); continue; }
    if (!/^\d{4}-\d\d-\d\d$/.test(p.date ?? '') || !/^\d\d:\d\d$/.test(p.heure ?? '')) continue;
    const quand = `${p.date}T${p.heure}`, reste = minutes(maintenant, quand); let info: Record<string, unknown>, empreinte = '';
    try { info = contenu(p); empreinte = createHash('sha256').update(JSON.stringify(info)).digest('hex').slice(0, 20); } catch (e) { const m = (e as Error).message; if (r?.etat !== 'erreur' || r.message !== m) refus.push({ id: p.id, message: m, empreinte: '', quand }); continue; }
    if (reste < MARGE_MIN) continue;
    if (chez) { if (r.empreinte !== empreinte) actions.push({ ...base, action: 'modifier', quand, empreinte, info }); continue; }
    if (reste > AVANCE_H * 60 || (r?.etat === 'erreur' && r.empreinte === empreinte && (r.essais ?? 1) >= ESSAIS)) continue;
    // A post withdrawn then approved again still exists at Metricool as a draft: it is updated, not created twice
    actions.push({ ...base, action: r?.uuid ? 'modifier' : 'programmer', quand, empreinte, info });
  }
  return { actions, refus };
}

// A refusal may come from the Instagram track: the next run sends the video with its own music, on every network
export const apresRefus = (p: Pick<PostValide, 'sonInstagram'>, etat: string) => (etat === 'erreur' && p.sonInstagram ? { sonInstagram: '', sonRefuse: p.sonInstagram } : {});
const court = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
const pareil = (cle: string) => timingSafeEqual(createHash('sha256').update(cle).digest(), Buffer.from(CLE_SHA256, 'hex'));

export const parutions = onRequest({ region: 'europe-west1', timeoutSeconds: 30, maxInstances: 2 }, async (req, res) => {
  try {
    if (!pareil(String(req.get('x-cle') ?? ''))) { res.status(403).json({ error: 'Clé refusée' }); return; }
    const db = admin.firestore(), col = db.collection('posts'), le = new Date().toISOString();
    if (req.method === 'GET') {
      const posts = (await col.where('auto', '==', true).get()).docs.map(d => ({ ...d.data(), id: d.id }) as PostValide), { actions, refus } = aFaire(posts, heureParis(new Date()));
      await Promise.all([...refus.map(x => col.doc(x.id).update({ relais: { etat: 'erreur', message: x.message, quand: x.quand, le } })), db.doc('config/reseaux').set({ passage: le }, { merge: true })]);
      res.json({ maintenant: heureParis(new Date()), actions }); return;
    }
    if (req.method === 'POST') {
      const b = (req.body ?? {}) as Record<string, unknown>, id = court(b.id, 60), etat = court(b.etat, 12); if (!id || id.includes('/') || !etat || !['programme', 'retire', 'erreur', 'publie'].includes(etat)) { res.status(400).json({ error: 'Demande incomplète' }); return; }
      await db.runTransaction(async t => {
        const ref = col.doc(id), d = (await t.get(ref)).data() as PostValide | undefined; if (!d?.auto) throw new Error('introuvable');
        const empreinte = court(b.empreinte, 40) ?? d.relais?.empreinte, r: Relais = { etat: etat as Relais['etat'], le, empreinte, quand: court(b.quand, 16) ?? d.relais?.quand, uuid: court(b.uuid, 80) ?? d.relais?.uuid, metricoolId: court(b.metricoolId, 40) ?? d.relais?.metricoolId, ...(etat === 'erreur' ? { message: court(b.message, 200) ?? 'Refusé par Metricool', essais: (d.relais?.etat === 'erreur' && d.relais.empreinte === empreinte ? d.relais.essais ?? 1 : 0) + 1 } : {}) };
        t.update(ref, { relais: JSON.parse(JSON.stringify(r)), ...apresRefus(d, etat), ...(etat === 'publie' && d.statut === 'programme' ? { statut: 'publie' } : {}) });
      });
      res.json({ ok: true }); return;
    }
    res.status(405).json({ error: 'Méthode refusée' });
  } catch (e) { const m = (e as Error).message; console.error('parutions', m.slice(0, 200)); res.status(m === 'introuvable' ? 404 : 500).json({ error: m === 'introuvable' ? 'Publication introuvable' : 'Erreur' }); }
});
