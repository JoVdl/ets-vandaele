import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import RGL, { WidthProvider, type Layout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Search, LayoutGrid, SlidersHorizontal } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useChantiers } from '../../hooks/useChantiers';
import { useLiveSessions } from '../../hooks/useLiveSessions';
import { useMateriel } from '../../hooks/useMateriel';
import { useNotes } from '../../hooks/useNotes';
import { usePosts } from '../../hooks/usePosts';
import { useRelances } from '../../hooks/useRelances';
import { useVeille } from '../../hooks/usePlan';
import { useChiffrages, useClients, useDelai, useSessionsDe, useToday } from '../../hooks/useMetier';
import { aTraiter, type ActionItem } from '../../lib/actions';
import { computeBilling } from '../../lib/billing';
import { regrouper } from '../../lib/clients';
import { fetchAgenda, fetchMails, getDashboardKey, setDashboardKey, type AgendaItem, type MailItem } from '../../lib/dashboardApi';
import { estimateEnd } from '../../lib/estimateEnd';
import { getEffectiveEtat } from '../../lib/etat';
import { chantiersAFacturer, lignesFactures, plusJours } from '../../lib/factures';
import KeyForm from '../ui/KeyForm';
import Segmented from '../ui/Segmented';
import { attempt, Badge, toast, toastError } from '../ui/kit';
import { clampDropped, COLS, compactUp, GAP, PHONE_LAYOUT, TABLET_LAYOUT, useEcran, useDefilement, useLayout, useRowHeight, type LayoutMode } from './grille';
import Recherche from './Recherche';
import { APPS } from './tools';
import ATraiter from './widgets/ATraiter';
import Agenda from './widgets/Agenda';
import AppelsOffres from './widgets/AppelsOffres';
import Argent from './widgets/Argent';
import CapAnnee from './widgets/CapAnnee';
import ChantiersPrets from './widgets/ChantiersPrets';
import Courrier from './widgets/Courrier';
import Direct from './widgets/Direct';
import MeteoTravail from './widgets/MeteoTravail';
import NotesRapides from './widgets/NotesRapides';
import ParcMateriel from './widgets/ParcMateriel';
import Reseaux from './widgets/Reseaux';
import Site from './widgets/Site';
import Robot from './widgets/Robot';
import Devis from './widgets/Devis';
import AlertePepite from './AlertePepite';
import Dispositions from './Dispositions';

const GridLayout = WidthProvider(RGL);

// Loads mails and agenda, refreshes every 5 minutes; asks for the key once
function useFeeds() {
  const [key, setKey] = useState(getDashboardKey());
  const [attempt, setAttempt] = useState(0); // retry even when the same key is typed again
  const [mails, setMails] = useState<MailItem[] | null>(null);
  const [agenda, setAgenda] = useState<AgendaItem[] | null>(null);
  const [ajoutes, setAjoutes] = useState<AgendaItem[]>([]); // just added here, before Google sends them back
  const [mailsErr, setMailsErr] = useState<string | null>(null);
  const [agendaErr, setAgendaErr] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    let stale = false; // ignore answers obtained with a previous key
    const text = (e: unknown) => e instanceof Error ? e.message : 'erreur';
    // Loaded separately: a broken agenda must not hide the mails
    const load = () => {
      fetchMails(50).then(m => { if (!stale) { setMails(m.items); setMailsErr(null); } }).catch(e => { if (!stale) setMailsErr(text(e)); });
      fetchAgenda().then(a => { if (!stale) { setAgenda(a.items); setAgendaErr(null); } }).catch(e => { if (!stale) setAgendaErr(text(e)); });
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => { stale = true; clearInterval(t); };
  }, [key, attempt]);
  const submit = (k: string) => { setDashboardKey(k); setMailsErr(null); setAgendaErr(null); setKey(k.trim()); setAttempt(n => n + 1); };
  const tout = useMemo(() => { const a = agenda ?? [], deja = new Set(a.map(x => x.title + Date.parse(x.start))); return [...a, ...ajoutes.filter(x => !deja.has(x.title + Date.parse(x.start)))]; }, [agenda, ajoutes]);
  return { key, setKey: submit, mails, agenda: tout, agendaLu: agenda ? 'oui' as const : key && !agendaErr ? 'chargement' as const : 'non' as const, mailsErr, agendaErr, ajouter: useCallback((x: AgendaItem) => setAjoutes(l => [...l, x]), []) };
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function AppIcon({ a: { href, label, icon: Icon, tone }, taille = 48 }: { a: typeof APPS[number]; taille?: number }) {
  return (
    <a href={href} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
      <span className="rounded-[13px] shadow-md"><Badge icon={Icon} tone={tone} size={taille} /></span>
      <span className="text-[11px] font-medium text-[#25332D]">{label}</span>
    </a>
  );
}

const GRID_CSS = `
.dash-tile { transition: transform .2s ease, background-color .2s ease; }
.dash-fade { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent); }
.dash-grid .react-grid-placeholder { background: rgba(10,108,255,.18) !important; border-radius: 24px; opacity: 1 !important; }
.dash-grid .react-grid-item.react-draggable-dragging, .dash-grid .react-grid-item.resizing { z-index: 50; transition: none; }
.dash-grid .react-grid-item.react-draggable-dragging > section { transform: scale(1.02); box-shadow: 0 28px 60px -20px rgba(20,50,35,.6); }
.dash-edit .dash-tile { -webkit-backdrop-filter: none; backdrop-filter: none; -webkit-user-drag: none; -webkit-touch-callout: none; outline: 2px solid rgba(10,108,255,.35); outline-offset: -2px; }
.dash-grid .react-resizable-handle { touch-action: none; background-image: none !important; }
.dash-grid .react-resizable-handle::after { border-color: transparent !important; }
.dash-grid .react-resizable-handle-se { width: 30px; height: 30px; }
.dash-grid .react-resizable-handle-se::after { right: 9px; bottom: 9px; width: 11px; height: 11px; border-right: 3px solid #0A6CFF !important; border-bottom: 3px solid #0A6CFF !important; border-radius: 0 0 9px 0; }
@media (prefers-reduced-motion: reduce) { .dash-tile, .dash-grid .react-grid-item { transition: none } }
`;

export default function Dashboard() {
  const { chantiers, updateChantier } = useChantiers();
  const { liveSessions } = useLiveSessions();
  const { items: materiel, update: majMateriel } = useMateriel();
  const { items: relances, add: addRelance } = useRelances();
  const posts = usePosts();
  const { items: fiches } = useClients();
  const { items: chiffrages } = useChiffrages();
  const notes = useNotes();
  const veille = useVeille();
  const feeds = useFeeds();
  const today = useToday();
  const delaiDe = useDelai(fiches);

  const enCours = useMemo(() => chantiers.filter(c => c.status === 'confirme' && getEffectiveEtat(c) === 'en_cours'), [chantiers]);
  // Finished chantiers stay in the billing total: that is when the invoice is due
  const aFacturerTermines = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'termine' && c.facturation), [chantiers]);
  const suivis = useMemo(() => [...enCours, ...aFacturerTermines], [enCours, aFacturerTermines]);
  // All sessions of each followed chantier, for billing and estimates
  const sessionsParChantier = useSessionsDe(suivis);
  const lignes = useMemo(() => enCours.map(c => {
    const ss = sessionsParChantier[c.id] ?? [], b = computeBilling(c, ss);
    return { c, heures: b.heuresFaites, aFacturer: b.aFacturer, fin: c.dureeEstimeeH ? estimateEnd(ss, c.dureeEstimeeH, new Set(c.joursOff ?? [])) : null, pct: c.dureeEstimeeH ? Math.min(100, (b.heuresFaites / c.dureeEstimeeH) * 100) : null };
  }), [enCours, sessionsParChantier]);

  // Money: work done and not invoiced, invoices sent and not paid
  const factures = useMemo(() => lignesFactures(chantiers, today, delaiDe), [chantiers, today, delaiDe]);
  const facturableDe = useCallback((c: typeof chantiers[number]) => (c.facturation?.prorata && sessionsParChantier[c.id] ? computeBilling(c, sessionsParChantier[c.id]).facturable : undefined), [sessionsParChantier]);
  const aFacturer = useMemo(() => chantiersAFacturer(chantiers, today, facturableDe), [chantiers, today, facturableDe]);

  const [masques, setMasques] = useState<Record<string, string>>({});
  useEffect(() => onSnapshot(doc(db, 'config', 'dashboard'), s => setMasques(s.data()?.masques ?? {}), () => undefined), []);
  const actions = useMemo(() => {
    const doublons = new Set(veille.points.flatMap(p => p.remplace ?? [])); // already explained, better, by a point of the watch list
    return aTraiter({ chantiers, materiel, relances, posts: posts.items, chiffrages, today, facturableDe, delaiDe }).filter(a => !(masques[a.id] > today) && !doublons.has(a.id));
  }, [chantiers, materiel, relances, posts.items, chiffrages, today, facturableDe, delaiDe, masques, veille.points]);
  // Hidden for a week; ids that have expired are dropped at the same time
  const reporter = (a: ActionItem) => setDoc(doc(db, 'config', 'dashboard'), { masques: { ...Object.fromEntries(Object.entries(masques).filter(([, d]) => d > today)), [a.id]: plusJours(today, 7) } }, { mergeFields: ['masques'] }).catch(() => toastError('Report impossible. Vérifie la connexion.'));
  const clients = useMemo(() => regrouper(chantiers, fiches, factures, today), [chantiers, fiches, factures, today]);
  const contexte = useMemo(() => ({ chantiers, clients, materiel, today }), [chantiers, clients, materiel, today]);

  // The day in one line, under the greeting
  const resume = useMemo(() => {
    const u = veille.points.filter(p => p.urgence === 0).length + actions.filter(a => a.urgence === 0).length, depart = chantiers.filter(c => c.status === 'confirme' && c.dateDebut > today && getEffectiveEtat(c) === 'a_venir').sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0];
    const rdv = feeds.agenda.filter(a => format(new Date(a.start), 'yyyy-MM-dd') === today).length;
    return [u && `${u} chose${u > 1 ? 's' : ''} pressée${u > 1 ? 's' : ''}`, rdv && `${rdv} rendez-vous aujourd'hui`, depart && `prochain départ ${format(new Date(`${depart.dateDebut}T12:00`), 'EEEE d', { locale: fr })} : ${depart.nom}`].filter(Boolean).join(', ');
  }, [veille.points, actions, chantiers, feeds.agenda, today]);
  const [editing, setEditing] = useState(false);
  const [ouvert, ouvrir] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { layout, save: saveLayout, reset: resetLayout, mode: layoutMode, setMode: setLayoutMode, avant, choisir } = useLayout();
  const [modeles, setModeles] = useState(false);
  const [recherche, setRecherche] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setRecherche(true); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  const ecran = useEcran(), narrow = ecran === 'tel', fixe = ecran !== 'large';
  const rowHeight = useRowHeight(scroller, fixe);
  const arranging = editing && !fixe;
  // Libre: the dropped or resized widget is clamped; push mode keeps the grid's own vertical compaction
  const onStop = (l: Layout[], _old: Layout, item: Layout) => saveLayout(layoutMode === 'libre' ? clampDropped(l, item.i) : l);
  const defile = useDefilement(scroller);
  const o = { ouvert, ouvrir, range: arranging };
  const agendaPied = (!feeds.key || feeds.agendaErr === 'clé invalide') ? <div className="mt-4"><KeyForm light error={feeds.key ? feeds.agendaErr : null} onSubmit={feeds.setKey} /></div> : feeds.agendaErr ? <p className="text-xs text-[#A80016] mt-3">Google Agenda : {feeds.agendaErr}</p> : null;
  const rappel = (titre: string, date: string) => attempt(() => addRelance({ client: titre, sujet: 'Rendez-vous', dateRappel: date, statut: 'a_faire', creeLe: new Date().toISOString() }), 'Gardé dans les rappels');

  return (
    <div className={`ui ui-wall fixed inset-0 flex flex-col text-[#1C1C1E] ${arranging ? 'dash-edit' : ''}`}>
      <style>{GRID_CSS}</style>
      <header className="px-5 sm:px-8 pt-5 pb-3 flex-shrink-0 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{greeting()}</h1>
          <p className="text-[#40504A] text-sm">{cap(format(new Date(), 'EEEE d MMMM', { locale: fr }))}{resume && <span className="hidden sm:inline">. {resume}</span>}</p>
        </div>
        {arranging && (
          <div className="flex items-center gap-2">
            <Segmented<LayoutMode> light value={layoutMode} onChange={setLayoutMode} options={[{ value: 'pousser', label: 'Pousser les autres' }, { value: 'libre', label: 'Libre' }]} />
            {layoutMode === 'libre' && <button onClick={() => saveLayout(compactUp(layout))} title="Remonter les widgets vers le haut, sans chevauchement" className="px-3 py-1.5 rounded-full bg-white/60 text-xs font-medium">Ranger</button>}
            <button onClick={() => setModeles(true)} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A6CFF] text-white text-xs font-semibold"><LayoutGrid size={13} />Dispositions types</button>
            <button onClick={resetLayout} className="px-3 py-1.5 rounded-full bg-white/60 text-xs font-medium">Disposition d'origine</button>
          </div>
        )}
        {!arranging && <button onClick={() => setRecherche(true)} aria-label="Rechercher" className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 hover:bg-white/80 text-sm font-medium text-[#40504A]"><Search size={15} /><span className="hidden sm:inline">Rechercher</span><kbd className="hidden lg:inline text-[11px] font-sans text-[#56635D] bg-black/[0.06] rounded px-1.5 py-0.5">⌘ K</kbd></button>}
        {!fixe && (
          <button onClick={() => setEditing(e => !e)} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${editing ? 'bg-[#0A6CFF] text-white' : 'bg-white/60 hover:bg-white/80'}`}>
            {editing ? 'Terminé' : <><SlidersHorizontal size={14} /> Organiser</>}
          </button>
        )}
      </header>

      {!arranging && <AlertePepite />}
      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-8 pt-1 pb-28">
        {narrow && <nav aria-label="Autres outils" className="grid grid-cols-7 mb-4 mt-1">{APPS.slice(4).map(a => <AppIcon key={a.href} a={a} taille={44} />)}</nav>}
        <GridLayout className="dash-grid" layout={narrow ? PHONE_LAYOUT : fixe ? TABLET_LAYOUT : layout} cols={COLS} rowHeight={rowHeight} margin={[GAP, GAP]} containerPadding={[0, 0]}
          isDraggable={arranging} isResizable={arranging} preventCollision={false}
          compactType={!fixe && layoutMode === 'pousser' ? 'vertical' : null}
          draggableHandle=".widget-handle" resizeHandles={['n', 'e', 's', 'w', 'ne', 'nw', 'sw', 'se']}
          onDrag={(_l, _o, _n, _p, e) => defile.suivre(e)} onResize={(_l, _o, _n, _p, e) => defile.suivre(e)}
          onDragStop={(l, a, b) => { defile.arreter(); onStop(l, a, b); }} onResizeStop={(l, a, b) => { defile.arreter(); onStop(l, a, b); }}>
          <div key="actions"><ATraiter actions={actions} v={veille} onReporter={reporter} o={o} /></div>
          <div key="cap"><CapAnnee chantiers={chantiers} o={o} /></div>
          <div key="chantiers"><ChantiersPrets enCours={lignes} chantiers={chantiers} materiel={materiel} fiches={fiches} today={today} onMaj={updateChantier} o={o} /></div>
          <div key="agenda"><Agenda google={feeds.agenda} lu={feeds.agendaLu} onAjoute={feeds.ajouter} chantiers={chantiers} relances={relances} onRappel={rappel} today={today} pied={agendaPied} o={o} /></div>
          <div key="compta"><Argent factures={factures} aFacturer={aFacturer} chantiers={chantiers} today={today} onMaj={updateChantier} o={o} /></div>
          <div key="mails"><Courrier mails={feeds.mails} erreur={feeds.mailsErr} cle={feeds.key} onCle={feeds.setKey} fiches={fiches} o={o} /></div>
          <div key="notes"><NotesRapides notes={notes} ctx={contexte} o={o} /></div>
          <div key="meteo"><MeteoTravail chantiers={chantiers} today={today} o={o} /></div>
          <div key="live"><Direct live={liveSessions} today={today} o={o} /></div>
          <div key="marches"><AppelsOffres o={o} /></div>
          <div key="materiel"><ParcMateriel materiel={materiel} chantiers={chantiers} today={today} onMaj={majMateriel} o={o} /></div>
          <div key="devis"><Devis o={o} /></div>
          <div key="site"><Site o={o} /></div>
          <div key="robot"><Robot o={o} /></div>
          <div key="reseaux"><Reseaux posts={posts} today={today} o={o} /></div>
        </GridLayout>
      </div>

      <nav aria-label="Outils" className="ui-dock absolute left-1/2 -translate-x-1/2 bottom-[max(14px,env(safe-area-inset-bottom))] flex gap-4 px-4 pt-2.5 pb-2 rounded-[26px]">
        {(narrow ? APPS.slice(0, 4) : APPS).map(a => <AppIcon key={a.href} a={a} />)}
      </nav>
      {modeles && <Dispositions layout={layout} avant={avant} onClose={() => setModeles(false)} onChoisir={(l, nom) => { choisir(l); setModeles(false); setEditing(false); scroller.current?.scrollTo({ top: 0 }); toast(`Disposition : ${nom}`); }} />}
      {recherche && <Recherche chantiers={chantiers} clients={clients} materiel={materiel} chiffrages={chiffrages} mails={feeds.mails ?? []} notes={notes.items} points={veille.points} onWidget={ouvrir} today={today} onClose={() => setRecherche(false)} />}
    </div>
  );
}
