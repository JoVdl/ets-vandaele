// Dredged zones as data (GeoJSON, CSV) and as a 3D view, for sharing with the surveyor.
import type { SuiviSession } from '../types/suivi';
import type { AlignedRect } from './alignedVolumes';

export interface CurageZone {
  index: number;           // 1-based, in session order
  session: SuiviSession;
  rect: AlignedRect;
  perPassM: number;        // profondeur par passe
  passes: number;
  totalDepthM: number;     // profondeur totale = par passe × passes
  areaM2: number;
  volumeM3: number;
}

export function zonesFrom(sessions: SuiviSession[], rectOf: (s: SuiviSession) => AlignedRect | undefined): CurageZone[] {
  const out: CurageZone[] = [];
  for (const s of sessions) {
    const rect = rectOf(s);
    if (!rect) continue;
    const perPassM = s.profondeurDragageM ?? 0;
    const passes = Math.max(1, s.nbPassesParPosition ?? 1);
    const totalDepthM = perPassM * passes;
    out.push({
      index: out.length + 1, session: s, rect, perPassM, passes, totalDepthM,
      areaM2: rect.areaM2, volumeM3: rect.volumeM3 ?? (totalDepthM > 0 ? rect.areaM2 * totalDepthM : 0),
    });
  }
  return out;
}

// Blue (shallow) → yellow → red (deep), as in a heat map
export function depthColor(t: number): string {
  const stops = [[69, 117, 180], [254, 224, 144], [215, 48, 39]];
  const seg = t <= 0.5 ? 0 : 1;
  const u = t <= 0.5 ? t * 2 : (t - 0.5) * 2;
  const a = stops[seg], b = stops[seg + 1];
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * u)).join(',')})`;
}

export function depthRange(zones: CurageZone[]): { min: number; max: number } {
  const d = zones.map(z => z.totalDepthM).filter(x => x > 0);
  return d.length ? { min: Math.min(...d), max: Math.max(...d) } : { min: 0, max: 0 };
}

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;

export function zonesGeoJSON(zones: CurageZone[], chantierNom: string): string {
  const features = zones.map(z => {
    // GeoJSON is [lng, lat] and rings must be closed
    const ring = z.rect.polygon.map(([lat, lng]) => [round(lng, 7), round(lat, 7)]);
    ring.push(ring[0]);
    return {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [ring] },
      properties: {
        chantier: chantierNom,
        zone: z.index,
        date_debut: z.session.dateDebut,
        surface_m2: round(z.areaM2, 1),
        profondeur_par_passe_m: round(z.perPassM, 2),
        passes: z.passes,
        profondeur_totale_m: round(z.totalDepthM, 2),
        volume_m3: round(z.volumeM3, 1),
        fond_cote: 'profondeur sous le plan d eau',
      },
    };
  });
  return JSON.stringify({ type: 'FeatureCollection', name: chantierNom, features }, null, 2);
}

export function zonesCsv(zones: CurageZone[]): string {
  const head = 'zone;date_debut;surface_m2;profondeur_par_passe_m;passes;profondeur_totale_m;volume_m3;centre_lat;centre_lng';
  const rows = zones.map(z => {
    const n = z.rect.polygon.length;
    const lat = z.rect.polygon.reduce((a, p) => a + p[0], 0) / n;
    const lng = z.rect.polygon.reduce((a, p) => a + p[1], 0) / n;
    return [z.index, z.session.dateDebut, round(z.areaM2, 1), round(z.perPassM, 2), z.passes,
      round(z.totalDepthM, 2), round(z.volumeM3, 1), round(lat, 7), round(lng, 7)].join(';');
  });
  return [head, ...rows].join('\n');
}

export function downloadText(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Oblique 3D view: zones as pits under the water surface (flat), coloured by depth.
// The vertical scale is exaggerated (depths are small compared to the zones); the factor is written on the figure.
export function curage3dSvg(zones: CurageZone[]): string {
  if (zones.length === 0) return '';
  const lat0 = zones.reduce((a, z) => a + z.rect.polygon.reduce((b, p) => b + p[0], 0) / z.rect.polygon.length, 0) / zones.length;
  const mLat = 110540, mLng = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const lng0 = zones.reduce((a, z) => a + z.rect.polygon.reduce((b, p) => b + p[1], 0) / z.rect.polygon.length, 0) / zones.length;
  const toXY = (lat: number, lng: number) => ({ x: (lng - lng0) * mLng, y: (lat - lat0) * mLat });
  const { min, max } = depthRange(zones);
  const pts = zones.flatMap(z => z.rect.polygon.map(([la, lo]) => toXY(la, lo)));
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
  const exag = Math.min(60, Math.max(1, (0.15 * extent) / Math.max(max, 0.1)));
  // isometric-like projection; z is the depth (negative = below water)
  const proj = (x: number, y: number, z: number) => ({ px: (x - y) * 0.866, py: (x + y) * 0.5 - z });
  const W = 800, H = 520, pad = 60;
  const allP = pts.map(p => proj(p.x, p.y, 0)).concat(pts.map(p => proj(p.x, p.y, -max * exag)));
  const minX = Math.min(...allP.map(p => p.px)), maxX = Math.max(...allP.map(p => p.px));
  const minY = Math.min(...allP.map(p => p.py)), maxY = Math.max(...allP.map(p => p.py));
  const s = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1), (H - 2 * pad - 40) / Math.max(maxY - minY, 1));
  const tx = (px: number) => pad + (px - minX) * s;
  const ty = (py: number) => pad + (py - minY) * s;
  const P = (x: number, y: number, z: number) => { const q = proj(x, y, z); return `${tx(q.px).toFixed(1)},${ty(q.py).toFixed(1)}`; };

  const sorted = [...zones].sort((a, b) => {
    const ca = a.rect.polygon.reduce((s2, p) => { const q = toXY(p[0], p[1]); return s2 + q.x + q.y; }, 0);
    const cb = b.rect.polygon.reduce((s2, p) => { const q = toXY(p[0], p[1]); return s2 + q.x + q.y; }, 0);
    return ca - cb;
  });
  const shapes: string[] = [];
  for (const z of sorted) {
    const t = max > min ? (z.totalDepthM - min) / (max - min) : 0.5;
    const fill = z.totalDepthM > 0 ? depthColor(t) : '#9AA5A0';
    const q = z.rect.polygon.map(([la, lo]) => toXY(la, lo));
    const bottom = z.totalDepthM * exag;
    // walls a little darker than the floor, so the pit reads as a volume
    const wall = z.totalDepthM > 0 ? fill.replace(/rgb\((\d+),(\d+),(\d+)\)/, (_m, r, g, b) => `rgb(${Math.round(r * 0.78)},${Math.round(g * 0.78)},${Math.round(b * 0.78)})`) : fill;
    // side walls (only the ones facing the viewer are visible, but drawing all is harmless with the sort)
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      shapes.push(`<polygon points="${P(a.x, a.y, 0)} ${P(b.x, b.y, 0)} ${P(b.x, b.y, -bottom)} ${P(a.x, a.y, -bottom)}" fill="${wall}" fill-opacity="0.95" stroke="#0d1f19" stroke-opacity="0.35" stroke-width="0.5"/>`);
    }
    shapes.push(`<polygon points="${q.map(p => P(p.x, p.y, -bottom)).join(' ')}" fill="${fill}" fill-opacity="0.95" stroke="#0d1f19" stroke-width="0.8"/>`);
  }
  // water surface outline
  const water = zones.map(z => z.rect.polygon.map(([la, lo]) => { const q = toXY(la, lo); return P(q.x, q.y, 0); }).join(' '));
  const outline = water.map(pts2 => `<polygon points="${pts2}" fill="none" stroke="#7FB3D5" stroke-dasharray="4 3" stroke-width="1"/>`).join('');
  const legendId = 'g' + Math.random().toString(36).slice(2, 8);
  const legend = max > 0
    ? `<defs><linearGradient id="${legendId}"><stop offset="0" stop-color="${depthColor(0)}"/><stop offset="0.5" stop-color="${depthColor(0.5)}"/><stop offset="1" stop-color="${depthColor(1)}"/></linearGradient></defs>`
      + `<rect x="${W - 260}" y="${H - 34}" width="200" height="10" rx="5" fill="url(#${legendId})"/>`
      + `<text x="${W - 260}" y="${H - 40}" font-size="11" fill="#333">${min.toFixed(2)} m</text>`
      + `<text x="${W - 56}" y="${H - 40}" font-size="11" fill="#333" text-anchor="end">${max.toFixed(2)} m</text>`
      + `<text x="${W - 260}" y="${H - 52}" font-size="11" fill="#333">Profondeur sous le plan d'eau</text>`
    : '';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#f4f8f6;border-radius:8px" xmlns="http://www.w3.org/2000/svg">`
    + shapes.join('') + outline + legend
    + `<text x="${pad}" y="${H - 14}" font-size="11" fill="#555">Vue 3D oblique · échelle verticale ×${exag.toFixed(1)} (exagérée pour la lisibilité) · plan d'eau à 0</text>`
    + `</svg>`;
}
