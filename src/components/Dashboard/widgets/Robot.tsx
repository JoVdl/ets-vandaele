import { useState } from 'react';
import { Bot, Check, ExternalLink, FlaskConical, KeyRound, Plus, Satellite, Thermometer, TriangleAlert, Wifi, Wrench, Zap } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { usePlan, useVeille } from '../../../hooks/usePlan';
import { useRobot } from '../../../hooks/useRobot';
import { debitEssais, etapes, etatPhases } from '../../../lib/plan';
import type { Direct } from '../../../lib/robotDirect';
import EcranRobot from '../../Plan/Robot';
import { Echeance } from '../../Plan/Points';
import { Button, FIELD, Kpi, MUTED, num, Pill, Section } from '../../ui/kit';
import { Carte, type Ouverture } from './Carte';

type P = ReturnType<typeof usePlan>;
const depuis = (iso: string) => formatDistanceToNow(new Date(iso), { locale: fr, addSuffix: true });
const Voyant = ({ d }: { d: Direct }) => <span className="relative flex w-3 h-3 flex-shrink-0">{d.enLigne && <span className={`absolute inset-0 rounded-full animate-ping opacity-60 ${d.alertes.length ? 'bg-[#E0231C]' : 'bg-[#34C759]'}`} />}<span className={`relative w-3 h-3 rounded-full ${!d.enLigne ? 'bg-[#9AA5A0]' : d.alertes.length ? 'bg-[#E0231C]' : 'bg-[#34C759]'}`} /></span>;
const Avance = ({ t }: { t: NonNullable<Direct['travail']> }) => { const p = Math.round((t.fait / t.total) * 100); return <div className="mt-2"><p className="flex justify-between text-[13px]"><span>{t.quoi}</span><b className="tabular-nums">{t.fait} sur {t.total}, {p} %</b></p><div className="h-2.5 rounded-full bg-black/[0.08] overflow-hidden mt-1"><div className="h-full rounded-full bg-[#2E9E5B] transition-[width] duration-700" style={{ width: `${p}%` }} /></div></div>; };

function Ennuis({ p }: { p: P }) {
  const [t, setT] = useState(''), l = p.suivi.ennuis ?? [], ouverts = l.filter(e => !e.faitLe), finis = l.filter(e => e.faitLe);
  const ajouter = async () => { if (!t.trim()) return; if (await p.changer(s => ({ ...s, ennuis: [...(s.ennuis ?? []), { id: `e-${Date.now().toString(36)}`, le: p.today, texte: t.trim() }] }), 'Noté')) setT(''); };
  const ligne = (e: (typeof l)[number]) => <li key={e.id}><button type="button" role="checkbox" aria-checked={!!e.faitLe} onClick={() => { const fait = !e.faitLe; p.changer(s => ({ ...s, ennuis: (s.ennuis ?? []).map(x => (x.id === e.id ? { ...x, faitLe: fait ? p.today : undefined } : x)) }), fait ? 'Réglé' : undefined); }} className="w-full text-left flex gap-2.5 py-2 text-sm"><span className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${e.faitLe ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0] bg-white/80'}`}>{e.faitLe && <Check size={12} strokeWidth={3.5} />}</span><span className={`flex-1 ${e.faitLe ? 'opacity-60' : ''}`}>{e.texte}<span className={`block text-xs ${MUTED}`}>{e.faitLe ? `réglé le ${e.faitLe.split('-').reverse().join('/')}` : `noté le ${e.le.split('-').reverse().join('/')}`}</span></span></button></li>;
  return (
    <Section title="Pannes et idées" action={ouverts.length > 0 && <Pill tone="orange">{ouverts.length} à régler</Pill>}>
      <form onSubmit={e => { e.preventDefault(); ajouter(); }} className="flex gap-2"><input value={t} onChange={e => setT(e.target.value)} placeholder="La pige se coince, essayer un autre lest…" aria-label="Panne ou idée" className={FIELD} /><Button kind="primary" type="submit" icon={Plus} disabled={!t.trim()}>Noter</Button></form>
      {ouverts.length > 0 && <ul className="divide-y divide-black/[0.07] mt-2">{ouverts.map(ligne)}</ul>}
      {finis.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold py-1">Réglé ({finis.length})</summary><ul>{[...finis].reverse().slice(0, 20).map(ligne)}</ul></details>}
    </Section>
  );
}

function Detail({ p }: { p: P }) {
  const plan = p.plan!, { d, erreur, etangs, branche } = useRobot(plan.robot.direct, true), v = useVeille(), points = v.points.filter(x => /robot|motralec/i.test(`${x.id} ${x.titre} ${x.quoiFaire}`)), t = d?.t ?? {}, n = (k: string) => (typeof t[k] === 'number' ? (t[k] as number) : undefined);
  const wifi = n('wifiRssi'), chauffe = n('espTemp'), energie = n('energyWh'), suite = etapes(plan, p.suivi, p.today).filter(e => e.domaine === 'robot' && !e.faitLe);
  return (
    <div className="space-y-4">
      {branche && <Section title="En direct" action={plan.robot.appli && <a href={plan.robot.appli} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0A5BD6]">Piloter dans son application<ExternalLink size={13} /></a>}>
        {!d ? <p className="text-sm">{erreur ? 'Le robot ne peut pas être lu pour l\'instant. Nouvel essai tout seul.' : 'Recherche du robot…'}</p> : <>
          <div className="flex items-center gap-3"><Voyant d={d} /><p className="text-xl font-bold tracking-tight">{d.titre}</p><p className={`text-sm ${MUTED}`}>{d.enLigne ? 'mis à jour à l\'instant' : `dernière nouvelle ${depuis(d.vu)}`}</p></div>
          {d.alertes.map(a => <p key={a} role="alert" className="flex gap-2 mt-3 rounded-2xl bg-[#FFDAD6] text-[#8A0012] font-semibold text-sm p-3"><TriangleAlert size={17} className="flex-shrink-0" />{a}</p>)}
          {d.travail && <Avance t={d.travail} />}
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 ${d.enLigne ? '' : 'opacity-70'}`}><Kpi label={d.gps.t} value={d.gps.cm ? `± ${d.gps.cm} cm` : 'À revoir'} hint={`${n('satellites') ?? 0} satellites`} tone={d.gps.ok ? '' : 'text-[#8A4300]'} /><Kpi label="Wifi" value={wifi === undefined ? 'Inconnu' : wifi > -60 ? 'Bon' : wifi > -72 ? 'Moyen' : 'Faible'} hint={wifi === undefined ? undefined : `${wifi} dBm`} /><Kpi label="Carte" value={chauffe === undefined ? 'Inconnue' : `${Math.round(chauffe)} °C`} hint={`version ${n('fwVersion') ?? '?'}`} /><Kpi label="Énergie" value={energie ? `${num(energie)} Wh` : 'Aucune'} hint="depuis l'ouverture de l'étang" /></div>
          {!d.enLigne && <p className={`text-xs ${MUTED} mt-2`}>Ces valeurs datent de son dernier message.</p>}</>}
      </Section>}
      {points.length > 0 && <Section title="À régler pour avancer"><ul className="divide-y divide-black/[0.07] -my-2">{points.map(x => <li key={x.id} className="py-2.5 text-sm"><p className="font-semibold">{x.titre}</p><p className={MUTED}>{x.quoiFaire}</p><div className="flex gap-2 mt-2">{x.mail && <a href={`mailto:${x.mail.a}?subject=${encodeURIComponent(x.mail.objet)}&body=${encodeURIComponent(x.mail.texte)}`} className="rounded-full bg-black/[0.06] px-3 py-1.5 text-[13px] font-semibold">Écrire le mail</a>}<Button className="!px-3 !py-1.5 !text-[13px]" icon={Check} onClick={() => v.cocher(x.id, 'Marqué comme fait')}>C'est fait</Button></div></li>)}</ul></Section>}
      {suite.length > 0 && <Section title="Prochaines étapes"><ul className="divide-y divide-black/[0.07] -my-1">{suite.map(e => <li key={e.id} className="flex items-center gap-3 py-2 text-sm"><button type="button" onClick={() => p.cocher(e.id, 'Étape faite')} aria-label={`Marquer comme faite : ${e.titre}`} className="w-5 h-5 rounded-full border-2 border-[#9AA5A0] hover:bg-[#34C759] flex-shrink-0" /><span className="flex-1">{e.titre}</span><Echeance date={e.quand} today={p.today} /></li>)}</ul></Section>}
      <div id="robot-panne" className="scroll-mt-4"><Ennuis p={p} /></div>
      {!!etangs?.length && <Section title="Ses étangs"><ul className="divide-y divide-black/[0.07] -my-2">{etangs.map(e => <li key={e.id} className="flex justify-between gap-3 py-2.5 text-sm"><span><b>{e.nom}</b> <span className={MUTED}>{num(e.surface)} m²</span></span><span className="tabular-nums whitespace-nowrap">{e.sondages ? `${e.sondages} sondages` : <span className={MUTED}>pas encore sondé</span>}{e.cures > 0 && `, ${e.cures} cases curées`}</span></li>)}</ul></Section>}
      <EcranRobot plan={plan} o={p} />
    </div>
  );
}

// Opens the full tool at the right form
const aller = (o: Ouverture, id: string) => { o.ouvrir('robot'); setTimeout(() => { const e = document.getElementById(id); e?.scrollIntoView({ block: 'center' }); e?.querySelector('input')?.focus({ preventScroll: true }); }, 450); };

export default function Robot({ o }: { o: Ouverture }) {
  const p = usePlan(), { d, erreur, branche } = useRobot(o.ouvert === 'robot' ? undefined : p.plan?.robot.direct);
  if (!p.plan) return <Carte id="robot" title="Robot" icon={Bot} tone="teal" href="#plan" o={o}><a href="#plan" className="flex items-center gap-2 text-[13px] font-semibold text-[#0A4FC0]"><KeyRound size={14} />{p.etat === 'chargement' ? 'Ouverture…' : 'Ouvrir mon lien privé'}</a></Carte>;
  const phases = etatPhases(p.plan, p.suivi, p.today), i = Math.max(0, phases.findIndex(x => x.statut !== 'reussie')), ph = phases[i], faits = ph.criteres.filter(c => p.suivi.faits[c.id]).length, reste = ph.criteres.filter(c => !p.suivi.faits[c.id]), mesure = debitEssais(p.suivi.essais), ennuis = (p.suivi.ennuis ?? []).filter(e => !e.faitLe), rssi = d?.t.wifiRssi, temp = d?.t.espTemp;
  return (
    <Carte id="robot" title="Robot" icon={Bot} tone="teal" href="#plan/robot" linkLabel="Voir dans le plan" count={d?.alertes.length || undefined} o={o} large detail={<Detail p={p} />}>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <div className="flex-1 min-w-[230px]">
          {!branche ? null : !d ? <p className={`text-[13px] ${MUTED}`}>{erreur ? 'Robot illisible pour l\'instant' : 'Recherche du robot…'}</p> : <>
            <p className="flex items-center gap-2.5"><Voyant d={d} /><span className="text-xl font-bold tracking-tight tabular-nums">{d.titre}</span></p>
            {d.alertes.length > 0 ? <p role="alert" className="text-[13px] font-semibold text-[#8A0012] mt-1.5">{d.alertes[0]}</p> : d.travail ? <Avance t={d.travail} /> : <p className={`text-[13px] ${MUTED} mt-1`}>{d.enLigne ? 'Prêt à travailler' : `Dernière nouvelle ${depuis(d.vu)}`}</p>}
            {d.enLigne && <p className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-[13px] font-medium"><span className="flex items-center gap-1.5"><Satellite size={14} />{d.gps.cm ? `± ${d.gps.cm} cm` : d.gps.t}</span>{typeof rssi === 'number' && <span className="flex items-center gap-1.5"><Wifi size={14} />{rssi > -60 ? 'bon' : rssi > -72 ? 'moyen' : 'faible'}</span>}{typeof temp === 'number' && <span className="flex items-center gap-1.5"><Thermometer size={14} />{Math.round(temp)} °C</span>}</p>}</>}
          <p className="flex flex-wrap gap-1.5 mt-2.5"><Pill tone={mesure == null ? 'gray' : mesure >= p.plan.robot.seuilM3h ? 'green' : 'orange'}><Zap size={11} className="mr-1" />{mesure == null ? 'aucun curage mesuré' : `${num(mesure, 1)} m³/h mesurés`}</Pill>{ennuis.length > 0 && <Pill tone="orange"><Wrench size={11} className="mr-1" />{ennuis.length} à régler</Pill>}</p>
        </div>
        <div className="flex-[1.3] min-w-[240px]">
          <p className="flex justify-between gap-3 text-[13px]"><b>Examen {i + 1} : {ph.nom}</b><span className="tabular-nums">{faits} sur {ph.criteres.length}</span></p>
          <div className="flex gap-1 mt-1.5" aria-hidden="true">{ph.criteres.map((c, k) => <span key={c.id} className={`h-2 flex-1 rounded-full ${k < faits ? 'bg-[#2E9E5B]' : 'bg-black/[0.1]'}`} />)}</div>
          <ul className="mt-1.5" data-actif>{reste.slice(0, 3).map(c => <li key={c.id}><button type="button" onClick={() => p.cocher(c.id, 'Examen validé')} aria-label={`Valider : ${c.texte}`} className="w-full text-left flex items-center gap-2 py-1 text-[13px]"><span className="w-5 h-5 rounded-md border-2 border-[#7F9A9F] bg-white/60 flex-shrink-0" /><span className="truncate">{c.texte}</span></button></li>)}</ul>
        </div>
        <div className="flex sm:flex-col gap-2 justify-center"><Button kind="soft" icon={FlaskConical} className="!px-3.5 !py-1.5 !text-[13px]" onClick={() => aller(o, 'robot-essai')}>Noter un essai</Button><Button kind="soft" icon={Wrench} className="!px-3.5 !py-1.5 !text-[13px]" onClick={() => aller(o, 'robot-panne')}>Noter une panne</Button></div>
      </div>
    </Carte>
  );
}
