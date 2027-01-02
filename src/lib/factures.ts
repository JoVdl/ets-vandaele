// One view of every invoice, whether detailed on the chantier (facturation.factures) or only ticked (factureFaite)
import type { Chantier, Facture } from '../types';
import { caAnnuel } from './workingDays';
import { getEffectiveEtat } from './etat';

// 'verifier': past the usual delay, but nobody ever said whether it was paid. Not presented as late before that.
export type StatutFacture = 'payee' | 'attente' | 'retard' | 'verifier';
export interface LigneFacture {
  key: string;
  chantier: Chantier;
  facture: Facture;
  simple: boolean;      // from the factureFaite tick box: no detailed invoice yet
  paye: number;         // € received
  reste: number;        // € still due
  echeance: string;
  statut: StatutFacture;
  joursRetard: number;
  aFaire?: true;        // finished work, no invoice made yet: only what is due
}

export const DELAI_JOURS = 30;
export const plusJours = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const ecartJours = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
export const caDe = (c: Chantier) => caAnnuel(c.chiffreAffaire ?? 0, c.nombreAnnees);
const actif = (c: Chantier) => c.status === 'confirme';

function ligne(c: Chantier, f: Facture, simple: boolean, paye: number, today: string, delai: number): LigneFacture {
  const reste = Math.max(0, Math.round((f.montant - paye) * 100) / 100);
  const echeance = f.echeance ?? plusJours(f.date, delai);
  const statut: StatutFacture = reste <= 0.5 ? 'payee' : echeance >= today ? 'attente' : f.echeance || f.relances?.length ? 'retard' : 'verifier';
  return { key: `${c.id}:${f.id}`, chantier: c, facture: f, simple, paye, reste, echeance, statut, joursRetard: statut === 'retard' ? ecartJours(echeance, today) : 0 };
}

export function lignesFactures(chantiers: Chantier[], today: string, delaiDe: (c: Chantier) => number = () => DELAI_JOURS): LigneFacture[] {
  const out: LigneFacture[] = [];
  for (const c of chantiers) {
    if (!actif(c)) continue;
    const detail = c.facturation?.factures ?? [];
    if (detail.length) {
      for (const f of detail) out.push(ligne(c, f, false, f.payeLe || f.montant <= 0 ? f.montant : 0, today, delaiDe(c)));
    } else if (c.factureFaite && caDe(c) > 0) {
      const montant = caDe(c);
      const f: Facture = { id: 'simple', date: c.dateFacture || c.dateFin, montant, payeLe: c.datePaiement || undefined };
      out.push(ligne(c, f, true, c.datePaiement ? montant : Math.min(montant, c.montantPaye ?? 0), today, delaiDe(c)));
    }
  }
  return out.sort((a, b) => b.facture.date.localeCompare(a.facture.date));
}

export interface AFacturer { chantier: Chantier; total: number; dejaFacture: number; reste: number; depuis: number }

export function resteDe(c: Chantier, today: string, facturable?: number): AFacturer {
  const detail = c.facturation?.factures ?? [];
  const total = (c.facturation?.prorata ? facturable : undefined) ?? (Number(c.facturation?.montantTotal) || caDe(c));
  const dejaFacture = detail.length ? detail.reduce((a, f) => a + f.montant, 0) : (c.datePaiement ? total : c.montantPaye ?? 0);
  return { chantier: c, total, dejaFacture, reste: Math.round((total - dejaFacture) * 100) / 100, depuis: Math.max(0, ecartJours(c.dateFin, today)) };
}

// Finished work not (fully) invoiced. `facturableDe` gives the amount earned from the recorded hours, when known.
export function chantiersAFacturer(chantiers: Chantier[], today: string, facturableDe: (c: Chantier) => number | undefined = () => undefined): AFacturer[] {
  const out: AFacturer[] = [];
  for (const c of chantiers) {
    if (!actif(c)) continue;
    const etat = getEffectiveEtat(c);
    if (etat !== 'termine' && !(etat === 'en_cours' && c.dateFin < today)) continue;
    const detail = c.facturation?.factures ?? [];
    if ((!detail.length && c.factureFaite) || c.facturation?.soldee) continue;
    const r = resteDe(c, today, facturableDe(c));
    if (r.reste > 1) out.push(r);
  }
  return out.sort((a, b) => b.reste - a.reste);
}

// Finished work without any invoice, seen as something a customer may already have paid. `paye` keeps what was received.
export function lignesSansFacture(chantiers: Chantier[], today: string): LigneFacture[] {
  return chantiers.flatMap(c => {
    const total = Number(c.facturation?.montantTotal) || caDe(c), etat = getEffectiveEtat(c);
    if (!actif(c) || c.factureFaite || c.facturation?.factures?.length || total <= 0 || (etat !== 'termine' && !(etat === 'en_cours' && c.dateFin < today))) return [];
    return [{ ...ligne(c, { id: 'avance', date: c.dateFin, montant: total }, true, Math.min(total, c.montantPaye ?? 0), today, DELAI_JOURS), aFaire: true as const }];
  });
}

// Accounting year of the company: 1 July to 30 June
export function exerciceDe(today: string): { debut: string; fin: string; label: string } {
  const y = Number(today.slice(0, 4)), a = today.slice(5) >= '07-01' ? y : y - 1;
  return { debut: `${a}-07-01`, fin: `${a + 1}-06-30`, label: `${a}/${String(a + 1).slice(2)}` };
}

const frDate = (iso: string) => iso.split('-').reverse().join('/');
const montant = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f/g, ' ')} €`;

// Reminder text, firmer each time
export function texteRelance(l: LigneFacture): { objet: string; corps: string } {
  const n = l.facture.relances?.length ?? 0;
  const ref = l.facture.numero ? `n° ${l.facture.numero}` : `du ${frDate(l.facture.date)}`;
  const quoi = `la facture ${ref} (${l.chantier.nom}), d'un montant restant dû de ${montant(l.reste)}, à échéance du ${frDate(l.echeance)}`;
  const corps = n === 0
    ? `Bonjour,\n\nSauf erreur de notre part, ${quoi}, n'a pas encore été réglée.\n\nPouvez-vous nous indiquer la date de paiement prévue ? Si le règlement est déjà parti, merci de ne pas tenir compte de ce message.\n\nBien cordialement,\nETS Vandaele Marcel et Fils`
    : n === 1
      ? `Bonjour,\n\nNous revenons vers vous au sujet de ${quoi}. Malgré notre premier message, nous n'avons pas reçu votre règlement.\n\nMerci de procéder au paiement sous 8 jours, ou de nous signaler ce qui le bloque.\n\nBien cordialement,\nETS Vandaele Marcel et Fils`
      : `Bonjour,\n\nMalgré nos relances, ${quoi}, reste impayée.\n\nNous vous demandons de la régler sous 8 jours. À défaut, nous appliquerons les pénalités de retard et l'indemnité forfaitaire de recouvrement de 40 € prévues sur la facture.\n\nCordialement,\nETS Vandaele Marcel et Fils`;
  return { objet: `${n === 0 ? 'Facture' : 'Relance facture'} ${ref} : ${l.chantier.nom}`, corps };
}

const csvCell = (v: string | number) => { const s = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function facturesCsv(lignes: LigneFacture[]): string {
  const rows = lignes.map(l => [l.facture.numero ?? '', frDate(l.facture.date), l.chantier.client ?? '', l.chantier.nom, l.facture.note ?? '', l.facture.montant, l.paye, l.reste, frDate(l.echeance), l.facture.payeLe ? frDate(l.facture.payeLe) : '', { payee: 'Payée', attente: 'En attente', retard: 'En retard', verifier: 'À pointer' }[l.statut]]);
  return '\ufeff' + [['Numéro', 'Date', 'Client', 'Chantier', 'Note', 'Montant TTC', 'Payé', 'Reste dû', 'Échéance', 'Payée le', 'Statut'], ...rows].map(r => r.map(csvCell).join(';')).join('\r\n');
}
