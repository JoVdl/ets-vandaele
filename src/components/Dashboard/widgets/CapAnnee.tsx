import { Compass, KeyRound } from 'lucide-react';
import type { Chantier } from '../../../types';
import { usePlan } from '../../../hooks/usePlan';
import { etapes, etatPhases, SCENARIOS } from '../../../lib/plan';
import { tranchesDe, useAnnee } from '../../Plan/Cap';
import { Jauge } from '../../Plan/graphes';
import { Echeance } from '../../Plan/Points';
import { eur, MUTED } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

export default function CapAnnee({ chantiers, o }: { chantiers: Chantier[]; o: Ouverture }) {
  const p = usePlan(), a = useAnnee(p.plan, p, chantiers), an = p.plan?.annee ?? new Date().getFullYear() + 1;
  const suite = p.plan ? etapes(p.plan, p.suivi, p.today).filter(e => !e.faitLe) : [], phase = p.plan && etatPhases(p.plan, p.suivi, p.today).find(x => x.statut !== 'reussie');
  return (
    <Carte id="cap" title={`Cap ${an}`} icon={Compass} tone="brand" href="#plan" o={o} action={a && <a href="#plan/chiffres" className="text-xs font-semibold text-[#0A5BD6] px-1">Simuler</a>}>
      {!p.plan || !a ? <a href="#plan" className="flex items-center gap-2 text-[13px] font-semibold text-[#0A4FC0]"><KeyRound size={14} />{p.etat === 'chargement' ? 'Ouverture…' : 'Ouvrir mon lien privé'}</a> : (
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-3"><p className="text-2xl font-bold tracking-tight tabular-nums">{eur(Math.round(a.r.ca / 1000) * 1000)}</p><p className={`text-xs ${MUTED} text-right`}>équilibre à {eur(Math.round(a.r.seuil / 1000) * 1000)}</p></div>
          <Jauge compact tranches={tranchesDe(a.r)} seuil={a.r.seuil} />
          <p className="text-[13px]">{a.r.manque > 0 ? <>Il manque <b>{a.r.joursManquants} jour{a.r.joursManquants > 1 ? 's' : ''}</b> à {eur(a.r.prixJour)}. </> : <>Résultat attendu : <b>{eur(Math.round(a.r.resultat / 1000) * 1000)}</b>. </>}<span className={MUTED}>Scénario {SCENARIOS[a.scenario].toLowerCase()}{phase ? `, robot en ${phase.nom.toLowerCase()}` : ''}.</span></p>
          <ul>{suite.slice(0, 4).map(e => <li key={e.id} className="flex items-center gap-2 py-1 text-[13px]"><button type="button" onClick={() => p.cocher(e.id, 'Étape faite')} aria-label={`Marquer comme faite : ${e.titre}`} className="w-5 h-5 rounded-full border-2 border-[#9AA5A0] hover:bg-[#34C759] hover:border-[#34C759] flex-shrink-0" /><a href="#plan/etapes" className="flex-1 min-w-0 truncate font-medium">{e.titre}</a><Echeance date={e.quand} today={p.today} /></li>)}</ul>
        </div>)}
    </Carte>
  );
}
