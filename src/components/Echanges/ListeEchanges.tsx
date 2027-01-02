import { useState } from 'react';
import { ChevronRight, MessagesSquare, Search } from 'lucide-react';
import { useActivite, useEnvois, useSuivis } from '../../hooks/useCourrier';
import { useCreerDevis } from '../../hooks/useCreerDevis';
import { useSite } from '../../hooks/useSite';
import { calculer } from '../../lib/chiffrage';
import { cleClient } from '../../lib/clients';
import { lireDemande } from '../../lib/demandesSite';
import { estimationClient } from '../../lib/estimationDevis';
import { contacts, ETAPES, etatDe, ORDRE, type Etape } from '../../lib/filClient';
import Compte48 from '../Site/Compte48';
import Recontact from '../Site/Recontact';
import ConnexionSite from '../Site/ConnexionSite';
import Segmented from '../ui/Segmented';
import { Empty, eur, FIELD, MUTED, Pill, Section } from '../ui/kit';
import FilClient from './FilClient';

type Filtre = 'moi' | 'client' | 'fini';
const DANS: Record<Filtre, Etape[]> = { moi: ['rappel', 'repondre', 'relancer'], client: ['estimation', 'visite', 'devis', 'attente'], fini: ['gagne', 'perdu'] };
// Every customer being talked with, sorted by who has to move next
export default function ListeEchanges() {
  const site = useSite(), devis = useCreerDevis(), { items: suivis } = useSuivis(), { items: envois } = useEnvois(), [filtre, setFiltre] = useState<Filtre>('moi'), [q, setQ] = useState(''), [ouvert, setOuvert] = useState<string | null>(null), [now] = useState(() => new Date());
  const l = contacts(site.clients ?? [], devis.items, suivis), mails = l.flatMap(c => c.reperes.filter(r => r.includes('@'))), act = useActivite(mails);
  const tous = l.map(c => ({ c, e: etatDe(c, now, act, envois) })).sort((a, b) => ORDRE.indexOf(a.e.etape) - ORDRE.indexOf(b.e.etape) || (b.e.recu ?? b.e.envoye ?? '').localeCompare(a.e.recu ?? a.e.envoye ?? '')), n = (f: Filtre) => tous.filter(x => DANS[f].includes(x.e.etape)).length;
  const vus = tous.filter(x => (q.trim() ? cleClient(`${x.c.nom} ${x.c.reperes.join(' ')} ${x.c.demandes.map(d => lireDemande(d).resume).join(' ')}`).includes(cleClient(q)) : DANS[filtre].includes(x.e.etape))), sel = tous.find(x => x.c.cle === ouvert)?.c;
  return (
    <div className="space-y-3">
      {site.compte === null && <Section title="Demandes du site"><ConnexionSite /></Section>}
      <div className="flex flex-wrap gap-2.5"><Segmented light value={filtre} onChange={f => { setFiltre(f); setQ(''); }} options={[{ value: 'moi', label: `À moi de jouer (${n('moi')})` }, { value: 'client', label: `En cours (${n('client')})` }, { value: 'fini', label: `Terminés (${n('fini')})` }]} /><label className="relative flex-1 min-w-[180px]"><Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${MUTED}`} /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Nom, commune, mail" aria-label="Chercher un client" className={`${FIELD} !bg-white/70 !pl-9`} /></label></div>
      <Section flush>{!vus.length ? <Empty icon={MessagesSquare} title={q ? 'Aucun client trouvé' : filtre === 'moi' ? 'Personne n\'attend de réponse' : 'Personne ici'} /> : <ul className="divide-y divide-black/[0.07]">{vus.slice(0, 120).map(({ c, e }) => { const d = c.demandes[0], x = d && lireDemande(d), p = d && estimationClient(d), m = c.devis[0] && calculer(c.devis[0]).totalTTC; return (
        <li key={c.cle}><button type="button" onClick={() => setOuvert(c.cle)} className="w-full text-left flex items-center gap-3 px-4 py-3.5 hover:bg-white/60"><span className="flex-1 min-w-0"><span className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="text-[15px]">{c.nom}</b><Pill tone={ETAPES[e.etape].ton}>{ETAPES[e.etape].nom}</Pill>{e.delai && <Compte48 mini recue={e.delai} />}{d && x?.recontact === 'oui' && <Recontact d={d} />}</span><span className="block text-[13px] mt-0.5">{e.phrase}</span>{x?.resume && <span className={`block text-xs truncate ${MUTED}`}>{x.resume}</span>}</span><span className="hidden sm:block text-right text-sm font-semibold tabular-nums">{m ? eur(m) : p ? <span className={MUTED}>{eur(Math.round(p.min))} à {eur(Math.round(p.max))}</span> : ''}</span><ChevronRight size={16} className={MUTED} /></button></li>); })}</ul>}</Section>
      {sel && <FilClient key={sel.cle} c={sel} devis={devis} onClose={() => setOuvert(null)} />}
    </div>
  );
}
