// Bridge to Henrri (quotes and invoices). It only ever creates DRAFT quotes and reads the list of quotes: nothing is
// finalised or sent from here. A quote can become a DRAFT invoice, on an explicit tap only. The API keys are checked, then kept in "acces/henrri", which the database
// rules close to everyone; they are never sent back to the browser.
import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { exigerPatron, ORIGINES, Refus } from './acces';

type Env = 'production' | 'essai';
const BASES: Record<Env, string> = process.env.HENRRI_TEST ? { production: process.env.HENRRI_TEST, essai: `${process.env.HENRRI_TEST}/essai` } : { production: 'https://api.henrri.io/v1', essai: 'https://api-sandbox.henrri.io/v1' };
interface Cles { id: string; secret: string; env: Env; le: string }
export interface LigneDevis { texte?: string; description?: string; unite?: string; quantite?: number; pu?: number; tva?: number }
export interface EnvoiDevis { titre: string; sousTitre?: string; client: { nom: string; particulier?: boolean; email?: string; tel?: string; adresse?: string; cp?: string; ville?: string }; lignes: LigneDevis[] }

const doc = () => admin.firestore().doc('acces/henrri');
let jeton: { pour: string; valeur: string; fin: number } | null = null;

async function entrer(c: Pick<Cles, 'id' | 'secret' | 'env'>): Promise<string | null> {
  if (jeton && jeton.pour === c.id && jeton.fin > Date.now()) return jeton.valeur;
  const r = await fetch(`${BASES[c.env]}/users/authenticate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: c.id, clientSecret: c.secret }), signal: AbortSignal.timeout(20000) });
  if (r.status >= 500) throw new Refus(502, 'Henrri ne répond pas. Réessaie dans quelques minutes.');
  const d = await r.json().catch(() => ({})) as Record<string, unknown>, t = d.access_token ?? d.accessToken;
  if (!r.ok || typeof t !== 'string') return null;
  jeton = { pour: c.id, valeur: t, fin: Date.now() + 8 * 60000 }; // valid for ten minutes
  return t;
}

const QUOI: [RegExp, string][] = [[/^\/customers/, 'clients'], [/^\/items|^\/itemcategories/, 'articles'], [/^\/units/, 'unités'], [/^\/documents/, 'devis et factures']];
async function appeler<T>(c: Cles, methode: string, chemin: string, corps?: unknown): Promise<T> {
  const t = await entrer(c); if (!t) throw new Refus(409, 'Henrri refuse la clé : elle a peut-être expiré (6 mois). Crée une nouvelle clé.');
  const r = await fetch(`${BASES[c.env]}${chemin}`, { method: methode, headers: { Authorization: `Bearer ${t}`, ...(corps ? { 'Content-Type': 'application/json' } : {}) }, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(25000) });
  if (r.ok) return (r.status === 204 ? {} : await r.json().catch(() => ({}))) as T;
  if (r.status === 401) jeton = null;
  const d = await r.json().catch(() => ({})) as Record<string, unknown>, quoi = QUOI.find(([x]) => x.test(chemin))?.[1] ?? 'données';
  if (r.status === 403) throw new Refus(409, `Ta clé Henrri n'a pas le droit de ${methode === 'GET' ? 'lire' : 'créer'} les ${quoi}. Ouvre ce droit dans Henrri, API et intégrations.`);
  if (r.status === 404) throw new Refus(404, 'Introuvable dans Henrri');
  if (r.status === 429) throw new Refus(429, 'Trop de demandes à Henrri. Attends une minute.');
  const m = [d.message, d.detail, d.title].find(x => typeof x === 'string') as string | undefined;
  throw new Refus(502, `Henrri a refusé (${quoi}) : ${(m ?? `erreur ${r.status}`).slice(0, 200)}`);
}
interface Page<T> { elements?: T[]; meta?: { hasNext?: boolean } }
const net = (s?: string | null) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>');
const q = (s: string) => encodeURIComponent(s);

// An existing customer is recognised by its exact name or its mail address. Otherwise it is created.
async function trouverClient(c: Cles, x: EnvoiDevis['client']): Promise<{ id: number; cree: boolean }> {
  type Client = { id: number; name?: string; tradeName?: string; isDeleted?: boolean; contacts?: { email?: string }[] };
  const { elements = [] } = await appeler<Page<Client>>(c, 'GET', `/customers?search=${q(x.nom)}&limit=100`), vivants = elements.filter(e => !e.isDeleted);
  const deja = vivants.find(e => net(e.name) === net(x.nom) || net(e.tradeName) === net(x.nom)) ?? (x.email ? vivants.find(e => e.contacts?.some(k => k.email?.toLowerCase() === x.email!.toLowerCase())) : undefined);
  if (deja) return { id: deja.id, cree: false };
  const n = await appeler<{ id: number }>(c, 'POST', '/customers', {
    name: x.nom, type: x.particulier ? 'individual' : 'professional',
    contacts: [{ lastName: x.nom, ...(x.email ? { email: x.email } : {}), ...(x.tel ? { phone: x.tel } : {}), isPrimary: true }],
    ...(x.adresse || x.ville ? { address: { address: x.adresse ?? '', city: x.ville ?? '', postCode: x.cp ?? '', country: 'France' } } : {}),
  });
  return { id: n.id, cree: true };
}

// One reusable item per unit and VAT rate ("Prestation au m³"): the text and the price are carried by the line itself,
// so the catalogue does not grow with every quote.
async function articles(c: Cles, lignes: LigneDevis[]): Promise<Map<string, number>> {
  const voulus = new Map(lignes.filter(l => l.pu !== undefined).map(l => [`${l.unite ?? 'forfait'}|${l.tva ?? 20}`, l])), out = new Map<string, number>(); if (!voulus.size) return out;
  type Unite = { id: number; name?: string }; type Article = { id: number; reference?: string; isDeleted?: boolean }; type Categorie = { id: number; label?: string; isDefault?: boolean; isDeleted?: boolean };
  const [{ elements: us = [] }, { elements: as = [] }, { elements: cs = [] }] = await Promise.all([appeler<Page<Unite>>(c, 'GET', '/units?limit=50'), appeler<Page<Article>>(c, 'GET', '/items?search=ETSV-&limit=100'), appeler<Page<Categorie>>(c, 'GET', '/itemcategories?limit=100')]);
  const cat = (cs.find(x => !x.isDeleted && /service|prestation/i.test(x.label ?? '')) ?? cs.find(x => x.isDefault && !x.isDeleted) ?? cs[0])?.id;
  for (const [cle, l] of voulus) {
    const unite = l.unite ?? 'forfait', tva = l.tva ?? 20, reference = `ETSV-${net(unite.replace('³', '3').replace('²', '2')).replace(/ /g, '').toUpperCase()}-${tva}`;
    const deja = as.find(a => a.reference === reference && !a.isDeleted); if (deja) { out.set(cle, deja.id); continue; }
    const u = us.find(x => x.name?.trim().toLowerCase() === unite.toLowerCase()) ?? us.find(x => net(x.name) === net(unite) && net(unite).length > 1);
    // An unknown unit is created; if the account refuses, the quote still goes, the unit being written in the text
    const unitId = u?.id ?? (await appeler<Unite>(c, 'POST', '/units', { name: unite }).catch(() => undefined))?.id;
    out.set(cle, (await appeler<Article>(c, 'POST', '/items', { reference, description: `Prestation, ${unite}`, isTaxIncluded: false, sellingPriceWithoutTax: 0, purchasePrice: 0, vatPercent: tva, ...(cat ? { itemCategoryId: cat } : {}), ...(unitId ? { unitId } : {}) })).id);
  }
  return out;
}

async function envoyer(c: Cles, d: EnvoiDevis) {
  const client = await trouverClient(c, d.client), art = await articles(c, d.lignes);
  const cree = await appeler<{ id: number; identity?: string }>(c, 'POST', '/documents', { documentTypeId: 4, customerId: client.id, title: d.titre, ...(d.sousTitre ? { subtitle: d.sousTitre } : {}) });
  try {
    for (const l of d.lignes) await appeler(c, 'POST', `/documents/${cree.id}/lines`, l.pu === undefined
      ? { typeId: 6, description: html(l.texte ?? '') }
      : { typeId: 3, itemId: art.get(`${l.unite ?? 'forfait'}|${l.tva ?? 20}`), description: html(l.description ?? ''), quantity: l.quantite ?? 1, sellingPriceWithoutTax: l.pu, vatPercent: l.tva ?? 20, isTaxIncluded: false });
  } catch (e) { // never leave half a quote behind
    await appeler(c, 'DELETE', `/documents/${cree.id}`).catch(() => undefined); throw e;
  }
  const f = await appeler<{ identity?: string; priceBeforeTax?: number; priceAfterTax?: number }>(c, 'GET', `/documents/${cree.id}`).catch(() => null);
  return { id: cree.id, numero: f?.identity ?? cree.identity ?? null, ht: f?.priceBeforeTax ?? null, ttc: f?.priceAfterTax ?? null, clientCree: client.cree };
}

async function lister(c: Cles) {
  type Doc = { id: number; identity?: string; title?: string; date?: string; finalized?: boolean; validated?: boolean; isDeleted?: boolean; priceBeforeTax?: number; priceAfterTax?: number; lastModificationDate?: string; customerId?: number; customer?: { name?: string } };
  const out: Doc[] = []; for (let p = 1; p <= 3; p++) { const x = await appeler<Page<Doc>>(c, 'GET', `/documents?documentTypes=Quotation&sortBy=id&sortOrder=descending&limit=100&page=${p}`); out.push(...(x.elements ?? [])); if (!x.meta?.hasNext) break; }
  return out.filter(x => !x.isDeleted).map(x => ({ id: x.id, numero: x.identity ?? null, titre: x.title ?? null, clientId: x.customerId ?? null, client: x.customer?.name ?? null, date: x.date?.slice(0, 10) ?? null, ht: x.priceBeforeTax ?? 0, ttc: x.priceAfterTax ?? 0, finalise: !!x.finalized, accepte: !!x.validated, modifie: x.lastModificationDate ?? null }));
}

// Everything read page by page, 100 at a time
async function toutes<T>(c: Cles, chemin: string, pages: number): Promise<T[]> {
  const out: T[] = []; for (let p = 1; p <= pages; p++) { const x = await appeler<Page<T>>(c, 'GET', `${chemin}&limit=100&page=${p}`); out.push(...(x.elements ?? [])); if (!x.meta?.hasNext) break; }
  return out;
}
// Drafts are flagged: they have not been sent to anyone
export async function factures(c: Cles) {
  type Doc = { id: number; identity?: string; title?: string; date?: string; finalized?: boolean; isDeleted?: boolean; paid?: boolean; priceBeforeTax?: number; priceAfterTax?: number; customerId?: number; customer?: { id?: number; name?: string; tradeName?: string }; documentType?: { documentKind?: string } };
  const l = await toutes<Doc>(c, '/documents?documentTypes=invoice&documentTypes=progressInvoice&documentTypes=depositInvoice&sortBy=id&sortOrder=descending', 10);
  return l.filter(x => !x.isDeleted).map(x => ({ id: x.id, numero: x.identity ?? null, titre: x.title ?? null, clientId: x.customerId ?? x.customer?.id ?? null, client: x.customer?.name || x.customer?.tradeName || null, date: x.date?.slice(0, 10) ?? null, ht: x.priceBeforeTax ?? 0, ttc: x.priceAfterTax ?? 0, payee: x.paid === true, acompte: x.documentType?.documentKind === 'depositInvoice', brouillon: x.finalized === false }));
}
// A finalised quote becomes a draft invoice, dated today. Henrri itself refuses to invoice the same quote twice.
export async function facturer(c: Cles, id: number) {
  const d = await appeler<{ finalized?: boolean; isDeleted?: boolean }>(c, 'GET', `/documents/${id}`);
  if (d.isDeleted) throw new Refus(404, 'Ce devis n\'existe plus dans Henrri');
  if (!d.finalized) throw new Refus(409, 'Ce devis est encore un brouillon dans Henrri. Finalise-le, puis recommence.');
  const f = await appeler<{ id: number; identity?: string; priceAfterTax?: number }>(c, 'POST', `/documents/${id}/transform-to-invoice`);
  return { id: f.id, numero: f.identity ?? null, ttc: f.priceAfterTax ?? null };
}
// Names only: nothing else about a customer is needed to find an invoice
export async function clients(c: Cles) {
  type Client = { id: number; name?: string; tradeName?: string; isDeleted?: boolean };
  return (await toutes<Client>(c, '/customers?sortBy=name', 10)).filter(x => !x.isDeleted).map(x => ({ id: x.id, nom: x.name || x.tradeName || '' })).filter(x => x.nom);
}

// One quote with its lines, so that what was changed in Henrri comes back into the app. Reads only.
export async function lire(c: Cles, id: number) {
  type Doc = { identity?: string; title?: string; subtitle?: string; date?: string; finalized?: boolean; validated?: boolean; isDeleted?: boolean; priceBeforeTax?: number; priceAfterTax?: number; lastModificationDate?: string; customer?: { name?: string } };
  type Ligne = { description?: string; reference?: string; quantity?: number; sellingPriceWithoutTax?: number; totalWithoutTax?: number; vatPercent?: number; lineNumber?: number; typeId?: number; type?: { type?: string }; isAGroup?: boolean; isMemberOfAGroup?: boolean; isAdjustmentOfGroup?: boolean; item?: { unitId?: number; reference?: string; description?: string } };
  const d = await appeler<Doc>(c, 'GET', `/documents/${id}`).catch(e => { if (e instanceof Refus && e.statut === 404) return null; throw e; });
  if (!d || d.isDeleted) return { id, supprime: true, lignes: [] };
  const l: Ligne[] = []; for (let p = 1; p <= 5; p++) { const x = await appeler<Page<Ligne>>(c, 'GET', `/documents/${id}/lines?limit=100&page=${p}`); l.push(...(x.elements ?? [])); if (!x.meta?.hasNext) break; }
  const us = l.some(x => x.item?.unitId) ? (await appeler<Page<{ id: number; name?: string }>>(c, 'GET', '/units?limit=100').catch(() => ({ elements: [] }))).elements ?? [] : [];
  return {
    id, numero: d.identity ?? null, titre: d.title ?? null, sousTitre: d.subtitle ?? null, client: d.customer?.name ?? null, date: d.date?.slice(0, 10) ?? null, modifie: d.lastModificationDate ?? null, ht: d.priceBeforeTax ?? 0, ttc: d.priceAfterTax ?? 0, finalise: !!d.finalized, accepte: !!d.validated,
    lignes: l.sort((a, b) => (a.lineNumber ?? 0) - (b.lineNumber ?? 0)).map(x => ({ type: x.type?.type ?? null, typeId: x.typeId, description: x.description || x.item?.description || null, reference: x.item?.reference ?? x.reference ?? null, unite: us.find(u => u.id === x.item?.unitId)?.name ?? null, quantite: x.quantity ?? null, pu: x.sellingPriceWithoutTax ?? null, total: x.totalWithoutTax ?? null, tva: x.vatPercent ?? null, entete: !!x.isAGroup, membre: !!x.isMemberOfAGroup, ajustement: !!x.isAdjustmentOfGroup })),
  };
}

const txt = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined), nb = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e8 ? Math.round(v * 1000) / 1000 : undefined);
export function verifierEnvoi(x: unknown): EnvoiDevis {
  const d = (x ?? {}) as Record<string, unknown>, k = (d.client ?? {}) as Record<string, unknown>, nom = txt(k.nom, 120), titre = txt(d.titre, 150);
  if (!nom) throw new Refus(400, 'Il manque le nom du client'); if (!titre) throw new Refus(400, 'Il manque le nom du devis');
  const lignes = (Array.isArray(d.lignes) ? d.lignes : []).slice(0, 60).map((l: Record<string, unknown>): LigneDevis => { const pu = nb(l?.pu); return pu === undefined ? { texte: txt(l?.texte, 1500) } : { description: txt(l?.description, 1000), unite: txt(l?.unite, 20), quantite: nb(l?.quantite) ?? 1, pu, tva: nb(l?.tva) ?? 20 }; }).filter(l => l.texte || l.description);
  if (!lignes.some(l => l.pu !== undefined)) throw new Refus(400, 'Ce devis n\'a aucune ligne avec un prix');
  const email = txt(k.email, 120);
  return { titre, sousTitre: txt(d.sousTitre, 200), lignes, client: { nom, particulier: k.particulier === true, email: email && /^\S+@\S+\.\S+$/.test(email) ? email : undefined, tel: txt(k.tel, 30), adresse: txt(k.adresse, 200), cp: txt(k.cp, 10), ville: txt(k.ville, 80) } };
}

export const henrri = onRequest({ region: 'europe-west1', cors: ORIGINES, timeoutSeconds: 120 }, async (req, res) => {
  try {
    if (req.method !== 'POST') throw new Refus(405, 'Méthode refusée');
    await exigerPatron(req);
    const { action, id, secret, devis } = (req.body ?? {}) as Record<string, unknown>;
    if (action === 'cles') {
      const i = txt(id, 200), s = txt(secret, 400); if (!i || !s) throw new Refus(400, 'Il faut le Client ID et le Client Secret');
      jeton = null; let env: Env | null = null;
      for (const e of ['production', 'essai'] as const) if (await entrer({ id: i, secret: s, env: e })) { env = e; break; }
      if (!env) throw new Refus(400, 'Henrri refuse ces clés. Vérifie que tu as copié les deux en entier.');
      await doc().set({ id: i, secret: s, env, le: new Date().toISOString() }); res.json({ relie: true, env }); return;
    }
    if (action === 'oublier') { await doc().delete(); jeton = null; res.json({ relie: false }); return; }
    const c = (await doc().get()).data() as Cles | undefined;
    if (action === 'etat' || !c) { if (!c && action !== 'etat') throw new Refus(409, 'Henrri n\'est pas encore relié'); res.json(c ? { relie: true, env: c.env, le: c.le } : { relie: false }); return; }
    if (action === 'liste') { res.json({ devis: await lister(c), env: c.env }); return; }
    if (action === 'factures') { res.json({ factures: await factures(c) }); return; }
    if (action === 'clients') { res.json({ clients: await clients(c) }); return; }
    if (action === 'facturer') { const n = Number((req.body as Record<string, unknown>).doc); if (!Number.isInteger(n) || n <= 0) throw new Refus(400, 'Devis inconnu'); res.json(await facturer(c, n)); return; }
    if (action === 'lire') { const n = Number((req.body as Record<string, unknown>).doc); if (!Number.isInteger(n) || n <= 0) throw new Refus(400, 'Devis inconnu'); res.json(await lire(c, n)); return; }
    if (action === 'envoyer') { res.json(await envoyer(c, verifierEnvoi(devis))); return; }
    throw new Refus(400, 'Demande inconnue');
  } catch (e) {
    if (e instanceof Refus) { res.status(e.statut).json({ error: e.message }); return; }
    const lent = (e as Error)?.name === 'TimeoutError'; console.error('henrri', (e as Error)?.name, (e as Error)?.message?.slice(0, 200)); // never the keys
    res.status(502).json({ error: lent ? 'Henrri met trop de temps à répondre. Regarde dans Henrri avant de recommencer.' : 'Liaison avec Henrri indisponible' });
  }
});
