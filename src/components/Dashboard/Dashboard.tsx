import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import RGL, { WidthProvider, type Layout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

const GridLayout = WidthProvider(RGL);

// Grid: 24 fine columns, rows of 18 px. Widgets can be placed anywhere, overlap, or push each other.
const COLS = 24;

// Default arrangement: three bands of eight rows, which fill one screen (see useRowHeight)
const ROWS = 24;
const GAP = 14;
const DEFAULT_LAYOUT: Layout[] = [
  { i: 'actions', x: 0, y: 0, w: 8, h: 16, minW: 5, minH: 5 },
  { i: 'chantiers', x: 8, y: 0, w: 9, h: 8, minW: 6, minH: 5 },
  { i: 'agenda', x: 17, y: 0, w: 7, h: 8, minW: 5, minH: 5 },
  { i: 'mails', x: 8, y: 8, w: 9, h: 8, minW: 5, minH: 4 },
  { i: 'compta', x: 17, y: 8, w: 7, h: 8, minW: 4, minH: 4 },
  { i: 'live', x: 0, y: 16, w: 4, h: 8, minW: 4, minH: 4 },
  { i: 'meteo', x: 4, y: 16, w: 4, h: 8, minW: 4, minH: 4 },
  { i: 'materiel', x: 8, y: 16, w: 5, h: 8, minW: 4, minH: 4 },
  { i: 'notes', x: 13, y: 16, w: 6, h: 8, minW: 4, minH: 4 },
  { i: 'reseaux', x: 19, y: 16, w: 5, h: 8, minW: 4, minH: 4 },
];

// Bump when the grid resolution changes so older saved arrangements do not override the new defaults
const LAYOUT_VERSION = 6;
type LayoutMode = 'libre' | 'pousser';

// Phone: like an iPhone home screen, two small tiles side by side then full-width ones
const PHONE: [string, number, number][] = [
  ['actions', 24, 11], ['live', 12, 6], ['meteo', 12, 6], ['chantiers', 24, 7], ['agenda', 24, 7],
  ['compta', 24, 7], ['mails', 24, 8], ['materiel', 24, 6], ['notes', 24, 6], ['reseaux', 24, 6],
];
const PHONE_LAYOUT: Layout[] = (() => {
  let x = 0, y = 0;
  return PHONE.map(([i, w, h]) => {
    const l = { i, x, y, w, h };
    x += w;
    if (x >= COLS) { x = 0; y += h; }
    return l;
  });
})();

// Row height that makes the default arrangement fill the visible area exactly
function useRowHeight(ref: React.RefObject<HTMLDivElement | null>, narrow: boolean) {
  const [h, setH] = useState(18);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const free = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      setH(narrow ? 18 : Math.max(9, Math.min(34, (free - (ROWS - 1) * GAP) / ROWS)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, narrow]);
  return h;
}

// Free mode: a dropped widget may start at most GAP_ROWS below the lowest other widget, so it cannot leave an empty gap
const GAP_ROWS = 3;
function clampDropped(layout: Layout[], id: string): Layout[] {
  const lowest = layout.reduce((m, o) => (o.i === id ? m : Math.max(m, o.y + o.h)), 0);
  const maxY = lowest + GAP_ROWS;
  return layout.map(l => (l.i === id && l.y > maxY ? { ...l, y: maxY } : l));
}

// Free mode "Ranger": moves each widget up to the highest row where it overlaps no widget already placed above it
function compactUp(layout: Layout[]): Layout[] {
  const placed: Layout[] = [];
  const moved = new Map<string, Layout>();
  const hits = (a: Layout, b: Layout) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const l of [...layout].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let y = 0;
    while (y < l.y && placed.some(p => hits({ ...l, y }, p))) y++;
    const out = { ...l, y };
    placed.push(out);
    moved.set(l.i, out);
  }
  return layout.map(l => moved.get(l.i) ?? l);
}

// True below 720 px wide (phone); the grid is then shown as a single column
function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 720);
  useEffect(() => {
    const f = () => setNarrow(window.innerWidth < 720);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return narrow;
}

// Saved arrangement (Firestore config/dashboard), filled with defaults for any new widget
function useLayout() {
  const [layout, setLayout] = useState<Layout[]>(DEFAULT_LAYOUT);
  const [mode, setModeState] = useState<LayoutMode>('pousser');
  useEffect(() => onSnapshot(doc(db, 'config', 'dashboard'), snap => {
    const data = snap.data();
    if (data?.mode === 'pousser' || data?.mode === 'libre') setModeState(data.mode);
    const saved = data?.layout as Layout[] | undefined;
    if (!saved?.length || data?.layoutVersion !== LAYOUT_VERSION) return;
    const byId = new Map(saved.map(l => [l.i, l]));
    setLayout(DEFAULT_LAYOUT.map(d => ({ ...d, ...(byId.get(d.i) ?? {}), minW: d.minW, minH: d.minH })));
  }, () => { /* offline */ }), []);
  const save = useCallback((next: Layout[]) => {
    setLayout(next);
    setDoc(doc(db, 'config', 'dashboard'), { layoutVersion: LAYOUT_VERSION, layout: next.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })) }, { merge: true }).catch(() => undefined);
  }, []);
  const setMode = useCallback((m: LayoutMode) => {
    setModeState(m);
    setDoc(doc(db, 'config', 'dashboard'), { mode: m }, { merge: true }).catch(() => undefined);
  }, []);
  const reset = useCallback(() => save(DEFAULT_LAYOUT), [save]);
  return { layout, save, reset, mode, setMode };
}
import { format, isSameDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Radio, HardHat, Wrench, CalendarDays, Mail, StickyNote, Share2, SlidersHorizontal, ReceiptEuro, Search, ListChecks, CloudSun, AlarmClock, Check, ChevronRight } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { useLiveSessions } from '../../hooks/useLiveSessions';
import { useMateriel } from '../../hooks/useMateriel';
import { useRelances } from '../../hooks/useRelances';
import { usePosts } from '../../hooks/usePosts';
import { useChiffrages, useClients, useDelai, useSessionsDe, useToday } from '../../hooks/useMetier';
import { computeBilling } from '../../lib/billing';
import { estimateEnd } from '../../lib/estimateEnd';
import { etatEffectif } from '../../lib/materielStats';
import { getEffectiveEtat } from '../../lib/etat';
import { aTraiter, type ActionItem } from '../../lib/actions';
import { chantiersAFacturer, lignesFactures, plusJours } from '../../lib/factures';
import { regrouper } from '../../lib/clients';
import { DEPOT_LAT, DEPOT_LON } from '../../lib/constants';
import Segmented from '../ui/Segmented';
import KeyForm from '../ui/KeyForm';
import { Badge, eur, Kpi, MUTED, Pill, Sheet, toast, toastError, type Tone } from '../ui/kit';
import { lienCalendrier } from '../../lib/connexion';
import RelancesPanel from '../Gestion/RelancesPanel';
import NotesWidget from './NotesWidget';
import ReseauxWidget from './ReseauxWidget';
import MeteoWidget from './MeteoWidget';
import Recherche from './Recherche';
import { APPS } from './tools';
import { useNotes } from '../../hooks/useNotes';
import { fetchMails, fetchAgenda, getDashboardKey, setDashboardKey, type MailItem, type AgendaItem } from '../../lib/dashboardApi';

// Loads mails and agenda, refreshes every 5 minutes; asks for the key once
function useFeeds() {
  const [key, setKey] = useState(getDashboardKey());
  const [attempt, setAttempt] = useState(0); // retry even when the same key is typed again
  const [mails, setMails] = useState<MailItem[] | null>(null);
  const [agenda, setAgenda] = useState<AgendaItem[] | null>(null);
  const [mailsErr, setMailsErr] = useState<string | null>(null);
  const [agendaErr, setAgendaErr] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    let stale = false; // ignore answers obtained with a previous key
    const text = (e: unknown) => e instanceof Error ? e.message : 'erreur';
    // Loaded separately: a broken agenda must not hide the mails
    const load = () => {
      fetchMails().then(m => { if (!stale) { setMails(m.items); setMailsErr(null); } }).catch(e => { if (!stale) setMailsErr(text(e)); });
      fetchAgenda().then(a => { if (!stale) { setAgenda(a.items); setAgendaErr(null); } }).catch(e => { if (!stale) setAgendaErr(text(e)); });
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => { stale = true; clearInterval(t); };
  }, [key, attempt]);
  const submit = (k: string) => { setDashboardKey(k); setMailsErr(null); setAgendaErr(null); setKey(k.trim()); setAttempt(n => n + 1); };
  return { key, setKey: submit, mails, agenda, mailsErr, agendaErr };
}

function Ring({ pct }: { pct: number }) {
  const r = 16, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="flex-shrink-0 -rotate-90">
      <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth="5" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="#34C759" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className="transition-[stroke-dashoffset] duration-700" />
      <text x="22" y="22" dominantBaseline="central" textAnchor="middle" fill="#1C1C1E" fontSize="11" fontWeight="600" transform="rotate(90 22 22)">{Math.round(v)}</text>
    </svg>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}

// A widget: the tile shows the essentials, a tap opens a sheet with everything and the actions.
// While arranging, the tile itself is the drag handle and its content is inert.
function Card({ title, icon: Icon, children, detail, href, linkLabel, tone, count, editing }: {
  title: string; icon: typeof HardHat; children: React.ReactNode; detail: React.ReactNode;
  href?: string; linkLabel?: string; tone: Tone; count?: number; editing: boolean;
}) {
  const [open, setOpen] = useState(false);
  const onTile = (e: React.MouseEvent) => {
    if (!editing && !(e.target as HTMLElement).closest('button, a, input, form')) setOpen(true);
  };
  return (
    <>
      <section onClick={onTile} className={`dash-tile ui-tile h-full rounded-[24px] p-4 flex flex-col min-h-0 text-[#1C1C1E] ${editing ? 'widget-handle cursor-move select-none touch-none' : 'cursor-pointer active:scale-[.985]'}`}>
        <header className="flex items-center gap-2 mb-2.5 flex-shrink-0">
          <Badge icon={Icon} tone={tone} size={24} />
          <h2 className="flex-1 min-w-0 text-[13px] font-semibold tracking-tight">
            <button type="button" disabled={editing} onClick={() => setOpen(true)} className="block w-full text-left truncate">{title}</button>
          </h2>
          {!!count && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E0231C] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">{count}</span>}
        </header>
        <div className={`dash-fade flex-1 min-h-0 overflow-hidden ${editing ? 'pointer-events-none' : ''}`}>{children}</div>
      </section>
      {open && <Sheet title={title} icon={Icon} tone={tone} onClose={() => setOpen(false)} actions={href && <a href={href} className="px-3.5 py-2 rounded-full bg-[#0A6CFF] text-white text-sm font-semibold whitespace-nowrap">{linkLabel ?? 'Ouvrir'}</a>}>{detail}</Sheet>}
    </>
  );
}

// Shows a feed, or asks for the patron key (first time, or when the server refuses it)
function FeedBody({ feed, kind, empty, children }: { feed: ReturnType<typeof useFeeds>; kind: 'mails' | 'agenda'; empty: string; children: React.ReactNode }) {
  const err = kind === 'mails' ? feed.mailsErr : feed.agendaErr;
  if (!feed.key || err === 'clé invalide') return <KeyForm light error={feed.key ? err : null} onSubmit={feed.setKey} />;
  if (err) return <p className="text-[#C4001A] text-[13px]">{err}</p>;
  if (feed[kind] === null) return <p className={`${MUTED} text-[13px]`}>Chargement…</p>;
  return feed[kind].length ? <>{children}</> : <p className={`${MUTED} text-[13px]`}>{empty}</p>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className={`${MUTED} text-[13px]`}>{children}</p>;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function heure(iso: string): string {
  const d = new Date(iso);
  return d.getHours() === 0 && d.getMinutes() === 0 ? 'Journée' : format(d, 'HH:mm');
}
function jour(d: Date): string {
  const demain = new Date(); demain.setDate(demain.getDate() + 1);
  return isSameDay(d, new Date()) ? "Aujourd'hui" : isSameDay(d, demain) ? 'Demain' : cap(format(d, 'EEEE d MMMM', { locale: fr }));
}

// The private address to add once to the phone's calendar
function LienCalendrier() {
  const [lien, setLien] = useState('');
  const obtenir = async () => { try { setLien(await lienCalendrier()); } catch (e) { toastError(e instanceof Error ? e.message : 'Lien indisponible'); } };
  return (
    <div className="mt-5 rounded-2xl bg-black/[0.04] p-4 text-sm">
      <p className="font-semibold">Tes chantiers dans le calendrier du téléphone</p>
      {lien ? <><p className={`text-xs ${MUTED} mt-1 mb-2.5`}>Ce lien est privé : ne le donne qu'à qui peut voir tes chantiers.</p>
        <div className="flex flex-wrap gap-2"><a href={lien.replace(/^https/, 'webcal')} className="px-4 py-2 rounded-full bg-[#0A6CFF] text-white font-semibold">Ajouter au calendrier</a><button onClick={() => navigator.clipboard.writeText(lien).then(() => toast('Lien copié'), () => toastError('Copie refusée par le navigateur'))} className="px-4 py-2 rounded-full bg-black/[0.07] font-semibold">Copier le lien</button></div></>
        : <button onClick={obtenir} className="mt-2 px-4 py-2 rounded-full bg-black/[0.07] font-semibold">Obtenir le lien privé</button>}
    </div>
  );
}

const POINT = ['bg-[#E0231C]', 'bg-[#FF9500]', 'bg-[#0A6CFF]'];

function AppIcon({ a: { href, label, icon: Icon, tone } }: { a: typeof APPS[number] }) {
  return (
    <a href={href} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
      <span className="rounded-[13px] shadow-md"><Badge icon={Icon} tone={tone} size={48} /></span>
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
.dash-edit .dash-tile { outline: 2px solid rgba(10,108,255,.35); outline-offset: -2px; }
.dash-grid .react-resizable-handle { touch-action: none; background-image: none !important; }
.dash-grid .react-resizable-handle::after { border-color: transparent !important; }
.dash-grid .react-resizable-handle-se { width: 30px; height: 30px; }
.dash-grid .react-resizable-handle-se::after { right: 9px; bottom: 9px; width: 11px; height: 11px; border-right: 3px solid #0A6CFF !important; border-bottom: 3px solid #0A6CFF !important; border-radius: 0 0 9px 0; }
@media (prefers-reduced-motion: reduce) { .dash-tile, .dash-grid .react-grid-item { transition: none } }
`;

export default function Dashboard() {
  const { chantiers } = useChantiers();
  const { liveSessions } = useLiveSessions();
  const { items: materiel } = useMateriel();
  const { items: relances } = useRelances();
  const { items: posts } = usePosts();
  const { items: fiches } = useClients();
  const { items: chiffrages } = useChiffrages();
  const today = useToday();
  const delaiDe = useDelai(fiches);

  const enCours = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'en_cours'), [chantiers]);

  // Finished chantiers stay in the billing total: that is when the invoice is due
  const aFacturerTermines = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'termine' && c.facturation), [chantiers]);
  const suivis = useMemo(() => [...enCours, ...aFacturerTermines], [enCours, aFacturerTermines]);
  const aVenir = useMemo(() => chantiers
    .filter(c => getEffectiveEtat(c) === 'a_venir' && c.status !== 'refuse' && c.status !== 'annule')
    .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)).slice(0, 6), [chantiers]);

  // All sessions of each followed chantier, for billing and estimates
  const sessionsParChantier = useSessionsDe(suivis);

  const lignes = useMemo(() => enCours.map(c => {
    const ss = sessionsParChantier[c.id] ?? [];
    const billing = computeBilling(c, ss);
    const fin = c.dureeEstimeeH ? estimateEnd(ss, c.dureeEstimeeH, new Set(c.joursOff ?? [])) : null;
    const pct = c.dureeEstimeeH ? Math.min(100, (billing.heuresFaites / c.dureeEstimeeH) * 100) : null;
    return { c, billing, fin, pct };
  }), [enCours, sessionsParChantier]);

  // Money: work done and not invoiced, invoices sent and not paid
  const factures = useMemo(() => lignesFactures(chantiers, today, delaiDe), [chantiers, today, delaiDe]);
  const facturableDe = useCallback((c: typeof chantiers[number]) => (c.facturation?.prorata && sessionsParChantier[c.id] ? computeBilling(c, sessionsParChantier[c.id]).facturable : undefined), [sessionsParChantier]);
  const aFacturer = useMemo(() => chantiersAFacturer(chantiers, today, facturableDe), [chantiers, today, facturableDe]);
  const argent = useMemo(() => ({
    facturer: aFacturer.reduce((a, x) => a + x.reste, 0),
    retard: factures.filter(l => l.statut === 'retard').reduce((a, l) => a + l.reste, 0),
    pointer: factures.filter(l => l.statut === 'verifier').reduce((a, l) => a + l.reste, 0),
    attente: factures.filter(l => l.statut === 'attente').reduce((a, l) => a + l.reste, 0),
  }), [aFacturer, factures]);

  const [masques, setMasques] = useState<Record<string, string>>({});
  useEffect(() => onSnapshot(doc(db, 'config', 'dashboard'), s => setMasques(s.data()?.masques ?? {}), () => undefined), []);
  const actions = useMemo(() => aTraiter({ chantiers, materiel, relances, posts, chiffrages, today, facturableDe, delaiDe }).filter(a => !(masques[a.id] > today)), [chantiers, materiel, relances, posts, chiffrages, today, facturableDe, delaiDe, masques]);
  // Hidden for a week; ids that have expired are dropped at the same time
  const reporter = (a: ActionItem) => setDoc(doc(db, 'config', 'dashboard'), { masques: { ...Object.fromEntries(Object.entries(masques).filter(([, d]) => d > today)), [a.id]: plusJours(today, 7) } }, { mergeFields: ['masques'] }).catch(() => toastError('Report impossible. Vérifie la connexion.'));
  const clients = useMemo(() => regrouper(chantiers, fiches, factures, today), [chantiers, fiches, factures, today]);
  const contexte = useMemo(() => ({ chantiers, clients, materiel, today }), [chantiers, clients, materiel, today]);

  const nonUtil = useMemo(() => materiel.filter(m => etatEffectif(m) === 'non_utilisable'), [materiel]);
  const bloquants = useMemo(() => materiel.flatMap(m => m.taches.filter(t => !t.fait && t.bloquant).map(t => ({ m, t }))), [materiel]);

  const feeds = useFeeds();
  const { items: notes } = useNotes();
  const [editing, setEditing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { layout, save: saveLayout, reset: resetLayout, mode: layoutMode, setMode: setLayoutMode } = useLayout();
  const [recherche, setRecherche] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setRecherche(true); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  const narrow = useNarrow();
  const rowHeight = useRowHeight(scroller, narrow);
  const arranging = editing && !narrow;
  // Libre: the dropped or resized widget is clamped; push mode keeps the grid's own vertical compaction
  const onStop = (l: Layout[], _old: Layout, item: Layout) => saveLayout(layoutMode === 'libre' ? clampDropped(l, item.i) : l);

  const operationnels = materiel.filter(m => etatEffectif(m) === 'operationnel').length;
  const nonLus = (feeds.mails ?? []).filter(m => m.unseen).length;
  // Google agenda + starts and ends of the confirmed jobs over the next 7 days
  const evenements = useMemo(() => {
    const fin = plusJours(today, 7), dans = (d: string) => d >= today && d <= fin;
    const ch = chantiers.filter(c => c.status === 'confirme').flatMap(c => [
      ...(dans(c.dateDebut) ? [{ title: `Début : ${c.nom}`, start: `${c.dateDebut}T00:00:00`, chantier: true }] : []),
      ...(dans(c.dateFin) && getEffectiveEtat(c) !== 'termine' ? [{ title: `Fin prévue : ${c.nom}`, start: `${c.dateFin}T00:00:00`, chantier: true }] : []),
    ]);
    const rap = relances.filter(r => r.statut !== 'fait' && r.dateRappel && dans(r.dateRappel)).map(r => ({ title: `Rappeler ${r.client}`, start: `${r.dateRappel}T00:00:00`, chantier: true }));
    return [...(feeds.agenda ?? []).map(a => ({ ...a, chantier: false })), ...ch, ...rap].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }, [feeds.agenda, chantiers, relances, today]);
  const lieuMeteo = enCours.find(c => c.latitude != null && c.longitude != null);
  const agendaVide = <Empty>Rien de prévu dans les 7 jours</Empty>;
  const agendaPied = (!feeds.key || feeds.agendaErr === 'clé invalide') ? <div className="mt-4"><KeyForm light error={feeds.key ? feeds.agendaErr : null} onSubmit={feeds.setKey} /></div> : feeds.agendaErr ? <p className="text-xs text-[#C4001A] mt-3">Google Agenda : {feeds.agendaErr}</p> : null;

  const chantierRow = ({ c, billing, fin, pct }: typeof lignes[number]) => (
    <li key={c.id} className="flex items-center gap-3 py-1.5">
      {pct != null ? <Ring pct={pct} /> : <div className="w-11 h-11 rounded-full bg-black/[0.06] flex-shrink-0" />}
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-semibold tracking-tight truncate">{c.nom}</p>
        <p className={`text-xs ${MUTED} tabular-nums truncate`}>{billing.heuresFaites.toFixed(0)} h{c.dureeEstimeeH ? ` sur ${c.dureeEstimeeH}` : ''}{fin ? ` · fin vers le ${format(fin.date, 'd MMM', { locale: fr })}` : ''}</p>
      </div>
    </li>
  );
  const chantiersBody = lignes.length ? <ul>{lignes.map(chantierRow)}</ul> : aVenir.length === 0 ? <Empty>Aucun chantier en cours</Empty> : (
    <>
      <p className={`text-xs font-medium ${MUTED} mb-1`}>Aucun en cours. À venir :</p>
      <ul>
        {aVenir.map(c => (
          <li key={c.id} className="flex items-baseline gap-3 py-1.5 text-[13px]">
            <span className={`w-14 flex-shrink-0 tabular-nums ${MUTED}`}>{format(new Date(`${c.dateDebut}T00:00`), 'd MMM', { locale: fr })}</span>
            <span className="font-medium truncate">{c.nom}</span>
            {c.status === 'potentiel' && <span className={`text-xs ${MUTED}`}>potentiel</span>}
          </li>
        ))}
      </ul>
    </>
  );
  const liveRow = (l: typeof liveSessions[number]) => (
    <li key={l.sessionId} className="py-1">
      <p className="text-2xl font-bold tracking-tight tabular-nums">{(l.dureeMinutes / 60).toFixed(1)} h</p>
      <p className="text-[13px] truncate"><span className="inline-block w-2 h-2 rounded-full bg-[#FF9500] mr-1.5 animate-pulse" />{l.chantierNom}</p>
    </li>
  );
  const mailRow = (m: MailItem, i: number) => (
    <li key={i} className="flex gap-2 py-1.5">
      <span className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${m.unseen ? 'bg-[#0A6CFF]' : ''}`} />
      <div className="flex-1 min-w-0">
        <p className="flex gap-2 text-[13px]"><span className={`flex-1 truncate ${m.unseen ? 'font-semibold' : ''}`}>{m.from}</span>
          <span className={`text-xs ${MUTED} tabular-nums`}>{m.date ? format(new Date(m.date), isSameDay(new Date(m.date), new Date()) ? 'HH:mm' : 'dd/MM') : ''}</span></p>
        <p className={`text-xs ${MUTED} truncate`}>{m.subject}</p>
      </div>
    </li>
  );

  return (
    <div className={`ui ui-wall fixed inset-0 flex flex-col text-[#1C1C1E] ${arranging ? 'dash-edit' : ''}`}>
      <style>{GRID_CSS}</style>
      <header className="px-5 sm:px-8 pt-5 pb-3 flex-shrink-0 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{greeting()}</h1>
          <p className="text-[#40504A] text-sm">{cap(format(new Date(), 'EEEE d MMMM', { locale: fr }))}</p>
        </div>
        {arranging && (
          <div className="flex items-center gap-2">
            <Segmented<LayoutMode> light value={layoutMode} onChange={setLayoutMode}
              options={[{ value: 'pousser', label: 'Pousser les autres' }, { value: 'libre', label: 'Libre' }]} />
            {layoutMode === 'libre' && (
              <button onClick={() => saveLayout(compactUp(layout))} title="Remonter les widgets vers le haut, sans chevauchement" className="px-3 py-1.5 rounded-full bg-white/60 text-xs font-medium">Ranger</button>
            )}
            <button onClick={resetLayout} className="px-3 py-1.5 rounded-full bg-white/60 text-xs font-medium">Disposition d'origine</button>
          </div>
        )}
        {!arranging && (
          <button onClick={() => setRecherche(true)} className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 hover:bg-white/80 text-sm font-medium text-[#40504A]"><Search size={15} /><span className="hidden sm:inline">Rechercher</span><kbd className="hidden lg:inline text-[11px] font-sans text-[#56635D] bg-black/[0.06] rounded px-1.5 py-0.5">⌘ K</kbd></button>
        )}
        {!narrow && (
          <button onClick={() => setEditing(e => !e)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${editing ? 'bg-[#0A6CFF] text-white' : 'bg-white/60 hover:bg-white/80'}`}>
            {editing ? 'Terminé' : <><SlidersHorizontal size={14} /> Organiser</>}
          </button>
        )}
      </header>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-8 pt-1 pb-28">
        {narrow && <nav aria-label="Autres outils" className="grid grid-cols-4 gap-2 mb-4 mt-1">{APPS.slice(4).map(a => <AppIcon key={a.href} a={a} />)}</nav>}
        <GridLayout className="dash-grid" layout={narrow ? PHONE_LAYOUT : layout} cols={COLS} rowHeight={rowHeight} margin={[GAP, GAP]} containerPadding={[0, 0]}
          isDraggable={arranging} isResizable={arranging} preventCollision={false}
          compactType={!narrow && layoutMode === 'pousser' ? 'vertical' : null}
          draggableHandle=".widget-handle" resizeHandles={['n', 'e', 's', 'w', 'ne', 'nw', 'sw', 'se']}
          onDragStop={onStop} onResizeStop={onStop}>

          <div key="live">
            <Card title="En direct" icon={Radio} tone="orange" href="#suivi" linkLabel="Ouvrir le suivi" editing={arranging}
              detail={liveSessions.length ? <ul>{liveSessions.map(liveRow)}</ul> : <Empty>Aucune session en cours. Elle apparaîtra ici dès qu'un enregistrement démarre.</Empty>}>
              {liveSessions.length ? <ul>{liveSessions.map(liveRow)}</ul> : <Empty>Aucune session en cours</Empty>}
            </Card>
          </div>

          <div key="chantiers">
            <Card title="Chantiers en cours" icon={HardHat} tone="green" href="#suivi" linkLabel="Ouvrir le suivi" editing={arranging}
              detail={chantiersBody}>
              {chantiersBody}
            </Card>
          </div>

          <div key="actions">
            <Card title="À traiter" icon={ListChecks} tone="blue" count={actions.filter(a => a.urgence < 2).length} editing={arranging}
              detail={<>
                {actions.length ? <ul className="divide-y divide-black/[0.07] mb-6">{actions.map(a => (
                  <li key={a.id} className="flex items-center gap-2 py-1">
                    <a href={a.href} className="flex-1 min-w-0 flex items-center gap-3 py-2"><span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${POINT[a.urgence]}`} /><span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold">{a.titre}</span><span className={`block text-xs ${MUTED}`}>{a.detail}</span></span><ChevronRight size={16} className="text-[#7B8580] flex-shrink-0" /></a>
                    <button onClick={() => reporter(a)} aria-label={`Reporter d'une semaine : ${a.titre}`} title="Reporter d'une semaine" className="p-2.5 rounded-full text-[#56635D] hover:bg-black/[0.06]"><AlarmClock size={16} /></button>
                  </li>))}</ul> : <p className={`text-sm ${MUTED} mb-6`}>Tout est à jour.</p>}
                <h3 className="font-bold mb-2">Rappels</h3><RelancesPanel />
              </>}>
              {actions.length === 0 ? <div className="h-full flex flex-col items-center justify-center text-center gap-2"><span className="w-11 h-11 rounded-full bg-[#34C759]/20 text-[#14803A] flex items-center justify-center"><Check size={22} /></span><p className="font-semibold text-sm">Tout est à jour</p></div> : (
                <ul>{actions.map(a => (
                  <li key={a.id}><a href={a.href} className="flex items-start gap-2.5 py-2"><span className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${POINT[a.urgence]}`} /><span className="min-w-0"><span className="block text-[13px] font-semibold leading-snug line-clamp-2">{a.titre}</span><span className={`block text-xs ${MUTED} truncate`}>{a.detail}</span></span></a></li>))}</ul>)}
            </Card>
          </div>

          <div key="meteo">
            <Card title="Météo" icon={CloudSun} tone="teal" editing={arranging} detail={<MeteoWidget lat={lieuMeteo?.latitude ?? DEPOT_LAT} lon={lieuMeteo?.longitude ?? DEPOT_LON} lieu={lieuMeteo?.nom ?? 'Tortefontaine'} />}>
              <MeteoWidget compact lat={lieuMeteo?.latitude ?? DEPOT_LAT} lon={lieuMeteo?.longitude ?? DEPOT_LON} lieu={lieuMeteo?.nom ?? 'Tortefontaine'} />
            </Card>
          </div>

          <div key="compta">
            <Card title="Factures" icon={ReceiptEuro} tone="indigo" href="#factures" linkLabel="Ouvrir les factures" editing={arranging}
              detail={<>
                <div className="grid grid-cols-3 gap-2 mb-4"><Kpi label="À facturer" value={eur(argent.facturer)} /><Kpi label="En retard" value={eur(argent.retard)} tone={argent.retard ? 'text-[#C4001A]' : ''} /><Kpi label="En attente" value={eur(argent.attente)} /></div>
                {lignes.some(l => l.billing.facturable > 0) && <><h3 className="text-sm font-bold mb-1">Chantiers en cours</h3><ul className="divide-y divide-black/[0.07] mb-4">{lignes.filter(l => l.billing.facturable > 0).map(({ c, billing }) => <li key={c.id} className="flex justify-between gap-3 py-2.5 text-sm"><span className="min-w-0"><span className="block font-medium truncate">{c.nom}</span><span className={`text-xs ${MUTED}`}>{eur(billing.facturable)} gagnés, {eur(billing.facture)} facturés</span></span><span className="font-semibold tabular-nums whitespace-nowrap">{billing.aFacturer < -1 ? `${eur(-billing.aFacturer)} d'avance` : eur(billing.aFacturer)}</span></li>)}</ul></>}
                {aFacturer.length > 0 && <><h3 className="text-sm font-bold mb-1">Terminés, à facturer</h3><ul className="divide-y divide-black/[0.07]">{aFacturer.map(x => <li key={x.chantier.id} className="flex justify-between gap-3 py-2.5 text-sm"><span className="truncate">{x.chantier.nom}</span><span className="font-semibold tabular-nums">{eur(x.reste)}</span></li>)}</ul></>}
              </>}>
              <p className="text-2xl font-bold tracking-tight tabular-nums truncate">{eur(argent.facturer)}</p>
              <p className={`text-xs ${MUTED}`}>à facturer</p>
              <div className="mt-2.5 space-y-1.5 text-[13px] tabular-nums">
                <p className="flex justify-between gap-2"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#E0231C]" />En retard</span><b className={argent.retard ? 'text-[#C4001A]' : ''}>{eur(argent.retard)}</b></p>
                <p className="flex justify-between gap-2"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#0A6CFF]" />En attente</span><b>{eur(argent.attente)}</b></p>
                {argent.pointer > 0 && <p className="flex justify-between gap-2"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#FF9500]" />À pointer</span><b>{eur(argent.pointer)}</b></p>}
              </div>
            </Card>
          </div>

          <div key="materiel">
            <Card title="Matériel" icon={Wrench} tone="gray" href="#materiel" linkLabel="Ouvrir le matériel" editing={arranging}
              detail={<>
                <div className="grid grid-cols-3 gap-2 mb-4"><Kpi label="Opérationnels" value={String(operationnels)} /><Kpi label="Non utilisables" value={String(nonUtil.length)} /><Kpi label="Bloquants" value={String(bloquants.length)} tone={bloquants.length ? 'text-[#C4001A]' : ''} /></div>
                <ul className="divide-y divide-black/[0.07]">
                  {bloquants.map(({ m, t }) => <li key={`${m.id}-${t.id}`} className="py-2.5 text-sm"><p className="font-semibold">{m.nom}</p><p className={`text-xs ${MUTED}`}>{t.texte}</p></li>)}
                </ul>
                {bloquants.length === 0 && <Empty>Aucune réparation bloquante</Empty>}
              </>}>
              {materiel.length === 0 ? <Empty>Aucun engin enregistré</Empty> : <>
                <p className="mb-1.5"><span className="text-2xl font-bold tracking-tight tabular-nums">{operationnels}</span><span className={`text-[13px] ${MUTED}`}> opérationnels sur {materiel.length}</span></p>
                <ul>
                  {bloquants.map(({ m, t }) => (
                    <li key={`${m.id}-${t.id}`} className="flex items-center gap-2 py-1 text-[13px]"><span className="w-2 h-2 rounded-full bg-[#FF3B30] flex-shrink-0" /><span className="truncate"><span className="font-medium">{m.nom}</span> <span className={MUTED}>{t.texte}</span></span></li>
                  ))}
                </ul>
              </>}
            </Card>
          </div>

          <div key="agenda">
            <Card title="Agenda" icon={CalendarDays} tone="red" editing={arranging}
              detail={<>{evenements.length === 0 && agendaVide}
                {evenements.map((a, i) => (
                  <div key={i}>
                    {(i === 0 || !isSameDay(new Date(a.start), new Date(evenements[i - 1].start))) && <h3 className="text-sm font-bold mt-4 first:mt-0 mb-1">{jour(new Date(a.start))}</h3>}
                    <p className="flex items-center gap-3 py-2 text-sm"><span className={`w-2.5 h-2.5 rounded-full ${a.chantier ? 'bg-[#34C759]' : 'bg-[#FF3B30]'}`} /><span className={`w-16 tabular-nums ${MUTED}`}>{heure(a.start)}</span><span className="flex-1">{a.title}</span>{!a.chantier && <Pill>Google</Pill>}</p>
                  </div>
                ))}<LienCalendrier />{agendaPied}</>}>
              <div className="flex gap-4 h-full">
                <div className="flex-shrink-0">
                  <p className="text-[11px] font-bold uppercase text-[#C4001A]">{format(new Date(), 'EEE', { locale: fr })}</p>
                  <p className="text-4xl font-light tracking-tight leading-none tabular-nums">{format(new Date(), 'd')}</p>
                </div>
                <div className="flex-1 min-w-0">
                  {evenements.length === 0 && agendaVide}
                  {evenements.map((a, i) => (
                    <div key={i} className="flex gap-2 mb-2"><span className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${a.chantier ? 'bg-[#34C759]' : 'bg-[#FF3B30]'}`} /><div className="min-w-0"><p className="text-[13px] font-medium truncate">{a.title}</p><p className={`text-xs ${MUTED} truncate`}>{jour(new Date(a.start))}{heure(a.start) !== 'Journée' && `, ${heure(a.start)}`}</p></div></div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div key="notes">
            <Card title="Notes" icon={StickyNote} tone="yellow" editing={arranging} detail={<NotesWidget ctx={contexte} />}>
              {notes.length === 0 ? <Empty>Touche pour écrire une note</Empty> : (
                <div className="grid grid-cols-2 gap-2">
                  {notes.map(n => <p key={n.id} style={{ backgroundColor: n.couleur }} className="rounded-xl px-3 py-2 text-[13px] leading-snug line-clamp-3 min-h-[52px]">{n.texte}</p>)}
                </div>
              )}
            </Card>
          </div>

          <div key="reseaux">
            <Card title="Réseaux sociaux" icon={Share2} tone="pink" href="#gestion/reseaux" linkLabel="Préparer un post" editing={arranging} detail={<ReseauxWidget />}>
              <ReseauxWidget compact />
            </Card>
          </div>

          <div key="mails">
            <Card title="Mails" icon={Mail} tone="teal" href="#gestion" linkLabel="Lire et répondre" count={nonLus} editing={arranging}
              detail={<FeedBody feed={feeds} kind="mails" empty="Aucun mail"><ul className="divide-y divide-black/[0.07]">{(feeds.mails ?? []).map(mailRow)}</ul></FeedBody>}>
              <FeedBody feed={feeds} kind="mails" empty="Aucun mail"><ul>{(feeds.mails ?? []).map(mailRow)}</ul></FeedBody>
            </Card>
          </div>
        </GridLayout>
      </div>

      <nav aria-label="Outils" className="ui-dock absolute left-1/2 -translate-x-1/2 bottom-[max(14px,env(safe-area-inset-bottom))] flex gap-4 px-4 pt-2.5 pb-2 rounded-[26px]">
        {(narrow ? APPS.slice(0, 4) : APPS).map(a => <AppIcon key={a.href} a={a} />)}
      </nav>
      {recherche && <Recherche chantiers={chantiers} clients={clients} materiel={materiel} chiffrages={chiffrages} mails={feeds.mails ?? []} notes={notes} today={today} onClose={() => setRecherche(false)} />}
    </div>
  );
}
