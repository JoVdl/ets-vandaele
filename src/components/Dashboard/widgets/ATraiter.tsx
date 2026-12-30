import { useState } from 'react';
import { AlarmClock, Check, ChevronRight, KeyRound, ListChecks } from 'lucide-react';
import type { ActionItem } from '../../../lib/actions';
import type { useVeille } from '../../../hooks/usePlan';
import { lireCle } from '../../../lib/coffre';
import RelancesPanel from '../../Gestion/RelancesPanel';
import { OuvrirPlan } from '../../Plan/OuvrirPlan';
import { COULEUR, Echeance, PointLigne } from '../../Plan/Points';
import Segmented from '../../ui/Segmented';
import { MUTED } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

type Vue = 'tout' | 'savoir' | 'app' | 'rappels';

export default function ATraiter({ actions, v, onReporter, o }: { actions: ActionItem[]; v: ReturnType<typeof useVeille>; onReporter: (a: ActionItem) => void; o: Ouverture }) {
  const [vue, setVue] = useState<Vue>('tout');
  const urgents = v.points.filter(p => p.urgence === 0).length + actions.filter(a => a.urgence === 0).length, total = v.points.length + actions.length;
  const lignes = [...v.points.map(p => ({ cle: p.id, u: p.urgence, p, a: undefined })), ...actions.map(a => ({ cle: a.id, u: a.urgence, p: undefined, a }))].sort((x, y) => x.u - y.u);
  const ferme = !lireCle();
  const action = (a: ActionItem) => (
    <li key={a.id} className="flex items-center gap-2 py-1">
      <a href={a.href} className="flex-1 min-w-0 flex items-center gap-3 py-2"><span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${COULEUR[a.urgence]}`} /><span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold">{a.titre}</span><span className={`block text-[13px] ${MUTED}`}>{a.detail}</span></span><ChevronRight size={16} className="text-[#7B8580] flex-shrink-0" /></a>
      <button type="button" onClick={() => onReporter(a)} aria-label={`Reporter d'une semaine : ${a.titre}`} title="Reporter d'une semaine" className="p-2.5 rounded-full text-[#47544E] hover:bg-black/[0.06]"><AlarmClock size={16} /></button>
    </li>);
  return (
    <Carte id="actions" title="À traiter" icon={ListChecks} tone="purple" count={urgents} o={o} large detail={<>
      <div className="mb-3"><Segmented light value={vue} onChange={setVue} options={[{ value: 'tout', label: 'Tout' }, { value: 'savoir', label: `Repéré pour toi (${v.points.length})` }, { value: 'app', label: `Dans l'app (${actions.length})` }, { value: 'rappels', label: 'Rappels' }]} /></div>
      {ferme && vue !== 'app' && vue !== 'rappels' && <div className="rounded-2xl bg-[#0A6CFF]/[0.07] p-4 mb-3"><p className="text-sm font-semibold mb-2 text-center">Ouvre ton lien privé pour voir les points repérés dans tes mails et tes papiers</p><OuvrirPlan /></div>}
      {(vue === 'tout' || vue === 'savoir') && v.points.length > 0 && <>{vue === 'tout' && <h3 className="font-bold text-[15px] mb-0.5">Repéré pour toi</h3>}{v.veille?.maj && <p className={`text-xs ${MUTED} mb-1`}>Relu le {new Date(v.veille.maj).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>}<ul className="divide-y divide-black/[0.07] mb-5">{v.points.map(p => <PointLigne key={p.id} p={p} o={v} />)}</ul></>}
      {(vue === 'tout' || vue === 'app') && actions.length > 0 && <>{vue === 'tout' && <h3 className="font-bold text-[15px]">Dans l'application</h3>}<ul className="divide-y divide-black/[0.07] mb-5">{actions.map(action)}</ul></>}
      {vue !== 'rappels' && total === 0 && <p className={`text-sm ${MUTED} mb-5`}>Tout est à jour.</p>}
      {(vue === 'tout' || vue === 'rappels') && <RelancesPanel />}
    </>}>
      {total === 0 && !ferme ? <div className="h-full flex flex-col items-center justify-center text-center gap-2"><span className="w-11 h-11 rounded-full bg-[#34C759]/20 text-[#14803A] flex items-center justify-center"><Check size={22} /></span><p className="font-semibold text-sm">Tout est à jour</p></div> : (
        <ul>
          {ferme && <li className="mb-2"><a href="#plan" className="flex items-center gap-2 rounded-xl bg-[#0A6CFF]/10 text-[#0A4FC0] px-3 py-2 text-[13px] font-semibold"><KeyRound size={14} />Ouvrir mon lien privé</a></li>}
          {lignes.map(({ cle, u, p, a }) => (
            <li key={cle} className="flex items-start gap-2">
              {p ? <button type="button" onClick={() => v.cocher(p.id, 'Marqué comme fait')} aria-label={`C'est fait : ${p.titre}`} title="C'est fait" className={`w-5 h-5 mt-2 rounded-full border-2 flex-shrink-0 hover:bg-[#34C759] ${['border-[#E0231C]', 'border-[#FF9500]', 'border-[#0A6CFF]'][u]}`} /> : <span className="w-5 h-5 mt-2 flex items-center justify-center flex-shrink-0"><span className={`w-2 h-2 rounded-full ${COULEUR[u]}`} /></span>}
              {p ? <button type="button" onClick={() => { setVue('savoir'); o.ouvrir('actions'); }} className="min-w-0 flex-1 text-left py-1.5"><span className="block text-[13px] font-semibold leading-snug line-clamp-2">{p.titre}</span><span className={`block text-xs ${MUTED} truncate`}>{p.detail}</span>{p.echeance && u === 0 && <Echeance date={p.echeance} today={v.today} />}</button>
                : <a href={a!.href} className="min-w-0 flex-1 py-1.5"><span className="block text-[13px] font-semibold leading-snug line-clamp-2">{a!.titre}</span><span className={`block text-xs ${MUTED} truncate`}>{a!.detail}</span></a>}
            </li>))}
        </ul>)}
    </Carte>
  );
}
