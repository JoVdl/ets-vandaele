import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { format } from 'date-fns';
import type { Chantier } from '../../types';
import type { SuiviSession } from '../../types/suivi';
import { fetchAllChantierSessions } from '../../hooks/useSuiviSessions';
import { chantierZones, type AlignedRect } from '../../lib/alignedVolumes';
import { estimateEnd, type EndEstimate } from '../../lib/estimateEnd';
import { formatDuration } from '../../lib/geo';
import { CHANTIER_TYPES } from '../../lib/constants';
import { getEffectiveEtat } from '../../lib/etat';
import { depthColor, zonesFrom, curage3dSvg, depthRange } from '../../lib/curageExport';
import { INCIDENT_LABELS } from './incidentUtils';

type MachineParams = { vitesseMaxKmh: number; largeurTravailM: number; smoothAlpha: number };

const SECTIONS = [
  { key: 'summary',   label: 'Synthèse du chantier' },
  { key: 'plan',      label: 'Plan des zones travaillées' },
  { key: 'zones',     label: 'Zones : surface, profondeur et volume' },
  { key: 'bathy',     label: 'Visuel 3D du curage (pour le relevé)' },
  { key: 'daily',     label: 'Récapitulatif par journée' },
  { key: 'sessions',  label: 'Tableau des sessions' },
  { key: 'incidents', label: 'Incidents' },
] as const;

const COLUMNS = [
  { key: 'date',       label: 'Date / heure' },
  { key: 'operateur',  label: 'Opérateur' },
  { key: 'duree',      label: 'Durée' },
  { key: 'volume',     label: 'Volume estimé (m³)' },
  { key: 'debit',      label: 'Débit estimé (m³/h)' },
  { key: 'largeur',    label: 'Largeur de travail (m)' },
  { key: 'avancement', label: 'Avancement (m)' },
  { key: 'incidents',  label: 'Incidents' },
] as const;

const SUMMARY_ITEMS = [
  { key: 'sessions',  label: 'Nombre de sessions' },
  { key: 'heures',    label: 'Heures effectives' },
  { key: 'volume',    label: 'Volume estimé total' },
  { key: 'debit',     label: 'Débit estimé moyen' },
  { key: 'largeur',   label: 'Largeur moyenne' },
  { key: 'avancement', label: 'Avancement cumulé' },
  { key: 'incidents', label: 'Incidents' },
  { key: 'budget',    label: 'Budget et fin estimée' },
  { key: 'dates',     label: 'Dates première / dernière session' },
] as const;

type SectionKey = typeof SECTIONS[number]['key'];
type SummaryKey = typeof SUMMARY_ITEMS[number]['key'];
type ColumnKey = typeof COLUMNS[number]['key'];

const esc = (v: unknown) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const fmt1 = (n: number) => n.toFixed(1);

interface Row {
  s: SuiviSession;
  vol: number;
  debit: number;
  largeur: number | null;
  avancement: number | null;
  netH: number;
  incMin: number;
}

function buildRows(sessions: SuiviSession[], rects: Map<string, AlignedRect>, hidden: Set<string>): Row[] {
  return sessions.map(s => {
    const rect = rects.get(s.id);
    const incMin = s.incidents?.reduce((a, i) => a + i.dureeMinutes, 0) ?? 0;
    const netH = Math.max(0, s.dureeMinutes - incMin) / 60;
    const vol = hidden.has(s.id) ? 0 : (rect?.volumeM3 ?? s.volumeM3 ?? 0);
    return {
      s, vol,
      debit: netH > 0 && vol > 0 ? vol / netH : 0,
      largeur: rect ? rect.lengthM : null,
      avancement: rect ? rect.measuredWidthM : null,
      netH, incMin,
    };
  });
}

function planMap(sessions: SuiviSession[], rectMap: Map<string, AlignedRect>): string {
  const withRect = sessions.filter(s => rectMap.has(s.id));
  const depthOf = (s: SuiviSession) => (s.profondeurDragageM ?? 0) * Math.max(1, s.nbPassesParPosition ?? 1);
  const depths = withRect.map(depthOf).filter(d => d > 0);
  const dMin = depths.length ? Math.min(...depths) : 0;
  const dMax = depths.length ? Math.max(...depths) : 0;
  const zones = withRect.map((s, i) => {
    const rect = rectMap.get(s.id)!;
    const d = depthOf(s);
    const color = d > 0 ? depthColor(dMax > dMin ? (d - dMin) / (dMax - dMin) : 0.5) : '#9AA5A0';
    const parts = [`Zone ${i + 1}`, `${rect.areaM2.toFixed(0)} m²`];
    if (d > 0) parts.push(`${d.toFixed(2)} m`);
    const vol = rect.volumeM3 ?? s.volumeM3;
    if (vol != null && vol > 0) parts.push(`${fmt1(vol)} m³`);
    return { color, label: parts.join(' · '), poly: rect.polygon };
  });
  if (zones.length === 0) return '';
  const json = JSON.stringify(zones).replace(/</g, '\\u003c');
  const legend = depths.length === 0 ? '' : dMax > dMin
    ? `<div style="margin-top:8px;font-size:11px;color:#555"><div style="height:10px;border-radius:5px;background:linear-gradient(to right, ${depthColor(0)}, ${depthColor(0.5)}, ${depthColor(1)})"></div>`
      + `<div style="display:flex;justify-content:space-between;margin-top:3px"><span>${dMin.toFixed(2)} m</span><span>Profondeur totale</span><span>${dMax.toFixed(2)} m</span></div></div>`
    : `<div style="margin-top:8px;font-size:11px;color:#555">Profondeur totale de toutes les zones : ${dMin.toFixed(2)} m</div>`;
  return `<div id="plan" style="height:440px;border-radius:8px;overflow:hidden"></div>${legend}
<script>
(function(){
  var zones = ${json};
  var map = L.map('plan', { zoomControl: true });
  L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.ign.fr">IGN</a> – Géoplateforme'
  }).addTo(map);
  var group = L.featureGroup(zones.map(function(z){
    return L.polygon(z.poly, { color: '#ffffff', fillColor: z.color, fillOpacity: 0.7, weight: 1 })
      .bindTooltip(z.label, { sticky: true });
  })).addTo(map);
  map.fitBounds(group.getBounds(), { padding: [20, 20] });
  L.control.scale({ metric: true, imperial: false, maxWidth: 160 }).addTo(map);
})();
</script>`;
}

export function buildHtml(args: {
  chantier: Chantier; sessions: SuiviSession[]; rows: Row[]; rects: Map<string, AlignedRect>;
  sections: Set<SectionKey>; columns: Set<ColumnKey>; summaryItems: Set<SummaryKey>; estimate: EndEstimate | null;
}): string {
  const { chantier, sessions, rows, rects, sections, columns, summaryItems, estimate } = args;
  const total = rows.reduce((a, r) => a + r.vol, 0);
  const totalMin = sessions.reduce((a, s) => a + s.dureeMinutes, 0);
  const incMin = rows.reduce((a, r) => a + r.incMin, 0);
  const incCount = sessions.reduce((a, s) => a + (s.incidents?.length ?? 0), 0);
  const advTotal = rows.reduce((a, r) => a + (r.avancement ?? 0), 0);
  const largeurs = rows.map(r => r.largeur).filter((x): x is number => x != null);
  const largeurMoy = largeurs.length ? largeurs.reduce((a, b) => a + b, 0) / largeurs.length : null;
  const debits = rows.map(r => r.debit).filter(d => d > 0);
  const debitMoy = debits.length ? debits.reduce((a, b) => a + b, 0) / debits.length : null;
  const first = sessions[0], last = sessions[sessions.length - 1];
  const budgetH = chantier.dureeEstimeeH ?? 0;
  // Finished chantier: show the real end and the real budget use, not an estimate
  const finished = getEffectiveEtat(chantier) === 'termine';
  const joursTravailles = new Set(sessions.map(s => s.dateDebut.slice(0, 10))).size;

  const parts: string[] = [];
  const h2 = (t: string) => `<p class="label">${t}</p>`;

  if (sections.has('summary')) {
    const kpi = (label: string, value: string) =>
      `<div class="kpi"><div class="v">${value}</div><div class="l">${esc(label)}</div></div>`;
    const cards: string[] = [];
    if (summaryItems.has('sessions'))   cards.push(kpi('Sessions', String(sessions.length)));
    if (summaryItems.has('heures'))     cards.push(kpi('Heures effectives', formatDuration(totalMin)));
    if (summaryItems.has('volume'))     cards.push(kpi('Volume estimé total', `${fmt1(total)} m³`));
    if (summaryItems.has('debit'))      cards.push(kpi('Débit estimé moyen', debitMoy != null ? `${fmt1(debitMoy)} m³/h` : '—'));
    if (summaryItems.has('largeur'))    cards.push(kpi('Largeur moyenne', largeurMoy != null ? `${fmt1(largeurMoy)} m` : '—'));
    if (summaryItems.has('avancement')) cards.push(kpi('Avancement cumulé', advTotal > 0 ? `${advTotal.toFixed(0)} m` : '—'));
    if (summaryItems.has('incidents'))  cards.push(kpi('Incidents', `${incCount} · ${incMin} min`));
    if (summaryItems.has('budget') && budgetH > 0) cards.push(kpi('Budget', `${formatDuration(totalMin)} / ${budgetH} h`));
    if (finished && summaryItems.has('budget') && last) cards.push(kpi('Fin des travaux', format(new Date(last.dateDebut), 'dd/MM/yyyy')));
    if (finished && summaryItems.has('sessions') && joursTravailles > 0) cards.push(kpi('Jours travaillés', String(joursTravailles)));
    if (!finished && summaryItems.has('budget') && estimate) cards.push(kpi(`Fin estimée (${budgetH} h prévues)`, format(estimate.date, 'dd/MM/yyyy')));
    const dates = summaryItems.has('dates')
      ? `<p class="muted">Première session : ${first ? esc(format(new Date(first.dateDebut), 'dd/MM/yyyy')) : '—'} · Dernière : ${last ? esc(format(new Date(last.dateDebut), 'dd/MM/yyyy')) : '—'}</p>`
      : '';
    parts.push(`${h2(finished ? 'Bilan final' : 'Synthèse')}${cards.length ? `<div class="kpis">${cards.join('')}</div>` : ''}${dates}`);
  }

  if (sections.has('plan')) {
    const map = planMap(sessions, rects);
    parts.push(`${h2('Plan des zones travaillées')}${map || '<p class="muted">Aucune zone calculée (chantier non drague ou sessions sans trace GPS).</p>'}`);
  }

  if (sections.has('zones')) {
    const zoneRows = rows.filter(r => rects.has(r.s.id));
    if (zoneRows.length === 0) {
      parts.push(`${h2('Zones')}<p class="muted">Aucune zone calculée.</p>`);
    } else {
      let areaSum = 0, volSum = 0;
      const lines = zoneRows.map((r, i) => {
        const rect = rects.get(r.s.id)!;
        const P = r.s.profondeurDragageM ?? 0;
        const n = Math.max(1, r.s.nbPassesParPosition ?? 1);
        areaSum += rect.areaM2;
        volSum += r.vol;
        return `<tr><td>${i + 1}</td><td>${esc(format(new Date(r.s.dateDebut), 'dd/MM/yyyy HH:mm'))}</td>`
          + `<td style="text-align:right">${rect.areaM2.toFixed(0)}</td>`
          + `<td style="text-align:right">${P > 0 ? (P * n).toFixed(2) : '—'}</td>`
          + `<td style="text-align:right">${r.vol > 0 ? fmt1(r.vol) : '—'}</td></tr>`;
      }).join('');
      parts.push(`${h2('Zones : surface, profondeur et volume')}`
        + `<p class="muted">Volume = surface × profondeur (profondeur par passe × nombre de passes).</p>`
        + `<table><thead><tr><th>Zone</th><th>Date / heure</th><th>Surface (m²)</th><th>Profondeur (m)</th><th>Volume (m³)</th></tr></thead>`
        + `<tbody>${lines}</tbody>`
        + `<tfoot><tr><th colspan="2">Total</th><th style="text-align:right">${areaSum.toFixed(0)}</th><th></th><th style="text-align:right">${fmt1(volSum)}</th></tr></tfoot></table>`);
    }
  }

  if (sections.has('bathy')) {
    const zs = zonesFrom(sessions, s => rects.get(s.id));
    if (zs.length === 0) {
      parts.push(`${h2('Visuel 3D du curage')}<p class="muted">Aucune zone calculée.</p>`);
    } else {
      const { min, max } = depthRange(zs);
      parts.push(`${h2('Visuel 3D du curage')}`
        + `<p class="muted">Zones curées, colorées selon la profondeur sous le plan d'eau (${min.toFixed(2)} m à ${max.toFixed(2)} m). Les données (GeoJSON, CSV) sont téléchargeables depuis la fiche du chantier.</p>`
        + curage3dSvg(zs));
    }
  }

  if (sections.has('daily')) {
    const byDay = new Map<string, Row[]>();
    for (const r of rows) {
      const k = format(new Date(r.s.dateDebut), 'yyyy-MM-dd');
      byDay.set(k, [...(byDay.get(k) ?? []), r]);
    }
    const lines = [...byDay.entries()].map(([k, list]) => {
      const vol = list.reduce((a, r) => a + r.vol, 0);
      const dur = list.reduce((a, r) => a + r.s.dureeMinutes, 0);
      const adv = list.reduce((a, r) => a + (r.avancement ?? 0), 0);
      const wl = list.map(r => r.largeur).filter((x): x is number => x != null);
      const w = wl.length ? wl.reduce((a, b) => a + b, 0) / wl.length : null;
      return `<tr><td>${esc(format(new Date(k), 'dd/MM/yyyy'))}</td><td>${list.length}</td><td>${formatDuration(dur)}</td>
        <td>${fmt1(vol)}</td><td>${w != null ? fmt1(w) : '—'}</td><td>${adv > 0 ? adv.toFixed(0) : '—'}</td></tr>`;
    }).join('');
    parts.push(`${h2('Récapitulatif par journée')}<table><thead><tr><th>Jour</th><th>Sessions</th><th>Durée</th><th>Volume estimé (m³)</th><th>Largeur (m)</th><th>Avancement (m)</th></tr></thead><tbody>${lines}</tbody></table>`);
  }

  if (sections.has('sessions')) {
    const cols = COLUMNS.filter(c => columns.has(c.key));
    const head = cols.map(c => `<th>${esc(c.label)}</th>`).join('');
    const body = rows.map(r => {
      const cells = cols.map(c => {
        switch (c.key) {
          case 'date':       return `<td>${esc(format(new Date(r.s.dateDebut), 'dd/MM/yy HH:mm'))}</td>`;
          case 'operateur':  return `<td>${r.s.operateur === 'patron' ? 'Patron' : 'Salarié'}</td>`;
          case 'duree':      return `<td>${formatDuration(r.s.dureeMinutes)}</td>`;
          case 'volume':     return `<td>${r.vol > 0 ? fmt1(r.vol) : '—'}</td>`;
          case 'debit':      return `<td>${r.debit > 0 ? fmt1(r.debit) : '—'}</td>`;
          case 'largeur':    return `<td>${r.largeur != null ? fmt1(r.largeur) : '—'}</td>`;
          case 'avancement': return `<td>${r.avancement != null && r.avancement > 0 ? r.avancement.toFixed(0) : '—'}</td>`;
          case 'incidents':  return `<td>${r.s.incidents?.length ? `${r.s.incidents.length} · ${r.incMin} min` : '—'}</td>`;
        }
      }).join('');
      return `<tr>${cells}</tr>`;
    }).join('');
    parts.push(`${h2('Tableau des sessions')}<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
  }

  if (sections.has('incidents')) {
    const items = sessions.flatMap(s => (s.incidents ?? []).map(i => ({ s, i })))
      .sort((a, b) => new Date(a.i.ts).getTime() - new Date(b.i.ts).getTime());
    const lines = items.length === 0
      ? '<p class="muted">Aucun incident.</p>'
      : `<table><thead><tr><th>Date / heure</th><th>Type</th><th>Durée</th><th>Note</th></tr></thead><tbody>${items.map(({ i }) =>
          `<tr><td>${esc(format(new Date(i.ts), 'dd/MM/yy HH:mm'))}</td><td>${esc((INCIDENT_LABELS as Record<string, string>)[i.type] ?? i.type)}</td><td>${i.dureeMinutes} min</td><td>${esc(i.note ?? '')}</td></tr>`).join('')}</tbody></table>`;
    parts.push(`${h2('Incidents')}${lines}`);
  }

  const BRAND_TEAL = '#266E7B', BRAND_GREEN = '#56B57A';
  const typeLabel = CHANTIER_TYPES[chantier.type]?.label ?? chantier.type;
  const period = first && last
    ? `${format(new Date(first.dateDebut), 'dd/MM/yyyy')} → ${format(new Date(last.dateDebut), 'dd/MM/yyyy')}`
    : '—';
  const logoUrl = `${window.location.origin}${import.meta.env.BASE_URL}logo-vandaele.svg`;

  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rapport de chantier · ${esc(chantier.nom)}</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"><\/script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, Arial, sans-serif; color: #1e293b; background: #fff; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; font-weight: 600; color: #475569; }
  .label { font-size: 11px; font-weight: 700; color: ${BRAND_TEAL}; text-transform: uppercase; letter-spacing: .08em; margin: 20px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  .muted { color: #64748b; font-size: 12px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; }
  .kpi .v { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; } .kpi .l { font-size: 11px; color: #64748b; }
  .wrap { overflow-x: auto; }
  @media print {
    .no-print { display: none !important; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .leaflet-control-container { display: none; }
  }
</style></head><body>
<div style="background:${BRAND_TEAL};padding:16px 24px;display:flex;justify-content:space-between;align-items:center">
  <img src="${logoUrl}" alt="ETS Vandaele" style="height:52px;display:block" onerror="this.style.display='none'">
  <div style="text-align:right;color:rgba(255,255,255,.9);font-size:12px;line-height:1.7">
    <div style="font-weight:700;color:#fff;letter-spacing:.04em;text-transform:uppercase;font-size:11px">Rapport de chantier</div>
    <div>${esc(period)}</div>
    <div>${sessions.length} session${sessions.length > 1 ? 's' : ''}</div>
  </div>
</div>

<div style="max-width:720px;margin:auto;padding:20px 24px 40px">
  <p class="muted" style="font-style:italic;margin:0 0 12px">Volumes et débits estimatifs, calculés à partir des tracés GPS et des paramètres machine. Ce ne sont pas des mesures.</p>
  <p class="label" style="margin-top:0">Chantier</p>
  <div style="display:grid;grid-template-columns:auto 1fr;gap:5px 16px;font-size:13px">
    <span style="color:#64748b">Intitulé</span><span style="font-weight:600">${esc(chantier.nom)}</span>
    ${chantier.client ? `<span style="color:#64748b">Client</span><span style="font-weight:600">${esc(chantier.client)}</span>` : ''}
    ${chantier.lieu ? `<span style="color:#64748b">Lieu</span><span style="font-weight:600">${esc(chantier.lieu)}</span>` : ''}
    <span style="color:#64748b">Type de prestation</span><span style="font-weight:600">${esc(typeLabel)}</span>
  </div>

  ${parts.map(p => `<div class="wrap">${p}</div>`).join('\n')}

  <div class="no-print" style="margin-top:24px;display:flex;justify-content:space-between;align-items:center;gap:8px">
    <span class="muted">Sur iPhone : Partager → Imprimer → PDF</span>
    <button onclick="window.print()" style="padding:10px 24px;background:${BRAND_GREEN};color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer">Imprimer / PDF</button>
  </div>

  <p style="margin-top:28px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:10px;color:#94a3b8;text-align:center">
    Document généré le ${esc(format(new Date(), 'dd/MM/yyyy à HH:mm'))} · ETS Vandaele Marcel &amp; Fils
  </p>
</div>
</body></html>`;
}

export default function ChantierReport({ chantier, machineParams, onClose }: {
  chantier: Chantier;
  machineParams: MachineParams;
  onClose: () => void;
}) {
  const [sessions, setSessions] = useState<SuiviSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<Set<SectionKey>>(() => new Set(SECTIONS.map(s => s.key)));
  const [columns, setColumns] = useState<Set<ColumnKey>>(() => new Set(COLUMNS.map(c => c.key)));
  const [summaryItems, setSummaryItems] = useState<Set<SummaryKey>>(() => new Set(SUMMARY_ITEMS.map(i => i.key)));

  useEffect(() => {
    let cancelled = false;
    fetchAllChantierSessions(chantier.id)
      .then(list => { if (!cancelled) setSessions(list); })
      .catch(() => { if (!cancelled) setError('Impossible de charger les sessions (connexion ?).'); });
    return () => { cancelled = true; };
  }, [chantier.id]);

  const zones = useMemo(() => sessions
    ? chantierZones(sessions, [chantier], {
        vitesseMaxKmh: machineParams.vitesseMaxKmh,
        largeurM:      machineParams.largeurTravailM,
        smoothAlpha:   machineParams.smoothAlpha,
      })
    : { rects: new Map<string, AlignedRect>(), hidden: new Set<string>() }, [sessions, chantier, machineParams]);
  const rects = zones.rects;

  const rows = useMemo(() => sessions ? buildRows(sessions, rects, zones.hidden) : [], [sessions, rects, zones.hidden]);
  const estimate = useMemo(() => sessions
    ? estimateEnd(sessions, chantier.dureeEstimeeH ?? 0, new Set(chantier.joursOff ?? []))
    : null, [sessions, chantier]);

  const toggle = <T extends string>(set: Set<T>, key: T, setter: (s: Set<T>) => void) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key); else next.add(key);
    setter(next);
  };

  // Written straight into a same-origin window opened by the tap: printing works from it on iOS
  const generate = () => {
    if (!sessions) return;
    const html = buildHtml({ chantier, sessions, rows, rects, sections, columns, summaryItems, estimate });
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      return;
    }
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport-${chantier.nom.replace(/\s+/g, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const check = (checked: boolean) => (
    <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${checked ? 'bg-cyan-600 border-cyan-500' : 'border-slate-600'}`}>
      {checked && <span className="text-white text-[10px] leading-none">✓</span>}
    </span>
  );

  return createPortal(
    <div className="fixed inset-0 z-[500] bg-slate-950 flex flex-col">
      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-white/[0.07] flex-shrink-0">
        <button onClick={onClose} className="p-1.5 -ml-1 text-slate-400 hover:text-white active:scale-95 transition-all">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-sm truncate">Rapport du chantier</p>
          <p className="text-slate-500 text-[10px] truncate">{chantier.nom}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-5" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        {!sessions && !error && <p className="text-slate-500 text-sm">Chargement de toutes les sessions…</p>}

        {sessions && (
          <>
            <p className="text-slate-400 text-xs">
              {sessions.length} session{sessions.length > 1 ? 's' : ''} depuis le début · {fmt1(rows.reduce((a, r) => a + r.vol, 0))} m³
            </p>

            <section>
              <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-wide mb-2">Sections du rapport</h3>
              <div className="space-y-1.5">
                {SECTIONS.map(sec => (
                  <button key={sec.key} onClick={() => toggle(sections, sec.key, setSections)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-white/[0.04] text-left text-sm text-slate-200">
                    {check(sections.has(sec.key))}{sec.label}
                  </button>
                ))}
              </div>
            </section>

            {sections.has('summary') && (
              <section>
                <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-wide mb-2">Éléments de la synthèse</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {SUMMARY_ITEMS.map(item => (
                    <button key={item.key} onClick={() => toggle(summaryItems, item.key, setSummaryItems)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] text-left text-xs text-slate-200">
                      {check(summaryItems.has(item.key))}{item.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-wide mb-2">Colonnes du tableau des sessions</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {COLUMNS.map(col => (
                  <button key={col.key} onClick={() => toggle(columns, col.key, setColumns)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] text-left text-xs text-slate-200">
                    {check(columns.has(col.key))}{col.label}
                  </button>
                ))}
              </div>
            </section>

            <button onClick={generate} disabled={sections.size === 0}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-cyan-600 text-white font-semibold text-sm disabled:opacity-40">
              <Printer size={16} /> Générer le rapport
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
