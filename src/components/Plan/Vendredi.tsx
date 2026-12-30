import { useMemo, useState } from 'react';
import { ArrowRight, Check, Flame } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Chantier } from '../../types';
import type { OutilsPlan } from '../../hooks/usePlan';
import { chantiersAFacturer, lignesFactures } from '../../lib/factures';
import { semaine, serieVendredis, type Plan } from '../../lib/plan';
import { Button, eur, Field, Kpi, MUTED, NumInput, Section } from '../ui/kit';

// The weekly office slot and the monthly review, prefilled with what the app already knows
export default function Vendredi({ plan, o, chantiers }: { plan: Plan; o: OutilsPlan; chantiers: Chantier[] }) {
  const sem = semaine(o.today), coches = o.suivi.vendredis[sem] ?? [], fini = coches.length >= plan.vendredi.length, serie = serieVendredis(o.suivi, plan.vendredi.length, o.today);
  const moisCle = o.today.slice(0, 7), [m, setM] = useState(o.suivi.mois[moisCle] ?? {});
  const argent = useMemo(() => {
    const l = lignesFactures(chantiers, o.today);
    return { facturer: chantiersAFacturer(chantiers, o.today).reduce((a, x) => a + x.reste, 0), retard: l.filter(x => x.statut === 'retard').reduce((a, x) => a + x.reste, 0), pointer: l.filter(x => x.statut === 'verifier').length, encaisse: l.filter(x => x.facture.payeLe?.startsWith(moisCle)).reduce((a, x) => a + x.paye, 0) };
  }, [chantiers, o.today, moisCle]);
  const cocher = (id: string) => { const fait = !coches.includes(id); return o.changer(s => { const v = (s.vendredis[sem] ?? []).filter(x => x !== id); return { ...s, vendredis: { ...s.vendredis, [sem]: fait ? [...v, id] : v } }; }); };
  const indice: Record<string, string> = { '#factures': argent.facturer > 0 || argent.pointer ? `${eur(Math.round(argent.facturer))} à facturer, ${argent.pointer} à pointer` : '' };
  const passes = Object.entries(o.suivi.mois).filter(([k]) => k !== moisCle).sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <>
      <Section title="Le bureau du vendredi, 45 minutes" action={serie > 0 ? <span className="flex items-center gap-1 text-[13px] font-semibold text-[#854700]"><Flame size={14} />{serie} semaine{serie > 1 ? 's' : ''} de suite</span> : undefined}>
        <div className="h-2.5 rounded-full bg-black/[0.07] overflow-hidden mb-2"><div className="h-full rounded-full bg-[#34C759] transition-[width] duration-500" style={{ width: `${(coches.length / plan.vendredi.length) * 100}%` }} /></div>
        <ul className="divide-y divide-black/[0.07]">{plan.vendredi.map((v, i) => { const ok = coches.includes(v.id); return (
          <li key={v.id} className="flex items-center gap-3 py-1.5"><button type="button" role="checkbox" aria-checked={ok} onClick={() => cocher(v.id)} className="flex-1 flex items-center gap-3 py-2 text-left"><span className={`w-7 h-7 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${ok ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0]'}`}>{ok && <Check size={15} strokeWidth={3} />}</span><span className={ok ? 'opacity-55' : ''}><span className="block text-[15px] font-medium">{v.texte}</span>{!ok && i === 0 && indice[v.lien] && <span className={`text-[13px] ${MUTED}`}>{indice[v.lien]}</span>}</span></button>
            <a href={v.lien} aria-label={`Ouvrir : ${v.texte}`} className="p-2.5 rounded-full bg-black/[0.05] hover:bg-black/[0.1]"><ArrowRight size={16} /></a></li>); })}</ul>
        {fini && <p className="mt-3 rounded-2xl bg-[#34C759]/15 text-[#14602A] font-semibold text-sm p-3 text-center">Semaine bouclée. Bon week-end !</p>}
      </Section>
      <Section title={<span>Le point de <span className="lowercase">{format(new Date(`${moisCle}-15T12:00`), 'MMMM', { locale: fr })}</span></span>}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4"><Kpi label="Encaissé, d'après l'app" value={eur(Math.round(argent.encaisse))} /><Kpi label="À facturer" value={eur(Math.round(argent.facturer))} /><Kpi label="En retard" value={eur(Math.round(argent.retard))} tone={argent.retard ? 'text-[#A80016]' : ''} /><Kpi label="Prix moyen de la journée" value={m.jours && m.encaisse ? eur(Math.round(m.encaisse / 1.2 / m.jours)) : 'À remplir'} hint={`plancher ${eur(Math.round((plan.base.fixes + plan.base.robot) / (1 - plan.base.varPct) / plan.base.joursAn))}`} /></div>
        <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end"><Field label="Encaissé ce mois, TTC" suffix="€"><NumInput value={m.encaisse} onChange={v => setM({ ...m, encaisse: v })} /></Field><Field label="Jours vendus" suffix="j"><NumInput value={m.jours} onChange={v => setM({ ...m, jours: v })} /></Field><Button kind="primary" className="col-span-2 sm:col-span-1" onClick={() => o.changer(s => ({ ...s, mois: { ...s.mois, [moisCle]: { ...s.mois[moisCle], ...Object.fromEntries(Object.entries(m).filter(([, v]) => v != null)) } } }), 'Point enregistré')}>Enregistrer</Button></div>
        {passes.length > 0 && <table className="w-full mt-4 text-sm tabular-nums"><thead><tr className={`text-left text-xs ${MUTED}`}><th className="font-medium py-1">Mois</th><th className="font-medium text-right">Encaissé</th><th className="font-medium text-right">Jours</th><th className="font-medium text-right">Par jour HT</th></tr></thead><tbody>{passes.map(([k, x]) => <tr key={k} className="border-t border-black/[0.07]"><td className="py-2 capitalize">{format(new Date(`${k}-15T12:00`), 'MMM yyyy', { locale: fr })}</td><td className="text-right">{x.encaisse != null ? eur(x.encaisse) : ''}</td><td className="text-right">{x.jours ?? ''}</td><td className="text-right font-semibold">{x.jours && x.encaisse ? eur(Math.round(x.encaisse / 1.2 / x.jours)) : ''}</td></tr>)}</tbody></table>}
      </Section>
      <Section title="Travailler carré"><ul className="grid sm:grid-cols-2 gap-x-8 gap-y-3.5">{plan.regles.map(r => <li key={r.titre}><p className="text-[15px] font-semibold">{r.titre}</p><p className={`text-sm ${MUTED}`}>{r.texte}</p></li>)}</ul></Section>
    </>
  );
}
