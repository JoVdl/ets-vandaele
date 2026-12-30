import { useState } from 'react';
import type { OutilsPlan } from '../../hooks/usePlan';
import { cumulRobot, type Plan } from '../../lib/plan';
import { coutJour, coutPieces, debitRobot, type Charge, type ReglagesRobot } from '../../lib/robotCalcul';
import { eur, Kpi, MUTED, num, Pill, Section } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { Barres, Curseur } from './graphes';

const rond = (n: number, p = 1) => eur(Math.round(n / p) * p);
// Output, daily margin and five-year outlook, all from the same settings
export default function RobotRendement({ plan, o, mesure }: { plan: Plan; o: OutilsPlan; mesure: number | null }) {
  const c = plan.robot.calcul!, g = o.suivi.reglages.robot ?? {}, [b, setB] = useState<ReglagesRobot>({}), [reel, setReel] = useState(true);
  const r = { charge: c.charge, part: c.part, epaisseur: c.epaisseur, eau: c.eau, heures: c.heuresJour, prix: plan.robot.prixM3, alim: 'secteur' as const, ...g, ...b };
  const poser = (x: ReglagesRobot, garder = true) => { setB(y => ({ ...y, ...x })); if (garder) o.regler({ robot: { ...g, ...b, ...x } }); };
  const calc = debitRobot(c, r.charge, r.part, r.epaisseur, r.eau), pompe = (c.lmin * 60) / 1000, m3h = mesure != null && reel ? mesure : calc.m3h, cout = coutJour(c, r.heures, calc.charge, r.alim), jour = m3h * r.heures, vente = jour * r.prix, gain = vente - cout.total;
  const bornes = ([0, 1, 2] as Charge[]).map(m => debitRobot(c, m, r.part, r.epaisseur, r.eau).m3h), seuil = cout.total / (r.heures * r.prix), epais = [0.1, 0.2, 0.3, 0.5, 0.8, 1].map(e => ({ e, d: debitRobot(c, r.charge, r.part, e, r.eau).m3h })), max = Math.max(...epais.map(x => x.d)), pieces = coutPieces(plan.robot.pieces ?? []), budget = plan.robot.budget.reduce((a, x) => a + x.montant, 0), fin = () => o.regler({ robot: { ...g, ...b } });
  return (
    <>
      <Section title="Ce qu'il peut curer" action={mesure != null && <button type="button" onClick={() => setReel(x => !x)} className="text-[13px] font-semibold text-[#0A5BD6]">{reel ? 'Voir le calcul' : 'Revenir à la mesure'}</button>}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"><Kpi label={mesure != null && reel ? 'Débit mesuré' : 'Débit calculé'} value={`${num(m3h, 1)} m³/h`} hint={`de ${num(Math.min(...bornes), 1)} à ${num(Math.max(...bornes), 1)} selon le mode`} /><Kpi label={`Par jour, ${r.heures} h de travail`} value={`${num(Math.round(jour))} m³`} hint={`${24 - r.heures} h de pause`} /><Kpi label="Gagné par jour" value={rond(gain, 5)} tone={gain < 0 ? 'text-[#A80016]' : 'text-[#14602A]'} hint={`${rond(vente, 5)} vendus, ${rond(cout.total, 5)} de frais`} /><Kpi label="Un étang de 500 m³" value={jour > 0 ? `${num(Math.ceil(500 / jour))} jours` : 'Impossible'} hint={`${rond(500 * r.prix, 50)} HT`} /></div>
        <div className="mt-4 rounded-2xl bg-black/[0.035] px-4 py-3">
          <div className="flex justify-between text-sm"><span>Taux de charge de la pompe</span><b className="tabular-nums">{Math.round(calc.charge * 100)} %</b></div>
          <div className="h-3 rounded-full bg-[#9CCBE8] overflow-hidden mt-1.5" role="img" aria-label={`${Math.round(calc.charge * 100)} % du temps dans la vase`}><span className="block h-full bg-[#7A5230]" style={{ width: `${calc.charge * 100}%` }} /></div>
          <p className="text-sm mt-2.5">{num(pompe)} m³/h pompés × {Math.round(calc.charge * 100)} % du temps dans la vase × {Math.round(r.part * 100)} % de vase = <b>{num(pompe * calc.charge * r.part, 1)} m³/h</b>. Avec les pauses et la marge : <b>{num(calc.m3h, 1)} m³/h</b>.</p>
        </div>
        <div className="grid lg:grid-cols-2 gap-x-8 gap-y-5 mt-5">
          <div className="space-y-4">
            <div><p className="text-sm mb-1.5">Charge de la pompe</p><Segmented light value={String(r.charge)} onChange={v => poser({ charge: Number(v) as Charge })} options={[{ value: '0', label: 'Normale' }, { value: '1', label: 'Maximale' }, { value: '2', label: 'Extrême' }]} /><p className={`text-xs ${MUTED} mt-1.5`}>{['Une descente par case, la pompe remonte entre deux.', 'Une descente pour 2 cases, la pompe reste juste au-dessus de la vase.', 'Une descente pour 4 cases. Seulement si la vase coule bien vers le trou.'][r.charge]} Mêmes modes que dans l'application du robot.</p></div>
            <Curseur label="Vase dans le mélange pompé" value={Math.round(r.part * 100)} min={10} max={50} step={1} format={v => `${v} %`} onChange={v => poser({ part: v / 100 }, false)} onFin={fin} />
            <Curseur label="Épaisseur de vase" value={Math.round(r.epaisseur * 100)} min={10} max={120} step={5} format={v => `${v} cm`} onChange={v => poser({ epaisseur: v / 100 }, false)} onFin={fin} />
            <Curseur label="Eau au-dessus de la vase" value={Math.round(r.eau * 10) / 10} min={0.4} max={2.5} step={0.1} format={v => `${num(v, 1)} m`} onChange={v => poser({ eau: v }, false)} onFin={fin} />
          </div>
          <div className="space-y-4">
            <Curseur label="Heures de travail par jour" value={r.heures} min={4} max={24} step={1} format={v => `${v} h`} onChange={v => poser({ heures: v }, false)} onFin={fin} />
            <Curseur label="Prix de vente" value={r.prix} min={5} max={40} step={1} format={v => `${v} €/m³`} onChange={v => poser({ prix: v }, false)} onFin={fin} />
            <div><p className="text-sm mb-1.5">Électricité</p><Segmented light value={r.alim} onChange={v => poser({ alim: v })} options={[{ value: 'secteur', label: 'Secteur' }, { value: 'groupe', label: 'Groupe électrogène' }]} /></div>
            <ul className="text-sm divide-y divide-black/[0.07]">{([[`Énergie, ${num(Math.round(cout.kwh))} kWh`, cout.energie], ['Usure de la pompe et des pièces', cout.usure], ['Surveillance, deux passages', cout.surveillance]] as const).map(([t, v]) => <li key={t} className="flex justify-between py-1.5"><span>{t}</span><b className="tabular-nums">{rond(v)}</b></li>)}</ul>
          </div>
        </div>
        <p className="text-sm mt-4 pt-3 border-t border-black/[0.07]">Ces m³ sont de la <b>vase en place</b>, comme au sondage : ni le mélange d'eau et de vase qui sort de la pompe, ni la vase séchée. Il paie ses frais à partir de <b>{num(seuil, 1)} m³ par heure</b>. Pompe allumée sans arrêt, il envoie jusqu'à <b>{num(Math.round((pompe * r.heures) / 10) * 10)} m³ d'eau et de vase par jour</b> : prévois où elle décante et par où l'eau revient.</p>
      </Section>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title="Plus la vase est épaisse, plus il est rentable"><ul className="space-y-2">{epais.map(x => <li key={x.e} className="flex items-center gap-3 text-sm"><span className="w-14 tabular-nums">{Math.round(x.e * 100)} cm</span><span className="flex-1 h-4 rounded-full bg-black/[0.06] overflow-hidden"><span className={`block h-full rounded-full ${x.d >= seuil * 1.5 ? 'bg-[#2E9E5B]' : x.d >= seuil ? 'bg-[#E8A21E]' : 'bg-[#C2453B]'}`} style={{ width: `${(x.d / max) * 100}%` }} /></span><b className="w-20 text-right tabular-nums">{num(x.d, 1)} m³/h</b></li>)}</ul><p className={`text-xs ${MUTED} mt-3`}>Vert : il gagne bien sa vie. Orange : tout juste. Rouge : il perd de l'argent. Un sondage avant le devis évite les mauvaises surprises.</p></Section>
        <Section title={`Cumul sur cinq ans, à ${num(m3h, 1)} m³/h`}><Barres data={cumulRobot(plan, gain).map(x => ({ nom: `${x.an}, ${x.robots} rob.`, v: x.cumul }))} /><p className={`text-xs ${MUTED} mt-3`}>{plan.robot.joursVises.map(j => `${j.robots * j.jours} jours vendus en ${j.an}`).slice(0, 3).join(', ')}. Il faut donc trouver <b>{plan.robot.joursVises.slice(1, 4).map(j => `${num(Math.round((j.robots * j.jours * jour) / 100) * 100)} m³ en ${j.an}`).join(', ')}</b>. Achats déduits, sans compter ton temps ni les relevés du fond vendus à part.</p></Section>
      </div>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title={`Ses pièces : ${eur(pieces.total)}`} action={<Pill tone="green">{eur(pieces.achete)} déjà achetés</Pill>}><p className="text-sm mb-2">Il manque {pieces.manque.length} pièces, {eur(pieces.total - pieces.achete)} :</p><ul className="divide-y divide-black/[0.07]">{pieces.manque.map(p => <li key={p.nom} className="flex justify-between gap-3 py-2 text-sm"><span>{p.nom}</span><b className="tabular-nums">{p.prix === undefined ? 'sans prix' : eur(p.prix)}</b></li>)}</ul><details className="mt-2"><summary className="cursor-pointer text-sm font-semibold py-1">Tout ce qui est déjà là</summary><ul className="divide-y divide-black/[0.06]">{(plan.robot.pieces ?? []).filter(p => p.achete).map(p => <li key={p.nom} className="flex justify-between gap-3 py-1.5 text-sm"><span>{p.nom}</span><span className="tabular-nums">{p.prix === undefined ? 'sans prix' : eur(p.prix)}</span></li>)}</ul></details><p className={`text-xs ${MUTED} mt-2`}>Liste et prix de l'application du robot. {pieces.sansPrix > 0 && `${pieces.sansPrix} pièces n'y ont pas de prix, et les propulseurs y sont comptés 0 €.`}</p></Section>
        <Section title={`Reste à dépenser en ${plan.annee} : ${eur(budget)}`}><ul className="divide-y divide-black/[0.07] -my-2">{plan.robot.budget.map(x => <li key={x.poste} className="flex justify-between gap-3 py-2.5 text-sm"><span>{x.poste}</span><b className="tabular-nums whitespace-nowrap">{eur(x.montant)}</b></li>)}</ul></Section>
      </div>
    </>
  );
}
