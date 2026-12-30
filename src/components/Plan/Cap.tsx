import { useMemo } from 'react';
import { ArrowRight, CircleCheck } from 'lucide-react';
import type { Chantier } from '../../types';
import type { OutilsPlan } from '../../hooks/usePlan';
import { carnet, etapes, partClient, SCENARIOS, simuler, type LigneCarnet, type Plan, type Point, type Resultat } from '../../lib/plan';
import { Empty, eur, Kpi, MUTED, Section } from '../ui/kit';
import { Barres, Jauge, type Tranche } from './graphes';
import { PointLigne } from './Points';
import { EtapeLigne } from './Etapes';

export const tranchesDe = (r: Resultat): Tranche[] => [
  { cle: 'fait', label: 'Déjà fait', v: r.fait }, { cle: 'signe', label: 'Signé', v: r.signe }, { cle: 'piste', label: 'Pistes probables', v: r.pistes }, { cle: 'journees', label: 'Journées louées', v: r.journees }, { cle: 'developper', label: 'À développer', v: r.developper },
];
export function useAnnee(plan: Plan | null, o: OutilsPlan, chantiers: Chantier[]): { lignes: LigneCarnet[]; r: Resultat; partCle: number; scenario: keyof typeof SCENARIOS } | null {
  const reg = o.suivi.reglages;
  return useMemo(() => {
    if (!plan) return null;
    const scenario = reg.scenario ?? 'central', lignes = carnet(plan, chantiers, scenario, reg);
    return { lignes, r: simuler(plan, lignes, scenario, reg), partCle: partClient(chantiers, plan), scenario };
  }, [plan, chantiers, reg]);
}

export default function Cap({ plan, o, chantiers, points }: { plan: Plan; o: OutilsPlan; chantiers: Chantier[]; points: Point[] }) {
  const a = useAnnee(plan, o, chantiers)!, { r } = a;
  const prochaines = etapes(plan, o.suivi, o.today).filter(e => !e.faitLe).slice(0, 4);
  return (
    <>
      <Section><p className="text-lg sm:text-xl font-semibold tracking-tight leading-snug max-w-3xl">{plan.phrase}</p></Section>
      <Section title={`L'année, scénario ${SCENARIOS[a.scenario].toLowerCase()} (hors taxes)`} action={<a href="#plan/chiffres" className="text-[13px] font-semibold text-[#0A5BD6]">Faire varier</a>}>
        <Jauge tranches={tranchesDe(r)} seuil={r.seuil} />
        <p className="text-sm mt-3.5 pt-3 border-t border-black/[0.07]">{r.manque > 0 ? <>Il manque <b>{eur(Math.round(r.manque))}</b>, soit <b>{r.joursManquants} jour{r.joursManquants > 1 ? 's' : ''}</b> de drague ou de pelle à {eur(r.prixJour)}.</> : <>L'équilibre est dépassé de <b>{eur(Math.round(r.ca - r.seuil))}</b>.</>}</p>
      </Section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi label="Résultat attendu" value={eur(Math.round(r.resultat))} tone={r.resultat < 0 ? 'text-[#A80016]' : 'text-[#14602A]'} hint="avant impôt" />
        <Kpi label="Prix plancher par jour" value={eur(Math.round(r.plancher))} hint={`vise ${eur(plan.base.prixJour)}`} />
        <Kpi label={`Part du ${plan.base.clientCle}`} value={`${Math.round(a.partCle * 100)} %`} tone={a.partCle > 0.5 ? 'text-[#A80016]' : ''} hint="du travail signé" />
        <Kpi label="Signé cette année" value={eur(Math.round(a.lignes.filter(l => l.nature === 'signe' || l.nature === 'fait').reduce((x, l) => x + l.ht, 0)))} hint="hors taxes" />
      </div>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title="À savoir maintenant">{points.length ? <ul className="divide-y divide-black/[0.07] -my-1">{points.slice(0, 5).map(p => <PointLigne key={p.id} p={p} o={o} />)}</ul> : <Empty icon={CircleCheck} title="Rien d'urgent" />}</Section>
        <Section title="Prochaines étapes" action={<a href="#plan/etapes" className="text-[13px] font-semibold text-[#0A5BD6]">Tout voir</a>}><ul className="divide-y divide-black/[0.07] -my-1">{prochaines.map(e => <EtapeLigne key={e.id} e={e} o={o} />)}</ul></Section>
      </div>
      <Section title="Les décisions de l'année"><ol className="grid sm:grid-cols-2 gap-x-8 gap-y-4">{plan.decisions.map((d, i) => <li key={d.titre} className="flex gap-3"><span className="w-7 h-7 rounded-full bg-[#2B6B4E] text-white text-sm font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span><span><b className="block text-[15px]">{d.titre}</b><span className={`text-sm ${MUTED}`}>{d.pourquoi}</span></span></li>)}</ol></Section>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title="Où en est l'entreprise"><dl className="space-y-3">{plan.constats.map(c => <div key={c.valeur} className="flex gap-4"><dt className="w-24 flex-shrink-0 text-lg font-bold tracking-tight tabular-nums">{c.valeur}</dt><dd className="text-sm leading-relaxed">{c.texte}</dd></div>)}</dl></Section>
        <Section title="Résultat des exercices connus"><Barres data={plan.exercices.map(x => ({ nom: x.nom, v: x.resultat }))} /></Section>
      </div>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title="Investir, dans l'ordre"><ul className="divide-y divide-black/[0.07] -my-2">{plan.invest.map(x => <li key={x.quoi} className="py-2.5"><p className={`text-xs font-semibold ${MUTED}`}>{x.quand}</p><p className="text-[15px] font-semibold">{x.quoi}</p><p className={`text-sm ${MUTED}`}>{x.pourquoi}</p></li>)}</ul></Section>
        <Section title="Économiser"><ul className="divide-y divide-black/[0.07] -my-2">{plan.economies.map(x => <li key={x.titre} className="py-2.5"><p className="text-[15px] font-semibold">{x.titre}</p><p className={`text-sm ${MUTED}`}>{x.texte}</p></li>)}</ul></Section>
      </div>
      <Section title="Et après"><ul className="divide-y divide-black/[0.07] -my-2">{plan.horizon.map(h => <li key={h.an} className="py-2.5 flex gap-4"><b className="w-24 flex-shrink-0 text-[15px]">{h.an}</b><span className="text-sm leading-relaxed">{h.texte}</span></li>)}</ul></Section>
      <Section title="Ce que ce plan ne sait pas"><ul className="text-sm space-y-1.5">{plan.inconnues.map(x => <li key={x} className="flex gap-2"><ArrowRight size={14} className="mt-1 flex-shrink-0 text-[#7B8580]" />{x}</li>)}</ul></Section>
    </>
  );
}
