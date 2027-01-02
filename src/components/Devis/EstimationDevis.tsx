import { useState } from 'react';
import { Check, EyeOff, FileText, Link2, MapPinned, TriangleAlert } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useSite } from '../../hooks/useSite';
import type { Chiffrage } from '../../lib/chiffrage';
import { lireDemande } from '../../lib/demandesSite';
import { comparer, estimationClient, estimationDe, estimationOutil, parGroupe, type Estimation } from '../../lib/estimationDevis';
import type { Demande } from '../../lib/siteVitrine';
import ConnexionSite from '../Site/ConnexionSite';
import FicheSite from '../Site/FicheSite';
import { Button, Empty, eur, MUTED, Pill, Sheet, toast, toastError } from '../ui/kit';
import OutilSite from './OutilSite';

type Props = { c: Chiffrage; set: (p: Partial<Chiffrage>) => void };
const e0 = (n: number) => eur(Math.round(n));
// The range of the site beside the price of the quote. Only the patron sees it
export default function EstimationDevis(p: Props) { return p.c.demandeId ? <AvecDemande {...p} id={p.c.demandeId} /> : <Carte {...p} />; }
function AvecDemande({ id, ...p }: Props & { id: string }) { const d = useSite().toutes?.find(x => x.id === id); return <Carte {...p} demande={d} />; }

function Carte({ c, set, demande }: Props & { demande?: Demande }) {
  const [vue, setVue] = useState<'' | 'detail' | 'fiche' | 'outil' | 'relier'>(''), e = c.estimation ?? (demande && estimationClient(demande)) ?? estimationDe(c), k = e && comparer(c, e), fermer = () => setVue(''), base = e?.ttc ? 'TTC' : 'HT';
  return (
    <div className="ui-card rounded-[18px] p-4 text-sm">
      <div className="flex items-center gap-2"><p className="font-semibold flex-1">Estimation du site</p><span className={`inline-flex items-center gap-1 text-xs ${MUTED}`}><EyeOff size={13} />Pour toi seul</span></div>
      {!e ? <p className={`mt-1 ${MUTED}`}>Ce devis n'a pas d'estimation. Fais-la avec l'outil du site, ou relie la demande du client, pour vérifier que ton prix est cohérent.</p> : <>
        <p className="text-xl font-bold tracking-tight tabular-nums mt-1">{e0(e.min)} à {e0(e.max)} <span className="text-sm font-medium">{base}</span></p>
        <p className={`text-xs ${MUTED}`}>{e.source === 'client' ? 'Prix vu par le client' : 'Calculée avec l\'outil du site'}{e.le && `, le ${format(parseISO(e.le), 'd MMMM yyyy', { locale: fr })}`}</p>
        {k && <Echelle e={e} total={k.total} place={k.place} />}
        {!k ? <p className={`mt-2 ${MUTED}`}>Le devis n'a pas encore de prix.</p> : k.place === 'dedans' ? <p className="mt-2 flex gap-1.5 font-semibold text-[#14602A]"><Check size={17} className="flex-shrink-0 mt-0.5" />Ton devis est dans la fourchette.</p>
          : <p className="mt-2 flex gap-1.5 font-semibold text-[#8A4300]"><TriangleAlert size={16} className="flex-shrink-0 mt-0.5" />Ton devis est {e0(k.ecart)} {k.place === 'dessus' ? 'au-dessus' : 'en dessous'} ({Math.round(k.ecartPct)} %).</p>}
        {e.jour && <p className={`text-xs mt-2 ${MUTED}`}>Avec les prix du site le jour du devis : {e0(e.jour.min)} à {e0(e.jour.max)} {base}.</p>}
      </>}
      <div className="flex flex-wrap gap-2 mt-3">
        {e && <Button onClick={() => setVue('detail')}>Comparer le détail</Button>}{demande && <Button icon={FileText} onClick={() => setVue('fiche')}>Voir la demande</Button>}
        {!e && <Button kind="primary" icon={MapPinned} onClick={() => setVue('outil')}>Faire l'estimation</Button>}{!c.demandeId && <Button icon={Link2} onClick={() => setVue('relier')}>Relier une demande</Button>}
      </div>
      {vue === 'detail' && e && <Detail c={c} e={e} onClose={fermer} onRefaire={() => setVue('outil')} />}
      {vue === 'fiche' && demande && <FicheSite d={demande} onClose={fermer} onIllisible={() => { fermer(); toastError('La fiche du site ne s\'ouvre pas. Vérifie la connexion.'); }} />}
      {vue === 'outil' && <Sheet title="Estimation du site" icon={MapPinned} tone="orange" size="lg" onClose={fermer}><p className={`text-sm ${MUTED} mb-3`}>Mesure et choisis les travaux comme un client. Seule la fourchette est gardée : ton devis ne change pas.</p><OutilSite busy={false} action="Garder l'estimation" onReleve={r => { const x = estimationOutil(r, new Date().toISOString()); if (!x) { toastError('L\'outil n\'a pas donné de prix.'); return; } set({ estimation: x }); toast('Estimation gardée avec le devis'); fermer(); }} /></Sheet>}
      {vue === 'relier' && <Relier c={c} onClose={fermer} onChoisir={d => { const x = estimationClient(d); set({ demandeId: d.id, ...(x ? { estimation: x } : {}) }); toast('Demande reliée au devis'); fermer(); }} />}
    </div>
  );
}

function Echelle({ e, total, place }: { e: Estimation; total: number; place: string }) {
  const bas = Math.min(e.min, total), haut = Math.max(e.max, total), marge = (haut - bas || haut) * .08, x = (v: number) => (v - bas + marge) / (haut - bas + marge * 2) * 100;
  return (
    <div className="relative h-2.5 rounded-full bg-black/[0.08] mt-4 mb-7" role="img" aria-label={`Fourchette de ${e0(e.min)} à ${e0(e.max)}, devis à ${e0(total)}`}>
      <span className="absolute inset-y-0 rounded-full bg-[#7FC4A0]" style={{ left: `${x(e.min)}%`, width: `${Math.max(1, x(e.max) - x(e.min))}%` }} />
      <span className={`absolute top-1/2 w-4 h-4 -ml-2 -mt-2 rounded-full border-[3px] border-white shadow ${place === 'dedans' ? 'bg-[#14602A]' : 'bg-[#C25700]'}`} style={{ left: `${x(total)}%` }} />
      <span className="absolute top-4 text-xs font-semibold tabular-nums whitespace-nowrap" style={x(total) < 50 ? { left: `max(0%, calc(${x(total)}% - 20px))` } : { right: `max(0%, calc(${100 - x(total)}% - 20px))` }}>Devis {e0(total)}</span>
    </div>
  );
}

function Detail({ c, e, onClose, onRefaire }: { c: Chiffrage; e: Estimation; onClose: () => void; onRefaire: () => void }) {
  const g = parGroupe(c, e), base = e.ttc ? 'TTC' : 'HT';
  return (
    <Sheet title="Estimation et devis" icon={FileText} tone="orange" onClose={onClose} footer={e.source === 'outil' && <Button icon={MapPinned} onClick={onRefaire}>Refaire l'estimation</Button>}>
      <p className={`text-sm ${MUTED} mb-4`}>Montants {base}. Cette page n'est jamais envoyée au client.</p>
      <ul className="space-y-3">{g.map(x => { const hors = x.devis !== undefined && x.max > 0 && (x.devis > x.max * 1.005 ? 'dessus' : x.devis < x.min * .995 ? 'dessous' : ''); return (
        <li key={x.nom} className="ui-card rounded-[18px] p-4">
          <div className="flex flex-wrap items-center gap-2"><b className="flex-1 min-w-0 text-[15px]">{x.nom}</b>{hors === 'dessus' ? <Pill tone="orange">Au-dessus</Pill> : hors === 'dessous' ? <Pill tone="orange">En dessous</Pill> : x.devis !== undefined && x.max > 0 && <Pill tone="green">Dans la fourchette</Pill>}</div>
          <dl className="grid grid-cols-2 gap-3 mt-2 text-sm tabular-nums"><div><dt className={`text-xs ${MUTED}`}>Estimation</dt><dd className="font-semibold">{x.max > 0 ? `${e0(x.min)} à ${e0(x.max)}` : x.aFixer ? 'Sur devis' : 'Pas prévu'}</dd></div><div><dt className={`text-xs ${MUTED}`}>Ton devis</dt><dd className="font-semibold">{x.devis === undefined ? c.postes ? 'Absent du devis' : 'Non détaillé' : e0(x.devis)}</dd></div></dl>
          {x.lignes.length > 0 && <ul className={`mt-2.5 pt-2.5 border-t border-black/[0.07] space-y-1 text-[13px] ${MUTED}`}>{x.lignes.map((l, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0">{l.label}</span><span className="tabular-nums whitespace-nowrap">{l.special === 'devis' ? 'sur devis' : l.special === 'inclus' ? 'inclus' : `${e0(l.min)} à ${e0(l.max)}`}</span></li>)}</ul>}
        </li>); })}</ul>
      {g.some(x => x.aFixer) && <p className="text-sm mt-4 text-[#8A4300]">Une partie était « sur devis » dans l'estimation : il est normal que ton prix dépasse.</p>}
    </Sheet>
  );
}

function Relier({ c, onClose, onChoisir }: { c: Chiffrage; onClose: () => void; onChoisir: (d: Demande) => void }) {
  const s = useSite(), chiffres = (t?: string) => (t ?? '').replace(/\D/g, '').slice(-9), mots = (c.client ?? '').toLowerCase().split(/\s+/).filter(m => m.length > 2);
  // Same mail, phone or name first
  const proche = (d: Demande) => { const l = lireDemande(d); return (!!c.email && l.mail.toLowerCase() === c.email.toLowerCase()) || (chiffres(c.tel).length === 9 && chiffres(l.tel) === chiffres(c.tel)) || (mots.length > 0 && mots.every(m => l.nom.toLowerCase().includes(m))); };
  const l = (s.toutes ?? []).filter(d => d.donnees.type === 'estimation').map(d => ({ d, p: proche(d) })).sort((a, b) => Number(b.p) - Number(a.p));
  return (
    <Sheet title="Relier une demande du site" icon={Link2} tone="orange" onClose={onClose}>
      {s.compte === undefined ? <p className={`text-sm ${MUTED}`}>{s.err || 'Connexion au site…'}</p> : !s.compte ? <ConnexionSite /> : s.err ? <p className="text-sm text-[#A80016]">{s.err}</p> : !s.toutes ? <p className={`text-sm ${MUTED}`}>Chargement…</p> : !l.length ? <Empty icon={FileText} title="Aucune estimation reçue" /> :
        <ul className="ui-card rounded-[20px] divide-y divide-black/[0.07] overflow-hidden">{l.slice(0, 100).map(({ d, p }) => { const x = lireDemande(d), e = estimationClient(d); return <li key={d.id}><button type="button" onClick={() => onChoisir(d)} className="w-full text-left px-4 py-3 hover:bg-white/60"><span className="flex items-center gap-2"><b className="flex-1 min-w-0 truncate text-[15px]">{x.nom}</b>{p && <Pill tone="green">Même client</Pill>}{s.mienne(d) && <Pill>De moi</Pill>}<span className={`text-xs ${MUTED}`}>{d.date && format(d.date, 'd MMM yyyy', { locale: fr })}</span></span><span className={`block text-xs truncate ${MUTED}`}>{x.resume}</span>{e && <span className="block text-[13px] tabular-nums mt-0.5">{e0(e.min)} à {e0(e.max)} {e.ttc ? 'TTC' : 'HT'}</span>}</button></li>; })}</ul>}
    </Sheet>
  );
}
