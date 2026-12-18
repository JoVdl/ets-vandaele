import { useEffect, useMemo, useState, useCallback } from 'react';
import RGL, { WidthProvider, type Layout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

const GridLayout = WidthProvider(RGL);

// Grid: 24 fine columns, rows of 18 px. Widgets can be placed anywhere, overlap, or push each other.
const COLS = 24;

// Default arrangement (≈ one screen at 900 px high)
const DEFAULT_LAYOUT: Layout[] = [
  { i: 'kpi-chantiers', x: 0, y: 0, w: 6, h: 3, minW: 4, minH: 2 },
  { i: 'kpi-heures', x: 6, y: 0, w: 6, h: 3, minW: 4, minH: 2 },
  { i: 'kpi-facturer', x: 12, y: 0, w: 6, h: 3, minW: 4, minH: 2 },
  { i: 'kpi-relances', x: 18, y: 0, w: 6, h: 3, minW: 4, minH: 2 },
  { i: 'live', x: 0, y: 3, w: 6, h: 9, minW: 4, minH: 4 },
  { i: 'chantiers', x: 6, y: 3, w: 10, h: 9, minW: 6, minH: 5 },
  { i: 'compta', x: 16, y: 3, w: 8, h: 9, minW: 4, minH: 4 },
  { i: 'relances', x: 0, y: 12, w: 8, h: 8, minW: 6, minH: 4 },
  { i: 'materiel', x: 8, y: 12, w: 8, h: 8, minW: 6, minH: 4 },
  { i: 'agenda', x: 16, y: 12, w: 8, h: 8, minW: 4, minH: 4 },
  { i: 'notes', x: 0, y: 20, w: 6, h: 7, minW: 4, minH: 3 },
  { i: 'mails', x: 6, y: 20, w: 8, h: 7, minW: 4, minH: 3 },
  { i: 'reseaux', x: 14, y: 20, w: 10, h: 7, minW: 6, minH: 4 },
];

// Bump when the grid resolution changes so older saved arrangements do not override the new defaults
const LAYOUT_VERSION = 4;
type LayoutMode = 'libre' | 'pousser';

// Phone: one column, KPIs two by two; order follows the saved layout, no drag or resize
function stackLayout(layout: Layout[]): Layout[] {
  const sorted = [...layout].sort((a, b) => a.y - b.y || a.x - b.x);
  let y = 0;
  let k = 0;
  const out: Layout[] = [];
  for (const l of sorted) {
    if (l.i.startsWith('kpi-')) {
      out.push({ ...l, x: (k % 2) * 12, y: Math.floor(k / 2) * 4, w: 12, h: 4 });
      k++;
      if (k === 4) y = 8;
    } else {
      out.push({ ...l, x: 0, y, w: COLS, h: Math.max(l.h, 7) });
      y += Math.max(l.h, 7);
    }
  }
  return out;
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
  const [mode, setModeState] = useState<LayoutMode>('libre');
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
import { format } from 'date-fns';
import { Radio, HardHat, Wrench, Euro, PhoneCall, CalendarDays, Mail, Plus, Trash2, StickyNote, Share2, Maximize2, X } from 'lucide-react';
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
import { ETATS } from '../../types/materiel';
import Segmented from '../ui/Segmented';
import NotesWidget from './NotesWidget';
import ReseauxWidget from './ReseauxWidget';
import { fetchMails, fetchAgenda, getDashboardKey, setDashboardKey, type MailItem, type AgendaItem } from '../../lib/dashboardApi';

// Loads mails and agenda, refreshes every 5 minutes; asks for the key once
function useFeeds() {
  const [key, setKey] = useState(getDashboardKey());
  const [mails, setMails] = useState<MailItem[] | null>(null);
  const [agenda, setAgenda] = useState<AgendaItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const load = () => {
      Promise.all([fetchMails(), fetchAgenda()])
        .then(([m, a]) => { setMails(m.items); setAgenda(a.items); setErr(null); })
        .catch(e => setErr(e instanceof Error ? e.message : 'erreur'));
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [key]);
  return { key, setKey: (k: string) => { setDashboardKey(k); setKey(k.trim()); }, mails, agenda, err };
}

function Ring({ pct }: { pct: number }) {
  const r = 16, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="flex-shrink-0 -rotate-90">
      <circle cx="22" cy="22" r={r} fill="none" stroke="#2F4A3F" strokeWidth="4" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="#8DBBA5" strokeWidth="4" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className="transition-[stroke-dashoffset] duration-700" />
      <text x="22" y="22" dominantBaseline="central" textAnchor="middle" fill="#E9EFEB" fontSize="10" fontWeight="600" transform="rotate(90 22 22)">{Math.round(v)}</text>
    </svg>
  );
}

function Kpi({ label, value, hint, tone = 'text-[#F3F7F5]' }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="h-full rounded-3xl bg-[#1B2E25] ring-1 ring-[#2F4A3F] px-5 py-4 flex flex-col justify-center">
      <p className="text-[11px] uppercase tracking-[0.14em] text-[#7FA895]">{label}</p>
      <p className={`mt-1.5 font-['Sora'] text-2xl sm:text-3xl font-semibold tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-[#7FA895]">{hint}</p>}
    </div>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}

const eur = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €`;

// Keeps clicks on header buttons from starting a grid drag (react-draggable listens on mousedown/touchstart)
const NO_DRAG = {
  onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onMouseDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onTouchStart: (e: React.SyntheticEvent) => e.stopPropagation(),
};

function Card({ title, icon: Icon, children, href, accent = 'text-[#7FA895]' }: {
  title: string; icon: typeof Radio; children: React.ReactNode; href?: string; accent?: string;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
    <section className="group h-full rounded-3xl bg-gradient-to-b from-[#213A2F] to-[#1B2E25] ring-1 ring-[#2F4A3F] transition-all duration-300 hover:ring-[#4E7D68] p-4 flex flex-col min-h-0">
      <header className="widget-handle flex items-center gap-2.5 mb-3 cursor-move select-none">
        <span className={`w-7 h-7 rounded-xl bg-[#2A4035] flex items-center justify-center ${accent}`}><Icon size={14} /></span>
        <h2 className="text-[#F3F7F5] text-[13px] font-medium tracking-tight flex-1 truncate">{title}</h2>
        <button {...NO_DRAG} onClick={() => setOpen(true)} title="Agrandir"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7FA895] opacity-0 group-hover:opacity-100 hover:bg-[#2A4035] transition-all"><Maximize2 size={13} /></button>
        {href && <a href={href} {...NO_DRAG} className="text-[11px] text-[#7FA895] hover:text-[#E9EFEB] opacity-0 group-hover:opacity-100 transition-opacity">Ouvrir</a>}
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">{children}</div>
    </section>
    {open && createPortal(
      <div className="fixed inset-0 z-[700] bg-[#0E1914]/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpen(false)}>
        <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-[#1B2E25] ring-1 ring-[#2F4A3F] p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
          <header className="flex items-center gap-2.5 mb-5">
            <span className={`w-8 h-8 rounded-xl bg-[#2A4035] flex items-center justify-center ${accent}`}><Icon size={15} /></span>
            <h2 className="text-[#F3F7F5] text-base font-medium flex-1">{title}</h2>
            <button onClick={() => setOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7FA895] hover:bg-[#2A4035]"><X size={15} /></button>
          </header>
          {children}
        </div>
      </div>, document.body)}
    </>
  );
}

// Shows a feed, or asks for the patron key the first time
function FeedBody({ feed, empty, children }: { feed: ReturnType<typeof useFeeds>; empty: string; children: React.ReactNode }) {
  const [v, setV] = useState('');
  if (!feed.key) return (
    <div className="space-y-2">
      <p className="text-[#7FA895] text-xs">Saisis la clé du tableau de bord (une seule fois sur cet appareil).</p>
      <div className="flex gap-1.5">
        <input value={v} onChange={e => setV(e.target.value)} type="password" placeholder="Clé" className="flex-1 min-w-0 bg-[#2A4035] text-[#E9EFEB] text-xs rounded-lg px-2 py-1.5 border border-[#2F4A3F]" />
        <button onClick={() => v.trim() && feed.setKey(v)} className="px-2.5 rounded-lg bg-[#2A4035] text-[#E9EFEB] text-xs">OK</button>
      </div>
    </div>
  );
  if (feed.err) return <p className="text-red-300 text-xs">{feed.err}</p>;
  if (feed.mails === null && feed.agenda === null) return <p className="text-[#7FA895] text-xs">Chargement…</p>;
  const count = Array.isArray(children) ? children.length : children ? 1 : 0;
  return count ? <>{children}</> : <p className="text-[#7FA895] text-xs">{empty}</p>;
}

const GRID_CSS = `
.dash-grid .react-grid-placeholder { background: rgba(141,187,165,.16) !important; border-radius: 24px; opacity: 1 !important; }
.dash-grid .react-grid-item { transition: transform 200ms ease, width 200ms ease, height 200ms ease; }
.dash-grid .react-grid-item.react-draggable-dragging, .dash-grid .react-grid-item.resizing { z-index: 50; transition: none; }
.dash-grid .react-grid-item.react-draggable-dragging > section { box-shadow: 0 24px 60px -20px rgba(0,0,0,.6); }
.dash-grid .react-resizable-handle { opacity: 0; transition: opacity .2s; }
.dash-grid .react-grid-item:hover .react-resizable-handle { opacity: .7; }
.dash-grid .react-resizable-handle::after { border-color: #8DBBA5 !important; }
`;

export default function Dashboard() {
  const { chantiers } = useChantiers();
  const { liveSessions } = useLiveSessions();
  const { items: materiel } = useMateriel();
  const { items: relances, add: addRelance, update: updateRelance, remove: removeRelance } = useRelances();
  const [sessionsParChantier, setSessionsParChantier] = useState<Record<string, SuiviSession[]>>({});

  const enCours = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'en_cours'), [chantiers]);

  // All sessions of each active chantier (not just the 50 most recent), for billing and estimates
  useEffect(() => {
    let cancelled = false;
    Promise.all(enCours.map(async c => [c.id, await fetchAllChantierSessions(c.id)] as const))
      .then(pairs => { if (!cancelled) setSessionsParChantier(Object.fromEntries(pairs)); })
      .catch(() => { /* offline — keep last */ });
    return () => { cancelled = true; };
  }, [enCours]);

  const lignes = useMemo(() => enCours.map(c => {
    const ss = sessionsParChantier[c.id] ?? [];
    const billing = computeBilling(c, ss);
    const fin = c.dureeEstimeeH ? estimateEnd(ss, c.dureeEstimeeH, new Set(c.joursOff ?? [])) : null;
    const pct = c.dureeEstimeeH ? Math.min(100, (billing.heuresFaites / c.dureeEstimeeH) * 100) : null;
    return { c, billing, fin, pct };
  }), [enCours, sessionsParChantier]);

  const totaux = useMemo(() => lignes.reduce((a, l) => ({
    facturable: a.facturable + l.billing.facturable,
    facture: a.facture + l.billing.facture,
    aFacturer: a.aFacturer + l.billing.aFacturer,
  }), { facturable: 0, facture: 0, aFacturer: 0 }), [lignes]);

  const nonUtil = useMemo(() => materiel.filter(m => etatEffectif(m) === 'non_utilisable'), [materiel]);
  const bloquants = useMemo(() => materiel.flatMap(m => m.taches.filter(t => !t.fait && t.bloquant).map(t => ({ m, t }))), [materiel]);

  const relancesOuvertes = useMemo(() => relances.filter(r => r.statut !== 'fait')
    .sort((a, b) => (a.dateRappel ?? '9999').localeCompare(b.dateRappel ?? '9999')), [relances]);

  const feeds = useFeeds();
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
  const shownLayout = useMemo(() => narrow ? stackLayout(layout) : layout, [narrow, layout]);

  return (
    <div className="fixed inset-0 bg-[#131F19] flex flex-col">
      <style>{GRID_CSS}</style>
      <header className="px-6 sm:px-10 pt-7 pb-5 flex-shrink-0 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-[#7FA895] text-[11px] uppercase tracking-[0.2em]">{format(new Date(), 'EEEE d MMMM yyyy')}</p>
          <h1 className="font-['Sora'] text-[#F3F7F5] text-3xl sm:text-4xl font-semibold tracking-tight mt-1">{greeting()}</h1>
        </div>
        {!narrow && (
          <Segmented<LayoutMode> size="sm" value={layoutMode} onChange={setLayoutMode}
            options={[{ value: 'libre', label: 'Libre' }, { value: 'pousser', label: 'Pousser les autres' }]} />
        )}
        <button onClick={resetLayout} className="px-3 py-1.5 rounded-xl text-[11px] text-[#7FA895] hover:text-[#F3F7F5] hover:bg-[#1B2E25] transition-colors">Réinitialiser</button>
        <nav className="flex gap-1.5 p-1 rounded-2xl bg-[#22352B] ring-1 ring-[#2F4A3F]">
          {[['#planning', 'Plan de charge'], ['#suivi', 'Suivi'], ['#materiel', 'Matériel']].map(([h, l]) => (
            <a key={h} href={h} className="px-3.5 py-1.5 rounded-xl text-xs text-[#7FA895] hover:bg-[#2A4035] hover:text-white transition-colors">{l}</a>
          ))}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-10 pb-10">
        <GridLayout className="dash-grid" layout={shownLayout} cols={COLS} rowHeight={18} margin={[10, 10]} containerPadding={[0, 0]}
          isDraggable={!narrow} isResizable={!narrow} preventCollision={false}
          compactType={!narrow && layoutMode === 'pousser' ? 'vertical' : null}
          draggableHandle=".widget-handle" resizeHandles={['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']}
          onDragStop={(l: Layout[]) => saveLayout(l)} onResizeStop={(l: Layout[]) => saveLayout(l)}>
          <div key="kpi-chantiers"><Kpi label="Chantiers" value={String(lignes.length)} hint="en cours" /></div>
          <div key="kpi-heures"><Kpi label="Heures" value={lignes.reduce((a, l) => a + l.billing.heuresFaites, 0).toFixed(0)} hint="cumulées" /></div>
          <div key="kpi-facturer"><Kpi label="À facturer" value={eur(totaux.aFacturer)} tone="text-[#8DBBA5]" hint={`${eur(totaux.facture)} déjà facturé`} /></div>
          <div key="kpi-relances"><Kpi label="Relances" value={String(relancesOuvertes.length)} hint={`${relancesOuvertes.filter(r => r.dateRappel && r.dateRappel < today).length} en retard`} tone={relancesOuvertes.some(r => r.dateRappel && r.dateRappel < today) ? 'text-red-300' : 'text-[#F3F7F5]'} /></div>


          <div key="live" className="h-full">
            <Card title="En direct" icon={Radio} href="#suivi" accent="text-orange-300">
            {liveSessions.length === 0 ? (
              <p className="text-[#7FA895] text-xs">Aucune session en cours</p>
            ) : liveSessions.map(l => (
              <div key={l.sessionId} className="flex items-center justify-between py-1.5 text-xs">
                <span className="text-[#E9EFEB] truncate"><span className="inline-block w-2 h-2 rounded-full bg-orange-400 mr-2 animate-pulse" />{l.chantierNom}</span>
                <span className="text-[#7FA895] tabular-nums">{(l.dureeMinutes / 60).toFixed(1)} h</span>
              </div>
            ))}
          </Card>
          </div>

          <div key="chantiers" className="h-full">
            <Card title="Chantiers en cours" icon={HardHat} href="#suivi" accent="text-[#8DBBA5]">
            {lignes.length === 0 ? <p className="text-[#7FA895] text-xs">Aucun chantier en cours</p> : lignes.map(({ c, billing, fin, pct }) => (
              <div key={c.id} className="flex items-center gap-3 py-3 border-b border-[#2F4A3F] last:border-0">
                {pct != null ? <Ring pct={pct} /> : <div className="w-11 h-11 rounded-full bg-[#2A4035]" />}
                <div className="flex-1 min-w-0">
                  <p className="text-[#F3F7F5] text-sm font-medium truncate">{c.nom}</p>
                  <p className="text-[11px] text-[#7FA895] tabular-nums">{billing.heuresFaites.toFixed(0)} h sur {c.dureeEstimeeH ?? '—'} · fin {fin ? format(fin.date, 'dd/MM/yy') : '—'}</p>
                </div>
              </div>
            ))}
          </Card>
          </div>

          <div key="compta" className="h-full">
            <Card title="Compta (chantiers en cours)" icon={Euro} href="#planning" accent="text-[#8DBBA5]">
            <div className="grid grid-cols-3 gap-2 text-center mb-3">
              <div className="bg-[#22352B] rounded-xl py-2"><p className="text-[#F3F7F5] text-sm font-bold tabular-nums">{eur(totaux.facturable)}</p><p className="text-[9px] text-[#7FA895] uppercase">gagné</p></div>
              <div className="bg-[#22352B] rounded-xl py-2"><p className="text-[#F3F7F5] text-sm font-bold tabular-nums">{eur(totaux.facture)}</p><p className="text-[9px] text-[#7FA895] uppercase">facturé</p></div>
              <div className="bg-[#8DBBA5]/10 rounded-xl py-2"><p className="text-[#8DBBA5] text-sm font-bold tabular-nums">{eur(totaux.aFacturer)}</p><p className="text-[9px] text-[#8DBBA5] uppercase">à facturer</p></div>
            </div>
            <p className="text-[10px] text-[#7FA895]">Calcul à partir des tarifs saisis dans Suivi (Facturation). Les factures émises par Henrri ne sont pas encore reliées.</p>
          </Card>
          </div>

          <div key="relances" className="h-full">
            <Card title="Relances clients" icon={PhoneCall} accent="text-violet-300">
            <div className="space-y-1.5 mb-3">
              {relancesOuvertes.length === 0 && <p className="text-[#7FA895] text-xs">Rien à relancer</p>}
              {relancesOuvertes.map(r => {
                const enRetard = r.dateRappel && r.dateRappel < today;
                return (
                  <div key={r.id} className="flex items-center gap-2 text-xs py-1">
                    <button onClick={() => updateRelance(r.id, { statut: 'fait' })} title="Marquer fait" className="w-4 h-4 rounded border border-slate-500 flex-shrink-0 hover:border-emerald-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[#F3F7F5] truncate">{r.client} · <span className="text-[#7FA895]">{r.sujet}</span></p>
                      <p className={`text-[10px] ${enRetard ? 'text-red-300' : 'text-[#7FA895]'}`}>
                        {r.dateRappel ? `à rappeler le ${format(new Date(r.dateRappel), 'dd/MM')}${enRetard ? ' (en retard)' : ''}` : 'sans date'}
                        {r.statut === 'en_attente' ? ' · en attente' : ''}
                      </p>
                    </div>
                    <button onClick={() => updateRelance(r.id, { statut: r.statut === 'en_attente' ? 'a_faire' : 'en_attente' })} className="text-[10px] text-[#7FA895] hover:text-white">{r.statut === 'en_attente' ? 'Reprendre' : 'Attente'}</button>
                    <button onClick={() => removeRelance(r.id)} className="text-[#7FA895] hover:text-red-300"><Trash2 size={12} /></button>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input value={nouvClient} onChange={e => setNouvClient(e.target.value)} placeholder="Client" className="bg-[#2A4035] text-[#E9EFEB] text-xs rounded-lg px-2 py-1.5 border border-[#2F4A3F]" />
              <input value={nouvSujet} onChange={e => setNouvSujet(e.target.value)} placeholder="Sujet (ex. devis, appel)" className="bg-[#2A4035] text-[#E9EFEB] text-xs rounded-lg px-2 py-1.5 border border-[#2F4A3F]" />
              <input type="date" value={nouvDate} onChange={e => setNouvDate(e.target.value)} className="bg-[#2A4035] text-[#E9EFEB] text-xs rounded-lg px-2 py-1.5 border border-[#2F4A3F]" />
              <button onClick={ajouterRelance} className="flex items-center justify-center gap-1 rounded-lg bg-[#4E7D68] text-white hover:bg-[#8DBBA5] hover:text-[#131F19] text-xs font-semibold"><Plus size={12} />Ajouter</button>
            </div>
          </Card>
          </div>

          <div key="materiel" className="h-full">
            <Card title="Matériel" icon={Wrench} href="#materiel" accent="text-amber-300">
            <div className="flex gap-2 mb-3 text-center">
              <div className="flex-1 bg-[#22352B] rounded-xl py-2"><p className="text-[#F3F7F5] text-sm font-bold">{materiel.length}</p><p className="text-[9px] text-[#7FA895] uppercase">engins</p></div>
              <div className="flex-1 bg-[#2A4035] rounded-xl py-2"><p className="text-[#F3F7F5] text-sm font-bold">{nonUtil.length}</p><p className="text-[9px] text-[#7FA895] uppercase">non utilisables</p></div>
              <div className="flex-1 bg-red-500/10 rounded-xl py-2"><p className="text-red-300 text-sm font-bold">{bloquants.length}</p><p className="text-[9px] text-red-300 uppercase">bloquants</p></div>
            </div>
            {bloquants.slice(0, 5).map(({ m, t }) => (
              <p key={t.id} className="text-xs text-red-300 truncate py-0.5">⚠ {m.nom} · {t.texte}</p>
            ))}
            {materiel.length > 0 && (
              <p className="text-[10px] text-[#7FA895] mt-2">{materiel.filter(m => etatEffectif(m) === 'operationnel').length} opérationnels · {ETATS.operationnel.label}</p>
            )}
            {materiel.length === 0 && <p className="text-[#7FA895] text-xs">Aucun engin enregistré</p>}
          </Card>
          </div>

          <div key="agenda" className="h-full">
            <Card title="Agenda (7 jours)" icon={CalendarDays} accent="text-sky-300">
            <FeedBody feed={feeds} empty="Rien d'agendé">
              {(feeds.agenda ?? []).map((a, i) => (
                <div key={i} className="py-1.5 border-b border-[#2F4A3F] last:border-0 text-xs">
                  <p className="text-[#F3F7F5] truncate">{a.title}</p>
                  <p className="text-[10px] text-[#7FA895]">{format(new Date(a.start), 'EEE dd/MM HH:mm')}</p>
                </div>
              ))}
            </FeedBody>
          </Card>
          </div>

          <div key="notes" className="h-full">
            <Card title="Notes" icon={StickyNote} accent="text-yellow-300">
            <NotesWidget />
          </Card>
          </div>

          <div key="reseaux" className="h-full">
            <Card title="Réseaux sociaux" icon={Share2} accent="text-pink-300">
            <ReseauxWidget />
          </Card>
          </div>

          <div key="mails" className="h-full">
            <Card title="Derniers mails" icon={Mail} accent="text-rose-300">
            <FeedBody feed={feeds} empty="Aucun mail">
              {(feeds.mails ?? []).map((m, i) => (
                <div key={i} className="py-1.5 border-b border-[#2F4A3F] last:border-0 text-xs">
                  <p className={`truncate ${m.unseen ? 'text-[#F3F7F5] font-semibold' : 'text-[#7FA895]'}`}>{m.subject}</p>
                  <p className="text-[10px] text-[#7FA895] truncate">{m.from} · {m.date ? format(new Date(m.date), 'dd/MM HH:mm') : ''}</p>
                </div>
              ))}
            </FeedBody>
          </Card>
          </div>

        </GridLayout>
      </div>
    </div>
  );
}
