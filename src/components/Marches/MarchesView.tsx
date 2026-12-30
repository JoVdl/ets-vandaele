import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Calculator, Check, ExternalLink, Gavel, Gem, Mail, MapPin, Phone, RefreshCw, Search, TriangleAlert, X } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMarches, type EtatMarche } from '../../hooks/useMarches';
import { chargerDetail, pepite, type Avis, type DetailAvis } from '../../lib/marches';
import { useVeille } from '../../hooks/usePlan';
import { CATEGORIES, court, enAns, estimer, parAn, type Categorie, type Estimation } from '../../lib/estimation';
import DossierMarche, { MaLecture } from './Dossier';
import Gain from './Gain';
import { cleClient } from '../../lib/clients';
import { versVisite } from '../../lib/devisAuto';
import Segmented from '../ui/Segmented';
import { Button, Empty, eur, FIELD, MUTED, Page, Pill, Section, Sheet } from '../ui/kit';

type M = ReturnType<typeof useMarches>;
const ETATS: Record<EtatMarche, { t: string; tone: 'blue' | 'green' | 'gray' }> = { etudier: { t: 'À étudier', tone: 'blue' }, repondu: { t: 'Répondu', tone: 'green' }, ecarte: { t: 'Écarté', tone: 'gray' } };
export const Limite = ({ n }: { n: number }) => <Pill tone={n <= 7 ? 'red' : n <= 14 ? 'orange' : 'gray'}>{n < 0 ? 'Terminé' : n === 0 ? 'Aujourd\'hui' : `${n} jour${n > 1 ? 's' : ''}`}</Pill>;
// What a complete answer holds, in the order it gets done
const PIECES: [string, string, string?][] = [['dossier', 'Dossier téléchargé et règlement lu'], ['decision', 'Décision prise : on répond'], ['visite', 'Visite du site faite, certificat reçu', 'Si le règlement la demande'], ['prix', 'Prix chiffrés, bordereau rempli'], ['memoire', 'Mémoire technique adapté au chantier'], ['attestations', 'Attestations de moins de 6 mois', 'Fiscale, URSSAF, assurance'], ['formulaires', 'DC1, DC2 et acte d\'engagement signés'], ['relu', 'Pièces comparées une par une au règlement'], ['depot', 'Dépôt fait la veille, accusé gardé']];

// One short figure per line of the list
export function Montant({ e }: { e: Estimation }) {
  const { haut, lots } = parAn(e), long = (e.mois ?? 0) >= 24, v = long ? haut : Math.max(...e.lots.map(l => l.max));
  return <span className="text-right flex-shrink-0"><span className="block text-[15px] font-bold tabular-nums whitespace-nowrap">{e.base === 'plafond' ? <span className="font-medium text-xs">max </span> : e.base === 'fourchette' ? <span className="font-medium text-xs">jusqu'à </span> : ''}{court(v)}</span><span className={`block text-xs ${MUTED} whitespace-nowrap`}>{long ? `par an, ${enAns(e.mois!)}` : e.mois ? `sur ${enAns(e.mois)}` : 'en tout'}{lots > 1 ? ', un lot' : ''}</span></span>;
}

const phrase = (t: string) => { const x = t.trim(); return x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x; };

export function DetailMarche({ a, m, onClose }: { a: Avis; m: M; onClose: () => void }) {
  const [d, setD] = useState<DetailAvis | null>(null), [err, setErr] = useState<string | null>(null), etat = m.etats[a.id]?.etat, lecture = useVeille().veille?.lectures?.[a.id];
  // Amounts: what I read in the file, else the notice, else the documents just opened
  const [lue, setLue] = useState<Estimation | undefined>(), surTexte = useCallback((t: string) => setLue(estimer({ textes: [t], lots: [] })), []), avisEst = d ? estimer(d) : a.est, est = lecture?.est ?? avisEst ?? (lue && { ...lue, mois: d?.mois ?? lue.mois });
  useEffect(() => { let stale = false; chargerDetail(a.id).then(x => { if (!stale) setD(x); }).catch(e => { if (!stale) setErr(e instanceof Error ? e.message : 'Détail indisponible'); }); return () => { stale = true; }; }, [a.id]);
  const bouton = (e: EtatMarche, icon: typeof Check, t: string) => <Button icon={icon} aria-pressed={etat === e} className={etat === e ? '!bg-[#2B6B4E] !text-white' : ''} onClick={() => m.poser(a, etat === e ? null : e)}>{t}</Button>;
  return (
    <Sheet size="lg" title={phrase(a.objet)} icon={Gavel} tone="red" onClose={onClose} footer={<>{bouton('etudier', Bookmark, 'À étudier')}{bouton('repondu', Check, 'Répondu')}{bouton('ecarte', X, 'Écarter')}<Button icon={Calculator} onClick={() => versVisite(`Client : ${a.acheteur}\n${a.objet}\n${d?.textes[0] ?? ''}`)}>Chiffrer</Button></>}>
      <p className="text-[17px] font-semibold leading-snug">{phrase(a.objet)}</p>
      <p className={`text-sm ${MUTED} mt-1`}>{a.acheteur}</p>
      <div className="flex flex-wrap items-center gap-1.5 mt-3"><Limite n={m.jours(a)} /><Pill>Avant le {d?.limite && d.limite.length === 16 ? format(new Date(d.limite), "d MMMM 'à' HH'h'mm", { locale: fr }) : format(new Date(`${a.limite.slice(0, 10)}T12:00`), 'd MMMM', { locale: fr })}</Pill><Pill><MapPin size={11} className="mr-1" />{a.deps.slice(0, 4).join(', ')}{a.km < 9999 ? `, environ ${a.km} km` : ''}</Pill>{a.raisons.map(r => <Pill key={r} tone="green">{r}</Pill>)}</div>
      {lecture && <MaLecture l={lecture} />}
      {est ? <Gain key={`${est.base}${est.lots.length}`} e={est} /> : d && <p className={`mt-4 rounded-2xl bg-black/[0.04] p-3.5 text-sm ${MUTED}`}>L'avis ne donne aucun montant. Ouvre les pièces : si le dossier en contient un, l'estimation se fait toute seule.</p>}
      {d && <DossierMarche id={a.id} libre={!!d.libre} lien={d.dossier} onTexte={surTexte} />}
      {etat === 'etudier' && (() => { const x = m.etats[a.id]?.pieces ?? []; return (
        <div className="mt-4 rounded-2xl bg-[#0A6CFF]/[0.06] p-4"><div className="flex items-center justify-between gap-3 mb-2"><h3 className="font-bold text-[15px]">Ta réponse</h3><span className="text-[13px] font-semibold tabular-nums">{x.length} sur {PIECES.length}</span></div>
          <div className="h-2 rounded-full bg-black/[0.07] overflow-hidden mb-2"><div className="h-full bg-[#34C759] rounded-full transition-[width] duration-500" style={{ width: `${(x.length / PIECES.length) * 100}%` }} /></div>
          <ul className="grid sm:grid-cols-2 gap-x-6">{PIECES.map(([id, t, s]) => { const ok = x.includes(id); return <li key={id}><button type="button" role="checkbox" aria-checked={ok} onClick={() => m.piece(a.id, id)} className="w-full text-left flex gap-2.5 py-2 text-sm"><span className={`w-5 h-5 rounded-md border-2 flex-shrink-0 flex items-center justify-center ${ok ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0] bg-white/80'}`}>{ok && <Check size={12} strokeWidth={3.5} />}</span><span className={ok ? 'opacity-60' : ''}>{t}{s && <span className={`block text-xs ${MUTED}`}>{s}</span>}</span></button></li>; })}</ul></div>); })()}
      {err ? <p className="text-sm text-[#A80016] mt-4">{err}</p> : !d ? <p className={`text-sm ${MUTED} mt-4`}>Lecture de l'avis…</p> : <>
        {d.visite && <p className="flex gap-2 rounded-2xl bg-[#E0231C]/[0.1] text-[#A80016] font-semibold text-sm p-3.5 mt-4"><TriangleAlert size={17} className="flex-shrink-0" />Visite du site obligatoire : sans elle, l'offre est rejetée. Appelle vite pour la date.</p>}
        {d.lots.length > 1 && <><h3 className="font-bold text-[15px] mt-5 mb-1">{d.lots.length} lots</h3><ul className="divide-y divide-black/[0.07]">{d.lots.map((l, i) => <li key={i} className="py-2.5 text-sm"><p className="flex justify-between gap-3"><b>{l.nom || `Lot ${i + 1}`}</b>{l.montant && <span className="font-semibold whitespace-nowrap tabular-nums">{eur(l.montant)}</span>}</p>{l.texte && l.texte !== l.nom && <p className={`${MUTED} line-clamp-3`}>{l.texte}</p>}</li>)}</ul></>}
        {d.textes.length > 0 && <><h3 className="font-bold text-[15px] mt-5 mb-1">Ce que dit l'avis</h3><div className="space-y-2.5 text-[15px] leading-relaxed">{d.textes.slice(0, 6).map(t => <p key={t}>{t.slice(0, 900)}{t.length > 900 ? '…' : ''}</p>)}</div></>}
        <div className="flex flex-wrap gap-2 mt-5"><a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold">Avis officiel<ExternalLink size={14} /></a>{d.tel && <a href={`tel:${d.tel.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Phone size={14} />Appeler</a>}{d.mail && <a href={`mailto:${d.mail}?subject=${encodeURIComponent(`Avis ${a.id} : question`)}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold"><Mail size={14} />Écrire</a>}</div>
      </>}
    </Sheet>
  );
}

export function ListeMarches({ m, depart }: { m: M; depart?: string }) {
  const [vue, setVue] = useState<'pour_toi' | 'suivis' | 'ecartes'>('pour_toi'), [q, setQ] = useState(''), [cat, setCat] = useState<Categorie | null>(null), [loin, setLoin] = useState<number | null>(null), [tri, setTri] = useState<'priorite' | 'date' | 'chiffre' | 'distance'>('priorite'), lectures = useVeille().veille?.lectures, [ouvert, setOuvert] = useState<string | null>(depart ?? null);
  const suivis = useMemo(() => Object.entries(m.etats).filter(([, e]) => e.etat !== 'ecarte').map(([id, e]): Avis => m.avis.find(a => a.id === id) ?? { id, objet: e.objet, acheteur: e.acheteur, limite: e.limite, url: e.url, deps: [], paruLe: e.le, type: '', km: 9999, score: 0, raisons: [] }).sort((a, b) => a.limite.localeCompare(b.limite)), [m.etats, m.avis]);
  const libres = m.avis.filter(a => m.etats[a.id]?.etat !== 'ecarte');
  const estDe = (a: Avis) => lectures?.[a.id]?.est ?? a.est, valeur = (a: Avis) => { const e = estDe(a); return e ? parAn(e).haut : -1; };
  const base = (vue === 'suivis' ? suivis : vue === 'ecartes' ? m.avis.filter(a => m.etats[a.id]?.etat === 'ecarte') : libres).filter(a => cleClient(`${a.objet} ${a.acheteur} ${a.deps.join(' ')}`).includes(cleClient(q)));
  const dansCat = (a: Avis) => !cat || !!a.cats?.includes(cat), dansKm = (a: Avis) => !loin || a.km <= loin;
  // Those not to miss stay on top, whatever the sort
  const rang = (a: Avis) => (vue !== 'pour_toi' || m.etats[a.id]?.etat === 'repondu' ? 2 : ({ a_cote: 0, proche: 1 } as const)[pepite(a)!] ?? 2);
  const liste = base.filter(a => dansCat(a) && dansKm(a)); if (tri !== 'priorite') liste.sort((a, b) => (tri === 'date' ? a.limite.localeCompare(b.limite) : tri === 'distance' ? a.km - b.km : valeur(b) - valeur(a)));
  const sel = ouvert ? [...m.avis, ...suivis].find(a => a.id === ouvert) : undefined;
  const tops = liste.filter(a => rang(a) < 2).sort((a, b) => rang(a) - rang(b) || a.km - b.km), autres = liste.filter(a => rang(a) === 2);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2"><div className="relative flex-1 min-w-[180px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Travaux, acheteur, département" className={`${FIELD} !bg-white/70 !pl-9`} /></div><Button kind="soft" onClick={() => m.charger(true)} disabled={m.busy} aria-label="Actualiser"><RefreshCw size={15} className={m.busy ? 'animate-spin' : ''} /></Button></div>
      <Segmented light value={vue} onChange={setVue} options={[{ value: 'pour_toi', label: `Pour toi (${libres.length})` }, { value: 'suivis', label: `Suivis (${suivis.length})` }, { value: 'ecartes', label: 'Écartés' }]} />
      <div className="flex flex-wrap items-center gap-2"><div role="group" aria-label="Métiers" className="flex gap-1.5 max-w-full overflow-x-auto sm:flex-wrap [scrollbar-width:none]">
        {([[null, 'Tous les métiers', base.filter(dansKm).length], ...(Object.keys(CATEGORIES) as Categorie[]).map(c => [c, CATEGORIES[c].nom, base.filter(a => dansKm(a) && a.cats?.includes(c)).length])] as [Categorie | null, string, number][]).filter(([c, , n]) => !c || n || c === cat).map(([c, t, n]) => <button key={t} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`flex-shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${cat === c ? 'bg-[#1F5A41] text-white' : 'bg-white/75 hover:bg-white'}`}>{t} <span className="opacity-70 tabular-nums">{n}</span></button>)}</div>
        <div role="group" aria-label="Distance" className="flex gap-1.5 max-w-full overflow-x-auto sm:flex-wrap [scrollbar-width:none]">{([50, 100, 200, 300, 500, null] as (number | null)[]).map(k => { const n = base.filter(a => dansCat(a) && (!k || a.km <= k)).length; return <button key={k ?? 0} type="button" aria-pressed={loin === k} onClick={() => setLoin(k)} className={`flex-shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${loin === k ? 'bg-[#8A4300] text-white' : n ? 'bg-white/75 hover:bg-white' : 'bg-white/40 text-[#6B7671]'}`}>{k ? `Moins de ${k} km` : 'Toute la France'} <span className="opacity-70 tabular-nums">{n}</span></button>; })}</div>
        <label className="ml-auto flex items-center gap-1.5 text-[13px]"><span className={MUTED}>Trier par</span><select value={tri} onChange={e => setTri(e.target.value as typeof tri)} className="rounded-full bg-white/75 px-3 py-2 font-semibold"><option value="priorite">intérêt pour toi</option><option value="chiffre">chiffre par an</option><option value="distance">distance</option><option value="date">date limite</option></select></label>
      </div>
      {m.erreur && <Section><p className="text-sm text-[#A80016]">{m.erreur}</p></Section>}
      {tops.length > 0 && <section aria-label="À ne pas rater" className="rounded-[22px] p-3 sm:p-4 bg-gradient-to-br from-[#FFE9A8] to-[#FFC65C] shadow-[0_14px_34px_-14px_rgba(150,90,0,.55)]"><h2 className="flex items-center gap-2 px-1 mb-2.5 text-[17px] font-bold text-[#5C3500]"><Gem size={19} />À ne pas rater<span className="text-sm font-semibold opacity-80">{tops.length} marché{tops.length > 1 ? 's' : ''} pour ton métier, près de chez toi</span></h2>
        <ul className="grid sm:grid-cols-2 gap-2.5">{tops.map(a => { const cote = pepite(a) === 'a_cote', e = m.etats[a.id]?.etat; return <li key={a.id}><button type="button" onClick={() => setOuvert(a.id)} className={`w-full h-full text-left rounded-2xl p-3.5 bg-white/90 hover:bg-white transition ${cote ? 'ring-[3px] ring-[#E0231C]' : ''}`}><span className="flex items-start justify-between gap-3"><span className="flex-1 min-w-0">{cote && <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-white bg-[#E0231C] rounded-full px-2.5 py-0.5 mb-1.5"><span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />Juste à côté</span>}<span className="block text-[15px] font-bold leading-snug line-clamp-3">{phrase(a.objet)}</span></span>{estDe(a) && <Montant e={estDe(a)!} />}</span><span className="flex flex-wrap items-center gap-1.5 mt-2"><span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#5C3500]"><MapPin size={13} />{a.km} km{a.ville ? `, ${a.ville}` : ''}</span><Limite n={m.jours(a)} />{e && <Pill tone={ETATS[e].tone}>{ETATS[e].t}</Pill>}{lectures?.[a.id] && <Pill tone="blue">Dossier lu</Pill>}</span></button></li>; })}</ul></section>}
      {(autres.length > 0 || !tops.length) && <Section flush>{!m.avis.length && m.busy ? <p className={`p-5 text-sm ${MUTED}`}>Lecture des avis officiels…</p> : !liste.length ? <Empty icon={Gavel} title={vue === 'suivis' ? 'Aucun marché suivi' : loin ? `Rien à moins de ${loin} km aujourd'hui` : 'Aucun avis ici'}>{vue !== 'suivis' && loin && 'La liste se met à jour toute seule. Élargis la distance pour voir les autres.'}{vue === 'suivis' && 'Ouvre un avis et choisis « À étudier » : un rappel est créé une semaine avant la date limite.'}</Empty> : <ul className="divide-y divide-black/[0.07]">{autres.map(a => { const e = m.etats[a.id]?.etat; return (
        <li key={a.id}><button type="button" onClick={() => setOuvert(a.id)} className="w-full text-left px-4 py-3 hover:bg-white/60"><span className="flex items-start gap-4"><span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold leading-snug line-clamp-2">{phrase(a.objet)}</span><span className={`block text-[13px] ${MUTED} mt-0.5 truncate`}>{a.acheteur}{a.ville ? `, ${a.ville}` : ''}{a.deps.length ? ` (${a.deps.slice(0, 3).join(', ')})` : ''}{a.km < 9999 ? `, ${a.km} km` : ''}</span></span>{estDe(a) && <Montant e={estDe(a)!} />}</span><span className="flex flex-wrap gap-1.5 mt-1.5"><Limite n={m.jours(a)} />{e && <Pill tone={ETATS[e].tone}>{ETATS[e].t}</Pill>}{lectures?.[a.id] && <Pill tone="blue">Dossier lu</Pill>}{(a.cats ?? []).map(c => <Pill key={c} tone="green">{CATEGORIES[c].nom}</Pill>)}</span></button></li>); })}</ul>}</Section>}
      <p className={`text-xs ${MUTED} px-1`}>Distances par la route, estimées depuis la ville de l'acheteur. Source : BOAMP, le journal officiel des marchés publics{m.le ? `, lu à ${format(m.le, 'HH:mm')}` : ''}. Les petits marchés publiés seulement sur le site d'une commune n'y sont pas toujours.</p>
      {sel && <DetailMarche key={sel.id} a={sel} m={m} onClose={() => setOuvert(null)} />}
    </div>
  );
}

export default function MarchesView({ id }: { id?: string }) {
  const m = useMarches(), pres = m.avis.filter(a => a.km <= 100).length;
  return <Page title="Appels d'offres" subtitle={m.avis.length ? `${m.avis.length} avis pour ton métier, ${pres} à moins de 100 km` : 'Avis officiels ouverts aujourd\'hui'} icon={Gavel} tone="red"><ListeMarches m={m} depart={id} /></Page>;
}
