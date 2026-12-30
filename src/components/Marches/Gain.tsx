import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { usePlan } from '../../hooks/usePlan';
import { enAns, type Base, type Estimation } from '../../lib/estimation';
import { eur, MUTED, num } from '../ui/kit';

const ORIGINE: Record<Base, string> = { estime: 'Montant estimé par l\'acheteur.', plafond: 'Plafond du marché, pas une promesse : l\'acheteur commande selon ses besoins.', fourchette: 'Fourchette donnée par l\'acheteur.' };
// Turnover, duration and days of work, from the official amounts and the share he thinks he will really get
export default function Gain({ e }: { e: Estimation }) {
  const { plan, suivi } = usePlan(), [lots, setLots] = useState<number[]>(() => [0]), [part, setPart] = useState(e.base === 'estime' ? 100 : 50);
  const pris = e.lots.filter((_, i) => lots.includes(i)), total = pris.reduce((a, l) => a + (l.min ?? 0) + (l.max - (l.min ?? 0)) * (part / 100), 0), max = pris.reduce((a, l) => a + l.max, 0), min = pris.reduce((a, l) => a + (l.min ?? 0), 0);
  const ans = (e.mois ?? 0) / 12, an = ans > 1 ? total / ans : total, prix = suivi.reglages.prixJour ?? plan?.base.prixJour, jours = prix ? Math.round(an / prix) : 0, reste = plan ? an * (1 - (an > plan.base.grosHT ? plan.base.varGrosPct : plan.base.varPct)) : 0, dispo = plan?.base.joursAn ?? 0;
  const C = ({ t, v, s }: { t: string; v: string; s?: string }) => <div className="rounded-2xl bg-white/85 px-4 py-3"><dt className={`text-xs ${MUTED}`}>{t}</dt><dd className="text-xl font-bold tabular-nums leading-tight">{v}</dd>{s && <dd className={`text-xs ${MUTED} mt-0.5`}>{s}</dd>}</div>;
  return (
    <section className="mt-4 rounded-2xl bg-[#34C759]/[0.12] p-4">
      <h3 className="font-bold text-[15px] flex items-center gap-1.5"><TrendingUp size={16} className="text-[#14803A]" />Ce que ça peut rapporter</h3>
      {e.lots.length > 1 && <div className="mt-2.5"><p className={`text-xs ${MUTED} mb-1.5`}>{e.lots.length} lots : choisis ceux que tu viserais</p><div className="flex flex-wrap gap-1.5 max-h-[132px] overflow-y-auto">{e.lots.map((l, i) => { const ok = lots.includes(i); return <button key={i} type="button" aria-pressed={ok} title={l.nom} onClick={() => setLots(x => (ok ? (x.length > 1 ? x.filter(y => y !== i) : x) : [...x, i]))} className={`max-w-[260px] truncate rounded-full px-3 py-1.5 text-[13px] font-medium ${ok ? 'bg-[#1F5A41] text-white' : 'bg-white/80'}`}>{/^lot/i.test(l.nom) ? l.nom : `Lot ${i + 1}${l.nom ? ` : ${l.nom}` : ''}`}</button>; })}</div></div>}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
        <C t={ans > 1 ? 'Chiffre par an, HT' : 'Chiffre, HT'} v={eur(Math.round(an / 100) * 100)} s={ans > 1 ? `${eur(Math.round(total / 100) * 100)} en tout` : undefined} />
        <C t="Durée" v={e.mois ? enAns(e.mois) : 'Non précisée'} s={ans > 1 ? 'si tout est reconduit' : undefined} />
        {jours > 0 && <C t={ans > 1 ? 'Travail par an' : 'Travail'} v={`${num(jours)} jour${jours > 1 ? 's' : ''}`} s={`à ${eur(prix!)} la journée`} />}
        {reste > 0 && <C t="Reste après le chantier" v={`≈ ${eur(Math.round(reste / 100) * 100)}`} s={`${ans > 1 ? 'par an, ' : ''}avant salaires et charges fixes`} />}
      </dl>
      {e.base !== 'estime' && <label className="block mt-3 text-sm"><span className="flex justify-between gap-3"><span>{e.base === 'plafond' ? 'Part du plafond que tu penses vraiment faire' : 'Entre le bas et le haut de la fourchette'}</span><b className="tabular-nums">{part} %</b></span><input type="range" min={0} max={100} step={5} value={part} onChange={x => setPart(Number(x.target.value))} className="w-full accent-[#1F5A41] mt-1" /></label>}
      <p className={`text-xs ${MUTED} mt-2`}>{ORIGINE[e.base]} {min > 0 ? `Minimum garanti : ${eur(min)}, maximum ${eur(max)}.` : e.base === 'plafond' ? `Maximum : ${eur(max)}, sans minimum connu. J'ai mis 50 % par prudence, règle-le.` : ''}</p>
      {dispo > 0 && jours > dispo * 0.6 && <p className="text-sm font-medium text-[#9B0014] mt-2">Ça prendrait {num(Math.round((jours / dispo) * 100))} % de tes journées de l'année. Vise un seul lot, un groupement ou la sous-traitance.</p>}
    </section>
  );
}
