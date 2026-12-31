import { useEffect, useState } from 'react';
import { Calculator, FilePen, Globe, MapPinned, Plus } from 'lucide-react';
import { ETAPES, type Etape } from '../../../lib/suiviDevis';
import SuiviDevis, { useSuiviDevis } from '../../Devis/SuiviDevis';
import { eur, MUTED } from '../../ui/kit';
import { Carte, Rond, Vide, type Ouverture } from './Carte';

// New requests received through the website, when its account is open on this device
function useDemandes(): number { const [n, setN] = useState(0); useEffect(() => { let stop: (() => void) | undefined, fini = false; import('../../../lib/siteVitrine').then(m => { if (!fini) stop = m.suivreCompte(u => { if (u) m.lireDemandes().then(l => { if (!fini) setN(l.filter(x => x.donnees.statut === 'nouveau').length); }).catch(() => undefined); }); }).catch(() => undefined); return () => { fini = true; stop?.(); }; }, []); return n; }
const COULEUR: Record<Etape, string> = { relancer: 'text-[#A34A00]', finir: 'text-[#25332D]', attente: 'text-[#0A4FC0]', accepte: 'text-[#14602A]', refuse: MUTED };

export default function Devis({ o }: { o: Ouverture }) {
  const d = useSuiviDevis(), demandes = useDemandes(), n = (e: Etape) => d.lignes.filter(l => l.etape === e), a = [...n('relancer'), ...n('finir'), ...n('attente')], entrees = [['#devis/nouveau', MapPinned, 'Mesurer et chiffrer'], ['#devis/site', Globe, demandes ? `Demandes du site (${demandes})` : 'Demandes du site'], ['#devis', FilePen, 'Tous les devis']] as const;
  return (
    <Carte id="devis" title="Devis" icon={Calculator} tone="orange" href="#devis" linkLabel="Plein écran" count={n('relancer').length + demandes || undefined} o={o} large action={<Rond icon={Plus} label="Nouveau devis" href="#devis/nouveau" />}
      detail={<><div className="grid sm:grid-cols-3 gap-2 mb-4">{entrees.map(([h, I, t]) => <a key={h} href={h} className="ui-card rounded-[18px] px-4 py-3.5 flex items-center gap-3 font-semibold text-[15px]"><I size={19} className="text-[#A34A00]" />{t}</a>)}</div><SuiviDevis d={d} /></>}>
      <div className="grid grid-cols-4 gap-1.5 mb-2.5">{(['finir', 'relancer', 'attente', 'accepte'] as Etape[]).map(e => <div key={e} className="rounded-xl bg-white/45 px-2 py-1.5 min-w-0"><b className={`block text-lg leading-tight tabular-nums ${n(e).length ? COULEUR[e] : MUTED}`}>{n(e).length}</b><span className={`block text-[11px] leading-tight ${MUTED}`}>{ETAPES[e].court}</span></div>)}</div>
      {!d.loaded ? <Vide>Chargement…</Vide> : !a.length ? <Vide>Aucun devis en cours. Touche + pour mesurer un étang et le chiffrer.</Vide> : <ul>{a.slice(0, 8).map(s => <li key={s.cle}><a href={s.c ? `#devis/${s.c.id}` : '#devis'} className="flex items-baseline gap-2 py-1.5 text-[13px]"><span className="flex-1 min-w-0"><span className="block font-semibold truncate">{s.nom}</span><span className={`block text-xs truncate ${s.etape === 'relancer' ? COULEUR.relancer : MUTED}`}>{[s.client, s.etape === 'finir' ? 'à finir' : s.jours === undefined ? 'envoyé' : !s.jours ? 'envoyé aujourd\'hui' : `sans réponse depuis ${s.jours} j`].filter(Boolean).join(', ')}</span></span><b className="tabular-nums whitespace-nowrap">{eur(Math.round(s.ttc))}</b></a></li>)}</ul>}
    </Carte>
  );
}
