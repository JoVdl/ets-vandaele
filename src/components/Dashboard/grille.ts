// Arrangement of the dashboard: grid sizes, saved positions, phone order
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Layout } from 'react-grid-layout';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { DISPOSITIONS, memeDisposition } from './modeles';

// Grid: 24 fine columns, rows of 18 px. Widgets can be placed anywhere, overlap, or push each other.
export const COLS = 24;

// Default arrangement: three bands of eight rows, which fill one screen (see useRowHeight)
const ROWS = 24;
export const GAP = 14;
const DEFAULT_LAYOUT: Layout[] = [
  { i: 'actions', x: 0, y: 0, w: 7, h: 15, minW: 5, minH: 5 },
  { i: 'notes', x: 0, y: 15, w: 7, h: 9, minW: 4, minH: 4 },
  { i: 'cap', x: 7, y: 0, w: 10, h: 8, minW: 6, minH: 4 },
  { i: 'chantiers', x: 7, y: 8, w: 10, h: 8, minW: 6, minH: 5 },
  { i: 'mails', x: 7, y: 16, w: 10, h: 8, minW: 5, minH: 4 },
  { i: 'agenda', x: 17, y: 0, w: 7, h: 8, minW: 5, minH: 5 },
  { i: 'compta', x: 17, y: 8, w: 7, h: 8, minW: 5, minH: 5 },
  { i: 'meteo', x: 17, y: 16, w: 7, h: 8, minW: 5, minH: 4 },
  // Second band, a scroll below
  { i: 'live', x: 0, y: 24, w: 5, h: 8, minW: 4, minH: 4 },
  { i: 'marches', x: 5, y: 24, w: 9, h: 8, minW: 5, minH: 4 },
  { i: 'materiel', x: 14, y: 24, w: 5, h: 8, minW: 4, minH: 4 },
  { i: 'reseaux', x: 19, y: 24, w: 5, h: 8, minW: 4, minH: 4 },
  { i: 'devis', x: 0, y: 32, w: 11, h: 9, minW: 6, minH: 5 },
  { i: 'robot', x: 11, y: 32, w: 13, h: 9, minW: 6, minH: 5 },
  { i: 'site', x: 0, y: 41, w: 11, h: 10, minW: 4, minH: 4 },
];

// Bump when the grid resolution changes so older saved arrangements do not override the new defaults
const LAYOUT_VERSION = 8;
export type LayoutMode = 'libre' | 'pousser';

// Phone: full-width tiles, the most useful first
const PHONE: [string, number, number][] = [
  ['actions', 24, 13], ['cap', 24, 9], ['robot', 24, 13], ['agenda', 24, 9], ['chantiers', 24, 9], ['meteo', 24, 7], ['compta', 24, 9], ['devis', 24, 10], ['site', 24, 11],
  ['mails', 24, 9], ['notes', 24, 8], ['marches', 24, 9], ['live', 24, 6], ['materiel', 24, 7], ['reseaux', 24, 10],
];
// Upright tablet: two columns, each filled from top to bottom
const TABLET: [string, number, number, number][] = [
  ['actions', 0, 0, 16], ['cap', 12, 0, 9], ['agenda', 12, 9, 10], ['notes', 0, 16, 9], ['chantiers', 12, 19, 10], ['mails', 0, 25, 10],
  ['compta', 12, 29, 9], ['meteo', 0, 35, 8], ['marches', 12, 38, 9], ['materiel', 0, 43, 8], ['live', 12, 47, 7], ['reseaux', 0, 51, 10],
  ['robot', 12, 54, 13], ['devis', 0, 61, 11], ['site', 12, 67, 11],
];
export const TABLET_LAYOUT: Layout[] = TABLET.map(([i, x, y, h]) => ({ i, x, y, w: 12, h }));
export const PHONE_LAYOUT: Layout[] = (() => {
  let x = 0, y = 0;
  return PHONE.map(([i, w, h]) => {
    const l = { i, x, y, w, h };
    x += w;
    if (x >= COLS) { x = 0; y += h; }
    return l;
  });
})();

// Row height that makes the default arrangement fill the visible area exactly
export function useRowHeight(ref: React.RefObject<HTMLDivElement | null>, narrow: boolean) {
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
export function clampDropped(layout: Layout[], id: string): Layout[] {
  const lowest = layout.reduce((m, o) => (o.i === id ? m : Math.max(m, o.y + o.h)), 0);
  const maxY = lowest + GAP_ROWS;
  return layout.map(l => (l.i === id && l.y > maxY ? { ...l, y: maxY } : l));
}

// Free mode "Ranger": moves each widget up to the highest row where it overlaps no widget already placed above it
export function compactUp(layout: Layout[]): Layout[] {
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

// Phone and upright tablet have a fixed arrangement; wider screens use the one the patron chose
export type Ecran = 'tel' | 'tablette' | 'large';
const mesurer = (): Ecran => (typeof window === 'undefined' || window.innerWidth >= 1000 ? 'large' : window.innerWidth < 720 ? 'tel' : 'tablette');
export function useEcran() {
  const [e, setE] = useState<Ecran>(mesurer);
  useEffect(() => {
    const f = () => setE(mesurer());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return e;
}

// While a widget is dragged near the top or the bottom, the page scrolls under it
const BORD = 90;
export function useDefilement(ref: React.RefObject<HTMLDivElement | null>) {
  const etat = useRef<{ x: number; y: number; souris: boolean; image: number; fond: number } | null>(null);
  const arreter = useCallback(() => { if (etat.current) cancelAnimationFrame(etat.current.image); etat.current = null; }, []);
  useEffect(() => {
    // iPad: a system gesture cancels the touch and the grid library ignores it, which leaves the widget stuck in the air
    const lacher = (e: TouchEvent) => { if (etat.current && typeof TouchEvent === 'function') e.target?.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [...e.changedTouches] })); };
    document.addEventListener('touchcancel', lacher);
    return () => { document.removeEventListener('touchcancel', lacher); arreter(); };
  }, [arreter]);
  return useMemo(() => ({ arreter, suivre: (e: MouseEvent | TouchEvent) => {
    const p = 'touches' in e ? e.touches[0] : e; if (!p) return;
    if (etat.current) { etat.current.x = p.clientX; etat.current.y = p.clientY; return; }
    const pas = () => {
      const s = etat.current, el = ref.current; if (!s || !el) return;
      const r = el.getBoundingClientRect(), bas = s.y - (r.bottom - BORD - 40), haut = r.top + BORD - s.y, v = bas > 0 ? Math.min(18, 3 + bas / 6) : haut > 0 ? -Math.min(18, 3 + haut / 6) : 0, avant = el.scrollTop;
      if (v) { el.scrollTop = Math.min(el.scrollTop + v, Math.max(s.fond, avant)); // the grid only follows the pointer when it moves: repeat its last position
        if (el.scrollTop !== avant && s.souris) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: s.x, clientY: s.y })); }
      if (etat.current) etat.current.image = requestAnimationFrame(pas);
    };
    // The grid grows under the dragged widget: stop a little after what existed at the start, or the page would scroll for ever
    const el = ref.current, fond = el ? el.scrollHeight - el.clientHeight + 160 : 0;
    etat.current = { x: p.clientX, y: p.clientY, souris: !('touches' in e), image: requestAnimationFrame(pas), fond };
  } }), [ref, arreter]);
}

// Saved arrangement (Firestore config/dashboard), filled with defaults for any new widget
export function useLayout() {
  const [layout, setLayout] = useState<Layout[]>(DEFAULT_LAYOUT);
  const [mode, setModeState] = useState<LayoutMode>('pousser'), [avant, setAvant] = useState<Layout[] | null>(null);
  useEffect(() => onSnapshot(doc(db, 'config', 'dashboard'), snap => {
    const data = snap.data();
    if (data?.mode === 'pousser' || data?.mode === 'libre') setModeState(data.mode);
    setAvant(data?.layoutVersion === LAYOUT_VERSION && Array.isArray(data?.avant) ? data.avant as Layout[] : null);
    const saved = data?.layout as Layout[] | undefined;
    if (!saved?.length || data?.layoutVersion !== LAYOUT_VERSION) return;
    const byId = new Map(saved.map(l => [l.i, l]));
    // A widget added since goes under the others: the arrangement he chose does not move
    const bas = Math.max(...saved.map(l => l.y + l.h));
    setLayout(DEFAULT_LAYOUT.map(d => ({ ...d, ...(byId.get(d.i) ?? { y: bas }), minW: d.minW, minH: d.minH })));
  }, () => { /* offline */ }), []);
  const save = useCallback((next: Layout[]) => {
    setLayout(next);
    setDoc(doc(db, 'config', 'dashboard'), { layoutVersion: LAYOUT_VERSION, layout: next.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })) }, { merge: true }).catch(() => undefined);
  }, []);
  const setMode = useCallback((m: LayoutMode) => {
    setModeState(m);
    setDoc(doc(db, 'config', 'dashboard'), { mode: m }, { merge: true }).catch(() => undefined);
  }, []);
  // A ready-made arrangement replaces his own, which is kept aside so that he can come back to it
  const choisir = useCallback((next: Layout[]) => {
    if (![DEFAULT_LAYOUT, ...DISPOSITIONS.map(d => d.layout)].some(d => memeDisposition(layout, d))) {
      const mien = layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h }));
      setAvant(mien); setDoc(doc(db, 'config', 'dashboard'), { avant: mien }, { merge: true }).catch(() => undefined);
    }
    save(DEFAULT_LAYOUT.map(d => ({ ...d, ...next.find(l => l.i === d.i) })));
  }, [layout, save]);
  const reset = useCallback(() => save(DEFAULT_LAYOUT), [save]);
  return { layout, save, reset, mode, setMode, avant, choisir };
}
