import { useState } from 'react';
import { Check, FlaskConical, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { OutilsPlan } from '../../hooks/usePlan';
import { debitEssais, etatPhases, gainRobotJour, planRobot, type EtatPhase, type Plan } from '../../lib/plan';
import { Button, eur, Field, FIELD, MUTED, num, NumInput, Pill, Section } from '../ui/kit';
import { Barres, Curseur } from './graphes';

const STATUTS: Record<EtatPhase, { t: string; tone: 'green' | 'blue' | 'red' | 'gray' }> = { reussie: { t: 'Réussie', tone: 'green' }, en_cours: { t: 'En cours', tone: 'blue' }, en_retard: { t: 'En retard', tone: 'red' }, a_venir: { t: 'Plus tard', tone: 'gray' } };
const jour = (d: string) => format(new Date(`${d}T12:00`), 'd MMM yyyy', { locale: fr });

export default function Robot({ plan, o }: { plan: Plan; o: OutilsPlan }) {
  const R = plan.robot, phases = etatPhases(plan, o.suivi, o.today), mesure = debitEssais(o.suivi.essais);
  const [debit, setDebit] = useState<number | null>(null);
  const [heures, setHeures] = useState(R.heuresJour);
  const [prix, setPrix] = useState(R.prixM3);
  const [essai, setEssai] = useState<{ date: string; volume?: number; heures?: number; note: string }>({ date: o.today, note: '' });
  const m3h = debit ?? mesure ?? 3, gain = gainRobotJour(plan, m3h, heures, prix), equilibre = (R.surveillanceJour + R.energieJour) / (heures * prix);
  const total = R.budget.reduce((a, b) => a + b.montant, 0);
  const noter = async () => {
    if (!essai.volume || !essai.heures) return;
    const e = { id: `t-${Date.now().toString(36)}`, date: essai.date, volume: essai.volume, heures: essai.heures, note: essai.note.trim() || undefined };
    if (await o.changer(s => ({ ...s, essais: [...s.essais, e] }), 'Essai enregistré')) { setEssai({ date: o.today, note: '' }); setDebit(null); }
  };
  return (
    <>
      <Section title="Où il en est"><p className="text-[15px] leading-relaxed">{R.etat}</p></Section>
      <Section title="Les examens de passage"><ol className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">{phases.map((p, i) => (
        <li key={p.id} className={`rounded-2xl p-4 ${p.statut === 'en_cours' || p.statut === 'en_retard' ? 'bg-[#0A6CFF]/[0.07] ring-1 ring-[#0A6CFF]/25' : 'bg-black/[0.04]'}`}>
          <div className="flex items-start justify-between gap-2"><p className="text-[15px] font-bold">{i + 1}. {p.nom}</p><Pill tone={STATUTS[p.statut].tone}>{STATUTS[p.statut].t}</Pill></div>
          <p className={`text-xs ${MUTED} mt-0.5`}>Jusqu'au {jour(p.fin)}</p><p className="text-sm font-medium mt-2">{p.but}</p>
          <ul className="mt-2 space-y-0.5">{p.criteres.map(c => { const ok = !!o.suivi.faits[c.id]; return <li key={c.id}><button type="button" role="checkbox" aria-checked={ok} onClick={() => o.cocher(c.id)} className="w-full text-left flex gap-2 py-1 text-sm"><span className={`w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center ${ok ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0] bg-white/70'}`}>{ok && <Check size={12} strokeWidth={3.5} />}</span><span className={ok ? 'opacity-60' : ''}>{c.texte}</span></button></li>; })}</ul>
          <p className={`text-xs ${MUTED} mt-3 pt-2.5 border-t border-black/[0.07]`}>Sinon : {p.sinon}</p>
        </li>))}</ol></Section>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <div id="robot-essai" className="scroll-mt-4"><Section title="Carnet d'essais">
          <div className="flex items-baseline gap-3 mb-3"><p className="text-3xl font-bold tracking-tight tabular-nums">{mesure == null ? 'Aucun' : `${num(mesure, 1)} m³/h`}</p><p className={`text-sm ${MUTED}`}>{mesure == null ? 'curage mesuré pour l\'instant' : 'mesurés en moyenne'}</p>{mesure != null && <Pill tone={mesure >= R.seuilM3h ? 'green' : 'red'}>{mesure >= R.seuilM3h ? 'Examen réussi' : `Il faut ${R.seuilM3h} m³/h`}</Pill>}</div>
          <form onSubmit={e => { e.preventDefault(); noter(); }} className="grid grid-cols-2 gap-2">
            <Field label="Volume retiré" suffix="m³"><NumInput value={essai.volume} onChange={v => setEssai({ ...essai, volume: v })} /></Field><Field label="Temps de pompage" suffix="h"><NumInput value={essai.heures} onChange={v => setEssai({ ...essai, heures: v })} /></Field>
            <Field label="Date"><input type="date" className={FIELD} value={essai.date} onChange={e => setEssai({ ...essai, date: e.target.value })} /></Field><Field label="Remarque"><input className={FIELD} value={essai.note} onChange={e => setEssai({ ...essai, note: e.target.value })} placeholder="Étang, panne…" /></Field>
            <Button kind="primary" type="submit" icon={FlaskConical} disabled={!essai.volume || !essai.heures} className="col-span-2">Enregistrer l'essai</Button>
          </form>
          {o.suivi.essais.length > 0 && <ul className="divide-y divide-black/[0.07] mt-3">{[...o.suivi.essais].reverse().map(e => <li key={e.id} className="flex items-center gap-3 py-2 text-sm"><span className="flex-1 min-w-0"><b>{num(e.volume / e.heures, 1)} m³/h</b> <span className={MUTED}>{num(e.volume, 1)} m³ en {num(e.heures, 1)} h, {jour(e.date)}{e.note && `, ${e.note}`}</span></span><button type="button" onClick={() => o.changer(s => ({ ...s, essais: s.essais.filter(x => x.id !== e.id) }))} aria-label="Supprimer l'essai" className="p-1.5 text-[#7B8580] hover:text-[#C4001A]"><Trash2 size={15} /></button></li>)}</ul>}
        </Section></div>
        <Section title="Est-ce rentable ?">
          <div className="flex items-baseline gap-3 mb-4"><p className={`text-3xl font-bold tracking-tight tabular-nums ${gain < 0 ? 'text-[#A80016]' : 'text-[#14602A]'}`}>{eur(Math.round(gain))}</p><p className={`text-sm ${MUTED}`}>gagnés par jour de travail</p></div>
          <div className="space-y-4">
            <Curseur label={mesure != null && debit == null ? 'Débit (mesuré)' : 'Débit (supposé)'} value={Math.round(m3h * 4) / 4} min={0.25} max={8} step={0.25} format={v => `${num(v, 2)} m³/h`} onChange={setDebit} onFin={() => undefined} />
            <Curseur label="Heures par jour" value={heures} min={4} max={24} step={1} format={v => `${v} h`} onChange={setHeures} onFin={() => undefined} />
            <Curseur label="Prix de vente" value={prix} min={5} max={30} step={1} format={v => `${v} €/m³`} onChange={setPrix} onFin={() => undefined} />
          </div>
          <p className="text-sm mt-4 pt-3 border-t border-black/[0.07]">Il commence à rapporter à partir de <b>{num(equilibre, 1)} m³ par heure</b>.</p>
        </Section>
      </div>
      <Section title={`Cumul sur cinq ans, avec ${num(m3h, 1)} m³/h`}><Barres data={planRobot(plan, m3h, heures, prix).map(x => ({ nom: `${x.an}, ${x.robots} rob.`, v: x.cumul }))} /><p className={`text-xs ${MUTED} mt-3`}>Curage seul, investissements déduits, sans compter ton temps ni les relevés du fond vendus à part.</p></Section>
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Section title={`Budget ${plan.annee} : ${eur(total)}`}><ul className="divide-y divide-black/[0.07] -my-2">{R.budget.map(b => <li key={b.poste} className="flex justify-between gap-3 py-2.5 text-sm"><span>{b.poste}</span><b className="tabular-nums whitespace-nowrap">{eur(b.montant)}</b></li>)}</ul></Section>
        <Section title="La leçon d'un autre"><p className="text-[15px] leading-relaxed">{R.lecon}</p></Section>
      </div>
    </>
  );
}
