import { useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Check, ChevronLeft, ChevronRight, Clock, PenLine, X } from 'lucide-react';
import { bilan, court, mois, sorti, valide, type Evenement, type Semaine } from '../../lib/reseaux/calendrier';
import type { Essai } from '../../lib/reseaux/programme';
import type { Etat } from '../../lib/reseaux/parution';
import { RELEVE, vues } from '../../lib/reseaux/publies';
import { Button, Kpi, MUTED, num, Pill, Section } from '../ui/kit';
import { Affiche } from './Vignette';

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], long = (d: string) => format(parseISO(d), 'EEEE d MMMM', { locale: fr });
const mot = (e: Etat) => (e === 'publie' ? 'publié' : e === 'parti' ? 'parti' : valide(e) ? 'validé' : e === 'a_valider' ? 'à valider' : 'problème');
// State told by a sign as well as a colour
function Signe({ etat }: { etat: Etat }) {
  const [Icon, c] = sorti(etat) || valide(etat) ? [Check, sorti(etat) ? 'bg-[#3B4943]' : 'bg-[#1E7B36]'] : etat === 'a_valider' ? [Clock, 'bg-[#0A5BD6]'] : [X, 'bg-[#C4161C]'];
  return <span className={`absolute right-0.5 top-0.5 w-3.5 h-3.5 rounded-full text-white flex items-center justify-center ${c}`}><Icon size={9} strokeWidth={3.4} /></span>;
}
function Vignette({ e, className }: { e: Evenement; className: string }) {
  return <span className={`relative block overflow-hidden ${className} ${e.etat === 'a_valider' ? 'outline-dashed outline-2 -outline-offset-2 outline-[#0A5BD6]' : ''}`}><Affiche src={e.affiche} className={`w-full h-full ${e.etat === 'a_valider' ? 'opacity-60' : ''}`} /><Signe etat={e.etat} /></span>;
}
const dire = (d: string, posts: Evenement[]) => `${long(d)} : ${posts.length ? posts.map(p => `${p.titre}, ${mot(p.etat)}`).join(' ; ') : 'rien'}`;

// One week in a single line, for the dashboard
export function LigneSemaine({ s, titre, today, onJour }: { s: Semaine; titre: string; today: string; onJour: (d: string) => void }) {
  const b = bilan(s, today);
  return (
    <div>
      <p className="flex items-baseline justify-between gap-2 text-[12px] mb-1"><span className="font-semibold">{titre}</span><span className={`truncate ${b.alerte ? 'font-semibold text-[#A80016]' : MUTED}`}>{b.mot}</span></p>
      <div className="grid grid-cols-7 gap-1">{s.jours.map(({ date, posts }, i) => (
        <button key={date} type="button" onClick={() => onJour(date)} aria-label={dire(date, posts)} title={dire(date, posts)} className="min-w-0 text-center">
          <span className={`block text-[10px] leading-4 tabular-nums ${date === today ? 'font-bold text-[#0A4FC0]' : MUTED}`}>{LETTRES[i]} {Number(date.slice(8))}</span>
          {posts[0] ? <span className="relative block"><Vignette e={posts[0]} className="h-[42px] rounded-lg" />{posts.length > 1 && <span className="absolute left-0.5 bottom-0.5 px-1 rounded bg-black/70 text-white text-[9px] font-bold">{posts.length}</span>}</span> : <span className={`block h-[42px] rounded-lg ${date < today ? 'bg-black/[0.04]' : 'bg-black/[0.07]'}`} />}
        </button>))}</div>
    </div>
  );
}

export default function Calendrier({ liste, rythme, essai, today, depart, voir, ecrire }: { liste: Evenement[]; rythme: number; essai?: Essai | null; today: string; depart?: string; voir: (e: Evenement) => void; ecrire: (d: string) => void }) {
  const [jour, setJour] = useState(depart ?? today), [ym, setYm] = useState((depart ?? today).slice(0, 7)), semaines = mois(ym, liste, rythme, today, essai);
  const changer = (n: number) => { const m = format(addMonths(parseISO(`${ym}-01`), n), 'yyyy-MM'); setYm(m); setJour(m === today.slice(0, 7) ? today : liste.find(e => e.date.startsWith(m))?.date ?? `${m}-01`); };
  const duMois = liste.filter(e => e.date.startsWith(ym)), faits = duMois.filter(e => sorti(e.etat)), mesures = faits.filter(e => e.publie), total = mesures.reduce((t, e) => t + vues(e.publie!), 0), duJour = liste.filter(e => e.date === jour), debut = liste[0]?.date.slice(0, 7) ?? ym;
  const restants = duMois.filter(e => valide(e.etat)).length, attente = duMois.filter(e => e.etat === 'a_valider').length;
  return (
    <div className="space-y-4">
      <Section flush>
        <div className="flex items-center gap-1 px-3 pt-3">
          <button type="button" onClick={() => changer(-1)} disabled={ym <= debut} aria-label="Mois précédent" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.06] disabled:opacity-30"><ChevronLeft size={20} /></button>
          <h2 className="flex-1 text-center font-bold text-[17px] first-letter:uppercase">{format(parseISO(`${ym}-01`), 'MMMM yyyy', { locale: fr })}</h2>
          <button type="button" onClick={() => changer(1)} aria-label="Mois suivant" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/[0.06]"><ChevronRight size={20} /></button>
        </div>
        {ym !== today.slice(0, 7) && <p className="text-center -mt-1"><button type="button" onClick={() => { setYm(today.slice(0, 7)); setJour(today); }} className="text-[13px] font-semibold text-[#0A4FC0] px-3 py-1">Revenir à aujourd'hui</button></p>}
        <div className="p-3 space-y-2.5">
          <div className={`grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-xs font-semibold ${MUTED}`} aria-hidden>{LETTRES.map((l, i) => <span key={i}>{l}</span>)}</div>
          {semaines.map(s => { const b = bilan(s, today), passee = s.jours[6].date < today; return (
            <div key={s.debut}>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">{s.jours.map(({ date, posts }) => { const e = posts[0], v = posts.reduce((t, p) => t + (p.publie ? vues(p.publie) : 0), 0); return (
                <button key={date} type="button" onClick={() => setJour(date)} aria-pressed={date === jour} aria-label={`${dire(date, posts)}${v ? `, ${num(v)} vues` : ''}`}
                  className={`relative min-w-0 h-[84px] sm:h-[124px] rounded-xl p-1 flex flex-col text-left ${date === jour ? 'ring-2 ring-[#0A6CFF]' : ''} ${date.startsWith(ym) ? 'bg-black/[0.045]' : 'bg-black/[0.02] opacity-60'}`}>
                  <span className={`text-[11px] leading-4 tabular-nums self-start ${date === today ? 'px-1.5 rounded-full bg-[#0A5BD6] text-white font-bold' : 'px-0.5 font-medium'}`}>{Number(date.slice(8))}</span>
                  {e && <span className="relative flex-1 min-h-0 mt-0.5"><Vignette e={e} className="h-full rounded-lg" />
                    {(v > 0 || posts.length > 1) && <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/70 text-white text-[10px] sm:text-xs leading-4 sm:leading-5 font-semibold text-center tabular-nums">{v ? court(v) : `${posts.length} posts`}</span>}</span>}
                </button>); })}</div>
              {(!passee || s.sortis > 0) && <p className={`text-xs mt-1 px-0.5 ${b.alerte ? 'font-semibold text-[#A80016]' : MUTED}`}>{b.mot}{b.alerte && ` : il manque ${s.manque} post${s.manque > 1 ? 's' : ''} validé${s.manque > 1 ? 's' : ''}`}</p>}
            </div>); })}
        </div>
        <ul className={`flex flex-wrap gap-x-4 gap-y-1.5 px-4 pb-3.5 text-xs ${MUTED}`}>{(['publie', 'valide', 'a_valider', 'rate'] as Etat[]).map(e => <li key={e} className="flex items-center gap-1.5"><span className="relative w-4 h-4"><Signe etat={e} /></span><span className="first-letter:uppercase">{mot(e)}</span></li>)}<li>Le chiffre sur l'image : les vues</li></ul>
      </Section>
      <Section title={<span className="block first-letter:uppercase">{long(jour)}</span>} flush>
        {duJour.length > 0 && <ul className="divide-y divide-black/[0.07]">{duJour.map(e => (
          <li key={e.cle} className="flex gap-3.5 p-3.5">
            <Affiche src={e.affiche} className="w-[62px] h-[110px] rounded-xl" />
            <div className="flex-1 min-w-0">
              <p className="flex flex-wrap items-center gap-1.5 mb-1">{e.heure && <span className={`text-xs font-semibold ${MUTED}`}>{e.heure.replace(':', ' h ').replace(' h 00', ' h')}</span>}<Pill tone={valide(e.etat) ? 'green' : e.etat === 'a_valider' ? 'blue' : sorti(e.etat) ? 'gray' : 'red'}><span className="first-letter:uppercase inline-block">{mot(e.etat)}</span></Pill></p>
              <p className="font-semibold text-[15px] leading-snug">{e.titre}{e.tiktok && <span className={`font-normal ${MUTED}`}>, TikTok seul</span>}</p>
              {e.publie && <Chiffres e={e} />}
              {sorti(e.etat) && !e.publie && <p className={`text-[13px] ${MUTED} mt-1`}>Chiffres pas encore relevés.</p>}
              {(e.post || e.prevu) && <Button className="!px-3.5 !py-1.5 mt-2.5" onClick={() => voir(e)}>{e.etat === 'a_valider' ? 'Voir et valider' : 'Voir'}</Button>}
            </div>
          </li>))}</ul>}
        {duJour.length === 0 && <div className="p-4 flex flex-wrap items-center justify-between gap-3"><p className={`text-sm ${MUTED}`}>{jour < today ? 'Rien n\'a été publié ce jour-là.' : 'Rien de prévu ce jour-là.'}</p>{jour >= today && <Button icon={PenLine} onClick={() => ecrire(jour)}>Écrire un post</Button>}</div>}
      </Section>
      <div className="grid grid-cols-3 gap-2.5"><Kpi label="Publiés" value={String(faits.length)} hint={mesures.length < faits.length ? `${mesures.length} avec chiffres` : undefined} /><Kpi label="Vues" value={mesures.length ? court(total) : '–'} hint="FB + Insta" /><Kpi label="Validés" value={String(restants)} hint={attente ? `et ${attente} à valider` : undefined} /></div>
      <p className={`text-xs ${MUTED} px-1`}>Chiffres de Metricool relevés le {format(parseISO(RELEVE), 'd MMMM yyyy', { locale: fr })}. Ils ne bougent pas seuls : demande à Claude de les actualiser.</p>
    </div>
  );
}
function Chiffres({ e }: { e: Evenement }) {
  return <div className="mt-2 space-y-2">{([['Facebook', e.publie!.facebook], ['Instagram', e.publie!.instagram]] as const).map(([n, c]) => c && (
    <div key={n}><a href={c.lien} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-[#0A4FC0]">{n}</a>
      <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm">{([['vues', c.vues], ['j\'aime', c.aimes], ['partages', c.partages], ['enregistrés', c.gardes]] as const).map(([l, v]) => v !== undefined && <div key={l} className="flex flex-row-reverse gap-1"><dt className={MUTED}>{l}</dt><dd className="font-semibold tabular-nums">{num(v)}</dd></div>)}{c.secondes !== undefined && <div className="flex flex-row-reverse gap-1"><dt className={MUTED}>s regardées en moyenne</dt><dd className="font-semibold tabular-nums">{String(c.secondes).replace('.', ',')}</dd></div>}</dl></div>))}</div>;
}
