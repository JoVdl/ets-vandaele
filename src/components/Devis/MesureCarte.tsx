import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Pentagon, Search, Spline, Trash2, Undo2 } from 'lucide-react';
import type { Mesure } from '../../lib/chiffrage';
import { areaM2, distanceM } from '../../lib/geo';
import { geocodeSearch, type GeoResult } from '../../lib/geocoder';
import { Button, FIELD, MUTED, num, toastError } from '../ui/kit';

const longueur = (p: Mesure['p'], ferme: boolean) => p.reduce((a, q, i) => { const n = p[i + 1] ?? (ferme && p.length > 2 ? p[0] : null); return n ? a + distanceM(q.lat, q.lng, n.lat, n.lng) : a; }, 0);
export interface Totaux { surfaceM2: number; perimetreM: number; ligneM: number; lat?: number; lng?: number }
export function totaux(m: Mesure[]): Totaux {
  const s = m.filter(x => x.t === 'surface' && x.p.length > 2), l = m.filter(x => x.t === 'ligne' && x.p.length > 1), p = (s[0] ?? l[0])?.p;
  return { surfaceM2: Math.round(s.reduce((a, x) => a + areaM2(x.p), 0)), perimetreM: Math.round(s.reduce((a, x) => a + longueur(x.p, true), 0)), ligneM: Math.round(l.reduce((a, x) => a + longueur(x.p, false), 0)), lat: p && p.reduce((a, q) => a + q.lat, 0) / p.length, lng: p && p.reduce((a, q) => a + q.lng, 0) / p.length };
}
const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';

// Aerial view on which a pond is outlined, or a bank measured, one tap per corner. Corners can be dragged afterwards.
export default function MesureCarte({ mesures, centre, onChange, onLieu }: { mesures: Mesure[]; centre?: { lat: number; lng: number }; onChange: (m: Mesure[]) => void; onLieu: (g: GeoResult) => void }) {
  const boite = useRef<HTMLDivElement>(null), carte = useRef<L.Map | null>(null), calque = useRef<L.LayerGroup | null>(null), etat = useRef({ mesures, onChange });
  const [outil, setOutil] = useState<Mesure['t']>('surface'), [encours, setEncours] = useState(false), [q, setQ] = useState(''), [lieux, setLieux] = useState<GeoResult[]>([]), [busy, setBusy] = useState(false), t = totaux(mesures), mode = useRef({ outil, encours });
  useEffect(() => { etat.current = { mesures, onChange }; mode.current = { outil, encours }; });
  useEffect(() => {
    if (!boite.current) return;
    const p = etat.current.mesures.flatMap(x => x.p), m = L.map(boite.current, { zoomControl: true, attributionControl: true, doubleClickZoom: false }); carte.current = m;
    L.tileLayer(IGN, { maxNativeZoom: 19, maxZoom: 21, attribution: 'IGN' }).addTo(m); calque.current = L.layerGroup().addTo(m);
    if (p.length) m.fitBounds(L.latLngBounds(p.map(x => [x.lat, x.lng])), { padding: [40, 40], maxZoom: 19 }); else m.setView([50.317867, 1.915533], 13);
    m.on('click', e => { // one more corner, on the shape being drawn or on a new one
      const { mesures: l, onChange: f } = etat.current, { outil: o, encours: c } = mode.current, pt = { lat: Math.round(e.latlng.lat * 1e7) / 1e7, lng: Math.round(e.latlng.lng * 1e7) / 1e7 }, d = l[l.length - 1];
      f(c && d?.t === o ? [...l.slice(0, -1), { ...d, p: [...d.p, pt] }] : [...l, { t: o, p: [pt] }]); setEncours(true);
    });
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(boite.current);
    return () => { ro.disconnect(); m.remove(); carte.current = null; };
  }, []);
  // The address typed in the form moves the map, as long as nothing is drawn
  useEffect(() => { if (centre && !etat.current.mesures.length) carte.current?.setView([centre.lat, centre.lng], 17); }, [centre?.lat, centre?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const g = calque.current; if (!g) return; g.clearLayers();
    mesures.forEach((x, i) => {
      const pts = x.p.map(z => [z.lat, z.lng] as [number, number]), c = x.t === 'surface' ? '#FFD400' : '#00E5FF', forme = x.t === 'surface' && pts.length > 2 ? L.polygon(pts, { color: c, weight: 3, fillOpacity: 0.22 }) : L.polyline(pts, { color: c, weight: 4 });
      forme.options.interactive = false; forme.addTo(g);
      x.p.forEach((z, k) => L.marker([z.lat, z.lng], { draggable: true, icon: L.divIcon({ className: '', html: `<div style="width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid ${c};box-shadow:0 1px 4px rgba(0,0,0,.5)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(g)
        .on('dragend', e => { const ll = (e.target as L.Marker).getLatLng(); etat.current.onChange(etat.current.mesures.map((y, a) => (a === i ? { ...y, p: y.p.map((w, b) => (b === k ? { lat: ll.lat, lng: ll.lng } : w)) } : y))); }));
      const val = x.t === 'surface' ? pts.length > 2 && `${num(Math.round(areaM2(x.p)))} m²` : pts.length > 1 && `${num(Math.round(longueur(x.p, false)))} m`;
      if (val) L.marker(L.latLngBounds(pts).getCenter(), { interactive: false, icon: L.divIcon({ className: '', html: `<div style="transform:translate(-50%,-50%);display:inline-block;white-space:nowrap;background:rgba(0,0,0,.72);color:#fff;font:700 13px system-ui;padding:3px 8px;border-radius:9px">${val}</div>`, iconSize: [0, 0] }) }).addTo(g);
    });
  }, [mesures]);
  const chercher = async (e: React.FormEvent) => { e.preventDefault(); if (!q.trim()) return; setBusy(true); const r = await geocodeSearch(q, 5).catch(() => []); setBusy(false); if (!r.length) { toastError('Lieu introuvable'); return; } if (r.length === 1) aller(r[0]); else setLieux(r); };
  const aller = (g: GeoResult) => { setLieux([]); setQ(g.shortName || g.displayName); carte.current?.setView([g.lat, g.lon], 17); onLieu(g); };
  const ici = () => navigator.geolocation?.getCurrentPosition(p => carte.current?.setView([p.coords.latitude, p.coords.longitude], 18), () => toastError('Position indisponible'), { enableHighAccuracy: true, timeout: 12000 });
  const annuler = () => { const d = mesures[mesures.length - 1]; if (d) { onChange(d.p.length > 1 ? [...mesures.slice(0, -1), { ...d, p: d.p.slice(0, -1) }] : mesures.slice(0, -1)); setEncours(d.p.length > 1); } };
  const choisir = (o: Mesure['t']) => { setOutil(o); setEncours(false); }, d = mesures[mesures.length - 1], fini = encours && d && d.p.length > (d.t === 'surface' ? 2 : 1);
  return (
    <div>
      <form onSubmit={chercher} className="flex gap-2 mb-2"><div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Commune ou adresse de l'étang" aria-label="Chercher un lieu" className={`${FIELD} !pl-9`} /></div><Button type="submit" disabled={busy}>Aller</Button><Button icon={LocateFixed} aria-label="Ma position" onClick={ici} /></form>
      {lieux.length > 0 && <ul className="mb-2 rounded-2xl bg-white/80 divide-y divide-black/[0.07]">{lieux.map(g => <li key={`${g.lat}${g.lon}`}><button type="button" onClick={() => aller(g)} className="w-full text-left px-3.5 py-2.5 text-sm">{g.displayName}</button></li>)}</ul>}
      <div className="flex flex-wrap gap-1.5 mb-2">{([['surface', 'Plan d\'eau', Pentagon], ['ligne', 'Longueur de berge', Spline]] as const).map(([o, n, I]) => <button key={o} type="button" aria-pressed={outil === o} onClick={() => choisir(o)} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold ${outil === o ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}><I size={15} />{n}</button>)}<span className="flex-1" />{mesures.length > 0 && <><Button icon={Undo2} onClick={annuler}>Annuler le point</Button><Button icon={Trash2} aria-label="Tout effacer" onClick={() => { onChange([]); setEncours(false); }} /></>}</div>
      <div ref={boite} role="application" aria-label="Vue aérienne pour mesurer" className="h-[360px] sm:h-[420px] rounded-2xl overflow-hidden z-0 relative" style={{ cursor: 'crosshair' }} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2.5 text-sm">{t.surfaceM2 > 0 && <span>Surface <b className="tabular-nums">{num(t.surfaceM2)} m²</b></span>}{t.perimetreM > 0 && <span>Tour <b className="tabular-nums">{num(t.perimetreM)} m</b></span>}{t.ligneM > 0 && <span>Berge <b className="tabular-nums">{num(t.ligneM)} m</b></span>}{!mesures.length ? <span className={MUTED}>Touche chaque coin de l'étang. Tu peux ensuite déplacer les points.</span> : fini ? <button type="button" onClick={() => setEncours(false)} className="font-semibold text-[#0A5BD6]">Terminer et en tracer un autre</button> : null}</div>
    </div>
  );
}
