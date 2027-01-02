import { useMemo, useState } from 'react';
import { Check, ChevronRight, ExternalLink, Link2, Mail, RefreshCw, Send, X } from 'lucide-react';
import { useChiffrages, useClients, useToday } from '../../hooks/useMetier';
import { useHenrri } from '../../hooks/useHenrri';
import type { Chiffrage } from '../../lib/chiffrage';
import { cleClient } from '../../lib/clients';
import { comparer, estimationDe } from '../../lib/estimationDevis';
import { mailto } from '../../lib/print';
import { ETAPES, relanceDevis, suivreDevis, type Etape, type SuiviDevis as Ligne } from '../../lib/suiviDevis';
import { attempt, Button, ConfirmButton, Empty, eur, Field, FIELD, MUTED, Pill, Section, Sheet } from '../ui/kit';

const TON: Record<Etape, 'gray' | 'orange' | 'blue' | 'green' | 'red'> = { finir: 'gray', relancer: 'orange', attente: 'blue', accepte: 'green', refuse: 'red' };
export const HENRRI_WEB = 'https://www.henrri.net';
export function useSuiviDevis() {
  const { items, loaded, update } = useChiffrages(), { items: fiches } = useClients(), today = useToday(), h = useHenrri(loaded ? items : undefined, update);
  const lignes = useMemo(() => suivreDevis(items, h.docs, today), [items, h.docs, today]);
  const mail = (s: Ligne) => s.c?.email ?? fiches.find(f => s.client && cleClient(f.nom) === cleClient(s.client))?.email ?? '';
  const maj = (c: Chiffrage, p: Partial<Chiffrage>, ok: string) => attempt(() => update(c.id, { ...p, majLe: new Date().toISOString() }), ok);
  return { items, loaded, today, lignes, h, mail, maj };
}
type D = ReturnType<typeof useSuiviDevis>;

// The five steps as buttons, then the quotes of the chosen one with what can be done next
export default function SuiviDevis({ d, debut }: { d: D; debut?: Etape }) {
  const { lignes, h } = d, par = (e: Etape) => lignes.filter(l => l.etape === e), [etape, setEtape] = useState<Etape | null>(debut ?? null), [lien, setLien] = useState(false);
  const vue = etape ?? (['relancer', 'finir', 'attente', 'accepte'] as Etape[]).find(e => par(e).length) ?? 'finir', l = par(vue), gagnes = par('accepte').length, perdus = par('refuse').length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{(Object.keys(ETAPES) as Etape[]).map(e => { const x = par(e), on = e === vue; return <button key={e} type="button" aria-pressed={on} onClick={() => setEtape(e)} className={`rounded-[18px] px-3.5 py-3 text-left transition ${on ? 'bg-[#1C1C1E] text-white' : 'ui-card'} ${e === 'refuse' ? 'col-span-2 sm:col-span-1' : ''}`}><span className={`block text-xs ${on ? 'text-white/80' : MUTED}`}>{ETAPES[e].court}</span><b className={`block text-xl tabular-nums ${!on && e === 'relancer' && x.length ? 'text-[#A34A00]' : ''}`}>{x.length}</b><span className={`block text-xs tabular-nums ${on ? 'text-white/80' : MUTED}`}>{eur(Math.round(x.reduce((a, y) => a + y.ttc, 0)))}</span></button>; })}</div>
      <Section flush title={ETAPES[vue].nom} action={gagnes + perdus > 0 ? <span className={`text-[13px] ${MUTED}`}>{Math.round((gagnes / (gagnes + perdus)) * 100)} % acceptés</span> : undefined}>
        {!d.loaded ? <p className={`p-5 text-sm ${MUTED}`}>Chargement…</p> : !l.length ? <Empty icon={Check} title="Aucun devis ici">{vue === 'relancer' ? 'Aucun devis sans réponse depuis plus de 10 jours.' : undefined}</Empty> : <ul className="divide-y divide-black/[0.07]">{l.map(s => <Rang key={s.cle} s={s} d={d} />)}</ul>}
      </Section>
      <div className="ui-card rounded-[18px] px-4 py-3 flex flex-wrap items-center gap-3 text-sm"><Link2 size={17} className="text-[#0B5568]" /><span className="flex-1 min-w-[180px]">{h.erreur ? <span className="text-[#A80016]">{h.erreur}</span> : !h.etat ? 'Lecture de Henrri…' : h.etat.relie ? <><b>Henrri est relié</b>{h.etat.env === 'essai' ? ', compte d\'essai' : ''}. {h.docs.length} devis lus.</> : <><b>Henrri n'est pas encore relié.</b> Une fois relié, tes devis s'y créent en un appui.</>}</span>{h.etat?.relie && <Button icon={RefreshCw} aria-label="Relire Henrri" onClick={h.actualiser} />}<Button kind={h.etat && !h.etat.relie ? 'primary' : 'plain'} onClick={() => setLien(true)}>{h.etat?.relie ? 'Régler' : 'Relier Henrri'}</Button></div>
      {lien && <LienHenrri h={h} onClose={() => setLien(false)} />}
    </div>
  );
}

function Rang({ s, d }: { s: Ligne; d: D }) {
  const c = s.c, r = relanceDevis(s), relancer = <a href={mailto(d.mail(s), r.objet, r.corps)} onClick={() => { if (c) d.maj(c, { relances: [...(c.relances ?? []), d.today] }, 'Relance notée'); }} className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6CFF] text-white px-3.5 py-2 text-[13px] font-semibold"><Mail size={14} />Relancer</a>;
  const quand = s.etape === 'attente' || s.etape === 'relancer' ? s.jours === undefined ? 'date d\'envoi inconnue' : `${c?.relances?.length ? 'relancé' : 'envoyé'} ${s.jours ? `il y a ${s.jours} j` : 'aujourd\'hui'}` : s.date.split('-').reverse().join('/');
  const e = c && estimationDe(c), k = e && comparer(c, e);
  const tete = <><span className="flex-1 min-w-0"><b className="block text-[15px] truncate">{s.nom}</b><span className={`block text-xs truncate ${MUTED}`}>{[s.client, c?.numero ?? s.h?.numero, quand].filter(Boolean).join(' · ')}</span>{e && k && <span className="block text-xs tabular-nums">Estimation {eur(Math.round(e.min))} à {eur(Math.round(e.max))} {e.ttc ? 'TTC' : 'HT'} : <span className={k.place === 'dedans' ? 'text-[#14602A] font-semibold' : 'text-[#8A4300] font-semibold'}>{k.place === 'dedans' ? 'dans la fourchette' : `${Math.round(k.ecartPct)} % ${k.place === 'dessus' ? 'au-dessus' : 'en dessous'}`}</span></span>}{c?.henrri?.aChoisir && <span className="block text-xs font-semibold text-[#8A4300]">Changé aussi dans Henrri : ouvre pour choisir</span>}</span>{!c && <Pill>Henrri</Pill>}{c?.henrri && s.etape === 'finir' && <Pill tone={TON.attente}>Brouillon Henrri</Pill>}<b className="tabular-nums whitespace-nowrap">{eur(Math.round(s.ttc))}</b></>;
  return (
    <li className="px-4 py-3">{c ? <a href={`#devis/${c.id}`} className="flex items-center gap-3">{tete}<ChevronRight size={16} className="text-[#7B8580]" /></a> : <a href={HENRRI_WEB} target="_blank" rel="noreferrer" className="flex items-center gap-3">{tete}<ExternalLink size={15} className="text-[#7B8580]" /></a>}
      {(s.etape === 'relancer' || (c && (s.etape === 'finir' || s.etape === 'attente'))) && <div className="flex flex-wrap gap-2 mt-2.5">{s.etape === 'relancer' && relancer}{c && s.etape === 'finir' && <Button icon={Send} onClick={() => d.maj(c, { statut: 'envoye', envoyeLe: d.today }, 'Marqué envoyé')}>Je l'ai envoyé</Button>}{c && s.etape !== 'finir' && <><Button icon={Check} onClick={() => d.maj(c, { statut: 'accepte' }, 'Devis accepté')}>Accepté</Button><Button icon={X} onClick={() => d.maj(c, { statut: 'refuse' }, 'Devis refusé')}>Refusé</Button></>}</div>}
    </li>
  );
}

export function LienHenrri({ h, onClose }: { h: D['h']; onClose: () => void }) {
  const [id, setId] = useState(''), [secret, setSecret] = useState(''), [busy, setBusy] = useState(false);
  const relier = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); if (await h.relier(id, secret)) onClose(); setBusy(false); };
  return (
    <Sheet title="Relier Henrri" icon={Link2} tone="orange" onClose={onClose}>
      <ol className="space-y-2.5 text-[15px] mb-5">{[<>Ouvre <a href={HENRRI_WEB} target="_blank" rel="noreferrer" className="font-semibold text-[#0A5BD6]">henrri.net</a>, touche ton image en haut à droite, puis « API &amp; Intégrations ».</>, <>Demande l'accès à la clé de production. Henrri répond par mail.</>, <>Crée une nouvelle clé, et ouvre ses droits en lecture et en écriture : clients, articles, unités, documents.</>, <>Copie les deux codes ici. Le secret ne s'affiche qu'une fois dans Henrri.</>].map((t, i) => <li key={i} className="flex gap-3"><span className="w-6 h-6 rounded-full bg-[#1C1C1E] text-white text-[13px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span><span>{t}</span></li>)}</ol>
      <form onSubmit={relier} className="space-y-3"><Field label="Client ID"><input value={id} onChange={e => setId(e.target.value)} autoComplete="off" spellCheck={false} className={FIELD} /></Field><Field label="Client Secret" hint="Vérifié puis rangé sur ton serveur, jamais réaffiché. Une clé Henrri dure 6 mois."><input type="password" value={secret} onChange={e => setSecret(e.target.value)} autoComplete="off" className={FIELD} /></Field><Button type="submit" kind="primary" disabled={busy || !id.trim() || !secret.trim()}>{busy ? 'Vérification…' : 'Relier'}</Button></form>
      {h.etat?.relie && <div className="mt-5 pt-4 border-t border-black/[0.08]"><ConfirmButton confirm="Oui, délier" onConfirm={() => { h.oublier(); onClose(); }}>Délier Henrri</ConfirmButton></div>}
    </Sheet>
  );
}
