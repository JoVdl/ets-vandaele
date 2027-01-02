import { doc, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { Chantier, Facture } from '../types';
import type { LigneFacture } from './factures';

type Facturation = NonNullable<Chantier['facturation']>;

// Writes only the facturation field of one chantier, from an explicit patron action.
export async function setChantierFacturation(chantierId: string, value: Facturation): Promise<void> {
  await updateDoc(doc(db, 'chantiers', chantierId), { facturation: value });
}

// Written without asking, so from the latest version of the job only, and never over an answer already given
export const payerFacture = (chantierId: string, factureId: string, payeLe: string): Promise<boolean> => runTransaction(db, async t => {
  const r = doc(db, 'chantiers', chantierId), f = (await t.get(r)).data()?.facturation as Facturation | undefined, x = f?.factures?.find(y => y.id === factureId);
  if (!f || !x || (x.payeLe && !x.payeEstime)) return false;
  t.update(r, { facturation: { ...f, factures: f.factures!.map(y => { if (y.id !== factureId) return y; const z = { ...y, payeLe }; delete z.payeEstime; return z; }) } }); return true;
});

type Maj = (id: string, patch: Partial<Chantier>) => Promise<void>;
// Writes one invoice back where it lives: detailed list, or the simple fields of the chantier.
// `transformee` tells the caller when a ticked box became a real invoice, with its new key.
export function majFacture(maj: Maj, l: LigneFacture, patch: Partial<Facture>, transformee?: (cle: string) => void): Promise<void> {
  const c = l.chantier, f = c.facturation ?? {};
  if (!l.simple) return setChantierFacturation(c.id, { ...f, factures: (f.factures ?? []).map(x => (x.id === l.facture.id ? { ...x, ...patch } : x)) });
  if (Object.keys(patch).every(k => k === 'payeLe' || k === 'date')) {
    return maj(c.id, {
      ...('payeLe' in patch ? { datePaiement: patch.payeLe, montantPaye: patch.payeLe ? l.facture.montant : 0 } : {}),
      ...(patch.date ? { dateFacture: patch.date } : {}),
    });
  }
  // more detail than a tick box can hold: turn it into a real invoice, keeping what was already received
  const deja = l.paye > 0 && l.reste > 0, base: Facture = { ...l.facture, id: `${Date.now()}`, ...patch };
  const factures = deja ? [{ id: `${Date.now()}-a`, date: l.facture.date, montant: l.paye, note: 'Déjà réglé', payeLe: c.datePaiement || l.facture.date }, { ...base, montant: l.reste }] : [base];
  transformee?.(`${c.id}:${base.id}`);
  return setChantierFacturation(c.id, { ...f, factures });
}
