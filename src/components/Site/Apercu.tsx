import { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { COUL } from '../../lib/croquis';
import { versReleve, type Forme } from '../../lib/outilSite';
import type { Demande } from '../../lib/siteVitrine';

const L = 640, H = 240, px = (lng: number, z: number) => (lng + 180) / 360 * 256 * 2 ** z, py = (lat: number, z: number) => { const s = Math.sin(lat * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
const tuile = (z: number, x: number, y: number) => `https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`;
// The place seen from the air, with what the customer outlined on it
export default function Apercu({ d, lat, lng }: { d: Demande; lat: number; lng: number }) {
  const [rate, setRate] = useState(false);
  const v = useMemo(() => {
    let f: Forme[] = []; try { f = versReleve(d.donnees, false).formes; } catch { /* no outline */ }
    const e = f.filter(x => x.t !== 'depot'), p = (e.length ? e : f).flatMap(x => x.p), b = p.length ? [Math.min(...p.map(q => q.lng)), Math.max(...p.map(q => q.lng)), Math.min(...p.map(q => q.lat)), Math.max(...p.map(q => q.lat))] : [lng, lng, lat, lat];
    let z = 18; while (z > 13 && (px(b[1], z) - px(b[0], z) > 165 || py(b[2], z) - py(b[3], z) > 105)) z--; if (!p.length) z = 16;
    const x0 = (px(b[0], z) + px(b[1], z)) / 2 - L / 2, y0 = (py(b[2], z) + py(b[3], z)) / 2 - H / 2, t: [number, number][] = [];
    for (let i = Math.floor(x0 / 256); i * 256 < x0 + L; i++) for (let j = Math.floor(y0 / 256); j * 256 < y0 + H; j++) t.push([i, j]);
    return { z, x0, y0, t, f: f.map(x => ({ t: x.t, pts: x.p.map(q => `${(px(q.lng, z) - x0).toFixed(1)},${(py(q.lat, z) - y0).toFixed(1)}`).join(' ') })) };
  }, [d.donnees, lat, lng]);
  if (rate) return <span className="absolute inset-0 flex items-center justify-center text-[#0B7285]"><MapPin size={26} /></span>;
  return (
    <span aria-hidden className="absolute left-1/2 top-1/2 block" style={{ width: L, height: H, marginLeft: -L / 2, marginTop: -H / 2 }}>
      {v.t.map(([i, j]) => <img key={`${i}-${j}`} src={tuile(v.z, i, j)} alt="" loading="lazy" draggable={false} onError={() => setRate(true)} className="absolute max-w-none" style={{ width: 256, height: 256, left: i * 256 - v.x0, top: j * 256 - v.y0 }} />)}
      <svg viewBox={`0 0 ${L} ${H}`} className="absolute inset-0 w-full h-full">{v.f.length ? v.f.map((x, i) => (x.t === 'berge' || x.t === 'fosse' ? <polyline key={i} points={x.pts} fill="none" stroke={COUL[x.t][0]} strokeWidth={3.5} strokeLinejoin="round" /> : <polygon key={i} points={x.pts} fill={COUL[x.t][0]} fillOpacity={.25} stroke={COUL[x.t][0]} strokeWidth={2.5} strokeLinejoin="round" />)) : <circle cx={L / 2} cy={H / 2} r={8} fill="#FFD400" stroke="#1C1C1E" strokeWidth={3} />}</svg>
    </span>
  );
}
