import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Chantier } from '../../types';
import type { OutilsPlan } from '../../hooks/usePlan';
import { chantiersAFacturer, lignesFactures, plusJours } from '../../lib/factures';
import { carnet, SCENARIOS, simuler, tresorerie, type LigneCarnet, type Plan, type Reglages, type Scenario } from '../../lib/plan';
import Segmented from '../ui/Segmented';
import { Button, eur, Field, Kpi, MUTED, NumInput, Section } from '../ui/kit';
import { Courbe, Curseur, Jauge } from './graphes';
import { tranchesDe } from './Cap';

const NATURES: Record<LigneCarnet['nature'], string> = { fait: 'Déjà fait', signe: 'Signé', piste: 'Pistes', developper: 'À développer' };
const CHANCES = [0, 0.25, 0.5, 0.75, 1];

export default function Chiffres({ plan, o, chantiers }: { plan: Plan; o: OutilsPlan; chantiers: Chantier[] }) {
  // Moves freely while dragging, saved when released
  const [brouillon, setBrouillon] = useState<Partial<Reglages>>({});
  const reg: Reglages = { ...o.suivi.reglages, ...brouillon };
  const s: Scenario = reg.scenario ?? 'central';
  const poser = (r: Partial<Reglages>) => { setBrouillon(b => ({ ...b, ...r })); o.regler(r); };
  const lignes = carnet(plan, chantiers, s, reg), r = simuler(plan, lignes, s, reg);
  const autres = (Object.keys(SCENARIOS) as Scenario[]).map(x => ({ x, r: simuler(plan, carnet(plan, chantiers, x), x) }));
  const le = reg.solde != null ? reg.soldeLe ?? o.today : o.today;
  // Invoices already sent and finished work not invoiced yet: the first money to come
  const dus = useMemo(() => [...lignesFactures(chantiers, o.today).filter(l => l.statut === 'attente' || l.statut === 'retard' || (l.statut === 'verifier' && l.facture.date >= `${plan.annee}-01-01`)).map(l => ({ date: l.echeance, montant: l.reste })),
    ...chantiersAFacturer(chantiers, o.today).map(a => ({ date: plusJours(o.today, 40), montant: Math.min(a.reste, plan.base.corrections?.[a.chantier.id] ?? a.reste) }))], [chantiers, o.today, plan]);
  const dejaFacture = useMemo(() => lignesFactures(chantiers, o.today).reduce<Record<string, number>>((a, l) => { a[l.chantier.id] = (a[l.chantier.id] ?? 0) + l.facture.montant; return a; }, {}), [chantiers, o.today]);
  const mois = tresorerie(plan, lignes, r, reg.solde ?? 0, { le, dus, factures: dejaFacture });
  const modifie = !!Object.keys(reg.chances ?? {}).length || reg.fixes != null || reg.jours != null || reg.prixJour != null;
  // merged with what is stored, so another device's corrections are kept
  const chance = (l: LigneCarnet, v: number) => { setBrouillon(b => ({ ...b, chances: { ...reg.chances, [l.id]: v } })); o.changer(x => ({ ...x, reglages: { ...x.reglages, chances: { ...x.reglages.chances, [l.id]: v } } })); };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2"><Segmented light value={s} onChange={x => poser({ scenario: x })} options={(Object.keys(SCENARIOS) as Scenario[]).map(x => ({ value: x, label: SCENARIOS[x] }))} />{modifie && <Button kind="soft" icon={RotateCcw} onClick={() => { const v = { chances: {}, fixes: undefined, jours: undefined, prixJour: undefined }; setBrouillon(b => ({ ...b, ...v })); o.changer(x => { const { fixes: _f, jours: _j, prixJour: _p, ...reste } = x.reglages; void _f; void _j; void _p; return { ...x, reglages: { ...reste, chances: {} } }; }, 'Valeurs du plan remises'); }}>Remettre le plan</Button>}</div>
      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-4 items-start">
        <Section title="Résultat (hors taxes)">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2 mb-4"><div><p className={`text-xs ${MUTED}`}>Résultat avant impôt</p><p className={`text-4xl font-bold tracking-tight tabular-nums ${r.resultat < 0 ? 'text-[#A80016]' : 'text-[#14602A]'}`}>{eur(Math.round(r.resultat))}</p></div><div><p className={`text-xs ${MUTED}`}>Chiffre d'affaires</p><p className="text-2xl font-bold tracking-tight tabular-nums">{eur(Math.round(r.ca))}</p></div></div>
          <Jauge tranches={tranchesDe(r)} seuil={r.seuil} />
          <p className="text-sm mt-3.5 pt-3 border-t border-black/[0.07]">{r.manque > 0 ? <>Pour atteindre l'équilibre : <b>{r.joursManquants} jour{r.joursManquants > 1 ? 's' : ''} de plus</b> à {eur(r.prixJour)}.</> : <>Chaque journée de plus à {eur(r.prixJour)} rapporte <b>{eur(Math.round(r.prixJour * (1 - plan.base.varPct)))}</b> après gasoil et consommables.</>}</p>
        </Section>
        <Section title="Fais varier">
          <div className="space-y-5">
            <Curseur label="Jours loués à des entreprises" value={r.jours} min={0} max={80} step={1} format={v => `${v} jours`} onChange={v => setBrouillon(b => ({ ...b, jours: v }))} onFin={v => poser({ jours: v })} />
            <Curseur label="Prix de la journée" value={r.prixJour} min={800} max={2600} step={50} format={v => eur(v)} onChange={v => setBrouillon(b => ({ ...b, prixJour: v }))} onFin={v => poser({ prixJour: v })} />
            <Curseur label="Coûts fixes de l'année" value={r.fixes} min={80000} max={200000} step={1000} format={v => eur(v)} onChange={v => setBrouillon(b => ({ ...b, fixes: v }))} onFin={v => poser({ fixes: v })} />
            <p className={`text-xs ${MUTED}`}>{r.prixJour < r.plancher ? <span className="text-[#A80016] font-semibold">Sous le prix plancher de {eur(Math.round(r.plancher))}.</span> : `Prix plancher : ${eur(Math.round(r.plancher))}, pour ${plan.base.joursAn} jours vendus.`}</p>
          </div>
        </Section>
      </div>
      <div className="grid sm:grid-cols-3 gap-2.5">{autres.map(({ x, r: y }) => <Kpi key={x} label={SCENARIOS[x]} value={eur(Math.round(y.resultat / 1000) * 1000)} hint={`CA ${eur(Math.round(y.ca / 1000) * 1000)}`} active={x === s} onClick={() => poser({ scenario: x })} tone={y.resultat < 0 ? 'text-[#A80016]' : 'text-[#14602A]'} />)}</div>
      <Section title="Chance de chaque chantier">
        <p className={`text-sm ${MUTED} mb-3`}>La liste suit ton planning. Touche un pourcentage pour corriger mon estimation.</p>
        {(['fait', 'signe', 'piste', 'developper'] as const).filter(n => lignes.some(l => l.nature === n)).map(n => <div key={n} className="mb-4 last:mb-0"><h3 className="text-[13px] font-bold mb-1">{NATURES[n]}</h3><ul className="divide-y divide-black/[0.07]">{lignes.filter(l => l.nature === n).sort((a, b) => (a.fin ?? '9').localeCompare(b.fin ?? '9')).map(l => (
          <li key={l.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5"><span className="flex-1 min-w-[180px]"><span className="block text-sm font-medium truncate">{l.chantierId ? <a href={`#planning/${l.chantierId}`} className="hover:underline">{l.nom}</a> : l.nom}</span><span className={`text-xs ${MUTED} tabular-nums`}>{eur(Math.round(l.ht))} HT{l.chance < 1 && `, compté ${eur(Math.round(l.ht * l.chance))}`}</span></span>
            {l.reglable && <span className="flex rounded-full bg-black/[0.05] p-0.5" role="radiogroup" aria-label={`Chance de ${l.nom}`}>{CHANCES.map(c => { const on = Math.abs(l.chance - c) < 0.125; return <button key={c} type="button" role="radio" aria-checked={on} onClick={() => chance(l, c)} className={`px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums ${on ? 'bg-[#2B6B4E] text-white' : 'text-[#3B4943] hover:bg-black/[0.06]'}`}>{Math.round((on ? l.chance : c) * 100)}</button>; })}</span>}</li>))}</ul></div>)}
      </Section>
      <Section title="Argent sur le compte, mois par mois (TTC)">
        <Field label="Solde du compte aujourd'hui" suffix="€" className="max-w-[220px] mb-4" hint={reg.solde == null ? 'À remplir : sans lui, la courbe part de zéro' : reg.soldeLe ? `Noté le ${reg.soldeLe.split('-').reverse().join('/')}. La courbe part de ce jour` : undefined}><NumInput value={reg.solde} onChange={v => setBrouillon(b => ({ ...b, solde: v }))} onBlur={() => { if ('solde' in brouillon && brouillon.solde !== o.suivi.reglages.solde) poser({ solde: reg.solde, soldeLe: o.today }); }} /></Field>
        {mois.length > 0 ? <Courbe mois={mois} /> : <p className={`text-sm ${MUTED}`}>L'année du plan est terminée.</p>}
        <p className={`text-xs ${MUTED} mt-2`}>Ordre de grandeur : clients payés 45 jours après les travaux, charges étalées, TVA simplifiée, dettes connues comprises.</p>
      </Section>
    </>
  );
}
