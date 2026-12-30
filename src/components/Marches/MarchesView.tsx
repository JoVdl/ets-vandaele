import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Calculator, Check, ExternalLink, Gavel, Mail, MapPin, Phone, RefreshCw, Search, TriangleAlert, X } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMarches, type EtatMarche } from '../../hooks/useMarches';
import { chargerDetail, type Avis, type DetailAvis } from '../../lib/marches';
import { useVeille } from '../../hooks/usePlan';
import DossierMarche, { MaLecture } from './Dossier';
import { cleClient } from '../../lib/clients';
import { versVisite } from '../../lib/devisAuto';
import Segmented from '../ui/Segmented';
import { Button, Empty, eur, FIELD, MUTED, num, Page, Pill, Section, Sheet } from '../ui/kit';

type M = ReturnType<typeof useMarches>;
const ETATS: Record<EtatMarche, { t: string; tone: 'blue' | 'green' | 'gray' }> = { etudier: { t: 'À étudier', tone: 'blue' }, repondu: { t: 'Répondu', tone: 'green' }, ecarte: { t: 'Écarté', tone: 'gray' } };
export const Limite = ({ n }: { n: number }) => <Pill tone={n <= 7 ? 'red' : n <= 14 ? 'orange' : 'gray'}>{n < 0 ? 'Terminé' : n === 0 ? 'Aujourd\'hui' : `${n} jour${n > 1 ? 's' : ''}`}</Pill>;
// What a complete answer holds, in the order it gets done
const PIECES: [string, string, string?][] = [['dossier', 'Dossier téléchargé et règlement lu'], ['decision', 'Décision prise : on répond'], ['visite', 'Visite du site faite, certificat reçu', 'Si le règlement la demande'], ['prix', 'Prix chiffrés, bordereau rempli'], ['memoire', 'Mémoire technique adapté au chantier'], ['attestations', 'Attestations de moins de 6 mois', 'Fiscale, URSSAF, assurance'], ['formulaires', 'DC1, DC2 et acte d\'engagement signés'], ['relu', 'Pièces comparées une par une au règlement'], ['depot', 'Dépôt fait la veille, accusé gardé']];

const phrase = (t: string) => { const x = t.trim(); return x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x; };

export function DetailMarche({ a, m, onClose }: { a: Avis; m: M; onClose: () => void }) {
  const [d, setD] = useState<DetailAvis | null>(null), [err, setErr] = useState<string | null>(null), etat = m.etats[a.id]?.etat, lecture = useVeille().veille?.lectures?.[a.id];
  useEffect(() => { let stale = false; chargerDetail(a.id).then(x => { if (!stale) setD(x); }).catch(e => { if (!stale) setErr(e instanceof Error ? e.message : 'Détail indisponible'); }); return () => { stale = true; }; }, [a.id]);
  const bouton = (e: EtatMarche, icon: typeof Check, t: string) => <Button icon={icon} aria-pressed={etat === e} className={etat === e ? '!bg-[#2B6B4E] !text-white' : ''} onClick={() => m.poser(a, etat === e ? null : e)}>{t}</Button>;
  return (
    <Sheet size="lg" title={phrase(a.objet)} icon={Gavel} tone="red" onClose={onClose} footer={<>{bouton('etudier', Bookmark, 'À étudier')}{bouton('repondu', Check, 'Répondu')}{bouton('ecarte', X, 'Écarter')}<Button icon={Calculator} onClick={() => versVisite(`Client : ${a.acheteur}\n${a.objet}\n${d?.textes[0] ?? ''}`)}>Chiffrer</Button></>}>
      <p className="text-[17px] font-semibold leading-snug">{phrase(a.objet)}</p>
      <p className={`text-sm ${MUTED} mt-1`}>{a.acheteur}</p>
      <div className="flex flex-wrap items-center gap-1.5 mt-3"><Limite n={m.jours(a)} /><Pill>Avant le {d?.limite && d.limite.length === 16 ? format(new Date(d.limite), "d MMMM 'à' HH'h'mm", { locale: fr }) : format(new Date(`${a.limite.slice(0, 10)}T12:00`), 'd MMMM', { locale: fr })}</Pill><Pill><MapPin size={11} className="mr-1" />{a.deps.slice(0, 4).join(', ')}{a.km < 9999 ? `, environ ${a.km} km` : ''}</Pill>{a.raisons.map(r => <Pill key={r} tone="green">{r}</Pill>)}</div>
      {lecture && <MaLecture l={lecture} />}
      {d && <DossierMarche id={a.id} libre={!!d.libre} lien={d.dossier} />}
      {etat === 'etudier' && (() => { const x = m.etats[a.id]?.pieces ?? []; return (
        <div className="mt-4 rounded-2xl bg-[#0A6CFF]/[0.06] p-4"><div className="flex items-center justify-between gap-3 mb-2"><h3 className="font-bold text-[15px]">Ta réponse</h3><span className="text-[13px] font-semibold tabular-nums">{x.length} sur {PIECES.length}</span></div>
          <div className="h-2 rounded-full bg-black/[0.07] overflow-hidden mb-2"><div className="h-full bg-[#34C759] rounded-full transition-[width] duration-500" style={{ width: `${(x.length / PIECES.length) * 100}%` }} /></div>
          <ul className="grid sm:grid-cols-2 gap-x-6">{PIECES.map(([id, t, s]) => { const ok = x.includes(id); return <li key={id}><button type="button" role="checkbox" aria-checked={ok} onClick={() => m.piece(a.id, id)} className="w-full text-left flex gap-2.5 py-2 text-sm"><span className={`w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center ${ok ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0] bg-white/80'}`}>{ok && <Check size={12} strokeWidth={3.5} />}</span><span className={ok ? 'opacity-60' : ''}>{t}{s && <span className={`block text-xs ${MUTED}`}>{s}</span>}</span></button></li>; })}</ul></div>); })()}
      {err ? <p className="text-sm text-[#A80016] mt-4">{err}</p> : !d ? <p className={`text-sm ${MUTED} mt-4`}>Lecture de l'avis…</p> : <>
        {d.visite && <p className="flex gap-2 rounded-2xl bg-[#E0231C]/[0.1] text-[#A80016] font-semibold text-sm p-3.5 mt-4"><TriangleAlert size={17} className="flex-shrink-0" />Visite du site obligatoire : sans elle, l'offre est rejetée. Appelle vite pour la date.</p>}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">{([['Montant estimé', d.montant && eur(d.montant)], ['Maximum prévu', d.plafond && eur(d.plafond)], ['Durée', d.mois && (d.mois >= 24 && d.mois % 12 === 0 ? `${d.mois / 12} ans` : `${num(d.mois)} mois`)]] as const).filter(x => x[1]).map(([l, v]) => <div key={l} className="rounded-2xl bg-white/80 px-4 py-3"><dt className={`text-xs ${MUTED}`}>{l}</dt><dd className="text-lg font-bold tabular-nums">{v}</dd></div>)}</dl>
        {d.lots.length > 1 && <><h3 className="font-bold text-[15px] mt-5 mb-1">{d.lots.length} lots</h3><ul className="divide-y divide-black/[0.07]">{d.lots.map((l, i) => <li key={i} className="py-2.5 text-sm"><p className="flex justify-between gap-3"><b>{l.nom || `Lot ${i + 1}`}</b>{l.montant && <span className="font-semibold whitespace-nowrap tabular-nums">{eur(l.montant)}</span>}</p>{l.texte && l.texte !== l.nom && <p className={`${MUTED} line-clamp-3`}>{l.texte}</p>}</li>)}</ul></>}
        {d.textes.length > 0 && <><h3 className="font-bold text-[15px] mt-5 mb-1">Ce que dit l'avis</h3><div className="space-y-2.5 text-[15px] leading-relaxed">{d.textes.slice(0, 6).map(t => <p key={t}>{t.slice(0, 900)}{t.length > 900 ? '…' : ''}</p>)}</div></>}
        <div className="flex flex-wrap gap-2 mt-5"><a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold">Avis officiel<ExternalLink size={14} /></a>{d.tel && <a href={`tel:${d.tel.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Phone size={14} />Appeler</a>}{d.mail && <a href={`mailto:${d.mail}?subject=${encodeURIComponent(`Avis ${a.id} : question`)}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Mail size={14} />Écrire</a>}</div>
      </>}
    </Sheet>
  );
}

export function ListeMarches({ m, depart }: { m: M; depart?: string }) {
  const [vue, setVue] = useState<'pour_toi' | 'proches' | 'suivis' | 'ecartes'>('pour_toi'), [q, setQ] = useState(''), [ouvert, setOuvert] = useState<string | null>(depart ?? null);
  const suivis = useMemo(() => Object.entries(m.etats).filter(([, e]) => e.etat !== 'ecarte').map(([id, e]): Avis => m.avis.find(a => a.id === id) ?? { id, objet: e.objet, acheteur: e.acheteur, limite: e.limite, url: e.url, deps: [], paruLe: e.le, type: '', km: 9999, score: 0, raisons: [] }).sort((a, b) => a.limite.localeCompare(b.limite)), [m.etats, m.avis]);
  const libres = m.avis.filter(a => m.etats[a.id]?.etat !== 'ecarte'), proches = libres.filter(a => a.km <= 300);
  const liste = (vue === 'suivis' ? suivis : vue === 'ecartes' ? m.avis.filter(a => m.etats[a.id]?.etat === 'ecarte') : vue === 'proches' ? [...proches].sort((a, b) => a.km - b.km) : libres).filter(a => cleClient(`${a.objet} ${a.acheteur} ${a.deps.join(' ')}`).includes(cleClient(q)));
  const sel = ouvert ? [...m.avis, ...suivis].find(a => a.id === ouvert) : undefined;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2"><div className="relative flex-1 min-w-[180px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Travaux, acheteur, département" className={`${FIELD} !bg-white/70 !pl-9`} /></div><Button kind="soft" onClick={() => m.charger(true)} disabled={m.busy} aria-label="Actualiser"><RefreshCw size={15} className={m.busy ? 'animate-spin' : ''} /></Button></div>
      <Segmented light value={vue} onChange={setVue} options={[{ value: 'pour_toi', label: `Pour toi (${libres.length})` }, { value: 'proches', label: `À moins de 300 km (${proches.length})` }, { value: 'suivis', label: `Suivis (${suivis.length})` }, { value: 'ecartes', label: 'Écartés' }]} />
      {m.erreur && <Section><p className="text-sm text-[#A80016]">{m.erreur}</p></Section>}
      <Section flush>{!m.avis.length && m.busy ? <p className={`p-5 text-sm ${MUTED}`}>Lecture des avis officiels…</p> : !liste.length ? <Empty icon={Gavel} title={vue === 'suivis' ? 'Aucun marché suivi' : 'Aucun avis ici'}>{vue === 'suivis' && 'Ouvre un avis et choisis « À étudier » : un rappel est créé une semaine avant la date limite.'}</Empty> : <ul className="divide-y divide-black/[0.07]">{liste.map(a => { const e = m.etats[a.id]?.etat; return (
        <li key={a.id}><button type="button" onClick={() => setOuvert(a.id)} className="w-full text-left px-4 py-3 hover:bg-white/60"><span className="block text-[15px] font-semibold leading-snug line-clamp-2">{phrase(a.objet)}</span><span className={`block text-[13px] ${MUTED} mt-0.5 truncate`}>{a.acheteur}{a.deps.length ? ` (${a.deps.slice(0, 3).join(', ')})` : ''}{a.km < 9999 ? `, ${a.km} km` : ''}</span><span className="flex flex-wrap gap-1.5 mt-1.5"><Limite n={m.jours(a)} />{e && <Pill tone={ETATS[e].tone}>{ETATS[e].t}</Pill>}{a.raisons.map(r => <Pill key={r} tone="green">{r}</Pill>)}</span></button></li>); })}</ul>}</Section>
      <p className={`text-xs ${MUTED} px-1`}>Source : BOAMP, le journal officiel des marchés publics{m.le ? `, lu à ${format(m.le, 'HH:mm')}` : ''}. Les petits marchés publiés seulement sur le site d'une commune n'y sont pas toujours.</p>
      {sel && <DetailMarche key={sel.id} a={sel} m={m} onClose={() => setOuvert(null)} />}
    </div>
  );
}

export default function MarchesView({ id }: { id?: string }) {
  const m = useMarches(), proches = m.avis.filter(a => a.km <= 300).length;
  return <Page title="Appels d'offres" subtitle={m.avis.length ? `${m.avis.length} avis pour ton métier, ${proches} à moins de 300 km` : 'Avis officiels ouverts aujourd\'hui'} icon={Gavel} tone="red"><ListeMarches m={m} depart={id} /></Page>;
}
