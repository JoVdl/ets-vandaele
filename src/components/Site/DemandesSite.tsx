import { useMemo, useState } from 'react';
import { Globe, Search, X } from 'lucide-react';
import { useCreerDevis } from '../../hooks/useCreerDevis';
import type { SiteSuivi } from '../../hooks/useSite';
import { aFaire, archivee, contient, lireDemande, normaliser, parClient, repereNom, statutDe, type Statut } from '../../lib/demandesSite';
import { estimationClient } from '../../lib/estimationDevis';
import type { Demande } from '../../lib/siteVitrine';
import { attempt, Button, Empty, eur, FIELD, Kpi, MUTED, Section, toastError } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { useActivite, useEnvois, useSuivis } from '../../hooks/useCourrier';
import { contactDe, etatDe } from '../../lib/filClient';
import FilClient from '../Echanges/FilClient';
import CarteDemande from './CarteDemande';
import FicheSite from './FicheSite';

type Filtre = 'nouveau' | 'faire' | 'suivi' | 'gagne' | 'toutes' | 'archives' | 'pubs';
const FILTRES: Record<Exclude<Filtre, 'pubs'>, (d: Demande) => boolean> = { nouveau: d => !archivee(d) && statutDe(d) === 'nouveau', faire: aFaire, suivi: d => !archivee(d) && ['contacte', 'devis_envoye'].includes(statutDe(d)), gagne: d => !archivee(d) && statutDe(d) === 'chantier_gagne', toutes: d => !archivee(d), archives: archivee };
const changer = (id: string, x: { statut?: Statut }) => import('../../lib/siteVitrine').then(m => m.changerDemande(id, x));
const moyen = (d: Demande) => { const e = estimationClient(d); return e ? (e.min + e.max) / 2 : 0; }, rond = (n: number) => eur(n > 20000 ? Math.round(n / 1000) * 1000 : Math.round(n / 100) * 100);

export default function DemandesSite({ site, depart }: { site: SiteSuivi; depart?: string }) {
  const { demandes, err } = site, [reglages, setReglages] = useState(false), [ajout, setAjout] = useState(''), [q, setQ] = useState(''), [tri, setTri] = useState<'date' | 'prix'>('date');
  const [filtre, setFiltre] = useState<Filtre>(() => (!demandes || demandes.some(aFaire) ? 'faire' : 'toutes')), [ouverte, setOuverte] = useState<string | null>(depart ?? null), [nb, setNb] = useState(12), devis = useCreerDevis(), [illisible, setIllisible] = useState(false);
  const { items: suivis } = useSuivis(), { items: envois } = useEnvois(), [suivi, setSuivi] = useState<{ id: string; ecrire: boolean } | null>(null), [now] = useState(() => new Date()), mails = useMemo(() => (demandes ?? []).filter(d => !archivee(d)).map(d => lireDemande(d).mail.toLowerCase()).filter(Boolean), [demandes]), act = useActivite(mails);
  if (err) return <Section><p role="alert" className="text-sm text-[#A80016]">{err}</p></Section>;
  if (!demandes) return <Section><p className={`text-sm ${MUTED}`}>Chargement…</p></Section>;
  // An estimation opens as on the site; if the site does not answer, the card itself unfolds
  const surSite = (d: Demande) => !illisible && d.donnees.type === 'estimation', fiche = demandes.find(d => d.id === ouverte && surSite(d)), pubs = site.pubs.filter(d => !archivee(d));
  const n = (f: keyof typeof FILTRES) => demandes.filter(FILTRES[f]).length, choix = (v: Filtre, label: string, k: number) => ({ value: v, label: k ? `${label} (${k})` : label });
  // The one being read stays on screen when its status changes. A search looks everywhere
  const vues = (filtre === 'pubs' ? pubs : demandes.filter(d => d.id === ouverte || (q.trim() ? contient(d, q.trim()) : FILTRES[filtre](d)))), groupes = parClient(vues); if (tri === 'prix') groupes.sort((a, b) => moyen(b.d) - moyen(a.d));
  const prix = parClient(demandes.filter(aFaire)).map(g => estimationClient(g.d)).filter(x => x !== undefined), total = prix.reduce((a, e) => ({ min: a.min + e.min, max: a.max + e.max }), { min: 0, max: 0 });
  const contact = (g: { d: Demande; autres: Demande[] }) => { const l = lireDemande(g.d); return contactDe({ nom: l.nom, mail: l.mail, tel: l.tel, demandes: [g.d, ...g.autres] }, devis.items, suivis); }, suivie = suivi && parClient(demandes).find(g => g.d.id === suivi.id || g.autres.some(x => x.id === suivi.id));
  const aller = (f: Filtre) => { setFiltre(f); setOuverte(null); setQ(''); setNb(12); };
  const marquer = async (d: Demande) => { const oui = !site.mienne(d); if (await attempt(() => site.marquer(d, oui), oui ? 'Notée comme venant de toi, avec les autres du même nom, mail ou téléphone' : 'Remise avec les demandes de clients') && oui && site.masquer) setOuverte(null); };
  const ajouter = async (e: React.FormEvent) => { e.preventDefault(); if (!normaliser(ajout) && !repereNom(ajout)) { toastError('Il faut un prénom et un nom, un mail ou un téléphone complet.'); return; } if (await attempt(() => site.changerMoi([...site.moi, ajout]))) setAjout(''); };
  // Reading a new request marks it as seen, as the administration of the site does
  const ouvrir = (d: Demande) => { if (ouverte === d.id) { setOuverte(null); return; } setOuverte(d.id); if (filtre !== 'pubs' && statutDe(d) === 'nouveau') changer(d.id, { statut: 'a_traiter' }).catch(() => undefined); };
  return (
    <div className="space-y-4">
      {fiche && <FicheSite key={fiche.id} d={statutDe(fiche) === 'nouveau' ? { ...fiche, donnees: { ...fiche.donnees, statut: 'a_traiter' } } : fiche} devis={devis} mienne={site.mienne(fiche)} onMienne={() => marquer(fiche)} onClose={() => setOuverte(null)} onIllisible={() => setIllisible(true)} />}
      {suivie && <FilClient key={suivie.d.id} c={contact(suivie)} devis={devis} ecrire={suivi.ecrire} onClose={() => setSuivi(null)} />}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Kpi label="Nouvelles" value={String(n('nouveau'))} hint="pas encore lues" active={filtre === 'nouveau' && !q} onClick={() => aller('nouveau')} /><Kpi label="À traiter" value={String(n('faire'))} hint="avec les nouvelles" active={filtre === 'faire' && !q} onClick={() => aller('faire')} />
        <div className="col-span-2 ui-card rounded-[18px] px-4 py-3"><p className={`text-xs ${MUTED}`}>Travaux estimés à traiter</p><p className="text-lg sm:text-2xl font-bold tracking-tight tabular-nums">{total.max ? `${rond(total.min)} à ${rond(total.max)}` : '—'}</p><p className={`text-xs ${MUTED}`}>{prix.length ? `${prix.length} client${prix.length > 1 ? 's' : ''}, dernière estimation de chacun` : 'Aucune estimation en cours'}</p></div>
      </div>
      {site.moiAussi && <div className="rounded-[18px] bg-[#D3E4FF]/70 p-4 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-sm"><p className="flex-1 min-w-[200px]"><b>« {site.moiAussi.nom} » revient {site.moiAussi.fois} fois.</b> C'est toi ?</p><div className="flex gap-2"><Button kind="primary" onClick={() => attempt(() => site.nomEstMoi(site.moiAussi!.cle, true), 'Ces demandes sont notées comme les tiennes')}>Oui, c'est moi</Button><Button onClick={() => attempt(() => site.nomEstMoi(site.moiAussi!.cle, false))}>Non</Button></div></div>}
      <div className="overflow-x-auto -mx-1 px-1 [&>*]:!flex-nowrap [&>*]:w-max"><Segmented<Filtre> light value={filtre} onChange={aller} options={[choix('faire', 'À traiter', n('faire')), choix('suivi', 'En cours', n('suivi')), choix('gagne', 'Gagnées', n('gagne')), choix('toutes', 'Toutes', n('toutes')), choix('archives', 'Archivées', n('archives')), choix('pubs', 'Publicités', pubs.length)]} /></div>
      <div className="flex items-center gap-2.5"><label className="relative flex-1 min-w-0"><Search size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${MUTED}`} /><input type="search" value={q} onChange={e => { setQ(e.target.value); if (filtre === 'pubs') setFiltre('toutes'); }} placeholder="Nom, commune, travaux…" aria-label="Chercher une demande" className={`${FIELD} !pl-10`} /></label>
        <select aria-label="Ordre des demandes" value={tri} onChange={e => setTri(e.target.value as 'date' | 'prix')} className={`${FIELD} !w-[38%] sm:!w-auto`}><option value="date">Plus récentes</option><option value="prix">Plus gros montants</option></select></div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"><label className="inline-flex items-center gap-2.5 font-medium py-1 cursor-pointer"><input type="checkbox" checked={site.masquer} onChange={e => attempt(() => site.regler(e.target.checked))} className="w-5 h-5 accent-[#0B7285]" />Masquer les miennes{site.miennes ? ` (${site.miennes})` : ''}</label><button type="button" aria-expanded={reglages} onClick={() => setReglages(a => !a)} className="font-semibold text-[#0A5BD6] py-1">Mes noms et mails</button></div>
        {reglages && <div className="mt-2"><Section><p className={`text-sm ${MUTED}`}>Une demande envoyée avec un de ces noms, mails ou téléphones est considérée comme la tienne.</p>
          <ul className="flex flex-wrap gap-2 my-3">{site.moi.map(m => <li key={m} className="inline-flex items-center gap-1 rounded-full bg-black/[0.06] pl-3.5 pr-1 py-1 text-sm max-w-full"><span className={`truncate ${m.startsWith('nom:') ? 'capitalize' : ''}`}>{m.startsWith('id:') ? 'Une demande sans coordonnées' : m.startsWith('nom:') ? m.slice(4) : m.includes('@') ? m : `0${m}`}</span><button type="button" aria-label={`Retirer ${m}`} onClick={() => attempt(() => site.changerMoi(site.moi.filter(x => x !== m)))} className="w-8 h-8 flex-shrink-0 rounded-full hover:bg-black/[0.08] flex items-center justify-center"><X size={15} /></button></li>)}</ul>
          <form onSubmit={ajouter} className="flex gap-2 max-w-md"><input value={ajout} onChange={e => setAjout(e.target.value)} aria-label="Nom, mail ou téléphone à ajouter" placeholder="Prénom et nom, mail ou téléphone" className={FIELD} /><Button type="submit" disabled={!ajout.trim()}>Ajouter</Button></form></Section></div>}
      </div>
      {!groupes.length ? <Section><Empty icon={Globe} title={q ? 'Aucune demande trouvée' : filtre === 'faire' ? 'Rien à traiter' : filtre === 'pubs' ? 'Aucune publicité' : 'Aucune demande'} /></Section> : <ul className="space-y-3">{groupes.slice(0, nb).map(g => { const etat = filtre === 'pubs' ? undefined : etatDe(contact(g), now, act, envois); return <CarteDemande key={g.d.id} d={g.d} autres={g.autres} etat={etat} onSuivi={() => setSuivi({ id: g.d.id, ecrire: etat?.etape === 'repondre' || etat?.etape === 'relancer' })} site={site} devis={devis} pub={filtre === 'pubs'} ouverte={ouverte === g.d.id || (!!ouverte && !fiche && g.autres.some(x => x.id === ouverte))} fiche={surSite(g.d)} onOuvrir={ouvrir} onMienne={() => marquer(g.d)} />; })}</ul>}
      {groupes.length > nb && <div className="text-center"><Button onClick={() => setNb(x => x + 20)}>Voir plus ({groupes.length - nb})</Button></div>}
    </div>
  );
}
