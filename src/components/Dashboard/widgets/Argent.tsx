import { useMemo, useState } from 'react';
import { Check, ReceiptEuro } from 'lucide-react';
import type { Chantier } from '../../../types';
import type { AFacturer, LigneFacture } from '../../../lib/factures';
import { ecartJours, lignesSansFacture, resteDe } from '../../../lib/factures';
import { majFacture } from '../../../lib/chantierBilling';
import { FacturesPanel } from '../../Factures/FacturesView';
import { attempt, Button, eur, MUTED } from '../../ui/kit';
import { VirementAConfirmer } from '../../Factures/Virements';
import { Carte, type Ouverture } from './Carte';
import { aCreer, probables } from '../../../lib/facturesHenrri';
import { useFacturesHenrri } from '../../../hooks/useHenrri';
import { useBanque } from '../../../hooks/useBanque';

export default function Argent({ factures, aFacturer, chantiers, today, onMaj, o }: { factures: LigneFacture[]; aFacturer: AFacturer[]; chantiers: Chantier[]; today: string; onMaj: (id: string, p: Partial<Chantier>) => Promise<void>; o: Ouverture }) {
  const [passees, setPassees] = useState<string[]>([]);
  const s = useMemo(() => { const som = (st: LigneFacture['statut']) => factures.filter(l => l.statut === st).reduce((a, l) => a + l.reste, 0); return { facturer: aFacturer.reduce((a, x) => a + x.reste, 0), retard: som('retard'), attente: som('attente'), pointer: som('verifier') }; }, [factures, aFacturer]);
  const banque = useBanque(chantiers, onMaj), vir = banque.propositions;
  const { factures: henrri, devis } = useFacturesHenrri(aFacturer.length > 0 || chantiers.length > 0), tous = [...aFacturer, ...lignesSansFacture(chantiers, today).filter(l => l.reste <= 1).map(l => resteDe(l.chantier, today))], trouvees = [...probables(tous, henrri, chantiers)], [idT, pro] = trouvees[0] ?? [], cT = tous.find(x => x.chantier.id === idT)?.chantier;
  const sansFacture = [...aCreer(tous, devis, henrri, chantiers, new Map(trouvees))], [idD, dev] = sansFacture[0] ?? [], cD = tous.find(x => x.chantier.id === idD)?.chantier;
  // One question at a time: is this invoice paid?
  const doute = factures.filter(l => l.statut === 'verifier'), q = doute.find(l => !passees.includes(l.key)) ?? doute[0];
  const bientot = factures.filter(l => l.statut === 'attente' && ecartJours(today, l.echeance) <= 15).length;
  return (
    <Carte id="compta" title="Factures" icon={ReceiptEuro} tone="indigo" href="#factures" linkLabel="Plein écran" count={aFacturer.filter(x => x.depuis > 7).length} o={o} large detail={<FacturesPanel chantiers={chantiers} loading={false} onUpdateChantier={onMaj} />}>
      <div className="flex items-baseline gap-2"><p className="text-2xl font-bold tracking-tight tabular-nums truncate">{eur(Math.round(s.facturer))}</p><p className={`text-xs ${MUTED}`}>à facturer</p>{banque.solde && <a href="#banque" className="ml-auto text-[13px] font-semibold text-[#0B5568] whitespace-nowrap">En banque {eur(Math.round(banque.solde.m))}</a>}</div>
      {cT && pro && <a href={`#factures/${cT.id}`} className="mt-2 flex items-center gap-2 rounded-xl bg-white/65 hover:bg-white/90 px-3 py-2"><span className="flex-1 min-w-0"><b className="block text-[13px] truncate">Déjà facturé ? {cT.nom}</b><span className={`block text-xs truncate ${MUTED}`}>{pro.f.client ?? 'Facture'}, {eur(Math.round(pro.f.ttc))} le {pro.f.date!.split('-').reverse().join('/')}{trouvees.length > 1 ? `. ${trouvees.length} à vérifier` : ''}</span></span><span className="text-[13px] font-semibold text-[#0A5BD6]">Vérifier</span></a>}
      {!pro && cD && dev && <a href={`#factures/${cD.id}`} className="mt-2 flex items-center gap-2 rounded-xl bg-white/65 hover:bg-white/90 px-3 py-2"><span className="flex-1 min-w-0"><b className="block text-[13px] truncate">{cD.facturation?.brouillon ? 'Facture à finaliser' : 'Facture à faire'} : {cD.nom}</b><span className={`block text-xs truncate ${MUTED}`}>Devis {dev.d.numero ?? ''}, {eur(Math.round(dev.d.ttc))}{sansFacture.length > 1 ? `. ${sansFacture.length} à faire` : ''}</span></span><span className="text-[13px] font-semibold text-[#0A5BD6]">Voir</span></a>}
      {vir.length > 0 && !pro && !dev && <VirementAConfirmer o={banque} compact />}
      {vir.length > 0 && (pro || dev) && <a href="#banque/pointer" className="mt-2 flex items-center gap-2 rounded-xl bg-[#0B5568] text-white px-3 py-2 text-[13px] font-semibold"><Check size={15} />{vir.length} virement{vir.length > 1 ? 's' : ''} à pointer, {eur(Math.round(vir.reduce((a, p) => a + p.op.m, 0)))}</a>}
      {q && !vir.length && !pro && !dev && <div data-actif className="mt-2 rounded-xl bg-white/65 px-3 py-2 cursor-default"><p className="text-[13px] font-semibold truncate">Payée ? {q.chantier.nom}</p><p className={`text-xs ${MUTED}`}>{eur(Math.round(q.reste))}, du {q.facture.date.split('-').reverse().join('/')}. {doute.length} à pointer</p>
        <div className="flex flex-wrap gap-1.5 mt-1.5"><Button kind="primary" icon={Check} className="!px-3 !py-1 !text-[13px]" onClick={() => attempt(() => majFacture(onMaj, q, { payeLe: today }), 'Marquée payée')}>Oui</Button><Button className="!px-3 !py-1 !text-[13px]" onClick={() => attempt(() => majFacture(onMaj, q, { echeance: q.echeance }), 'Notée comme impayée')}>Non</Button><Button className="!px-3 !py-1 !text-[13px]" onClick={() => setPassees(p => (p.length + 1 >= doute.length ? [] : [...p, q.key]))}>Je vérifie</Button></div></div>}
      <p className="mt-2 text-[13px] tabular-nums flex flex-wrap gap-x-4"><span>En retard <b className={s.retard ? 'text-[#A80016]' : ''}>{eur(Math.round(s.retard))}</b></span><span title={bientot ? `${bientot} à recevoir sous 15 jours` : undefined}>En attente <b>{eur(Math.round(s.attente))}</b></span></p>
    </Carte>
  );
}
