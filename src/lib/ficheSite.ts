// The request as the administration of curagevandaele.fr shows it: the page itself is opened, reduced to one request.
// Nothing of its layout is copied here, so an update of the site is an update of this view. Its own sign-in and lists stay
// off; what the patron changes in it (status, note, procedures) is written by the account already open in this app.
import type { Demande } from './siteVitrine';

const DOSSIER = '/site-vandaele/';
export interface Ecritures { changer: (id: string, x: Record<string, unknown>) => Promise<unknown>; supprimer: (id: string) => Promise<unknown> }
type Fenetre = Window & { eval: (s: string) => unknown; __fiche?: { ecrire: (id: string, json: string) => Promise<unknown>; supprimer: (id: string) => Promise<unknown>; montrer?: (json: string) => void } };

const HABILLAGE = `html,body{height:100%;margin:0;overflow:hidden}body{visibility:visible!important}body>*:not(#detail-pane):not(#route-modal):not(#doc-modal){display:none!important}
body>#detail-pane{height:100%;min-height:0!important}#detail-pane .detail-header{flex-wrap:wrap;gap:.6rem}@media(max-width:600px){#detail-pane .detail-scroll{padding:.75rem}#detail-pane .note-ta,#detail-pane select{font-size:16px}}`;
// Before the scripts of the page: no list is read, and nothing is written except on the requests, through the app
const GARDE = `<style>${HABILLAGE}</style><script>(() => {
  const F = firebase.firestore, A = firebase.auth, rien = () => Promise.resolve({ id: '' }), sourd = () => () => {}, P = F.DocumentReference.prototype;
  F.CollectionReference.prototype.add = rien; F.Query.prototype.onSnapshot = sourd; F.CollectionReference.prototype.onSnapshot = sourd; P.onSnapshot = sourd; P.set = rien; F.WriteBatch.prototype.commit = rien;
  const id = r => (/^demandes\\/([^/]+)$/.exec(r.path) || [])[1];
  P.update = function (x) { const i = id(this); if (!i || !window.__fiche) return rien(); const p = {}; for (const k in x) if (k !== 'updated_at') p[k] = x[k]; return window.__fiche.ecrire(i, JSON.stringify(p)); };
  P.delete = function () { const i = id(this); return i && window.__fiche ? window.__fiche.supprimer(i) : rien(); };
  A.Auth.prototype.onAuthStateChanged = sourd;
})()</script>`;
const MONTRER = `(() => { window.__fiche.montrer = json => {
  const d = JSON.parse(json); if (d.created_at) d.created_at = firebase.firestore.Timestamp.fromMillis(d.created_at);
  document.body.appendChild(detailPane); allDemandes = [d]; openId = d.id; renderDetailPane(d);
}; })()`;
export function preparerFiche(html: string): string {
  const i = html.search(/<script[^>]*src="[^"]*js\/(env-zones|admin)\.js/), h = html.search(/<head[^>]*>/); if (i < 0 || h < 0 || !html.includes('id="detail-pane"')) throw new Error('page inconnue');
  return (html.slice(0, i) + GARDE + html.slice(i)).replace(/<head[^>]*>/, m => `${m}<base href="${DOSSIER}">`).replace(/<script[^>]*src="[^"]*js\/(simulateur|signalements|stats|signaler)\.js[^>]*><\/script>/g, '');
}
let page: Promise<string> | null = null; // read once per visit of the app
export const pageFiche = () => (page ??= fetch(`${DOSSIER}admin.html`, { cache: 'no-cache' }).then(async r => { if (!r.ok) throw new Error('site injoignable'); return preparerFiche(await r.text()); }).catch(e => { page = null; throw e; }));

export function montrerFiche(fenetre: Window, d: Demande, e: Ecritures): void {
  const w = fenetre as Fenetre;
  // Parsed again on this side: the database refuses objects made by another page
  w.__fiche = { ecrire: (id, json) => e.changer(id, JSON.parse(json)), supprimer: e.supprimer }; w.eval(MONTRER); if (!w.__fiche.montrer) throw new Error('fiche absente');
  w.__fiche.montrer(JSON.stringify({ ...d.donnees, id: d.id, created_at: d.date?.getTime() }));
}
