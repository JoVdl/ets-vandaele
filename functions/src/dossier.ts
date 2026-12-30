// Fetches the documents of a public tender from the platforms that give them freely and anonymously.
// The caller only sends the notice number: the address always comes from the official notice, never from the browser.
// Platforms with an anti-robot check are left to the person, who downloads the file and adds it in the app.
import { onRequest } from 'firebase-functions/v2/https';
import { exigerPatron, ORIGINES, Refus } from './acces';

const BOAMP = 'https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records';
const LIBRES = ['marchespublics596280.fr']; // same software (Atexo), checked: anonymous download without a check
const MAX = 150 * 1024 * 1024;

const decoder = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/&amp;/g, '&');
export const plat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// A visit: keeps the cookies, stays on the same site
function visite(hote: string) {
  const pot = new Map<string, string>();
  const aller = async (u: string, init: RequestInit = {}, sauts = 0): Promise<Response> => {
    const cible = new URL(u);
    if (cible.protocol !== 'https:' || cible.hostname !== hote || sauts > 5) throw new Refus(502, 'Le site a renvoyé ailleurs');
    const r = await fetch(cible, { ...init, redirect: 'manual', signal: AbortSignal.timeout(90000), headers: { ...(init.headers as Record<string, string>), Cookie: [...pot].map(([k, v]) => `${k}=${v}`).join('; ') } });
    for (const c of r.headers.getSetCookie()) { const p = c.split(';')[0], i = p.indexOf('='); pot.set(p.slice(0, i), p.slice(i + 1)); }
    if (r.status >= 300 && r.status < 400) return aller(new URL(r.headers.get('location') ?? '', cible).href, {}, sauts + 1);
    return r;
  };
  return aller;
}

// Every field of the form that holds `repere`, as a browser would send it
export function champs(html: string, repere: string): URLSearchParams {
  const i = html.indexOf(repere), b = new URLSearchParams();
  if (i < 0) return b;
  const form = html.slice(html.lastIndexOf('<form', i), html.indexOf('</form>', i));
  for (const [t] of form.matchAll(/<input\b[^>]*>/g)) {
    const lire = (a: string) => { const m = new RegExp(`\\s${a}="([^"]*)"`).exec(t); return m ? decoder(m[1]) : undefined; };
    const nom = lire('name'), type = lire('type') ?? 'text';
    if (!nom || /^(submit|button|image|file)$/.test(type) || (/^(checkbox|radio)$/.test(type) && !/\schecked/.test(t))) continue;
    b.set(nom, lire('value') ?? '');
  }
  return b;
}

export interface Consultation { hote: string; id: string; org: string }
export async function trouver(avis: string): Promise<Consultation> {
  const q = new URLSearchParams({ where: `idweb="${avis}"`, select: 'objet,donnees', limit: '1' });
  const r = await fetch(`${BOAMP}?${q}`, { signal: AbortSignal.timeout(20000) });
  const a = r.ok ? ((await r.json()) as { results: { objet: string; donnees: string }[] }).results[0] : undefined;
  if (!a) throw new Refus(404, 'Avis introuvable');
  const adresses = [...decoder(a.donnees).matchAll(/https?:\/\/[^"\\ <>]+/g)].map(m => m[0]);
  const hote = LIBRES.find(h => adresses.some(u => { try { return new URL(u).hostname.replace(/^www\./, '') === h; } catch { return false; } }));
  if (!hote) throw new Refus(409, 'Ce site demande un contrôle ou un compte');
  for (const u of adresses) { const m = /\/consultation\/(\d+)\?(?:.*&)?orgAcronyme=(\w+)/.exec(u); if (m && u.includes(hote)) return { hote, id: m[1], org: m[2] }; }
  // Only the home page is given: look for the same title on the site
  const mot = plat(a.objet).split(' ').sort((x, y) => y.length - x.length)[0];
  const h = await (await visite(hote)(`https://${hote}/?${new URLSearchParams({ page: 'Entreprise.EntrepriseAdvancedSearch', AllCons: '', keyWord: mot })}`)).text();
  const titre = plat(a.objet).slice(0, 60), liens = [...h.matchAll(/\/consultation\/(\d+)\?orgAcronyme=(\w+)/g)];
  let debut = 0;
  for (const m of liens) { if (plat(decoder(h.slice(debut, m.index)).replace(/<[^>]*>/g, ' ')).includes(titre)) return { hote, id: m[1], org: m[2] }; debut = m.index!; }
  throw new Refus(404, 'Dossier introuvable sur le site');
}

export async function telecharger({ hote, id, org }: Consultation): Promise<Response> {
  const aller = visite(hote), u = `https://${hote}/index.php?${new URLSearchParams({ page: 'Entreprise.EntrepriseDemandeTelechargementDce', id, orgAcronyme: org })}`, F = 'ctl0$CONTENU_PAGE$';
  const poster = (b: URLSearchParams) => aller(u, { method: 'POST', body: b.toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  const p1 = await (await aller(u)).text(), b1 = champs(p1, `${F}EntrepriseFormulaireDemande$RadioGroup`);
  if (/captcha/i.test(p1)) throw new Refus(409, 'Ce site demande un contrôle anti-robot');
  if (!b1.has('PRADO_PAGESTATE')) throw new Refus(502, 'La page du dossier a changé');
  b1.set(`${F}EntrepriseFormulaireDemande$RadioGroup`, `${F}EntrepriseFormulaireDemande$choixAnonyme`); b1.set(`${F}validateButton`, 'Valider');
  const p2 = await (await poster(b1)).text(), b2 = champs(p2, 'EntrepriseDownloadDce$');
  if (!b2.has('PRADO_PAGESTATE')) throw new Refus(502, 'Le site n\'a pas donné le dossier');
  b2.set('PRADO_POSTBACK_TARGET', `${F}EntrepriseDownloadDce$completeDownload`);
  const r = await poster(b2);
  if (!r.ok || /html/.test(r.headers.get('content-type') ?? '') || !r.body) throw new Refus(502, 'Le site n\'a pas donné le dossier');
  if (Number(r.headers.get('content-length') ?? 0) > MAX) throw new Refus(413, 'Dossier trop lourd : télécharge-le sur le site');
  return r;
}

export const dossier = onRequest({ region: 'europe-west1', cors: ORIGINES, timeoutSeconds: 180, memory: '512MiB' }, async (req, res) => {
  try {
    await exigerPatron(req);
    const avis = String(req.query.avis ?? '');
    if (!/^\d{2}-\d{1,7}$/.test(avis)) throw new Refus(400, 'Avis inconnu');
    const r = await telecharger(await trouver(avis)), lecteur = r.body!.getReader();
    res.set('Content-Type', 'application/zip'); res.set('Cache-Control', 'private, no-store');
    let n = 0;
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      if ((n += value.length) > MAX) { res.destroy(); return; }
      if (!res.write(value)) await new Promise(ok => res.once('drain', ok));
    }
    res.end();
  } catch (e) {
    if (res.headersSent) { res.destroy(); return; }
    if (e instanceof Refus) { res.status(e.statut).json({ error: e.message }); return; }
    console.error('dossier', e); res.status(502).json({ error: 'Le site du marché ne répond pas' });
  }
});
