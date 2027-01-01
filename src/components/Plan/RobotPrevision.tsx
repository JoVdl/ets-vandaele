// The robot's full forecast on screen: typical jobs, several robots, and every figure behind them
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, RotateCcw, TriangleAlert } from 'lucide-react';
import type { OutilsPlan } from '../../hooks/usePlan';
import type { Plan } from '../../lib/plan';
import { coutPieces, type Charge } from '../../lib/robotCalcul';
import { debitMini, flottes, hypotheses, meilleureFlotte, meilleurN, MIX, sensibilite, JOURS_OUVRES, rythme, simulerChantier, simultane, SOURCES, STOCKAGES, TYPES, valeurs, volumeMini, type EtatJour, type IdHyp, type ReglagesPrevision, type Rythme, type Scen, type Simul, type Simultane, type Type } from '../../lib/robotPrevision';
import { Button, eur, Field, Kpi, MUTED, num, NumInput, Pill, Section, FIELD } from '../ui/kit';
import Segmented from '../ui/Segmented';
import { Curseur } from './graphes';

const rond = (n: number, p = 10) => eur(Math.round(n / p) * p || 0);
const duree = (j: number) => (j < 1.05 ? '1 jour' : j < 60 ? `${num(Math.ceil(j - 0.05))} jours` : `${num(j / 30, 1)} mois`);
const couleur = (n: number) => (n < 0 ? 'text-[#A80016]' : 'text-[#14602A]');
const SCENS: { value: Scen; label: string }[] = [{ value: 'prudent', label: 'Tout va mal' }, { value: 'central', label: 'Prévu' }, { value: 'ambitieux', label: 'Tout va bien' }];
const PHASE = { dossier: '#8A94C6', chantier: '#E8A21E', pompe: '#2E7D5B', attente: '#C9B79C' };
const CHAMPS: [keyof Type & ('surface' | 'epaisseur' | 'eau' | 'tuyau' | 'montee' | 'km' | 'prises' | 'prix'), string, string, number?][] = [['surface', 'Surface', 'm²'], ['epaisseur', 'Épaisseur de vase', 'cm', 100], ['eau', 'Eau au-dessus', 'm'], ['tuyau', 'Longueur de tuyau', 'm'], ['montee', 'Montée jusqu\'au stockage', 'm'], ['km', 'Distance', 'km'], ['prises', 'Prises de courant', ''], ['prix', 'Prix du curage', '€ HT/m³']];

const Barre = ({ part, c }: { part: number; c: string }) => <span className="flex-1 h-3 rounded-full bg-black/[0.06] overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, part))}%`, background: c }} /></span>;

function Detail({ x, s, seul, onType, onN, mini, volMin, stocks, leviers, modifie, onReset }: { x: Type; s: Simul; seul: { n: number; s: Simul }[]; onType: (p: Partial<Type>) => void; onN: (n: number) => void; mini: number | null; volMin: number | null; stocks: { id: string; s: Simul }[]; leviers: ReturnType<typeof sensibilite>; modifie: boolean; onReset: () => void }) {
  const groupes = [...new Set(s.lignes.map(l => l.g))].map(g => ({ g, l: s.lignes.filter(y => y.g === g), v: s.lignes.filter(y => y.g === g).reduce((a, y) => a + y.v, 0) })).sort((a, b) => b.v - a.v), gros = groupes[0].v, hMax = Math.max(...s.heures.map(y => y.v)), ecart = Math.max(...leviers.map(l => Math.abs(l.haut - l.bas)), 1);
  return (
    <div id="prevision-detail" className="scroll-mt-4 space-y-5">
      <div><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h3 className="text-xl font-bold tracking-tight">{x.nom}</h3>{modifie && <button type="button" onClick={onReset} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A5BD6]"><RotateCcw size={13} />Remettre l'exemple</button>}</div><p className={`text-sm ${MUTED}`}>{x.quoi}</p></div>
      <div><p className="text-sm mb-1.5">Robots sur le chantier</p><Segmented light value={String(s.n)} onChange={v => onN(Number(v))} options={seul.map(y => ({ value: String(y.n), label: `${y.n}` }))} />{s.nMax < 5 && <p className={`text-xs ${MUTED} mt-1`}>{s.nMax === 1 ? 'Trop petit pour deux robots.' : `${s.nMax} robots au plus sur cette surface.`}</p>}</div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5"><Kpi label="Reste après tout" value={rond(s.marge)} tone={couleur(s.marge)} hint={`${rond(s.vente)} vendus HT`} /><Kpi label="Pompage" value={duree(s.joursSite)} hint={`${num(s.m3j * s.n * (s.limite === 'filtration' ? s.volume / (s.m3j * s.n) / s.joursPompe : 1))} m³ par jour`} /><Kpi label="Ton temps" value={`${num(s.heuresTotal)} h`} hint={`route comprise`} /><Kpi label="Prix pour ne rien perdre" value={`${num(s.prixMini, 1)} €/m³`} hint={`vendu ${num(x.prix, 1)} €/m³`} /></div>
      <p className="text-sm leading-relaxed">{mini == null ? <b className="text-[#A80016]">À ce prix, ce chantier perd de l'argent quel que soit le débit.</b> : <>Il faut au moins <b>{num(mini, 1)} m³ par heure et par robot</b> pour ne pas perdre d'argent ici. Compté : {num(s.m3h, 1)}.</>}{volMin != null && ` À une même profondeur, il paie à partir de ${num(volMin)} m³ ; ce chantier en fait ${num(s.volume)}.`}{s.limite === 'filtration' && ' Les géotubes filtrent moins vite que les robots ne pompent : un robot de plus n\'accélère rien.'}</p>

      <div><h4 className="font-bold mb-2">Le calendrier</h4><div className="flex h-5 rounded-md overflow-hidden gap-[2px]" role="img" aria-label={s.phases.map(p => `${p.t} ${duree(p.a - p.de)}`).join(', ')}>{s.phases.map(p => <span key={p.t} style={{ flexGrow: p.a - p.de, minWidth: 6, background: PHASE[p.c] }} />)}</div><ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[13px]">{s.phases.map(p => <li key={p.t} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: PHASE[p.c] }} />{p.t} : <b>{duree(p.a - p.de)}</b></li>)}</ul></div>

      <div><h4 className="font-bold mb-2">Où va la vase</h4>
        <ul className="grid sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Stockage">{stocks.map(y => <li key={y.id}><button type="button" role="radio" aria-checked={y.id === x.stock} onClick={() => onType({ stock: y.id })} className={`w-full h-full text-left rounded-2xl px-3.5 py-2.5 text-sm ${y.id === x.stock ? 'bg-[#0A6CFF]/[0.09] ring-2 ring-[#0A6CFF]' : 'bg-black/[0.04]'}`}><span className="flex justify-between gap-2"><b>{STOCKAGES[y.id].t}</b><b className={`tabular-nums whitespace-nowrap ${couleur(y.s.marge)}`}>{rond(y.s.marge)}</b></span><span className={`block text-xs ${y.s.stock.ok ? MUTED : 'text-[#8A4300] font-semibold'}`}>{num(Math.ceil(y.s.stock.surface / 10) * 10)} m² de terrain{!y.s.stock.ok && `, il n'y en a que ${num(x.terrain)}`}</span></button></li>)}</ul>
        <dl className="mt-3 text-sm divide-y divide-black/[0.07]">{s.stock.faits.map(([a, b]) => <div key={a} className="flex justify-between gap-3 py-1.5"><dt>{a}</dt><dd className="font-bold tabular-nums">{b}</dd></div>)}</dl>
        <p className={`text-sm ${MUTED} mt-1.5`}>{s.stock.attente}.</p>
        {!s.stock.ok && <p className="flex gap-2 mt-2 rounded-xl bg-[#FFE3B8] text-[#6B3800] text-sm p-3"><TriangleAlert size={16} className="flex-shrink-0 mt-0.5" />Pas assez de terrain pour ce stockage.</p>}
      </div>

      <div><div className="flex justify-between font-bold mb-2"><h4>Ce que ça coûte</h4><span className="tabular-nums">{rond(s.cout)}</span></div>
        {groupes.map(y => <details key={y.g} className="border-t border-black/[0.07]"><summary className="flex items-center gap-3 py-2 text-sm cursor-pointer list-none"><span className="w-24 flex-shrink-0">{y.g}</span><Barre part={y.v / gros * 100} c="#3F8A67" /><b className="w-20 text-right tabular-nums">{rond(y.v)}</b></summary><ul className="pb-2 pl-3">{y.l.map(l => <li key={l.t} className="flex justify-between gap-3 py-1 text-[13px]"><span>{l.t}<span className={`block text-xs ${MUTED}`}>{l.d}</span></span><span className="tabular-nums whitespace-nowrap">{eur(Math.round(l.v))}</span></li>)}</ul></details>)}
        <p className={`text-xs ${MUTED} mt-1`}>Touche une ligne pour le détail.</p>
        <div className="flex justify-between font-bold mt-4 mb-1"><h4>Ce que tu factures</h4><span className="tabular-nums">{rond(s.vente)}</span></div><ul className="text-sm divide-y divide-black/[0.07]">{s.ventes.map(y => <li key={y.t} className="flex justify-between gap-3 py-1.5"><span>{y.t}</span><span className="tabular-nums whitespace-nowrap">{rond(y.v)}</span></li>)}</ul>
      </div>

      <div><h4 className="font-bold mb-2">Tes {num(s.heuresTotal)} heures</h4><ul className="space-y-1.5">{s.heures.filter(y => y.v >= 0.05).map(y => <li key={y.t} className="flex items-center gap-3 text-sm"><span className="w-32 flex-shrink-0">{y.t}</span><Barre part={y.v / hMax * 100} c="#5B7DB8" /><b className="w-12 text-right tabular-nums">{num(y.v, y.v < 10 ? 1 : 0)} h</b></li>)}</ul></div>

      <div className="rounded-2xl bg-black/[0.035] p-4 text-sm"><h4 className="font-bold mb-1">Et avec la drague ?</h4><p>Environ {duree(s.drague.jours)} de drague, facturés {rond(s.drague.prix)} au tarif de ton site. Payé ce prix-là, sans compter le stockage, {s.drague.robot > s.drague.prix ? <><b>le robot perdrait {rond(s.drague.robot - s.drague.prix)}</b>. La drague est mieux placée, si elle peut entrer.</> : <><b>le robot te laisserait {rond(s.drague.prix - s.drague.robot)}</b>.</>}</p></div>

      {leviers.length > 0 && <div><h4 className="font-bold">Ce qui change le plus le résultat</h4><p className={`text-xs ${MUTED} mb-2`}>Chaque chiffre passé seul de sa mauvaise à sa bonne valeur.</p><ul className="space-y-2">{leviers.slice(0, 6).map(l => <li key={l.id} className="text-sm"><span className="flex justify-between gap-3"><span>{l.t} <span className={`text-xs ${MUTED}`}>de {num(l.de, 1)} à {num(l.a, 1)} {l.u}</span></span><b className="tabular-nums whitespace-nowrap">{rond(Math.abs(l.haut - l.bas))}</b></span><span className="flex mt-1"><Barre part={Math.abs(l.haut - l.bas) / ecart * 100} c="#E8A21E" /></span></li>)}</ul></div>}

      <details><summary className="cursor-pointer font-bold py-1">Changer ce chantier</summary><div className="grid grid-cols-2 gap-2.5 mt-2">{CHAMPS.map(([k, t, u, m = 1]) => <Field key={k} label={t} suffix={u}><NumInput value={Math.round(x[k] * m * 100) / 100} onChange={v => { if (v !== undefined && v >= 0 && (v > 0 || k === 'prises' || k === 'eau' || k === 'montee' || k === 'km')) onType({ [k]: v / m }); }} /></Field>)}</div><label className="flex items-center gap-2 mt-3 text-sm"><input type="checkbox" checked={x.nuit} onChange={e => onType({ nuit: e.target.checked })} className="w-5 h-5 accent-[#2B6B4E]" />Le robot peut travailler la nuit</label></details>
    </div>
  );
}

const JOUR: Record<EtatJour, { t: string; c: string }> = { installation: { t: 'Installation', c: '#E8A21E' }, pompage: { t: 'Le robot pompe', c: '#2E7D5B' }, repli: { t: 'Repli', c: '#B5651D' }, attente: { t: 'Attend que tu sois libre', c: '#D5DAD7' }, fini: { t: '', c: 'transparent' } };
const ENSEMBLE = ['commune', 'peche', 'camping'];
// Several sites at once: one robot on each, one person going round
function Ensemble({ types, ids, vagues, cas, V, onIds, onVagues }: { types: Type[]; ids: string[]; vagues: number; cas: Simultane[]; V: ReturnType<typeof valeurs>; onIds: (l: string[]) => void; onVagues: (n: number) => void }) {
  const a = cas[ids.length - 1], v = a.v, suites = (l: EtatJour[]) => l.reduce<{ e: EtatJour; n: number }[]>((o, e) => { const d = o[o.length - 1]; if (d?.e === e) d.n++; else o.push({ e, n: 1 }); return o; }, []), presents = (['installation', 'pompage', 'repli', 'attente'] as EtatJour[]).filter(e => v.lignes.some(l => l.jours.includes(e))), total = a.resultat + a.tonTemps;
  return (
    <Section title="Plusieurs chantiers en même temps">
      <p className="text-sm mb-4">Un robot par chantier, et toi seul pour tout : tu installes l'un après l'autre, puis tu fais une tournée tous les {num(V.visiteTous, 1)} jours, {num(V.visiteH, 1)} h sur place à chaque arrêt. Le reste se suit à distance.</p>
      <div className="grid lg:grid-cols-[minmax(250px,4fr)_8fr] gap-6 items-start">
        <div className="space-y-3">{ids.map((id, i) => <div key={i} className="flex items-end gap-2"><Field label={`Robot ${i + 1}`} className="flex-1 min-w-0"><select value={id} onChange={e => onIds(ids.map((y, j) => (j === i ? e.target.value : y)))} className={FIELD}>{types.map(t => <option key={t.id} value={t.id}>{t.nom}, {num(t.surface * t.epaisseur)} m³</option>)}</select></Field>{ids.length > 1 && <button type="button" aria-label={`Retirer le robot ${i + 1}`} onClick={() => onIds(ids.filter((_, j) => j !== i))} className="w-10 h-10 rounded-full bg-black/[0.06] flex items-center justify-center flex-shrink-0"><Minus size={15} /></button>}</div>)}
          {ids.length < 5 && <Button kind="soft" icon={Plus} onClick={() => onIds([...ids, ids.includes('lagune') ? 'commune' : 'lagune'])}>Un robot de plus</Button>}
          <Curseur label="Dans l'année" value={Math.min(vagues, a.maxi)} min={1} max={Math.max(2, Math.min(12, a.maxi))} step={1} format={n => `${n} fois, ${n * ids.length} chantiers à vendre`} onChange={onVagues} onFin={() => {}} /></div>
        <div className="space-y-4 min-w-0">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5"><Kpi label="Reste à l'entreprise" value={rond(a.resultat, 100)} tone={couleur(a.resultat)} hint={`${rond(v.vente * a.vagues, 100)} vendus HT`} /><Kpi label="Ton temps, déjà payé" value={rond(a.tonTemps, 100)} hint={`${num(a.heures)} h dans l'année`} /><Kpi label="Robots en plus" value={rond(a.achat, 100)} hint="une seule fois" /><Kpi label="Première année" value={rond(a.premiere, 100)} tone={couleur(a.premiere)} hint="robots achetés" /></div>
          {a.resultat > 0 && <p className="text-sm">Si c'est toi qui fais tout, entreprise et temps réunis : <b>{rond(total, 100)} par an</b>, avant impôts.</p>}
          <div><h4 className="font-bold mb-2">Une fois, jour par jour : {num(v.jours)} jours</h4><ul className="space-y-1.5">{v.lignes.map((l, i) => <li key={i} className="sm:flex items-center gap-3 text-[13px]"><span className="block sm:w-44 flex-shrink-0 truncate">{i + 1}. {l.t.nom}</span><span className="flex flex-1 h-5 gap-[1px] rounded-md overflow-hidden bg-black/[0.03]" role="img" aria-label={suites(l.jours).filter(y => y.e !== 'fini').map(y => `${JOUR[y.e].t} ${y.n} j`).join(', ')}>{suites(l.jours).map((y, j) => <span key={j} style={{ flexGrow: y.n, flexBasis: 0, background: JOUR[y.e].c }} />)}</span></li>)}</ul><ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[13px]">{presents.map(e => <li key={e} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: JOUR[e].c }} />{JOUR[e].t}</li>)}</ul></div>
          <p className="text-sm">Quand tout tourne, compte <b>{num(v.calme)} h par semaine</b>, route comprise. Sur toute la période, installations comprises : {num(v.parSemaine)} h par semaine. Devis, visites et sondages avant : {num(v.heuresAvant)} h.</p>
          <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className={`text-left text-xs ${MUTED}`}><th className="font-medium py-1">En même temps</th><th className="font-medium text-right">Chantiers</th><th className="font-medium text-right">Ton temps</th><th className="font-medium text-right">Par an</th></tr></thead><tbody>{cas.map(y => <tr key={y.n} className={`border-t border-black/[0.07] ${y === a ? 'font-bold' : ''}`}><td className="py-1.5">{y.n}<span className={`font-normal ${MUTED}`}>{y.n > 1 && ' avec'} {y.v.lignes[y.n - 1].t.nom.toLowerCase()}</span></td><td className="text-right">{y.chantiers}</td><td className="text-right">{num(y.heures)} h</td><td className={`text-right ${couleur(y.resultat)}`}>{rond(y.resultat, 100)}</td></tr>)}</tbody></table></div>
          {a.n > 1 && <p className="text-sm rounded-2xl bg-black/[0.035] p-4">{a.seulJours <= V.saison ? <>Un seul robot pourrait faire ces {a.chantiers} chantiers à la suite, en {num(a.seulJours)} jours sur les {num(V.saison)} utilisables. À ce rythme, {a.n} robots finissent plus tôt, mais ne rapportent pas beaucoup plus. <b>Ils paient quand tu vends davantage de chantiers.</b></> : <>Un seul robot n'y arriverait pas : il lui faudrait {num(a.seulJours)} jours sur les {num(V.saison)} utilisables. <b>Ici, plusieurs robots sont nécessaires.</b></>}</p>}
        </div>
      </div>
    </Section>
  );
}

// A working day, a month and a year with 1, 2 or 3 robots
function ParJour({ l, jours, noms, prix, moyen, onJours, onPrix }: { l: Rythme[]; jours: number; noms: string; prix?: number; moyen: number; onJours: (n: number) => void; onPrix: (v: number | undefined, garder: boolean) => void }) {
  return (
    <Section title="Par jour, avec 1, 2 ou 3 robots">
      <div className="grid lg:grid-cols-3 gap-3">{l.map(y => <div key={y.n} className="rounded-2xl bg-black/[0.04] p-4">
        <p className="font-bold text-[15px]">{y.n} robot{y.n > 1 && 's'}</p>
        <p className={`text-3xl font-bold tracking-tight tabular-nums mt-1 ${couleur(y.jour.reste)}`}>{rond(y.jour.reste)}</p><p className={`text-xs ${MUTED}`}>restent par jour ouvré</p>
        <dl className="mt-3 text-sm divide-y divide-black/[0.07] tabular-nums">{([['Tu factures par jour', rond(y.jour.vente)], ['Ça te coûte par jour', rond(y.jour.cout)], ['dont ton temps', rond(y.jour.tonTemps)], [`Reste par mois, ${JOURS_OUVRES.mois} jours`, rond(y.jour.reste * JOURS_OUVRES.mois, 100)], [`Reste sur ${jours} jours`, rond(y.jour.reste * jours, 100)], ['Chantiers à vendre', num(Math.ceil(y.chantiersAn * jours / JOURS_OUVRES.an))], ['Ta semaine', `${num(y.heuresSemaine)} h`]] as const).map(([a, b]) => <div key={a} className="flex justify-between gap-3 py-1.5"><dt>{a}</dt><dd className="font-bold whitespace-nowrap">{b}</dd></div>)}</dl>
        {y.sature && <p className="flex gap-2 mt-3 rounded-xl bg-[#FFE3B8] text-[#6B3800] text-[13px] p-2.5"><TriangleAlert size={15} className="flex-shrink-0 mt-0.5" />Ta semaine est pleine : des robots attendent que tu sois libre.</p>}
      </div>)}</div>
      <div className="mt-4 grid md:grid-cols-2 gap-x-8 gap-y-4"><div><Curseur label={prix == null ? 'Prix du curage, en moyenne' : 'Prix du curage, tous les chantiers'} value={Math.round((prix ?? moyen) * 2) / 2} min={5} max={40} step={0.5} format={v => `${num(v, 1)} € HT/m³`} onChange={v => onPrix(v, false)} onFin={v => onPrix(v, true)} />{prix != null && <button type="button" onClick={() => onPrix(undefined, true)} className="text-[13px] font-semibold text-[#0A5BD6]">Revenir au prix de chaque chantier</button>}</div><Curseur label="Jours ouvrés remplis dans l'année" value={jours} min={20} max={JOURS_OUVRES.an} step={1} format={n => `${n} sur ${JOURS_OUVRES.an}`} onChange={onJours} onFin={() => {}} /></div>
      <p className="text-sm mt-3">Moyenne quand les chantiers s'enchaînent sans trou : {noms}. Installations, déménagements, pannes et part du prix des robots sont comptés. Le stockage et le dossier sont dans ce que tu factures et dans ce que ça coûte. Les chantiers se choisissent plus bas, dans « Plusieurs chantiers en même temps ».</p>
    </Section>
  );
}

export default function RobotPrevision({ plan, o, mesure, robot, onPrix }: { plan: Plan; o: OutilsPlan; mesure: number | null; robot: { charge: Charge; part: number; heures: number; prix?: number }; onPrix: (v: number | undefined, garder: boolean) => void }) {
  const c = plan.robot.calcul!, garde = o.suivi.reglages.prevision, [b, setB] = useState<ReglagesPrevision | null>(null), attente = useRef<{ t: ReturnType<typeof setTimeout>; v: ReglagesPrevision } | null>(null), regler = useRef(o.regler);
  const r = b ?? garde ?? {}, scen = r.scen ?? 'central', [choix, setChoix] = useState('commune'), [nb, setNb] = useState<number | null>(null);
  useEffect(() => { regler.current = o.regler; });
  // Saved a moment after the last change, and when leaving the screen
  useEffect(() => () => { const a = attente.current; if (a) { clearTimeout(a.t); attente.current = null; regler.current({ prevision: a.v }); } }, []);
  const poser = (p: Partial<ReglagesPrevision>) => { const v = { ...r, ...p }; setB(v); if (attente.current) clearTimeout(attente.current.t); attente.current = { v, t: setTimeout(() => { attente.current = null; regler.current({ prevision: v }); }, 900) }; };
  const hyp = r.hyp, { part, heures, charge, prix } = robot, H = useMemo(() => hypotheses(c, hyp, { pieces: coutPieces(plan.robot.pieces ?? []).total || undefined, coutHeure: plan.prix?.coutHeure, part, heures }), [c, hyp, plan, part, heures]);
  const V = useMemo(() => valeurs(H, scen), [H, scen]), perso = r.types, types = useMemo(() => TYPES.map(t => ({ ...t, ...perso?.[t.id], ...(prix == null ? {} : { prix }) })), [perso, prix]), mix = useMemo(() => ({ ...MIX, ...r.mix }), [r.mix]);
  const force = r.debit ?? mesure, k = useMemo(() => ({ c, charge, mesure: force }), [c, charge, force]);
  const simples = useMemo(() => types.map(t => ({ t, s: meilleurN(t, 1, V, k) })), [types, V, k]), an = useMemo(() => flottes(types, mix, V, k), [types, mix, V, k]);
  const x = types.find(t => t.id === choix)!, calcule = useMemo(() => simulerChantier(types.find(t => t.id === 'commune')!, 1, V, c, { charge }).m3h, [types, V, c, charge]);
  const d = useMemo(() => { const meilleur = meilleurN(x, 5, V, k), n = Math.min(nb ?? 1, meilleur.nMax), s = simulerChantier(x, n, V, c, k); return { s, seul: [1, 2, 3, 4, 5].filter(i => i <= s.nMax).map(i => ({ n: i, s: simulerChantier(x, i, V, c, k) })), mini: debitMini(x, n, V, k), volMin: volumeMini(x, V, k), stocks: x.possibles.map(id => ({ id, s: simulerChantier({ ...x, stock: id }, n, V, c, k) })), leviers: sensibilite(x, n, H, k) }; }, [x, nb, V, c, k, H]);
  const ids = (r.ensemble ?? ENSEMBLE).filter(i => types.some(t => t.id === i)), vagues = r.vagues ?? 3, cas = ids.map((_, i) => simultane(ids.slice(0, i + 1).map(j => types.find(t => t.id === j)!), vagues, V, k)), parJour = [1, 2, 3].map(n => rythme(ids.map(j => types.find(t => t.id === j)!), n, V, k));
  const gagnants = simples.filter(y => y.s.marge > 0).length, seul = an[0], mieux = meilleureFlotte(an), changer = (id: string, p: Partial<Type>) => {
    // A price typed for one job ends the common price; the other jobs keep it
    const base = p.prix !== undefined && prix != null ? Object.fromEntries(TYPES.map(t => [t.id, { ...perso?.[t.id], prix }])) : perso;
    poser({ types: { ...base, [id]: { ...base?.[id], ...p } } }); if (base !== perso) onPrix(undefined, true);
  };
  const choisis = ids.map(i => types.find(t => t.id === i)!), moyen = choisis.reduce((a, t) => a + t.prix * t.surface * t.epaisseur, 0) / choisis.reduce((a, t) => a + t.surface * t.epaisseur, 0);
  const ouvrir = (id: string) => { setChoix(id); setNb(null); if (window.innerWidth < 1024) setTimeout(() => document.getElementById('prevision-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };
  const phrase = seul.chantiers === 0 && mieux.chantiers === 0 ? 'Avec ces chiffres, aucun de ces chantiers ne paie. Ajouter des robots ne change rien.'
    : mieux.n === 1 ? 'Un seul robot suffit pour ces chantiers. Un deuxième servirait de secours, mais ne se paierait pas en moins de 3 ans.'
      : `Avec ${mieux.n} robots, ${rond(mieux.resultat - seul.resultat, 100)} de plus par an qu'avec un seul, pour ${rond(mieux.achat.total, 100)} à investir.`;
  const frein = { chantiers: 'Pour gagner plus, il faut plus de chantiers, pas plus de robots.', robots: 'Ce sont les robots qui manquent de jours.', heures: 'C\'est ton temps qui manque en premier, pas les robots.' }[mieux.limite === 'chantiers' && mieux.heures > V.tempsRobot * 0.9 ? 'heures' : mieux.limite], groupes = [...new Set(Object.values(H).map(y => y.g))];
  return (
    <>
      <Section title="La prévision complète" action={mesure != null && r.debit == null ? <Pill tone="green">sur tes essais</Pill> : <Pill tone="orange">débit pas encore mesuré</Pill>}>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4"><Segmented light value={scen} onChange={v => poser({ scen: v })} options={SCENS} />
          <div className="flex-1 min-w-[240px]"><Curseur label={r.debit == null ? (mesure != null ? 'Débit de tes essais' : 'Débit calculé') : 'Débit que tu imposes'} value={Math.round((force ?? calcule) * 10) / 10} min={0.5} max={8} step={0.1} format={v => `${num(v, 1)} m³/h`} onChange={v => poser({ debit: v })} onFin={() => {}} />{r.debit != null && <button type="button" onClick={() => poser({ debit: undefined })} className="text-[13px] font-semibold text-[#0A5BD6]">Revenir {mesure != null ? 'à tes essais' : 'au calcul'}, {num(mesure ?? calcule, 1)} m³/h</button>}</div></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4"><Kpi label="Une année, un robot" value={rond(seul.resultat, 100)} tone={couleur(seul.resultat)} hint="tout payé, temps compris" /><Kpi label="Chantiers faits" value={`${seul.chantiers} sur ${seul.demandes}`} hint="ceux qui perdent sont refusés" /><Kpi label="Ton temps" value={`${num(seul.heures)} h`} hint={`sur ${num(V.tempsRobot)} h prévues`} /><Kpi label="Types qui paient" value={`${gagnants} sur ${types.length}`} hint="avec un robot" /></div>
        <p className="text-sm mt-3">Le débit est de la vase en place. {mesure == null && <>Rien n'est encore mesuré : bouge le curseur pour voir ce qui se passe s'il sort moins que prévu.</>} {scen === 'prudent' && 'Ici, toutes les mauvaises valeurs tombent en même temps : c\'est le pire cas.'}</p>
      </Section>

      <ParJour l={parJour} jours={r.jours ?? JOURS_OUVRES.an} noms={[...new Set(ids)].map(i => types.find(t => t.id === i)!.nom.toLowerCase()).join(', ')} prix={prix} moyen={moyen} onPrix={onPrix} onJours={n => poser({ jours: n })} />

      <Section title="Huit chantiers types">
        <div className="grid lg:grid-cols-[minmax(270px,5fr)_7fr] gap-6 items-start">
          <ul className="space-y-1.5">{simples.map(({ t, s }) => <li key={t.id}><button type="button" onClick={() => ouvrir(t.id)} aria-pressed={t.id === choix} className={`w-full text-left rounded-2xl px-4 py-3 ${t.id === choix ? 'bg-[#0A6CFF]/[0.09] ring-2 ring-[#0A6CFF]' : 'bg-black/[0.04]'}`}><span className="flex justify-between gap-3"><b className="text-[15px]">{t.nom}</b><b className={`tabular-nums whitespace-nowrap ${couleur(s.marge)}`}>{rond(s.marge)}</b></span><span className={`block text-[13px] ${MUTED}`}>{num(s.volume)} m³, {duree(s.joursSite)} de pompage, {num(s.heuresTotal)} h de travail</span></button></li>)}<li className={`text-xs ${MUTED} px-1 pt-1`}>Ce qui reste pour l'entreprise avec un robot, une fois tout payé. Prix de vente : ton site, bas de fourchette pour les communes et les entreprises.</li></ul>
          <Detail key={x.id} x={x} {...d} onN={setNb} onType={p => changer(x.id, p)} modifie={!!perso?.[x.id]} onReset={() => { const t = { ...perso }; delete t[x.id]; poser({ types: t }); }} />
        </div>
      </Section>

      <Ensemble types={types} ids={ids} vagues={vagues} cas={cas} V={V} onIds={l => poser({ ensemble: l })} onVagues={n => poser({ vagues: n })} />

      <Section title="Combien de robots pour l'année ?">
        <p className="text-[17px] font-semibold leading-snug">{phrase}</p>{mieux.chantiers > 0 && <p className="text-sm mt-1">{frein}</p>}
        <div className="grid lg:grid-cols-[minmax(250px,4fr)_8fr] gap-6 mt-4 items-start">
          <div><h4 className="font-bold mb-1">Chantiers demandés dans l'année</h4><ul className="divide-y divide-black/[0.07]">{types.map(t => <li key={t.id} className="flex items-center gap-2 py-1.5 text-sm"><span className="flex-1">{t.nom}</span><button type="button" aria-label={`Un de moins : ${t.nom}`} disabled={!mix[t.id]} onClick={() => poser({ mix: { ...r.mix, [t.id]: mix[t.id] - 1 } })} className="w-9 h-9 rounded-full bg-black/[0.06] flex items-center justify-center disabled:opacity-30"><Minus size={15} /></button><b className="w-6 text-center tabular-nums">{mix[t.id]}</b><button type="button" aria-label={`Un de plus : ${t.nom}`} onClick={() => poser({ mix: { ...r.mix, [t.id]: mix[t.id] + 1 } })} className="w-9 h-9 rounded-full bg-black/[0.06] flex items-center justify-center"><Plus size={15} /></button></li>)}</ul><p className={`text-xs ${MUTED} mt-1.5`}>Nombres d'exemple : mets ce que tu penses vendre.</p></div>
          <ul className="space-y-2">{an.map(y => <li key={y.n} className={`rounded-2xl px-4 py-3 ${y === mieux ? 'bg-[#2E9E5B]/[0.1] ring-1 ring-[#2E9E5B]/40' : 'bg-black/[0.04]'}`}>
            <div className="flex flex-wrap justify-between gap-x-3"><b className="text-[15px] flex items-center gap-1.5">{y.n} robot{y.n > 1 && 's'}{y === mieux && <Check size={15} className="text-[#14602A]" aria-label="le meilleur" />}</b><b className={`tabular-nums ${couleur(y.resultat)}`}>{rond(y.resultat, 100)} par an</b></div>
            <p className={`text-[13px] ${MUTED}`}>{y.chantiers} chantiers sur {y.demandes}, {num(Math.round(y.volume / 10) * 10)} m³, {num(y.heures)} h de travail, robots occupés {num(y.occupation * 100)} % du temps</p>
            {y.n > 1 && <p className="text-[13px] mt-0.5">À investir : <b>{rond(y.achat.total, 100)}</b>, dont {num(y.achat.heures)} h d'atelier. Prêts en {y.achat.semaines} semaines. {y.retour == null ? 'Ne se rembourse pas avec ces chantiers.' : y.retour > 10 ? 'Remboursé en plus de 10 ans.' : `Remboursé en ${y.retour < 1 ? `${Math.max(1, Math.round(y.retour * 12))} mois` : `${num(y.retour, 1)} ans`}.`}</p>}
          </li>)}</ul>
        </div>
      </Section>

      <Section title="Tous les chiffres utilisés" action={hyp && Object.keys(hyp).length > 0 && <Button icon={RotateCcw} className="!px-3 !py-1.5 !text-[13px]" onClick={() => poser({ hyp: {} })}>Tout remettre</Button>}>
        <p className="text-sm mb-2">Change la valeur prévue, tout se recalcule. Les valeurs « va mal » et « va bien » suivent.</p>
        {groupes.map(t => <details key={t} className="border-t border-black/[0.07]"><summary className="cursor-pointer font-semibold py-2.5 text-[15px]">{t}</summary><ul className="pb-3 grid md:grid-cols-2 gap-x-8">{(Object.keys(H) as IdHyp[]).filter(i => H[i].g === t).map(i => { const y = H[i]; return <li key={i} className="flex items-center gap-3 py-2 border-b border-black/[0.05]"><span className="flex-1 min-w-0 text-sm">{y.t}<span className={`block text-xs ${MUTED}`}>{SOURCES[y.s]}, de {num(y.v[0], 2)} à {num(y.v[2], 2)}{y.note && `. ${y.note}`}</span></span><span className="w-[124px] flex-shrink-0"><Field label="" suffix={y.u}><NumInput aria-label={y.t} value={Math.round(y.v[1] * 100) / 100} onChange={v => { if (v !== undefined && v > 0 && Math.abs(v - y.v[1]) > 0.004) poser({ hyp: { ...hyp, [i]: v } }); }} className="!pr-14" /></Field></span></li>; })}</ul></details>)}
      </Section>
    </>
  );
}
