import { useMemo } from 'react';
import { Check, Wrench } from 'lucide-react';
import type { Chantier } from '../../../types';
import type { Materiel } from '../../../types/materiel';
import { entretiensDus } from '../../../lib/entretien';
import { ecartJours } from '../../../lib/factures';
import { etatEffectif, heuresCompteur } from '../../../lib/materielStats';
import { familles } from '../../../lib/preparation';
import { attempt, Button, ConfirmButton, Kpi, MUTED, Pill } from '../../ui/kit';
import { Carte, Vide, type Ouverture } from './Carte';

export default function ParcMateriel({ materiel, chantiers, today, onMaj, o }: { materiel: Materiel[]; chantiers: Chantier[]; today: string; onMaj: (id: string, p: Partial<Omit<Materiel, 'id'>>) => Promise<void>; o: Ouverture }) {
  const d = useMemo(() => {
    const venir = chantiers.filter(c => c.status === 'confirme' && c.dateFin >= today).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));
    // The first job that needs a machine of this family says how urgent the repair is
    const besoin = (m: Materiel) => venir.find(c => familles(c).includes(m.famille));
    const pannes = materiel.filter(m => etatEffectif(m) !== 'operationnel').map(m => { const c = besoin(m), secours = materiel.some(x => x.famille === m.famille && x.id !== m.id && etatEffectif(x) === 'operationnel'); return { m, c, secours, dans: c ? ecartJours(today, c.dateDebut) : 999 }; }).sort((a, b) => Number(a.secours) - Number(b.secours) || a.dans - b.dans);
    const dus = materiel.flatMap(m => entretiensDus(m, today).filter(x => x.etat !== 'ok').map(x => ({ m, x }))).sort((a, b) => Number(b.x.etat === 'du') - Number(a.x.etat === 'du'));
    const fragiles = materiel.filter(m => etatEffectif(m) === 'operationnel' && m.taches.some(t => !t.fait));
    return { pannes, dus, fragiles, ok: materiel.filter(m => etatEffectif(m) === 'operationnel').length };
  }, [materiel, chantiers, today]);
  const repare = (m: Materiel, id: string) => attempt(() => { const taches = m.taches.map(t => (t.id === id ? { ...t, fait: true } : t)), t = m.taches.find(x => x.id === id); return onMaj(m.id, { taches, ...(taches.some(x => x.bloquant && !x.fait) ? {} : { etat: 'operationnel' as const }), journal: [...m.journal, { id: `${Date.now()}`, date: new Date().toISOString(), type: 'reparation' as const, note: t?.texte }] }); }, 'Réparation notée');
  const entretenu = (m: Materiel, id: string) => attempt(() => onMaj(m.id, { entretiens: (m.entretiens ?? []).map(e => (e.id === id ? { ...e, dernierLe: today, dernierH: heuresCompteur(m) } : e)), journal: [...m.journal, { id: `${Date.now()}`, date: new Date().toISOString(), type: 'entretien' as const, note: m.entretiens?.find(e => e.id === id)?.libelle }] }), 'Entretien noté');
  const taches = (m: Materiel) => m.taches.filter(t => !t.fait);
  const bloc = (m: Materiel, sous?: React.ReactNode) => <li key={m.id} className="py-3"><div className="flex items-start gap-3">{m.photoUrl && <img src={m.photoUrl} alt="" loading="lazy" className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />}<div className="flex-1 min-w-0"><a href={`#materiel/${m.id}`} className="text-[15px] font-semibold hover:underline">{m.nom}</a>{sous}
    <ul>{taches(m).map(t => <li key={t.id} className="flex items-center gap-2 mt-1.5 text-sm"><span className={`w-2 h-2 rounded-full flex-shrink-0 ${t.bloquant ? 'bg-[#E0231C]' : 'bg-[#FF9500]'}`} /><span className="flex-1 min-w-0">{t.texte}</span><ConfirmButton className="!bg-black/[0.06] !text-[#1C1C1E] !px-3 !py-1.5" confirm="Confirmer" onConfirm={() => repare(m, t.id)}>Réparé</ConfirmButton></li>)}</ul></div></div></li>;
  return (
    <Carte id="materiel" title="Matériel" icon={Wrench} tone="gray" href="#materiel" linkLabel="Tout le matériel" o={o} large count={d.pannes.filter(p => !p.secours && p.dans <= 21).length} detail={<>
      <div className="grid grid-cols-3 gap-2 mb-4"><Kpi label="Prêts" value={String(d.ok)} hint={`sur ${materiel.length}`} /><Kpi label="En panne" value={String(d.pannes.length)} tone={d.pannes.length ? 'text-[#A80016]' : ''} /><Kpi label="Entretiens" value={String(d.dus.length)} hint="à faire" /></div>
      {d.pannes.length > 0 && <><h3 className="font-bold text-[15px]">À réparer, le plus pressé d'abord</h3><ul className="divide-y divide-black/[0.07] mb-5">{d.pannes.map(({ m, c, secours, dans }) => bloc(m, <p className="mt-0.5">{c && dans <= 60 ? <Pill tone={secours ? 'gray' : dans <= 21 ? 'red' : 'orange'}>{secours ? 'Un autre engin peut servir' : `Bloque ${c.nom}, ${dans <= 0 ? 'maintenant' : `dans ${dans} j`}`}</Pill> : <Pill>Aucun chantier n'en dépend</Pill>}</p>))}</ul></>}
      {d.dus.length > 0 && <><h3 className="font-bold text-[15px]">Entretiens</h3><ul className="divide-y divide-black/[0.07] mb-5">{d.dus.map(({ m, x }) => <li key={m.id + x.entretien.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1 min-w-0"><b className="block">{x.entretien.libelle}</b><span className={MUTED}>{m.nom}, {x.texte}</span></span><Button icon={Check} onClick={() => entretenu(m, x.entretien.id)}>Fait</Button></li>)}</ul></>}
      {d.fragiles.length > 0 && <><h3 className="font-bold text-[15px]">Prêts, avec un défaut à suivre</h3><ul className="divide-y divide-black/[0.07]">{d.fragiles.map(m => bloc(m))}</ul></>}
      {!d.pannes.length && !d.dus.length && !d.fragiles.length && <Vide>Tout est en état.</Vide>}
    </>}>
      {materiel.length === 0 ? <Vide>Aucun engin enregistré</Vide> : <>
        <div className="flex items-baseline gap-2"><p className="text-2xl font-bold tracking-tight tabular-nums">{d.ok}</p><p className={`text-[13px] ${MUTED}`}>prêts sur {materiel.length}{d.dus.length ? `, ${d.dus.length} entretien${d.dus.length > 1 ? 's' : ''} à faire` : ''}</p></div>
        <div className="flex h-2 rounded-full overflow-hidden bg-[#E0231C]/70 my-2 gap-[2px]" role="img" aria-label={`${d.ok} engins prêts sur ${materiel.length}`}><span className="bg-[#34C759]" style={{ width: `${(d.ok / materiel.length) * 100}%` }} /></div>
        <ul>{d.pannes.map(({ m, c, secours, dans }) => <li key={m.id} className="flex items-center gap-2 py-1 text-[13px]"><span className={`w-2 h-2 rounded-full flex-shrink-0 ${!secours && dans <= 60 ? 'bg-[#E0231C]' : 'bg-[#9AA5A0]'}`} /><span className="min-w-0 flex-1 truncate"><span className="font-medium">{m.nom}</span> <span className={MUTED}>{!secours && c && dans <= 60 ? `bloque ${c.nom}` : taches(m)[0]?.texte}</span></span></li>)}</ul>
      </>}
    </Carte>
  );
}
