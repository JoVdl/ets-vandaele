import { useMemo, useState } from 'react';
import { BellPlus, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Plus } from 'lucide-react';
import { addDays, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Chantier } from '../../../types';
import type { Relance } from '../../../hooks/useRelances';
import { ajouterRdv, lienGoogle, type AgendaItem, type NouveauRdv } from '../../../lib/dashboardApi';
import { plusJours } from '../../../lib/factures';
import { getEffectiveEtat } from '../../../lib/etat';
import Segmented from '../../ui/Segmented';
import { Button, Field, FIELD, MUTED, Pill, toast, toastError } from '../../ui/kit';
import { Carte, Rond, Vide, type Ouverture } from './Carte';
import LienCalendrier from './LienCalendrier';

export interface Evt { titre: string; debut: string; genre: 'google' | 'chantier' | 'rappel'; heure?: string; lieu?: string; href?: string }
const POINT = { google: 'bg-[#FF3B30]', chantier: 'bg-[#34C759]', rappel: 'bg-[#FF9500]' } as const;
const cle = (d: Date) => format(d, 'yyyy-MM-dd');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const jour = (iso: string, today: string) => (iso === today ? 'Aujourd\'hui' : iso === plusJours(today, 1) ? 'Demain' : cap(format(new Date(`${iso}T12:00`), 'EEEE d MMMM', { locale: fr })));
const identifiant = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');

function Formulaire({ date, chantiers, onAjoute, onRappel, onFermer }: { date: string; chantiers: Chantier[]; onAjoute: (a: AgendaItem) => void; onRappel: (titre: string, date: string) => Promise<unknown>; onFermer: () => void }) {
  const [r, setR] = useState<NouveauRdv>(() => ({ id: identifiant(), titre: '', date, heure: '09:00', duree: 60 }));
  // A tap on another day of the calendar only changes the date: what was typed stays
  const [vue, setVue] = useState(date);
  if (vue !== date) { setVue(date); setR(x => ({ ...x, date })); }
  const [entier, setEntier] = useState(false), [busy, setBusy] = useState(false), [reglage, setReglage] = useState<{ reglage: 'api' | 'partage'; compte: string } | null>(null);
  const pretR = { ...r, titre: r.titre.trim(), heure: entier ? undefined : r.heure };
  const envoyer = async () => {
    if (!pretR.titre) return;
    setBusy(true);
    try {
      const x = await ajouterRdv(pretR);
      if (x.ok) { toast('Ajouté à ton agenda Google'); onAjoute({ title: pretR.titre, start: `${r.date}T${pretR.heure ?? '00:00'}:00` }); onFermer(); } else setReglage(x);
    } catch (e) { toastError(e instanceof Error ? e.message : 'Ajout impossible'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={e => { e.preventDefault(); envoyer(); }} className="rounded-2xl bg-white/80 p-4 mb-4 space-y-3">
      <input autoFocus className={`${FIELD} !text-base font-semibold`} value={r.titre} onChange={e => setR({ ...r, titre: e.target.value })} placeholder="Visite de chantier, rendez-vous banque…" aria-label="Titre du rendez-vous" />
      <div className="grid grid-cols-2 gap-2"><Field label="Jour"><input type="date" required className={FIELD} value={r.date} onChange={e => setR({ ...r, date: e.target.value })} /></Field><Field label="Heure"><input type="time" disabled={entier} className={FIELD} value={r.heure ?? ''} onChange={e => setR({ ...r, heure: e.target.value })} /></Field></div>
      <div className="overflow-x-auto"><Segmented light value={entier ? 'jour' : String(r.duree)} onChange={v => { setEntier(v === 'jour'); if (v !== 'jour') setR({ ...r, duree: Number(v) }); }} options={[{ value: '30', label: '30 min' }, { value: '60', label: '1 h' }, { value: '120', label: '2 h' }, { value: '240', label: 'Demi-journée' }, { value: 'jour', label: 'Toute la journée' }]} /></div>
      <Field label="Lieu"><input className={FIELD} value={r.lieu ?? ''} onChange={e => setR({ ...r, lieu: e.target.value })} placeholder="Adresse, ou choisis un chantier" /></Field>
      <div className="flex gap-1.5 overflow-x-auto pb-1">{chantiers.slice(0, 6).map(c => <button key={c.id} type="button" onClick={() => setR({ ...r, titre: r.titre || `Visite ${c.nom}`, lieu: c.adresse || c.lieu || (c.latitude != null ? `${c.latitude}, ${c.longitude}` : c.nom) })} className="flex-shrink-0 rounded-full bg-black/[0.06] px-3 py-1.5 text-xs font-semibold">{c.nom}</button>)}</div>
      <textarea rows={2} className={FIELD} value={r.note ?? ''} onChange={e => setR({ ...r, note: e.target.value })} placeholder="Note" aria-label="Note" />
      {reglage ? (
        <div className="rounded-xl bg-[#FF9500]/[0.12] p-3.5 text-sm space-y-2.5">
          <p className="font-semibold">Google n'autorise pas encore l'application à écrire dans ton agenda.</p>
          <div className="flex flex-wrap gap-2"><a href={lienGoogle(pretR)} target="_blank" rel="noreferrer" onClick={onFermer} className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6CFF] text-white px-4 py-2 text-sm font-semibold">L'ajouter dans Google<ExternalLink size={14} /></a><Button icon={BellPlus} onClick={() => onRappel(pretR.titre, r.date).then(onFermer)}>Le garder en rappel</Button></div>
          <details><summary className="cursor-pointer font-semibold text-[#0A5BD6]">Autoriser une fois pour toutes</summary><ol className="list-decimal pl-5 mt-2 space-y-1.5">
            {reglage.reglage === 'api' && <li><a className="underline" target="_blank" rel="noreferrer" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com?project=ets-vandaele">Ouvre cette page Google</a> et clique sur Activer.</li>}
            <li>Sur ordinateur, dans <a className="underline" target="_blank" rel="noreferrer" href="https://calendar.google.com/calendar/r/settings">les réglages de Google Agenda</a>, choisis ton agenda à gauche.</li><li>Dans « Partager avec des personnes », ajoute <b className="break-all">{reglage.compte}</b></li><li>Donne-lui « Apporter des modifications aux événements ».</li></ol></details>
        </div>) : <div className="flex gap-2"><Button kind="primary" type="submit" disabled={busy || !pretR.titre || !r.date || (!entier && !r.heure)}>{busy ? 'Ajout…' : 'Ajouter à mon agenda'}</Button><Button onClick={onFermer}>Annuler</Button></div>}
    </form>
  );
}

// Every day an event covers; the end of an all-day event is the morning after
export function joursDe(a: AgendaItem): string[] {
  const d = new Date(a.start), f = a.end ? new Date(a.end) : d, out = [cle(d)];
  for (let j = addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), 1); j < f && out.length < 60; j = addDays(j, 1)) out.push(cle(j));
  return out;
}
const JOURS_LUS = 45;

export default function Agenda({ google, lu, onAjoute, chantiers, relances, onRappel, today, pied, o }: { google: AgendaItem[]; lu: 'oui' | 'chargement' | 'non'; onAjoute: (a: AgendaItem) => void; chantiers: Chantier[]; relances: Relance[]; onRappel: (titre: string, date: string) => Promise<unknown>; today: string; pied: React.ReactNode; o: Ouverture }) {
  const [mois, setMois] = useState(() => startOfMonth(new Date(`${today}T12:00`))), [choisi, setChoisi] = useState(today), [form, setForm] = useState(false);
  const actifs = useMemo(() => chantiers.filter(c => c.status === 'confirme' && getEffectiveEtat(c) !== 'termine').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)), [chantiers]);
  const evts = useMemo<Evt[]>(() => ([
    ...google.flatMap(a => { const h = format(new Date(a.start), 'HH:mm'), js = joursDe(a); return js.map((debut, i) => ({ titre: js.length > 1 ? `${a.title} (${i + 1} sur ${js.length})` : a.title, debut, genre: 'google' as const, heure: h === '00:00' || i > 0 ? undefined : h })); }),
    ...actifs.flatMap(c => [{ titre: `Début : ${c.nom}`, debut: c.dateDebut, genre: 'chantier' as const, href: `#planning/${c.id}` }, ...(c.dateFin !== c.dateDebut ? [{ titre: `Fin prévue : ${c.nom}`, debut: c.dateFin, genre: 'chantier' as const, href: `#planning/${c.id}` }] : [])]),
    ...relances.filter(r => r.statut !== 'fait' && r.dateRappel).map(r => ({ titre: `Rappeler ${r.client} : ${r.sujet}`, debut: r.dateRappel!, genre: 'rappel' as const, href: '#gestion/relances' })),
  ] as Evt[]).sort((a, b) => a.debut.localeCompare(b.debut) || (a.heure ?? '').localeCompare(b.heure ?? '')), [google, actifs, relances]);
  const suite = evts.filter(e => e.debut >= today && e.debut <= plusJours(today, 14)), duJour = evts.filter(e => e.debut === choisi), surPlace = actifs.filter(c => c.dateDebut <= choisi && c.dateFin >= choisi);
  const debut = startOfWeek(mois, { weekStartsOn: 1 }), cases = Array.from({ length: 42 }, (_, i) => addDays(debut, i)).filter((d, i) => i < 35 || isSameMonth(d, mois) || isSameMonth(addDays(debut, 35), mois));
  const semaine = Array.from({ length: 7 }, (_, i) => plusJours(today, i));
  const ajouter = () => { setChoisi(today); setForm(true); o.ouvrir('agenda'); };
  const ligne = (e: Evt, i: number) => { const x = <><span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${POINT[e.genre]}`} /><span className={`w-14 tabular-nums ${MUTED}`}>{e.heure ?? 'Journée'}</span><span className="flex-1 min-w-0">{e.titre}</span></>; return <li key={i}>{e.href ? <a href={e.href} className="flex items-center gap-3 py-2 text-sm hover:underline">{x}</a> : <p className="flex items-center gap-3 py-2 text-sm">{x}</p>}</li>; };
  return (
    <Carte id="agenda" title="Agenda" icon={CalendarDays} tone="red" o={{ ...o, ouvrir: x => { if (!x) setForm(false); o.ouvrir(x); } }} large action={<Rond icon={Plus} label="Ajouter un rendez-vous" onClick={ajouter} />} detail={<>
      {form ? <Formulaire date={choisi} chantiers={actifs} onAjoute={onAjoute} onRappel={onRappel} onFermer={() => setForm(false)} /> : <Button kind="primary" icon={Plus} className="mb-4" onClick={() => setForm(true)}>Rendez-vous</Button>}
      <div className="grid md:grid-cols-[1.15fr_1fr] gap-6 items-start">
        <div>
          <div className="flex items-center justify-between mb-2"><h3 className="text-lg font-bold capitalize">{format(mois, 'MMMM yyyy', { locale: fr })}</h3><span className="flex gap-1.5"><Rond icon={ChevronLeft} label="Mois précédent" onClick={() => setMois(m => startOfMonth(addDays(m, -1)))} /><Rond icon={ChevronRight} label="Mois suivant" onClick={() => setMois(m => startOfMonth(addDays(m, 32)))} /></span></div>
          <div className="grid grid-cols-7 text-center">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className={`text-xs font-semibold pb-1 ${MUTED}`}>{d}</span>)}
            {cases.map(d => { const k = cle(d), es = evts.filter(e => e.debut === k), ch = actifs.some(c => c.dateDebut <= k && c.dateFin >= k), sel = k === choisi, genres = [...new Set(es.map(e => e.genre))]; return (
              <button key={k} type="button" onClick={() => setChoisi(k)} aria-pressed={sel} aria-label={`${format(d, 'd MMMM', { locale: fr })}${es.length ? `, ${es.length} événement${es.length > 1 ? 's' : ''}` : ''}`} className={`relative h-12 flex flex-col items-center pt-1.5 ${isSameMonth(d, mois) ? '' : 'opacity-35'}`}>
                {ch && <span className="absolute inset-x-0 top-1.5 h-8 bg-[#34C759]/15" />}<span className={`relative w-8 h-8 rounded-full flex items-center justify-center text-sm tabular-nums ${sel ? 'bg-[#1C1C1E] text-white font-bold' : isSameDay(d, new Date(`${today}T12:00`)) ? 'text-[#C4001A] font-bold' : ''}`}>{format(d, 'd')}</span><span className="flex gap-0.5 mt-0.5 h-1.5">{genres.map(g => <span key={g} className={`w-1.5 h-1.5 rounded-full ${POINT[g]}`} />)}</span></button>); })}</div>
          <p className={`flex flex-wrap gap-x-4 gap-y-1 text-xs mt-2 ${MUTED}`}><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#FF3B30]" />Google</span><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#34C759]" />Chantier</span><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#FF9500]" />Rappel</span></p>
        </div>
        <div>
          <h3 className="font-bold text-[15px]">{jour(choisi, today)}</h3>
          {surPlace.length > 0 && <p className="text-[13px] mt-1">{surPlace.map(c => <Pill key={c.id} tone="green">{c.nom}</Pill>)}</p>}
          {duJour.length ? <ul className="divide-y divide-black/[0.07]">{duJour.map(ligne)}</ul> : <p className={`text-sm ${MUTED} py-2`}>{lu === 'non' ? 'Google Agenda n\'a pas pu être lu : rien d\'autre n\'est connu ici.' : choisi > plusJours(today, JOURS_LUS) ? `Google Agenda n'est lu que ${JOURS_LUS} jours à l'avance.` : surPlace.length ? 'Rien d\'autre ce jour-là.' : 'Journée libre.'}</p>}
          <h3 className="font-bold text-[15px] mt-5">Les 14 jours à venir</h3>
          {suite.length ? <ul>{suite.map((e, i) => <li key={i}>{(i === 0 || suite[i - 1].debut !== e.debut) && <p className={`text-xs font-semibold mt-2 ${MUTED}`}>{jour(e.debut, today)}</p>}<ul>{ligne(e, i)}</ul></li>)}</ul> : <Vide>Rien de prévu.</Vide>}{pied}<LienCalendrier />
        </div>
      </div>
    </>}>
      <div className="grid grid-cols-7 text-center mb-2">{semaine.map(d => { const es = evts.filter(e => e.debut === d), x = new Date(`${d}T12:00`), ch = actifs.some(c => c.dateDebut <= d && c.dateFin >= d); return <button key={d} type="button" onClick={() => { setChoisi(d); setMois(startOfMonth(x)); o.ouvrir('agenda'); }} aria-label={format(x, 'EEEE d MMMM', { locale: fr })} className="rounded-lg py-0.5 hover:bg-black/[0.05]"><span className={`block text-[10px] font-semibold uppercase ${MUTED}`}>{format(x, 'EEEEE', { locale: fr })}</span><span className={`mx-auto w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-semibold tabular-nums ${d === today ? 'bg-[#E0231C] text-white' : ch ? 'bg-[#34C759]/20' : ''}`}>{format(x, 'd')}</span><span className="flex justify-center gap-0.5 h-1.5 mt-0.5">{[...new Set(es.map(e => e.genre))].map(g => <span key={g} className={`w-1.5 h-1.5 rounded-full ${POINT[g]}`} />)}</span></button>; })}</div>
      {suite.length === 0 ? <Vide>{lu === 'chargement' ? 'Lecture de Google Agenda…' : lu === 'non' ? 'Google Agenda non lu' : 'Rien de prévu dans les 14 jours'}</Vide> : suite.map((e, i) => <div key={i} className="flex gap-2 mb-1.5"><span className={`w-1 rounded-full flex-shrink-0 ${POINT[e.genre]}`} /><div className="min-w-0"><p className="text-[13px] font-medium truncate">{e.titre}</p><p className={`text-xs ${MUTED} truncate`}>{jour(e.debut, today)}{e.heure && `, ${e.heure}`}</p></div></div>)}
    </Carte>
  );
}
