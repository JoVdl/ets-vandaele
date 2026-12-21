import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Polygon, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { format } from 'date-fns';
import type { SuiviSession } from '../../types/suivi';
import type { AlignedRect } from '../../lib/alignedVolumes';
import { HIST_PALETTE } from './incidentUtils';
import EditableZone from './EditableZone';
import { overlapM2 } from '../../lib/alignedVolumes';
import { filterGpsTrack, keepMainCluster } from '../../lib/geo';

// Metric scale bar, so a screenshot of the map shows distances (used to read surfaces from zones)
function ScaleBar() {
  const map = useMap();
  useEffect(() => {
    const control = L.control.scale({ metric: true, imperial: false, maxWidth: 160, position: 'bottomleft' });
    control.addTo(map);
    return () => { control.remove(); };
  }, [map]);
  return null;
}

function FitAll({ bounds }: { bounds: [[number, number], [number, number]] | null }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [30, 30] });
  }, [map, bounds]);
  return null;
}

// All past sessions of a chantier on one map, so zones can be arranged relative to each other.
function Mini({ v, l }: { v: string; l: string }) {
  return (
    <div className="bg-white/[0.04] rounded-lg py-1.5">
      <p className="text-white text-[11px] font-bold tabular-nums">{v}</p>
      <p className="text-slate-500 text-[8px] uppercase">{l}</p>
    </div>
  );
}

export default function ZoneEditor({ sessions, rectOf, isEditable, onSave, onClose }: {
  sessions: SuiviSession[];
  rectOf: (s: SuiviSession) => AlignedRect | undefined;
  isEditable: (id: string) => boolean;
  onSave: (id: string, corners: [number, number][] | null) => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = useMemo(() => sessions
    .map((s, i) => ({ s, i, rect: rectOf(s) }))
    .filter((x): x is { s: SuiviSession; i: number; rect: AlignedRect } => !!x.rect), [sessions, rectOf]);
  const bounds = useMemo<[[number, number], [number, number]] | null>(() => {
    const pts = items.flatMap(x => x.rect.polygon);
    if (pts.length === 0) return null;
    return [
      [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1]))],
      [Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))],
    ];
  }, [items]);
  const selected = items.find(x => x.s.id === selectedId) ?? null;
  const selectedEditable = !!selected && isEditable(selected.s.id);
  // Recap of the selected zone, and totals for the whole chantier
  const s_min = (s: SuiviSession) => Math.max(0, s.dureeMinutes - (s.incidents?.reduce((a, i) => a + i.dureeMinutes, 0) ?? 0));
  const netH = (s: SuiviSession) => Math.max(0, s.dureeMinutes - (s.incidents?.reduce((a, i) => a + i.dureeMinutes, 0) ?? 0)) / 60;
  const volOfItem = (x: { s: SuiviSession; rect: AlignedRect }) => x.rect.volumeM3 ?? x.s.volumeM3 ?? 0;
  const totals = useMemo(() => {
    const vol = items.reduce((a, x) => a + volOfItem(x), 0);
    const h = items.reduce((a, x) => a + netH(x.s), 0);
    return { vol, h, n: items.length, debit: h > 0 ? vol / h : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  // GPS trail of the selected session, shown as in the session detail
  const trail = useMemo(() => {
    if (!selected) return [] as [number, number][];
    const pts = keepMainCluster(filterGpsTrack(selected.s.gpsPoints, 25, 1.6, 150));
    return pts.map(p => [p.lat, p.lng] as [number, number]);
  }, [selected]);
  const overlapping = selected ? items.filter(x => x.s.id !== selected.s.id).reduce((a, x) => a + overlapM2(selected.rect.polygon, x.rect.polygon), 0) : 0;
  const handleChange = useCallback(
    (c: [number, number][]) => { if (selectedId) onSave(selectedId, c); },
    [selectedId, onSave],
  );

  return createPortal(
    <div className="fixed inset-0 z-[500] bg-slate-950 flex flex-col">
      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-white/[0.07] flex-shrink-0">
        <button onClick={onClose} className="p-1.5 -ml-1 text-slate-400 hover:text-white"><ArrowLeft size={20} /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-sm">Zones de travail</p>
          <p className="text-slate-500 text-[10px]">Touche une zone, puis carrés : coins · barres : côtés · rond : déplacer</p>
        </div>
      </div>
      <div className="flex-1 relative">
        <MapContainer center={[0, 0]} zoom={17} style={{ height: '100%', width: '100%' }} zoomControl>
          <TileLayer
            url="https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}"
            attribution="© IGN"
            maxZoom={20}
          />
          <FitAll bounds={bounds} />
          <ScaleBar />
          {items.map(({ s, i, rect }) => {
            const color = HIST_PALETTE[i % HIST_PALETTE.length];
            const active = s.id === selectedId;
            return (
              <Polygon
                key={s.id}
                positions={rect.polygon}
                color={color}
                fillColor={color}
                fillOpacity={active ? 0.45 : 0.22}
                weight={active ? 3 : 1.5}
                eventHandlers={{ click: () => setSelectedId(s.id) }}
              >
                <Tooltip sticky>{format(new Date(s.dateDebut), 'dd/MM HH:mm')} · {rect.volumeM3 != null ? `${rect.volumeM3.toFixed(0)} m³` : ''}</Tooltip>
              </Polygon>
            );
          })}
          {trail.length > 1 && (
            <Polyline positions={trail} color="#ffffff" weight={2.5} opacity={0.95} dashArray="6 5" />
          )}
          {selected && selectedEditable && (
            <EditableZone corners={selected.rect.polygon} onChange={handleChange} />
          )}
        </MapContainer>
      </div>
      <div className="flex-shrink-0 px-3 py-2 border-t border-white/[0.07] space-y-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {items.map(({ s, i }) => (
            <button key={s.id} onClick={() => setSelectedId(s.id)}
              className={`px-2 py-1 rounded-lg text-[11px] whitespace-nowrap ${s.id === selectedId ? 'bg-cyan-600 text-white' : 'bg-white/[0.06] text-slate-300'}`}>
              <span className="inline-block w-2 h-2 rounded-full mr-1" style={{ backgroundColor: HIST_PALETTE[i % HIST_PALETTE.length] }} />
              {format(new Date(s.dateDebut), 'dd/MM HH:mm')}
            </button>
          ))}
        </div>
        {selected && (() => {
          const v = volOfItem(selected);
          const h = netH(selected.s);
          const debit = h > 0 && v > 0 ? v / h : null;
          return (
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <Mini v={`${v.toFixed(0)} m³`} l="Volume" />
              <Mini v={debit != null ? `${debit.toFixed(1)} m³/h` : '—'} l="Débit" />
              <Mini v={`${(selected.rect.areaM2).toFixed(0)} m²`} l="Surface" />
              <Mini v={`${Math.round(s_min(selected.s))} min`} l="Durée" />
              <Mini v={`${selected.rect.lengthM.toFixed(0)} m`} l="Largeur" />
              <Mini v={`${selected.rect.measuredWidthM.toFixed(0)} m`} l="Avancement" />
              <Mini v={format(new Date(selected.s.dateDebut), 'dd/MM HH:mm')} l="Début" />
              <Mini v={selected.s.operateur === 'patron' ? 'Patron' : 'Salarié'} l="Opérateur" />
            </div>
          );
        })()}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/[0.06]">
          <span>Chantier · {totals.n} zone{totals.n > 1 ? 's' : ''}</span>
          <span className="tabular-nums">{totals.vol.toFixed(0)} m³ · {totals.h.toFixed(1)} h · {totals.debit != null ? `${totals.debit.toFixed(1)} m³/h` : '—'}</span>
        </div>
        {selected && (
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>{selectedEditable ? 'Session passée : modifiable' : 'Session en cours : non modifiable'}{overlapping > 0 && <b className="text-red-400"> · chevauchement {overlapping.toFixed(0)} m²</b>}</span>
            {selectedEditable && selected.s.zoneOverride && (
              <button onClick={() => onSave(selected.s.id, null)} className="px-2 py-1 rounded bg-white/[0.08] flex items-center gap-1"><RotateCcw size={11} />Rétablir</button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
