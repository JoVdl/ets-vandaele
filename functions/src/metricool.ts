import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

// Metricool: a post from the Gestion page is sent to the brand's planner.
// autoPublish is false by default: Metricool notifies the patron, who validates in the Metricool app.
const DASHBOARD_KEY = defineSecret('DASHBOARD_KEY');
const METRICOOL_TOKEN = defineSecret('METRICOOL_TOKEN'); // API token from the Metricool account (never in the code)

const CORS_ORIGIN = 'https://jovdl.github.io';
export const METRICOOL_BLOG_ID = '9042407'; // "Vandaele Environnement & Travaux en milieu naturel"
const METRICOOL_TIMEZONE = 'Europe/Paris';
const DEFAULT_HOUR = '10:00:00';

// Network names as Metricool expects them in providers
const NETWORKS: Record<string, string> = { Facebook: 'facebook', Instagram: 'instagram', TikTok: 'tiktok', LinkedIn: 'linkedin' };
// Networks that refuse a post without an image or a video
const NEEDS_MEDIA = new Set(['instagram', 'tiktok']);

export interface PostToSchedule {
  texte: string;
  plateformes: string[];   // as chosen in the app: Facebook, Instagram, TikTok, LinkedIn
  date: string;            // yyyy-MM-dd
  media?: string[];        // public image URLs
}

// Builds the body expected by Metricool's scheduler (field names as in createScheduledPost).
// Throws a French message when the post cannot be sent as it is.
export function buildMetricoolPayload(post: PostToSchedule, autoPublish = false) {
  const providers = post.plateformes.map(p => NETWORKS[p]).filter((n): n is string => !!n);
  if (providers.length === 0) throw new Error('Aucun réseau reconnu pour ce post.');
  if (!post.texte.trim()) throw new Error('Le texte du post est vide.');
  const media = post.media ?? [];
  const missing = providers.filter(n => NEEDS_MEDIA.has(n));
  if (missing.length > 0 && media.length === 0) {
    throw new Error(`Une image est obligatoire pour ${missing.join(', ')}.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date)) throw new Error('Date invalide.');
  // networkData: empty objects for each network, as the schema asks when no details are given
  const networkData: Record<string, Record<string, unknown>> = {};
  for (const n of providers) {
    if (n === 'facebook') networkData.facebookData = { type: 'POST' };
    if (n === 'instagram') networkData.instagramData = { type: 'POST' };
    if (n === 'tiktok') networkData.tiktokData = {};
    if (n === 'linkedin') networkData.linkedinData = { type: 'post' };
  }
  return {
    blogId: METRICOOL_BLOG_ID,
    date: `${post.date}T${DEFAULT_HOUR}`,
    info: {
      autoPublish,
      draft: false,
      text: post.texte.trim(),
      providers: providers.map(network => ({ network })),
      publicationDate: { dateTime: `${post.date}T${DEFAULT_HOUR}`, timezone: METRICOOL_TIMEZONE },
      media,
      shortener: false,
      ...networkData,
    },
  };
}

// Metricool API endpoint: NOT YET CONFIRMED against Metricool's documentation.
// Set it once the API reference is known; the request is not sent until a token and this URL are both configured.
const METRICOOL_SCHEDULE_URL = '';

export const metricoolSchedule = onRequest(
  { region: 'europe-west1', secrets: [DASHBOARD_KEY, METRICOOL_TOKEN], cors: [CORS_ORIGIN], timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { res.status(405).json({ error: 'POST attendu' }); return; }
    const key = String(req.query.key ?? req.headers['x-dashboard-key'] ?? '');
    if (!key || key !== DASHBOARD_KEY.value()) { res.status(403).json({ error: 'clé invalide' }); return; }
    let payload;
    try {
      payload = buildMetricoolPayload(req.body as PostToSchedule, req.body?.autoPublish === true);
    } catch (e) {
      res.status(400).json({ error: e instanceof Error ? e.message : 'Requête invalide' }); return;
    }
    if (!METRICOOL_SCHEDULE_URL) {
      res.status(501).json({ error: 'Connexion Metricool pas encore configurée (adresse de l\'API à confirmer).', preview: payload }); return;
    }
    try {
      const r = await fetch(METRICOOL_SCHEDULE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${METRICOOL_TOKEN.value()}` },
        body: JSON.stringify(payload),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) { res.status(502).json({ error: body.message ?? `Metricool a répondu ${r.status}` }); return; }
      res.status(200).json({ ok: true, id: body.id ?? null, plannerUrl: body.plannerUrl ?? null });
    } catch {
      res.status(502).json({ error: 'Metricool injoignable' });
    }
  },
);
