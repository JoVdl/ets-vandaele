import type { Chantier } from '../types';
import type { SuiviSession } from '../types/suivi';

export interface Billing {
  heuresFaites: number;
  budgetH: number;
  facturable: number;        // € earned so far at the sold rate
  facture: number;           // € already invoiced
  aFacturer: number;         // € still to invoice (negative = over-invoiced)
  tarifEffectif: number | null; // € per hour, from hourly rate or total ÷ budget
  pourcentage: number | null;   // share of the sold work done
}

// Sold by the day and billed pro rata: fixed costs + hours done ÷ hours per day × daily price, tax included.
export function prorataTTC(p: NonNullable<NonNullable<Chantier['facturation']>['prorata']>, heures: number): number {
  const ht = (p.fraisFixesHT ?? 0) + (heures / Math.max(0.1, p.heuresJour)) * p.prixJourHT;
  return ht * (1 + (p.tvaPct ?? 20) / 100);
}

// Billable amount: pro rata of the quoted days when set, else hourly rate × hours done, or, for a total price, the total pro-rata of the hours done
// against the planned hours.
// liveMinutes: time of sessions in progress (read-only, from live reports); not yet saved as sessions.
export function computeBilling(chantier: Chantier, sessions: SuiviSession[], liveMinutes = 0): Billing {
  const f = { ...chantier.facturation };
  if (f.montantTotal != null) f.montantTotal = Number(f.montantTotal); // some older records hold it as text
  const heuresFaites = (sessions.reduce((a, s) => a + s.dureeMinutes, 0) + liveMinutes) / 60;
  const budgetH = chantier.dureeEstimeeH ?? 0;
  const tarifEffectif = f.tarifHoraire ?? (f.montantTotal && budgetH > 0 ? f.montantTotal / budgetH : null);
  const facturable = f.prorata
    ? (heuresFaites > 0 ? prorataTTC(f.prorata, heuresFaites) : 0)
    : f.tarifHoraire != null
    ? heuresFaites * f.tarifHoraire
    : f.montantTotal != null && budgetH > 0
      ? f.montantTotal * Math.min(1, heuresFaites / budgetH)
      : 0;
  const facture = (f.factures ?? []).reduce((a, x) => a + x.montant, 0);
  const total = f.montantTotal ?? (tarifEffectif != null && budgetH > 0 ? tarifEffectif * budgetH : null);
  return {
    heuresFaites,
    budgetH,
    facturable,
    facture,
    aFacturer: facturable - facture,
    tarifEffectif,
    pourcentage: total ? Math.min(100, (facturable / total) * 100) : null,
  };
}
