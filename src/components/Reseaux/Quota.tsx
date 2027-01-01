import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Evenement } from '../../lib/reseaux/calendrier';
import type { Reglages } from '../../hooks/useMedias';
import { GRATUIT, moisSuivant, motQuota, quota, type Quota } from '../../lib/reseaux/quota';
import { attempt, MUTED } from '../ui/kit';
import Segmented from '../ui/Segmented';

const TON = { ok: MUTED, attention: 'text-[#8A4B00] font-medium', alerte: 'text-[#A80016] font-semibold' };
// Out, approved, suggested, and the mark of the plan
export function JaugeQuota({ q }: { q: Quota }) {
  const { mot, ton } = motQuota(q), ech = Math.max(q.max ?? 0, q.total, 1), pc = (n: number) => `${n / ech * 100}%`, nom = format(parseISO(`${q.mois}-01`), 'MMMM', { locale: fr });
  return (
    <div>
      <p className="flex justify-between gap-3 text-xs"><span className="font-semibold">Metricool en {nom}</span><span className="tabular-nums font-semibold">Publiées : {q.parties}{q.max != null && ` sur ${q.max}`}</span></p>
      <div role="img" aria-label={`${q.parties} publiées, ${q.validees} validées, ${q.proposees} à valider${q.max != null ? `, limite ${q.max}` : ''}`} className="relative mt-1.5 h-2.5">
        <div className="h-full rounded-full overflow-hidden flex bg-black/[0.07]"><i className="h-full bg-[#3A3A3C]" style={{ width: pc(q.parties) }} /><i className="h-full bg-[#1E7B34]" style={{ width: pc(q.validees) }} /><i className="h-full bg-[#0A4FC0]/30" style={{ width: pc(q.proposees) }} /></div>
        {q.max != null && q.total > q.max && <i className="absolute -top-1 -bottom-1 w-[3px] -ml-[1.5px] rounded-full bg-[#A80016] ring-1 ring-white" style={{ left: pc(q.max) }} />}
      </div>
      <p className="text-xs mt-1.5">{q.validees} validée{q.validees > 1 ? 's' : ''}, {q.proposees} à valider</p>
      <p className={`text-xs mt-0.5 ${TON[ton]}`}>{mot}</p>
    </div>
  );
}
export default function CarteQuota({ liste, max, today, regler }: { liste: Evenement[]; max: number | null; today: string; regler: (p: Partial<Reglages>) => Promise<void> }) {
  const ym = today.slice(0, 7);
  return (
    <div className="ui-card rounded-[20px] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5"><p className="font-semibold text-[15px]">Quota Metricool</p>
        <Segmented light value={max == null ? 'payante' : 'gratuite'} onChange={v => attempt(() => regler({ quota: v === 'payante' ? null : GRATUIT }))} options={[{ value: 'gratuite', label: 'Gratuite, 20 par mois' }, { value: 'payante', label: 'Payante' }]} /></div>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4"><JaugeQuota q={quota(ym, liste, max)} /><JaugeQuota q={quota(moisSuivant(ym), liste, max)} /></div>
      <p className={`text-xs ${MUTED}`}>Une vidéo sur 3 réseaux compte pour 3. Le compteur repart à zéro le 1er du mois. Ce que tu publies directement dans Metricool n'est pas compté ici.</p>
    </div>
  );
}
