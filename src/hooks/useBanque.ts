import { useCallback, useMemo } from 'react';
import { ajouterReleve, banqueDe, cleOp, dejaPointees, nomsConnus, rapprocher, suivreFactures, type Banque, type Cat, type Op, type Rapprochement, type Releve } from '../lib/banque';
import { majFacture, setChantierFacturation } from '../lib/chantierBilling';
import { useCoffre } from '../lib/coffre';
import { chantiersAFacturer, lignesFactures, lignesSansFacture, type LigneFacture } from '../lib/factures';
import { toast, toastError } from '../components/ui/kit';
import type { Chantier } from '../types';
import { useToday } from './useMetier';

export function useBanque(chantiers: Chantier[], maj: (id: string, p: Partial<Chantier>) => Promise<void>) {
  const { etat, valeur, modifier } = useCoffre<Banque>('banque'), today = useToday();
  const b = useMemo(() => banqueDe(valeur), [valeur]), lignes = useMemo(() => lignesFactures(chantiers, today), [chantiers, today]), sans = useMemo(() => lignesSansFacture(chantiers, today), [chantiers, today]);
  const propositions = useMemo(() => rapprocher(b.ops, [...lignes, ...sans]), [b, lignes, sans]), anciennes = useMemo(() => dejaPointees(b.ops, lignes), [b, lignes]), noms = useMemo(() => nomsConnus(b.ops), [b]);
  const suiviFactures = useMemo(() => suivreFactures(b.ops, lignes, sans, propositions, anciennes, b.regles), [b, lignes, sans, propositions, anciennes]);
  const partiels = useMemo(() => chantiersAFacturer(chantiers, today).map(x => x.chantier).filter(c => c.facturation?.factures?.length), [chantiers, today]);
  const solde = useMemo(() => { const s = Object.values(b.soldes); return s.length ? { d: s.reduce((a, x) => (x.d > a ? x.d : a), ''), m: Math.round(s.reduce((a, x) => a + x.m, 0) * 100) / 100 } : undefined; }, [b]);
  const changer = useCallback(async (f: (x: Banque) => Banque, ok?: string) => {
    try { await modifier(v => { const n = { ...f(banqueDe(v)), maj: new Date().toISOString() }; if (JSON.stringify(n).length > 730000) throw new Error('plein'); return n; }); if (ok) toast(ok); return true; }
    catch (e) { toastError(e instanceof Error && e.message === 'plein' ? 'Trop d\'opérations gardées : supprime l\'année la plus ancienne.' : 'Non enregistré. Vérifie la connexion.'); return false; }
  }, [modifier]);
  const importer = useCallback(async (r: Releve, compte: string) => { let neuves = 0, deja = 0, completees = 0; const ok = await changer(x => { const a = ajouterReleve(x, r, compte); neuves = a.neuves; deja = a.deja; completees = a.completees; return a.banque; }); return ok ? { neuves, deja, completees } : null; }, [changer]);
  // A correction is remembered for every operation of the same merchant
  const classer = useCallback((o: Op, c: Cat, nom?: string) => changer(x => { const m = cleOp(o), n = nom?.trim() ? { n: nom.trim().slice(0, 60) } : {}; return { ...x, regles: m ? { ...x.regles, [m]: c } : x.regles, ops: x.ops.map(y => (y.i === o.i ? (m ? { ...y, ...n, c: undefined } : { ...y, ...n, c }) : m && cleOp(y) === m ? { ...y, c: undefined } : y)) }; }, 'Classé, je m\'en souviendrai'), [changer]);
  const justifier = useCallback((o: Op) => changer(x => ({ ...x, ops: x.ops.map(y => (y.i === o.i ? { ...y, j: o.j ? undefined : true } : y)) })), [changer]);
  // Not a customer payment: never proposed again
  const refuser = useCallback((r: Rapprochement) => changer(x => ({ ...x, ops: x.ops.map(y => (y.i === r.op.i ? { ...y, f: [] } : y)) }), 'Retiré des propositions'), [changer]);
  const accepter = useCallback(async (l: Rapprochement[]) => {
    try {
      // Detailed invoices of one job are written together: two separate writes would erase each other
      const par = new Map<string, { c: Chantier; d: Map<string, string> }>();
      for (const r of l) for (const x of r.lignes) if (x.aFaire) await maj(x.chantier.id, { montantPaye: x.facture.montant }); else if (x.simple) await majFacture(maj, x, { payeLe: r.op.d }); else { const g = par.get(x.chantier.id) ?? { c: x.chantier, d: new Map<string, string>() }; g.d.set(x.facture.id, r.op.d); par.set(x.chantier.id, g); }
      for (const { c, d } of par.values()) await setChantierFacturation(c.id, { ...c.facturation, factures: (c.facturation?.factures ?? []).map(f => (d.has(f.id) ? { ...f, payeLe: d.get(f.id) } : f)) });
    } catch { toastError('Factures non modifiées. Vérifie la connexion.'); return; }
    const n = l.reduce((a, r) => a + r.lignes.length, 0), liens = new Map(l.map(r => [r.op.i, r.lignes.map(x => x.key)]));
    await changer(x => ({ ...x, ops: x.ops.map(y => (liens.has(y.i) ? { ...y, f: liens.get(y.i) } : y)) }), `${n} facture${n > 1 ? 's' : ''} marquée${n > 1 ? 's' : ''} payée${n > 1 ? 's' : ''}`);
  }, [maj, changer]);
  // Linked by hand: the full amount settles the invoice, less counts as a deposit. An invoice already paid is only linked.
  const relier = useCallback(async (o: Op, l: LigneFacture) => {
    const reste = Math.round((l.reste - o.m) * 100) / 100, solde = reste <= Math.max(1, Math.min(20, l.reste * 0.01));
    if (l.reste > 0 && solde) { await accepter([{ op: o, lignes: [l], sur: false, pourquoi: '' }]); return; }
    if (l.reste > 0) try {
      if (l.simple) await maj(l.chantier.id, { montantPaye: Math.round((l.paye + o.m) * 100) / 100 });
      else await setChantierFacturation(l.chantier.id, { ...l.chantier.facturation, factures: (l.chantier.facturation?.factures ?? []).flatMap(f => (f.id === l.facture.id ? [{ ...f, montant: reste }, { ...f, id: `${f.id}-${o.d}`, montant: o.m, payeLe: o.d, note: `Acompte reçu${f.note ? ` (${f.note})` : ''}` }] : [f])) });
    } catch { toastError('Facture non modifiée. Vérifie la connexion.'); return; }
    await changer(x => ({ ...x, ops: x.ops.map(y => (y.i === o.i ? { ...y, f: [!l.simple && l.reste > 0 ? `${l.chantier.id}:${l.facture.id}-${o.d}` : l.key] } : y)) }), l.reste > 0 ? 'Acompte enregistré' : 'Relié');
  }, [accepter, maj, changer]);
  return { etat, b, noms, suiviFactures, partiels, relier, lignes: [...lignes, ...sans], propositions, anciennes, solde, today, changer, importer, classer, justifier, refuser, accepter };
}
