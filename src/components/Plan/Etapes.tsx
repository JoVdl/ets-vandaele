import { useMemo, useState } from 'react';
import { CalendarClock, Check, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { OutilsPlan } from '../../hooks/usePlan';
import { plusJours } from '../../lib/factures';
import { DOMAINES, etapes, type Domaine, type EtapeSuivie, type Plan } from '../../lib/plan';
import Segmented from '../ui/Segmented';
import { Button, Empty, FIELD, MUTED, Pill, Section } from '../ui/kit';
import { Echeance } from './Points';

export function EtapeLigne({ e, o }: { e: EtapeSuivie; o: OutilsPlan }) {
  const [dates, setDates] = useState(false);
  const d = DOMAINES[e.domaine];
  return (
    <li className="py-3 flex gap-3">
      <button type="button" onClick={() => o.cocher(e.id, e.faitLe ? undefined : 'Étape faite')} aria-label={e.faitLe ? `Remettre à faire : ${e.titre}` : `Marquer comme faite : ${e.titre}`} className={`w-6 h-6 mt-0.5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${e.faitLe ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0] hover:border-[#34C759]'}`}>{e.faitLe && <Check size={14} strokeWidth={3} />}</button>
      <div className={`flex-1 min-w-0 ${e.faitLe ? 'opacity-55' : ''}`}>
        <p className="text-[15px] font-semibold leading-snug">{e.lien && !e.faitLe ? <a href={e.lien} className="hover:underline">{e.titre}</a> : e.titre}</p>
        {e.pourquoi && <p className={`text-sm ${MUTED} mt-0.5`}>{e.pourquoi}</p>}
        {e.critere && <p className="text-sm mt-0.5"><span className={MUTED}>Réussi si :</span> {e.critere}</p>}
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <Pill tone={d.tone}>{d.label}</Pill>{e.faitLe ? <Pill tone="green">Fait le {format(new Date(`${e.faitLe}T12:00`), 'd MMM', { locale: fr })}</Pill> : <Echeance date={e.quand} today={o.today} />}
          {!e.faitLe && <button type="button" onClick={() => setDates(x => !x)} aria-label={`Changer la date : ${e.titre}`} className="p-1.5 rounded-full text-[#56635D] hover:bg-black/[0.06]"><CalendarClock size={15} /></button>}
          {e.perso && <button type="button" onClick={() => o.changer(s => ({ ...s, perso: s.perso.filter(x => x.id !== e.id) }), 'Étape supprimée')} aria-label={`Supprimer : ${e.titre}`} className="p-1.5 rounded-full text-[#56635D] hover:text-[#C4001A]"><Trash2 size={15} /></button>}
        </div>
        {dates && <div className="flex flex-wrap gap-2 mt-2">{[7, 14, 30].map(n => <Button key={n} onClick={() => { o.reporter(e.id, plusJours(e.quand > o.today ? e.quand : o.today, n)); setDates(false); }}>+{n} jours</Button>)}<input type="date" aria-label="Nouvelle date" defaultValue={e.quand} onChange={x => { if (x.target.value) { o.reporter(e.id, x.target.value); setDates(false); } }} className={`${FIELD} !w-auto`} /></div>}
      </div>
    </li>
  );
}

export default function Etapes({ plan, o }: { plan: Plan; o: OutilsPlan }) {
  const [filtre, setFiltre] = useState<'tous' | Domaine>('tous');
  const [voirFaites, setVoirFaites] = useState(false);
  const [neuve, setNeuve] = useState<{ titre: string; date: string; domaine: Domaine } | null>(null);
  const toutes = useMemo(() => etapes(plan, o.suivi, o.today), [plan, o.suivi, o.today]);
  const visibles = toutes.filter(e => (filtre === 'tous' || e.domaine === filtre) && (voirFaites || !e.faitLe));
  const parMois = visibles.reduce<[string, EtapeSuivie[]][]>((a, e) => { const k = e.retard ? 'retard' : e.quand.slice(0, 7), g = a.find(x => x[0] === k); if (g) g[1].push(e); else a.push([k, [e]]); return a; }, []);
  const faites = toutes.filter(e => e.faitLe).length;
  const ajouter = async () => {
    if (!neuve?.titre.trim() || !neuve.date) return;
    const e = { id: `x-${Date.now().toString(36)}`, titre: neuve.titre.trim(), date: neuve.date, domaine: neuve.domaine, pourquoi: '', perso: true };
    if (await o.changer(s => ({ ...s, perso: [...s.perso, e] }), 'Étape ajoutée')) setNeuve(null);
  };
  return (
    <>
      <Section>
        <div className="flex items-center gap-4"><div className="flex-1"><p className="text-sm font-medium mb-1.5">{faites} étape{faites > 1 ? 's' : ''} sur {toutes.length}</p><div className="h-2.5 rounded-full bg-black/[0.07] overflow-hidden"><div className="h-full rounded-full bg-[#34C759] transition-[width] duration-500" style={{ width: `${(faites / Math.max(1, toutes.length)) * 100}%` }} /></div></div>
          <Button kind="primary" icon={Plus} onClick={() => setNeuve({ titre: '', date: plusJours(o.today, 14), domaine: 'clients' })}>Étape</Button></div>
        {neuve && <form onSubmit={e => { e.preventDefault(); ajouter(); }} className="grid sm:grid-cols-[1fr_160px_auto] gap-2 mt-4 pt-4 border-t border-black/[0.07]">
          <input autoFocus className={FIELD} value={neuve.titre} onChange={e => setNeuve({ ...neuve, titre: e.target.value })} placeholder="Ce que tu veux avoir fait" aria-label="Titre de l'étape" /><input type="date" className={FIELD} value={neuve.date} onChange={e => setNeuve({ ...neuve, date: e.target.value })} aria-label="Date" />
          <span className="flex gap-2"><Button kind="primary" type="submit" disabled={!neuve.titre.trim()}>Ajouter</Button><Button onClick={() => setNeuve(null)}>Annuler</Button></span>
          <div className="sm:col-span-3 overflow-x-auto"><Segmented light value={neuve.domaine} onChange={d => setNeuve({ ...neuve, domaine: d })} options={(Object.keys(DOMAINES) as Domaine[]).map(d => ({ value: d, label: DOMAINES[d].label }))} /></div>
        </form>}
      </Section>
      <div className="flex flex-wrap items-center gap-2"><div className="overflow-x-auto"><Segmented light value={filtre} onChange={setFiltre} options={[{ value: 'tous', label: 'Toutes' }, ...(Object.keys(DOMAINES) as Domaine[]).filter(d => toutes.some(e => e.domaine === d)).map(d => ({ value: d, label: DOMAINES[d].label }))]} /></div>
        {faites > 0 && <Button kind="soft" onClick={() => setVoirFaites(x => !x)}>{voirFaites ? 'Cacher les faites' : 'Voir les faites'}</Button>}</div>
      {parMois.length === 0 && <Section><Empty icon={Check} title="Tout est fait ici" /></Section>}
      {parMois.map(([k, es]) => <Section key={k} title={<span className={k === 'retard' ? 'text-[#A80016]' : 'capitalize'}>{k === 'retard' ? 'En retard' : format(new Date(`${k}-15T12:00`), 'MMMM yyyy', { locale: fr })}</span>}><ul className="divide-y divide-black/[0.07] -my-2">{es.map(e => <EtapeLigne key={e.id} e={e} o={o} />)}</ul></Section>)}
    </>
  );
}
