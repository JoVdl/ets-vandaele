// Finds which Henrri invoice belongs to a finished job, even when the job and the customer have different names.
import type { Chantier, Facture } from '../types';
import { mots } from './banque';
import { cleClient, nomClient } from './clients';
import { ecartJours, type AFacturer } from './factures';
import type { DevisHenrri } from './henrri';

export interface FactureHenrri { id: number; numero: string | null; titre: string | null; clientId: number | null; client: string | null; date: string | null; ht: number; ttc: number; payee: boolean; acompte?: boolean; brouillon?: boolean }
export interface ClientHenrri { id: number; nom: string }
export interface Proposition { f: FactureHenrri; points: number; pourquoi: string; probable: boolean }

// Invoices already written on a job, by Henrri id or by number
export function dejaNotees(chantiers: Chantier[]): { de: (f: FactureHenrri) => Chantier | undefined } {
  const ids = new Map<number, Chantier>(), nums = new Map<string, Chantier>();
  for (const c of chantiers) for (const x of c.facturation?.factures ?? []) { if (x.henrri) ids.set(x.henrri.id, c); if (x.numero) nums.set(cleClient(x.numero), c); }
  return { de: f => ids.get(f.id) ?? (f.numero ? nums.get(cleClient(f.numero)) : undefined) };
}
// Customers chosen once by hand are recognised afterwards, for the same job or the same customer name
export function clientsConnus(c: Chantier, chantiers: Chantier[]): Set<number> {
  const nom = cleClient(nomClient(c) ?? ''), out = new Set<number>();
  for (const x of chantiers) if (x.id === c.id || (nom && cleClient(nomClient(x) ?? '') === nom)) for (const f of x.facturation?.factures ?? []) if (f.henrri?.clientId) out.add(f.henrri.clientId);
  return out;
}

const proche = (a: number, b: number) => a > 1 && Math.abs(a - b) <= 1;
export function proposer(r: AFacturer, factures: FactureHenrri[], chantiers: Chantier[]): Proposition[] {
  const c = r.chantier, notees = dejaNotees(chantiers), connus = clientsConnus(c, chantiers), cles = mots({ chantier: c }), montants = [...new Set([r.reste, r.total])], out: Proposition[] = [];
  for (const f of factures) {
    if (!f.date || f.ttc <= 0 || f.brouillon || notees.de(f)) continue;
    if (c.facturation?.brouillon?.id === f.id) { out.push({ f, points: 20, pourquoi: 'Créée depuis ce chantier', probable: true }); continue; }
    const avant = ecartJours(f.date, c.dateDebut), apres = ecartJours(c.dateFin, f.date); // days before the start, after the end
    if (avant > (f.acompte ? 365 : 60) || apres > 400) continue;
    const texte = ` ${cleClient(`${f.client ?? ''} ${f.titre ?? ''}`)} `, connu = f.clientId != null && connus.has(f.clientId), cite = cles.some(m => texte.includes(` ${m} `));
    const ttc = montants.some(m => proche(f.ttc, m)), ht = !ttc && montants.some(m => proche(f.ht, m)), presque = !ttc && !ht && montants.some(m => m > 1 && Math.abs(f.ttc - m) <= Math.min(50, m * 0.02));
    if (!ttc && !ht && !connu && !cite) continue;
    const pres = avant <= 10 && apres <= 90, points = (ttc ? 6 : ht ? 5 : presque ? 3 : 0) + (connu ? 4 : cite ? 3 : 0) + (pres ? 2 : 0);
    const p = [ttc ? 'même montant' : ht ? 'même montant hors taxes' : presque ? 'montant très proche' : '', connu ? 'client déjà associé' : cite ? 'nom qui correspond' : '', pres ? 'dates qui collent' : ''].filter(Boolean).join(', ');
    out.push({ f, points, pourquoi: p.charAt(0).toUpperCase() + p.slice(1), probable: points >= 7 && (ttc || ht || presque) });
  }
  out.sort((a, b) => b.points - a.points || Math.abs(ecartJours(c.dateFin, a.f.date!)) - Math.abs(ecartJours(c.dateFin, b.f.date!)));
  return out.length > 1 && out[0].points === out[1].points ? out.map(x => ({ ...x, probable: false })) : out.map((x, i) => ({ ...x, probable: x.probable && i === 0 })); // two equal answers: the person chooses
}
// One likely invoice per job, never the same one for two jobs
export function probables(l: AFacturer[], factures: FactureHenrri[], chantiers: Chantier[]): Map<string, Proposition> {
  const tous = l.flatMap(r => proposer(r, factures, chantiers).filter(p => p.probable).map(p => ({ id: r.chantier.id, p }))).sort((a, b) => b.p.points - a.p.points), pris = new Set<number>(), out = new Map<string, Proposition>();
  for (const { id, p } of tous) if (!pris.has(p.f.id)) { pris.add(p.f.id); out.set(id, p); }
  return out;
}

// No invoice, but a quote that fits: the work was quoted, done, perhaps paid, and never invoiced
export interface DevisTrouve { d: DevisHenrri; pourquoi: string; points: number; probable: boolean }
const dejaFacture = (d: DevisHenrri, factures: FactureHenrri[]) => factures.some(f => !f.brouillon && (d.clientId != null ? f.clientId === d.clientId : cleClient(f.client ?? '') === cleClient(d.client ?? '')) && Math.abs(f.ttc - d.ttc) <= 1 && !!f.date && !!d.date && f.date >= d.date);
export function proposerDevis(r: AFacturer, devis: DevisHenrri[], factures: FactureHenrri[], chantiers: Chantier[]): DevisTrouve[] {
  const c = r.chantier, connus = clientsConnus(c, chantiers), cles = mots({ chantier: c }), out: DevisTrouve[] = [];
  for (const d of devis) {
    if (!d.date || d.ttc <= 0 || ecartJours(d.date, c.dateDebut) > 540 || ecartJours(c.dateFin, d.date) > 60 || dejaFacture(d, factures)) continue;
    const texte = ` ${cleClient(`${d.client ?? ''} ${d.titre ?? ''}`)} `, nom = (d.clientId != null && connus.has(d.clientId)) || cles.some(m => texte.includes(` ${m} `)), ttc = [r.total, r.reste].some(m => proche(d.ttc, m)), ht = !ttc && [r.total, r.reste].some(m => proche(d.ht, m));
    if (!ttc && !ht && !nom) continue;
    out.push({ d, points: (ttc ? 6 : ht ? 5 : 0) + (nom ? 3 : 0) + (d.accepte ? 1 : 0), probable: ttc || ht, pourquoi: [ttc ? 'Même montant que le chantier' : ht ? 'Même montant hors taxes' : '', nom ? (ttc || ht ? 'nom qui correspond' : 'Nom qui correspond') : ''].filter(Boolean).join(', ') });
  }
  out.sort((a, b) => b.points - a.points || b.d.date!.localeCompare(a.d.date!));
  return out.map((x, i) => ({ ...x, probable: x.probable && i === 0 && out[1]?.points !== x.points }));
}
// Jobs where an invoice seems never to have been made, each quote used once
export function aCreer(l: AFacturer[], devis: DevisHenrri[], factures: FactureHenrri[], chantiers: Chantier[], trouvees: Map<string, Proposition>): Map<string, DevisTrouve> {
  const tous = l.filter(r => !trouvees.has(r.chantier.id) && !r.chantier.facturation?.factures?.length).flatMap(r => proposerDevis(r, devis, factures, chantiers).filter(x => x.probable).map(x => ({ id: r.chantier.id, x }))).sort((a, b) => b.x.points - a.x.points), pris = new Set<number>(), out = new Map<string, DevisTrouve>();
  for (const { id, x } of tous) if (!pris.has(x.d.id)) { pris.add(x.d.id); out.set(id, x); }
  return out;
}

// Customers of Henrri, plus those only seen on an invoice. `n` is how many invoices they have.
export function listeClients(clients: ClientHenrri[], factures: FactureHenrri[], cherche: string): (ClientHenrri & { n: number })[] {
  const m = new Map<number, ClientHenrri & { n: number }>(clients.map(c => [c.id, { ...c, n: 0 }])), q = cleClient(cherche).split(' ').filter(Boolean);
  for (const f of factures) if (f.clientId != null) { const x = m.get(f.clientId); if (x) x.n++; else if (f.client) m.set(f.clientId, { id: f.clientId, nom: f.client, n: 1 }); }
  return [...m.values()].filter(c => { const k = cleClient(c.nom); return q.every(w => k.includes(w)); }).sort((a, b) => Number(b.n > 0) - Number(a.n > 0) || a.nom.localeCompare(b.nom, 'fr'));
}

// What to write on the job for this invoice. Money already received without an invoice is part of it, never counted twice.
export function facturesAvec(c: Chantier, total: number, f: Facture, id: string): Facture[] {
  const avant = c.facturation?.factures ?? [], recu = c.montantPaye ?? 0;
  if (avant.length || recu <= 0) return [...avant, f];
  const le = c.datePaiement || c.dateFacture || c.dateDebut;
  if (recu >= f.montant - 1) return [{ ...f, payeLe: f.payeLe ?? le }];
  const deja: Facture = { id: `${id}-a`, date: c.dateFacture || c.dateDebut, montant: recu, note: 'Acompte', payeLe: le };
  return f.montant >= total - 1 ? [{ ...deja, date: f.date, numero: f.numero, note: 'Déjà réglé' }, { ...f, montant: Math.round((f.montant - recu) * 100) / 100 }] : [deja, f];
}
