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
  { i: 'chantiers', x: 0, y: 0, w: 10, h: 8, minW: 6, minH: 5 },
  { i: 'agenda', x: 10, y: 0, w: 8, h: 8, minW: 5, minH: 5 },
  { i: 'live', x: 18, y: 0, w: 6, h: 8, minW: 4, minH: 4 },
  { i: 'relances', x: 0, y: 8, w: 8, h: 8, minW: 5, minH: 4 },
  { i: 'mails', x: 8, y: 8, w: 10, h: 8, minW: 5, minH: 4 },
  { i: 'compta', x: 18, y: 8, w: 6, h: 8, minW: 4, minH: 4 },
  { i: 'materiel', x: 0, y: 16, w: 8, h: 8, minW: 5, minH: 4 },
  { i: 'notes', x: 8, y: 16, w: 10, h: 8, minW: 4, minH: 4 },
  { i: 'reseaux', x: 18, y: 16, w: 6, h: 8, minW: 5, minH: 4 },
];

// Bump when the grid resolution changes so older saved arrangements do not override the new defaults
const LAYOUT_VERSION = 5;
type LayoutMode = 'libre' | 'pousser';

// Phone: like an iPhone home screen, two small tiles side by side then full-width ones
const PHONE: [string, number, number][] = [
  ['live', 12, 5], ['compta', 12, 5], ['chantiers', 24, 7], ['agenda', 24, 7], ['relances', 24, 7],
  ['mails', 24, 8], ['materiel', 24, 7], ['notes', 24, 7], ['reseaux', 24, 7],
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
import { Radio, HardHat, Wrench, Euro, PhoneCall, CalendarDays, CalendarRange, Mail, Plus, Trash2, StickyNote, Share2, X, Inbox, SlidersHorizontal } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useChantiers } from '../../hooks/useChantiers';
import { useLiveSessions } from '../../hooks/useLiveSessions';
import { useMateriel } from '../../hooks/useMateriel';
import { useRelances } from '../../hooks/useRelances';
import { fetchAllChantierSessions } from '../../hooks/useSuiviSessions';
import type { SuiviSession } from '../../types/suivi';
import { computeBilling } from '../../lib/billing';
import { estimateEnd } from '../../lib/estimateEnd';
import { etatEffectif } from '../../lib/materielStats';
import { getEffectiveEtat } from '../../lib/etat';
import Segmented from '../ui/Segmented';
import KeyForm from '../ui/KeyForm';
import NotesWidget from './NotesWidget';
import ReseauxWidget from './ReseauxWidget';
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

const eur = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €`;

// Icon badge colours, from the iOS system palette
const TONES = {
  orange: 'from-[#FFB340] to-[#FF9500]', green: 'from-[#5DDB7C] to-[#30B853]', indigo: 'from-[#7D7AFF] to-[#5856D6]',
  purple: 'from-[#D07BF5] to-[#AF52DE]', blue: 'from-[#4DA3FF] to-[#007AFF]', red: 'from-[#FF6961] to-[#FF3B30]',
  yellow: 'from-[#FFDD55] to-[#FFC400]', teal: 'from-[#5AC8FA] to-[#1E9BE0]', pink: 'from-[#FF6F8E] to-[#FF2D55]',
  gray: 'from-[#A5ADA9] to-[#7B8580]',
} as const;
type Tone = keyof typeof TONES;

const MUTED = 'text-[#56635D]';
const FIELD = 'min-w-0 bg-black/[0.06] text-[#1C1C1E] placeholder:text-[#6B7671] text-base sm:text-sm rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A6CFF]/40';

// A widget: the tile shows the essentials, a tap opens a sheet with everything and the actions.
// While arranging, the tile itself is the drag handle and its content is inert.
function Card({ title, icon: Icon, children, detail, href, linkLabel, tone, count, editing }: {
  title: string; icon: typeof Radio; children: React.ReactNode; detail: React.ReactNode;
  href?: string; linkLabel?: string; tone: Tone; count?: number; editing: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const onTile = (e: React.MouseEvent) => {
    if (!editing && !(e.target as HTMLElement).closest('button, a, input, form')) setOpen(true);
  };
  return (
    <>
      <section onClick={onTile} className={`dash-tile h-full rounded-[24px] p-4 flex flex-col min-h-0 text-[#1C1C1E] ${editing ? 'widget-handle cursor-move select-none touch-none' : 'cursor-pointer active:scale-[.985]'}`}>
        <header className="flex items-center gap-2 mb-2.5 flex-shrink-0">
          <span className={`w-6 h-6 rounded-[7px] bg-gradient-to-b ${TONES[tone]} text-white flex items-center justify-center flex-shrink-0`}><Icon size={13} strokeWidth={2.4} /></span>
          <h2 className="flex-1 min-w-0 text-[13px] font-semibold tracking-tight">
            <button type="button" disabled={editing} onClick={() => setOpen(true)} className="block w-full text-left truncate">{title}</button>
          </h2>
          {!!count && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E0231C] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">{count}</span>}
        </header>
        <div className={`dash-fade flex-1 min-h-0 overflow-hidden ${editing ? 'pointer-events-none' : ''}`}>{children}</div>
      </section>
      {open && createPortal(
        <div className="dash-font dash-backdrop fixed inset-0 z-[700] bg-black/30 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-6" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
            className="dash-sheet w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[#F6F9F7] text-[#1C1C1E] shadow-2xl">
            <header className="flex items-center gap-3 px-5 pt-5 pb-4 flex-shrink-0">
              <span className={`w-9 h-9 rounded-[10px] bg-gradient-to-b ${TONES[tone]} text-white flex items-center justify-center`}><Icon size={18} strokeWidth={2.2} /></span>
              <h2 className="text-xl font-bold tracking-tight flex-1">{title}</h2>
              {href && <a href={href} className="px-3.5 py-1.5 rounded-full bg-[#0A6CFF] text-white text-sm font-medium">{linkLabel ?? 'Ouvrir'}</a>}
              <button onClick={() => setOpen(false)} aria-label="Fermer" className="w-9 h-9 rounded-full bg-black/[0.07] flex items-center justify-center text-[#4A5751]"><X size={17} /></button>
            </header>
            <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-8">{detail}</div>
          </div>
        </div>, document.body)}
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

function Stat({ value, label, tone = '' }: { value: string; label: string; tone?: string }) {
  return (
    <div className="flex-1 rounded-2xl bg-black/[0.04] px-3 py-3">
      <p className={`text-xl font-bold tabular-nums tracking-tight ${tone}`}>{value}</p>
      <p className={`text-xs ${MUTED}`}>{label}</p>
    </div>
  );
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

const APPS: { href: string; label: string; icon: typeof Radio; tone: Tone }[] = [
  { href: '#suivi', label: 'Suivi', icon: Radio, tone: 'orange' },
  { href: '#planning', label: 'Planning', icon: CalendarRange, tone: 'blue' },
  { href: '#materiel', label: 'Matériel', icon: Wrench, tone: 'gray' },
  { href: '#gestion', label: 'Gestion', icon: Inbox, tone: 'indigo' },
];

const GRID_CSS = `
.dash-font { font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, system-ui, sans-serif; }
.dash-wall { background: radial-gradient(90% 70% at 12% 0%, #F4F8EC 0%, transparent 60%), radial-gradient(80% 80% at 100% 10%, #C3DFEA 0%, transparent 60%), linear-gradient(170deg, #DCEBE1 0%, #B4D3C2 60%, #93BDA8 100%); }
.dash-tile { background: rgba(255,255,255,.74); -webkit-backdrop-filter: blur(24px) saturate(1.5); backdrop-filter: blur(24px) saturate(1.5); box-shadow: 0 1px 2px rgba(20,50,35,.06), 0 10px 28px -14px rgba(20,50,35,.35); transition: transform .2s ease, background-color .2s ease; }
.dash-fade { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent); }
.dash-dock { background: rgba(255,255,255,.5); -webkit-backdrop-filter: blur(24px) saturate(1.6); backdrop-filter: blur(24px) saturate(1.6); box-shadow: 0 14px 34px -14px rgba(20,50,35,.5); }
.dash-backdrop { animation: dash-in .18s ease-out; }
.dash-sheet { animation: dash-up .28s cubic-bezier(.2,.8,.2,1); }
@keyframes dash-in { from { opacity: 0 } }
@keyframes dash-up { from { transform: translateY(28px) scale(.98); opacity: 0 } }
.dash-grid .react-grid-placeholder { background: rgba(10,108,255,.18) !important; border-radius: 24px; opacity: 1 !important; }
.dash-grid .react-grid-item.react-draggable-dragging, .dash-grid .react-grid-item.resizing { z-index: 50; transition: none; }
.dash-grid .react-grid-item.react-draggable-dragging > section { transform: scale(1.02); box-shadow: 0 28px 60px -20px rgba(20,50,35,.6); }
.dash-edit .dash-tile { outline: 2px solid rgba(10,108,255,.35); outline-offset: -2px; }
.dash-grid .react-resizable-handle { touch-action: none; background-image: none !important; }
.dash-grid .react-resizable-handle::after { border-color: transparent !important; }
.dash-grid .react-resizable-handle-se { width: 30px; height: 30px; }
.dash-grid .react-resizable-handle-se::after { right: 9px; bottom: 9px; width: 11px; height: 11px; border-right: 3px solid #0A6CFF !important; border-bottom: 3px solid #0A6CFF !important; border-radius: 0 0 9px 0; }
@media (prefers-reduced-motion: reduce) { .dash-backdrop, .dash-sheet { animation: none } .dash-tile, .dash-grid .react-grid-item { transition: none } }
`;

export default function Dashboard() {
  const { chantiers } = useChantiers();
  const { liveSessions } = useLiveSessions();
  const { items: materiel } = useMateriel();
  const { items: relances, add: addRelance, update: updateRelance, remove: removeRelance } = useRelances();
  const [sessionsParChantier, setSessionsParChantier] = useState<Record<string, SuiviSession[]>>({});

  const enCours = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'en_cours'), [chantiers]);

  // Finished chantiers stay in the billing total: that is when the invoice is due
  const aFacturerTermines = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'termine' && c.facturation), [chantiers]);
  const suivis = useMemo(() => [...enCours, ...aFacturerTermines], [enCours, aFacturerTermines]);
  const aVenir = useMemo(() => chantiers
    .filter(c => getEffectiveEtat(c) === 'a_venir' && c.status !== 'refuse' && c.status !== 'annule')
    .sort((a, b) => a.dateDebut.localeCompare(b.dateDebut)).slice(0, 6), [chantiers]);

  // All sessions of each followed chantier (not just the 50 most recent), for billing and estimates
  useEffect(() => {
    let cancelled = false;
    Promise.all(suivis.map(async c => [c.id, await fetchAllChantierSessions(c.id)] as const))
      .then(pairs => { if (!cancelled) setSessionsParChantier(Object.fromEntries(pairs)); })
      .catch(() => { /* offline — keep last */ });
    return () => { cancelled = true; };
  }, [suivis]);

  const lignes = useMemo(() => enCours.map(c => {
    const ss = sessionsParChantier[c.id] ?? [];
    const billing = computeBilling(c, ss);
    const fin = c.dureeEstimeeH ? estimateEnd(ss, c.dureeEstimeeH, new Set(c.joursOff ?? [])) : null;
    const pct = c.dureeEstimeeH ? Math.min(100, (billing.heuresFaites / c.dureeEstimeeH) * 100) : null;
    return { c, billing, fin, pct };
  }), [enCours, sessionsParChantier]);

  const factures = useMemo(() => suivis.map(c => ({ c, billing: computeBilling(c, sessionsParChantier[c.id] ?? []) })), [suivis, sessionsParChantier]);
  const totaux = useMemo(() => factures.reduce((a, l) => ({
    facturable: a.facturable + l.billing.facturable,
    facture: a.facture + l.billing.facture,
    aFacturer: a.aFacturer + l.billing.aFacturer,
  }), { facturable: 0, facture: 0, aFacturer: 0 }), [factures]);

  const nonUtil = useMemo(() => materiel.filter(m => etatEffectif(m) === 'non_utilisable'), [materiel]);
  const bloquants = useMemo(() => materiel.flatMap(m => m.taches.filter(t => !t.fait && t.bloquant).map(t => ({ m, t }))), [materiel]);

  const relancesOuvertes = useMemo(() => relances.filter(r => r.statut !== 'fait')
    .sort((a, b) => (a.dateRappel ?? '9999').localeCompare(b.dateRappel ?? '9999')), [relances]);

  const feeds = useFeeds();
  const { items: notes } = useNotes();
  const [editing, setEditing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { layout, save: saveLayout, reset: resetLayout, mode: layoutMode, setMode: setLayoutMode } = useLayout();
  const [nouvClient, setNouvClient] = useState('');
  const [nouvSujet, setNouvSujet] = useState('');
  const [nouvDate, setNouvDate] = useState('');
  const ajouterRelance = async () => {
    if (!nouvClient.trim() || !nouvSujet.trim()) return;
    await addRelance({ client: nouvClient.trim(), sujet: nouvSujet.trim(), dateRappel: nouvDate || undefined, statut: 'a_faire', creeLe: new Date().toISOString() });
    setNouvClient(''); setNouvSujet(''); setNouvDate('');
  };
  const today = format(new Date(), 'yyyy-MM-dd');
  const narrow = useNarrow();
  const rowHeight = useRowHeight(scroller, narrow);
  const arranging = editing && !narrow;
  // Libre: the dropped or resized widget is clamped; push mode keeps the grid's own vertical compaction
  const onStop = (l: Layout[], _old: Layout, item: Layout) => saveLayout(layoutMode === 'libre' ? clampDropped(l, item.i) : l);

  const enRetard = (r: { dateRappel?: string }) => !!r.dateRappel && r.dateRappel < today;
  const operationnels = materiel.filter(m => etatEffectif(m) === 'operationnel').length;
  const nonLus = (feeds.mails ?? []).filter(m => m.unseen).length;
  const evenements = feeds.agenda ?? [];
  const facturePct = totaux.facturable > 0 ? Math.min(100, (totaux.facture / totaux.facturable) * 100) : 0;
  const texteRappel = (r: { dateRappel?: string; statut: string }) =>
    `${r.dateRappel ? `${enRetard(r) ? 'En retard · ' : ''}${format(new Date(`${r.dateRappel}T00:00`), 'd MMM', { locale: fr })}` : 'Sans date'}${r.statut === 'en_attente' ? ' · en attente' : ''}`;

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
    <div className={`dash-font dash-wall fixed inset-0 flex flex-col text-[#1C1C1E] ${arranging ? 'dash-edit' : ''}`}>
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
        {!narrow && (
          <button onClick={() => setEditing(e => !e)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${editing ? 'bg-[#0A6CFF] text-white' : 'bg-white/60 hover:bg-white/80'}`}>
            {editing ? 'Terminé' : <><SlidersHorizontal size={14} /> Organiser</>}
          </button>
        )}
      </header>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-8 pt-1 pb-28">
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

          <div key="compta">
            <Card title="À facturer" icon={Euro} tone="indigo" href="#suivi" linkLabel="Ouvrir le suivi" editing={arranging}
              detail={<>
                <div className="flex flex-wrap gap-2 mb-4">
                  <Stat value={eur(totaux.facturable)} label="Gagné" /><Stat value={eur(totaux.facture)} label="Facturé" /><Stat value={eur(totaux.aFacturer)} label="Reste à facturer" />
                </div>
                <ul className="divide-y divide-black/[0.07]">
                  {factures.map(({ c, billing }) => (
                    <li key={c.id} className="flex justify-between gap-3 py-2.5 text-sm"><span className="truncate">{c.nom}</span><span className="font-semibold tabular-nums whitespace-nowrap">{eur(billing.aFacturer)}</span></li>
                  ))}
                </ul>
                <p className={`text-xs ${MUTED} mt-3`}>Chantiers en cours et terminés, d'après les tarifs saisis dans Suivi, Facturation. Les factures Henrri ne sont pas reliées.</p>
              </>}>
              <p className="text-2xl font-bold tracking-tight tabular-nums truncate">{eur(totaux.aFacturer)}</p>
              <div className="h-1.5 rounded-full bg-black/[0.08] my-2 overflow-hidden"><div className="h-full rounded-full bg-[#5856D6]" style={{ width: `${facturePct}%` }} /></div>
              <p className={`text-xs ${MUTED} tabular-nums`}>{eur(totaux.facture)} facturés sur {eur(totaux.facturable)}</p>
            </Card>
          </div>

          <div key="relances">
            <Card title="Relances" icon={PhoneCall} tone="purple" count={relancesOuvertes.filter(enRetard).length} editing={arranging}
              detail={<>
                <form onSubmit={e => { e.preventDefault(); ajouterRelance(); }} className="grid grid-cols-2 gap-2 mb-4">
                  <input value={nouvClient} onChange={e => setNouvClient(e.target.value)} placeholder="Client" className={FIELD} />
                  <input value={nouvSujet} onChange={e => setNouvSujet(e.target.value)} placeholder="Sujet (devis, appel…)" className={FIELD} />
                  <input type="date" aria-label="Date de rappel" value={nouvDate} onChange={e => setNouvDate(e.target.value)} className={FIELD} />
                  <button disabled={!nouvClient.trim() || !nouvSujet.trim()} className="flex items-center justify-center gap-1 rounded-xl bg-[#0A6CFF] text-white text-sm font-semibold disabled:opacity-40"><Plus size={14} />Ajouter</button>
                </form>
                {relancesOuvertes.length === 0 && <Empty>Rien à relancer</Empty>}
                <ul className="divide-y divide-black/[0.07]">
                  {relancesOuvertes.map(r => (
                    <li key={r.id} className="flex items-center gap-3 py-2.5">
                      <button onClick={() => updateRelance(r.id, { statut: 'fait' })} aria-label={`Marquer ${r.client} comme fait`} className="w-6 h-6 rounded-full border-2 border-[#9AA5A0] hover:border-[#34C759] flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{r.client}</p>
                        <p className={`text-xs ${MUTED}`}>{r.sujet}</p>
                        <p className={`text-xs ${enRetard(r) ? 'text-[#C4001A] font-medium' : MUTED}`}>{texteRappel(r)}</p>
                      </div>
                      <button onClick={() => updateRelance(r.id, { statut: r.statut === 'en_attente' ? 'a_faire' : 'en_attente' })} className="text-xs font-medium text-[#0A5BD6] px-1 py-2">{r.statut === 'en_attente' ? 'Reprendre' : 'En attente'}</button>
                      <button onClick={() => removeRelance(r.id)} aria-label="Supprimer" className="p-2 text-[#7B8580] hover:text-[#C4001A]"><Trash2 size={15} /></button>
                    </li>
                  ))}
                </ul>
              </>}>
              {relancesOuvertes.length === 0 ? <Empty>Rien à relancer</Empty> : (
                <ul>
                  {relancesOuvertes.map(r => (
                    <li key={r.id} className="flex items-start gap-2.5 py-1.5">
                      <button onClick={() => updateRelance(r.id, { statut: 'fait' })} aria-label={`Marquer ${r.client} comme fait`} className="w-5 h-5 mt-0.5 rounded-full border-2 border-[#9AA5A0] hover:border-[#34C759] flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[13px] truncate"><span className="font-semibold">{r.client}</span> <span className={MUTED}>{r.sujet}</span></p>
                        <p className={`text-xs ${enRetard(r) ? 'text-[#C4001A]' : MUTED}`}>{texteRappel(r)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div key="materiel">
            <Card title="Matériel" icon={Wrench} tone="gray" href="#materiel" linkLabel="Ouvrir le matériel" editing={arranging}
              detail={<>
                <div className="flex gap-2 mb-4">
                  <Stat value={String(operationnels)} label="Opérationnels" /><Stat value={String(nonUtil.length)} label="Non utilisables" /><Stat value={String(bloquants.length)} label="Réparations bloquantes" tone={bloquants.length ? 'text-[#C4001A]' : ''} />
                </div>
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
              detail={<FeedBody feed={feeds} kind="agenda" empty="Rien de prévu dans les 7 jours">
                {evenements.map((a, i) => (
                  <div key={i}>
                    {(i === 0 || !isSameDay(new Date(a.start), new Date(evenements[i - 1].start))) && <h3 className="text-sm font-bold mt-4 first:mt-0 mb-1">{jour(new Date(a.start))}</h3>}
                    <p className="flex gap-3 py-2 text-sm border-l-[3px] border-[#FF3B30] pl-3 mb-1.5"><span className={`w-16 tabular-nums ${MUTED}`}>{heure(a.start)}</span><span className="flex-1">{a.title}</span></p>
                  </div>
                ))}
              </FeedBody>}>
              <div className="flex gap-4 h-full">
                <div className="flex-shrink-0">
                  <p className="text-[11px] font-bold uppercase text-[#C4001A]">{format(new Date(), 'EEE', { locale: fr })}</p>
                  <p className="text-4xl font-light tracking-tight leading-none tabular-nums">{format(new Date(), 'd')}</p>
                </div>
                <div className="flex-1 min-w-0">
                  <FeedBody feed={feeds} kind="agenda" empty="Rien de prévu dans les 7 jours">
                    {evenements.map((a, i) => (
                      <div key={i} className="border-l-[3px] border-[#FF3B30] pl-2.5 mb-2">
                        <p className="text-[13px] font-medium truncate">{a.title}</p>
                        <p className={`text-xs ${MUTED} truncate`}>{jour(new Date(a.start))} · {heure(a.start)}</p>
                      </div>
                    ))}
                  </FeedBody>
                </div>
              </div>
            </Card>
          </div>

          <div key="notes">
            <Card title="Notes" icon={StickyNote} tone="yellow" editing={arranging} detail={<NotesWidget />}>
              {notes.length === 0 ? <Empty>Touche pour écrire une note</Empty> : (
                <div className="grid grid-cols-2 gap-2">
                  {notes.map(n => <p key={n.id} style={{ backgroundColor: n.couleur }} className="rounded-xl px-3 py-2 text-[13px] leading-snug line-clamp-3 min-h-[52px]">{n.texte}</p>)}
                </div>
              )}
            </Card>
          </div>

          <div key="reseaux">
            <Card title="Réseaux sociaux" icon={Share2} tone="pink" href="#gestion" linkLabel="Préparer un post" editing={arranging} detail={<ReseauxWidget />}>
              <ReseauxWidget compact />
            </Card>
          </div>

          <div key="mails">
            <Card title="Mails" icon={Mail} tone="teal" href="#gestion" linkLabel="Ouvrir la gestion" count={nonLus} editing={arranging}
              detail={<FeedBody feed={feeds} kind="mails" empty="Aucun mail"><ul className="divide-y divide-black/[0.07]">{(feeds.mails ?? []).map(mailRow)}</ul></FeedBody>}>
              <FeedBody feed={feeds} kind="mails" empty="Aucun mail"><ul>{(feeds.mails ?? []).map(mailRow)}</ul></FeedBody>
            </Card>
          </div>
        </GridLayout>
      </div>

      <nav className="dash-dock absolute left-1/2 -translate-x-1/2 bottom-[max(14px,env(safe-area-inset-bottom))] flex gap-4 sm:gap-5 px-4 pt-2.5 pb-2 rounded-[26px]">
        {APPS.map(({ href, label, icon: Icon, tone }) => (
          <a key={href} href={href} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
            <span className={`w-12 h-12 rounded-[13px] bg-gradient-to-b ${TONES[tone]} text-white flex items-center justify-center shadow-md`}><Icon size={24} strokeWidth={1.9} /></span>
            <span className="text-[11px] font-medium text-[#25332D]">{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
