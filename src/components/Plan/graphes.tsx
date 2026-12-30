// Small charts of the plan. One hue from dark to light = from certain to hoped for; the break-even mark is a line.
import { useState } from 'react';
import { eur, MUTED } from '../ui/kit';

export const CERTITUDE = { fait: '#1F5A41', signe: '#3F8A67', piste: '#7DB59A', journees: '#A9D0BC', developper: '#CFE5D9' } as const;
export type Tranche = { cle: keyof typeof CERTITUDE; label: string; v: number };

// Where the year stands against break-even
export function Jauge({ tranches, seuil, compact = false }: { tranches: Tranche[]; seuil: number; compact?: boolean }) {
  const [vu, setVu] = useState<string | null>(null);
  const total = tranches.reduce((a, t) => a + t.v, 0), max = Math.max(total, seuil) * 1.06 || 1, x = (seuil / max) * 100;
  const visibles = tranches.filter(t => t.v > 0), t = visibles.find(y => y.cle === vu);
  return (
    <div>
      <div className={`relative ${compact ? 'pt-1' : 'pt-6'}`}>
        {!compact && <span className="absolute top-0 text-xs font-semibold text-[#A80016] whitespace-nowrap" style={x > 50 ? { right: `${100 - x}%` } : { left: `${x}%` }}>Équilibre {eur(Math.round(seuil / 1000) * 1000)}</span>}
        <div className={`flex gap-[2px] ${compact ? 'h-3.5' : 'h-7'} rounded-md overflow-hidden bg-black/[0.06]`} role="img" aria-label={`${visibles.map(y => `${y.label} ${eur(Math.round(y.v))}`).join(', ')}. Équilibre à ${eur(Math.round(seuil))}`}>
          {visibles.map(y => <button key={y.cle} type="button" tabIndex={-1} onMouseEnter={() => setVu(y.cle)} onMouseLeave={() => setVu(null)} onClick={() => setVu(v => (v === y.cle ? null : y.cle))} style={{ width: `${(y.v / max) * 100}%`, background: CERTITUDE[y.cle], opacity: vu && vu !== y.cle ? 0.55 : 1 }} className="h-full transition-[width,opacity] duration-300" />)}
        </div>
        <span className={`absolute bottom-0 w-[2px] bg-[#C4001A] ${compact ? 'top-0' : 'top-5'}`} style={{ left: `${x}%` }} />
      </div>
      {!compact && <ul className="mt-3 grid sm:grid-cols-3 gap-x-4 gap-y-1.5 text-[13px]">{visibles.map(y => <li key={y.cle} className={`flex items-center gap-2 min-w-0 rounded-md ${t === y ? 'bg-black/[0.05]' : ''}`}><span className="w-3 h-3 rounded-[4px] flex-shrink-0" style={{ background: CERTITUDE[y.cle] }} /><span className="truncate flex-1">{y.label}</span><b className="tabular-nums">{eur(Math.round(y.v))}</b></li>)}</ul>}
    </div>
  );
}

const MOIS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
// Balance at the end of each month, with a pointer that reads any month
export function Courbe({ mois }: { mois: { mois: number; entrees: number; sorties: number; solde: number }[] }) {
  const [i, setI] = useState<number | null>(null);
  const W = 640, H = 210, g = 52, b = 24, v = mois.map(m => m.solde), lo = Math.min(0, ...v), hi = Math.max(0, ...v), et = hi - lo || 1;
  const pas = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000].find(p => et / p <= 5) ?? 500000;
  const min = Math.floor(lo / pas) * pas, max = Math.ceil(hi / pas) * pas || pas;
  const pas1 = (W - g - 14) / Math.max(1, mois.length - 1), X = (k: number) => g + k * pas1, Y = (n: number) => 10 + ((max - n) / (max - min)) * (H - b - 14);
  const traits = Array.from({ length: Math.round((max - min) / pas) + 1 }, (_, k) => min + k * pas);
  const bas = v.indexOf(Math.min(...v)), ici = Math.min(i ?? bas, mois.length - 1), m = mois[ici];
  const viser = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(mois.length - 1, Math.round((((e.clientX - r.left) / r.width) * W - g) / pas1)))); };
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-[13px] min-h-[40px]"><p className="text-sm"><b className="capitalize">{MOIS[m.mois]}</b>{i === null && <span className={MUTED}> (mois le plus bas)</span>} : <b className={m.solde < 0 ? 'text-[#A80016]' : ''}>{eur(Math.round(m.solde))}</b></p><p className={`${MUTED} tabular-nums`}>{eur(Math.round(m.entrees))} encaissés, {eur(Math.round(m.sorties))} dépensés</p></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" onPointerMove={viser} onPointerDown={viser} onPointerLeave={() => setI(null)} role="img" aria-label="Solde du compte à la fin de chaque mois">
        {traits.map(n => <g key={n}><line x1={g} x2={W - 14} y1={Y(n)} y2={Y(n)} stroke={n === 0 ? '#7B8580' : '#DDE6E1'} strokeWidth={n === 0 ? 1.2 : 1} /><text x={g - 8} y={Y(n) + 4} textAnchor="end" fontSize="12" fill="#56635D">{n === 0 ? '0' : `${n / 1000} k`}</text></g>)}
        {mois.map((x, k) => <text key={x.mois} x={X(k)} y={H - 6} textAnchor="middle" fontSize="12" fill="#56635D">{MOIS[x.mois][0].toUpperCase()}</text>)}
        <line x1={X(ici)} x2={X(ici)} y1={6} y2={H - b} stroke="#9AA5A0" strokeDasharray="3 3" />
        <polyline points={v.map((n, k) => `${X(k)},${Y(n)}`).join(' ')} fill="none" stroke="#0A6CFF" strokeWidth="2.2" strokeLinejoin="round" />
        {v.map((n, k) => <circle key={k} cx={X(k)} cy={Y(n)} r={k === ici ? 6 : 3.2} fill={n < 0 ? '#C4001A' : '#0A6CFF'} stroke="#fff" strokeWidth="2" />)}
      </svg>
      <details className="text-[13px] mt-1"><summary className={`cursor-pointer ${MUTED}`}>Voir le tableau</summary><div className="overflow-x-auto"><table className="w-full mt-2 tabular-nums"><thead><tr className={`text-left ${MUTED}`}><th className="font-medium py-1">Mois</th><th className="font-medium text-right">Encaissé</th><th className="font-medium text-right">Dépensé</th><th className="font-medium text-right">Solde</th></tr></thead><tbody>{mois.map(x => <tr key={x.mois} className="border-t border-black/[0.06]"><td className="py-1 capitalize">{MOIS[x.mois]}</td><td className="text-right">{eur(Math.round(x.entrees))}</td><td className="text-right">{eur(Math.round(x.sorties))}</td><td className={`text-right font-semibold ${x.solde < 0 ? 'text-[#A80016]' : ''}`}>{eur(Math.round(x.solde))}</td></tr>)}</tbody></table></div></details>
    </div>
  );
}

// One bar per year around zero
export function Barres({ data }: { data: { nom: string; v: number }[] }) {
  const m = Math.max(1, ...data.map(d => Math.abs(d.v))), neg = data.some(d => d.v < 0), pos = data.some(d => d.v > 0), part = neg && pos ? 24 : 62;
  return (
    <ul className="space-y-2">{data.map(d => { const w = (Math.abs(d.v) / m) * part; return (
      <li key={d.nom} className="flex items-center gap-3 text-[13px]"><span className="w-[74px] flex-shrink-0">{d.nom}</span>
        <span className="relative flex-1 h-6"><span className="absolute inset-y-0 w-px bg-[#9AA5A0]" style={{ left: neg ? (pos ? '50%' : '100%') : 0 }} />
          <span className="absolute inset-y-[3px] rounded-[4px] transition-all duration-300" style={{ background: d.v < 0 ? '#C4001A' : '#3F8A67', width: `${w}%`, ...(d.v < 0 ? { right: pos ? '50%' : 0 } : { left: neg ? '50%' : 0 }) }} />
          <b className={`absolute top-1/2 -translate-y-1/2 tabular-nums whitespace-nowrap ${d.v < 0 ? 'text-[#A80016]' : ''}`} style={d.v < 0 ? { right: `calc(${(pos ? 50 : 0) + w}% + 6px)` } : { left: `calc(${(neg ? 50 : 0) + w}% + 6px)` }}>{eur(Math.round(d.v))}</b></span></li>); })}</ul>
  );
}

export function Curseur({ label, value, min, max, step, onChange, onFin, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; onFin: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="block"><span className="flex justify-between text-sm"><span>{label}</span><b className="tabular-nums">{format(value)}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} onPointerUp={e => onFin(Number(e.currentTarget.value))} onKeyUp={e => onFin(Number(e.currentTarget.value))} className="w-full mt-2 accent-[#2B6B4E] h-6 cursor-pointer" /></label>
  );
}
