import { useEffect, useMemo, useState } from 'react';
import { Clock, ChevronLeft, ChevronRight, Plus, Printer, Mail, Trash2, SlidersHorizontal } from 'lucide-react';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { loadSuiviConfig } from '../../lib/suiviConfig';
import { fetchSessionsBetween } from '../../hooks/useSuiviSessions';
import { useSaisies, useToday } from '../../hooks/useMetier';
import { feuille, hhmm, lundiDe, parSemaine, TYPES_HEURES, type JourHeures, type SaisieHeures, type TypeHeures } from '../../lib/heures';
import { plusJours } from '../../lib/factures';
import { esc, mailto, openPrint } from '../../lib/print';
import type { SuiviSession } from '../../types/suivi';
import Segmented from '../ui/Segmented';
import { attempt, Button, Field, FIELD, Kpi, MUTED, NumInput, Page, Pill, Section, Sheet, toastError } from '../ui/kit';

interface Reglages { pauseMin: number; comptable?: string }
const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const jourFr = (d: string, f = 'EEEE d') => format(new Date(`${d}T12:00:00`), f, { locale: fr });

export default function HeuresView() {
  const today = useToday();
  const [mois, setMois] = useState(() => startOfMonth(new Date()));
  const [nom, setNom] = useState('');
  const [reglages, setReglages] = useState<Reglages>({ pauseMin: 0 });
  const [regler, setRegler] = useState(false);
  const [saisir, setSaisir] = useState<{ date: string; saisie?: SaisieHeures } | null>(null);
  const { items: toutes, add, update, remove } = useSaisies();
  // whole weeks, so that overtime is right for the weeks shared by two months
  const debut = iso(mois), fin = iso(endOfMonth(mois)), d0 = lundiDe(debut), d1 = plusJours(lundiDe(fin), 6);
  const [data, setData] = useState<{ cle: string; sessions: SuiviSession[]; erreur?: boolean }>({ cle: '', sessions: [] });

  useEffect(() => { loadSuiviConfig().then(c => { if (c.salarieName) setNom(c.salarieName); }); }, []);
  useEffect(() => onSnapshot(doc(db, 'config', 'heures'), s => { const x = s.data(); if (x) setReglages({ pauseMin: x.pauseMin ?? 0, comptable: x.comptable }); }, () => undefined), []);
  useEffect(() => {
    let stale = false;
    fetchSessionsBetween(d0, d1).then(sessions => { if (!stale) setData({ cle: d0 + d1, sessions }); }).catch(() => { if (!stale) setData({ cle: d0 + d1, sessions: [], erreur: true }); });
    return () => { stale = true; };
  }, [d0, d1]);
  const pret = data.cle === d0 + d1;

  const jours = useMemo(() => feuille(d0, d1, pret ? data.sessions.filter(s => s.operateur === 'salarie') : [], toutes.filter(s => s.personne === nom), reglages.pauseMin), [d0, d1, pret, data, toutes, nom, reglages.pauseMin]);
  const duMois = jours.filter(j => j.date >= debut && j.date <= fin);
  const semaines = parSemaine(jours);
  const total = duMois.reduce((a, j) => a + j.travail, 0), absences = duMois.reduce((a, j) => a + j.absence, 0);
  // A week belongs to the month in which it ends, as on most pay slips
  const payees = semaines.filter(s => { const dim = plusJours(s.semaine, 6); return dim >= debut && dim <= fin; });
  const sup25 = payees.reduce((a, s) => a + s.sup25, 0), sup50 = payees.reduce((a, s) => a + s.sup50, 0);
  const titre = format(mois, 'MMMM yyyy', { locale: fr });

  const detail = (j: JourHeures) => [...j.chantiers.map(c => `${c}${j.debut ? ` ${j.debut} à ${j.fin ?? '?'}` : ''}`), ...j.saisies.map(s => `${TYPES_HEURES[s.type].label} ${hhmm(s.heures)}${s.note ? ` (${s.note})` : ''}`)].join(', ');
  const imprimer = () => openPrint(`Heures de ${nom}`, titre, `<table><thead><tr><th>Jour</th><th>Détail</th><th class="r">Travail</th><th class="r">Absence</th></tr></thead><tbody>${duMois.map(j => `<tr class="${[0, 6].includes(new Date(`${j.date}T12:00:00`).getDay()) ? 'we' : ''}"><td>${esc(jourFr(j.date, 'EEE d'))}</td><td>${esc(detail(j))}</td><td class="r">${j.travail ? hhmm(j.travail) : ''}</td><td class="r">${j.absence ? hhmm(j.absence) : ''}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Total ${esc(titre)}</td><td class="r">${hhmm(total)}</td><td class="r">${absences ? hhmm(absences) : ''}</td></tr></tfoot></table>
<h2>Semaines terminées dans le mois</h2><table><thead><tr><th>Semaine du</th><th class="r">Travail</th><th class="r">Jusqu'à 35 h</th><th class="r">36e à 43e h (+25 %)</th><th class="r">Au-delà (+50 %)</th></tr></thead><tbody>${payees.map(s => `<tr><td>${jourFr(s.semaine, 'd MMMM')}</td><td class="r">${hhmm(s.travail)}</td><td class="r">${hhmm(s.normales)}</td><td class="r">${s.sup25 ? hhmm(s.sup25) : ''}</td><td class="r">${s.sup50 ? hhmm(s.sup50) : ''}</td></tr>`).join('')}</tbody></table>
<p class="m" style="margin-top:10px">${reglages.pauseMin ? `Pause de ${reglages.pauseMin} minutes déduite les jours de plus de 6 h sans coupure. ` : ''}Majorations indicatives selon le barème légal, à valider par le comptable.</p><div class="sig"><div>Le salarié</div><div>L'employeur</div></div>`) || toastError('Fenêtre bloquée par le navigateur');
  const corps = `Bonjour,\n\nVoici les heures de ${nom} pour ${titre} :\n\n${duMois.filter(j => j.travail || j.absence).map(j => `${jourFr(j.date, 'EEE d')} : ${j.travail ? hhmm(j.travail) : ''}${j.absence ? ` ${j.saisies.filter(s => !TYPES_HEURES[s.type].travail).map(s => TYPES_HEURES[s.type].label.toLowerCase()).join(', ')} ${hhmm(j.absence)}` : ''}`.trimEnd()).join('\n')}\n\nTotal : ${hhmm(total)}\nHeures à +25 % : ${hhmm(sup25)}, à +50 % : ${hhmm(sup50)} (à valider)\n\nCordialement,\nETS Vandaele Marcel et Fils`;

  return (
    <Page title="Heures" subtitle={nom ? `Feuille de ${nom} pour la paie` : 'Feuille pour la paie'} icon={Clock} tone="teal"
      actions={<><Button kind="soft" icon={SlidersHorizontal} aria-label="Réglages" onClick={() => setRegler(true)} /><Button kind="primary" icon={Plus} onClick={() => setSaisir({ date: today >= debut && today <= fin ? today : debut })}>Heures</Button></>}
      toolbar={<div className="flex items-center gap-2"><Button kind="soft" icon={ChevronLeft} aria-label="Mois précédent" onClick={() => setMois(m => addMonths(m, -1))} /><p className="font-bold text-lg min-w-[150px] text-center first-letter:uppercase">{titre}</p><Button kind="soft" icon={ChevronRight} aria-label="Mois suivant" onClick={() => setMois(m => addMonths(m, 1))} /></div>}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Kpi label="Travail du mois" value={hhmm(total)} hint={`${duMois.filter(j => j.travail > 0).length} jours`} />
        <Kpi label="À +25 %" value={hhmm(sup25)} hint="36e à 43e heure" /><Kpi label="À +50 %" value={hhmm(sup50)} hint="au-delà de 43 h" /><Kpi label="Absences" value={hhmm(absences)} hint="congés, maladie, fériés" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button kind="soft" icon={Printer} onClick={imprimer}>Imprimer ou PDF</Button>
        <a href={mailto(reglages.comptable, `Heures de ${nom}, ${titre}`, corps)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-white/70 hover:bg-white"><Mail size={15} />Préparer le mail au comptable</a>
      </div>
      {data.erreur && pret && <p className="text-sm text-[#A80016]">Les sessions n'ont pas pu être lues. Vérifie la connexion.</p>}
      {semaines.map(s => {
        const js = jours.filter(j => j.semaine === s.semaine && j.date >= debut && j.date <= fin);
        if (!js.length) return null;
        return (
          <Section key={s.semaine} flush title={`Semaine du ${jourFr(s.semaine, 'd MMMM')}`} action={<span className="text-[13px] tabular-nums"><b>{hhmm(s.travail)}</b>{s.sup25 > 0 && <span className={MUTED}> dont {hhmm(s.sup25 + s.sup50)} sup.</span>}</span>}>
            <ul className="divide-y divide-black/[0.06]">
              {js.map(j => {
                const we = [0, 6].includes(new Date(`${j.date}T12:00:00`).getDay()), vide = !j.travail && !j.absence;
                return (
                  <li key={j.date}><button onClick={() => setSaisir({ date: j.date, saisie: j.saisies.length === 1 && !j.sessionsH ? j.saisies[0] : undefined })} className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/60 ${we ? 'bg-black/[0.03]' : ''}`}>
                    <span className={`w-24 text-sm first-letter:uppercase ${j.date === today ? 'font-bold text-[#0A5BD6]' : vide ? MUTED : 'font-medium'}`}>{jourFr(j.date)}</span>
                    <span className={`flex-1 min-w-0 text-xs truncate ${MUTED}`}>{detail(j)}</span>
                    {j.absence > 0 && <Pill tone="orange">{hhmm(j.absence)}</Pill>}
                    <span className="w-16 text-right font-semibold tabular-nums text-sm">{!pret ? '…' : j.travail ? hhmm(j.travail) : ''}</span>
                  </button></li>);
              })}
            </ul>
          </Section>);
      })}
      <p className={`text-xs ${MUTED} px-1`}>Les heures de chantier viennent des sessions enregistrées par {nom} dans le suivi. Les majorations suivent le barème légal (35 h, puis 43 h) et restent à valider par ton comptable.</p>

      {saisir && <Saisie date={saisir.date} initial={saisir.saisie} jour={jours.find(j => j.date === saisir.date)} onClose={() => setSaisir(null)} onDelete={id => attempt(() => remove(id), 'Heures retirées')}
        onSave={async s => { if (await attempt(() => (saisir.saisie ? update(saisir.saisie.id, s) : add({ ...s, personne: nom })), 'Heures enregistrées')) setSaisir(null); }} />}
      {regler && (
        <Sheet title="Réglages" icon={SlidersHorizontal} tone="gray" onClose={() => setRegler(false)}>
          <p className="text-sm font-semibold mb-1.5">Pause déjeuner</p>
          <Segmented light value={String(reglages.pauseMin)} onChange={v => attempt(() => setDoc(doc(db, 'config', 'heures'), { pauseMin: Number(v) }, { merge: true }))} options={['0', '30', '45', '60'].map(v => ({ value: v, label: v === '0' ? 'Ne rien déduire' : `${v} min` }))} />
          <p className={`text-xs ${MUTED} mt-2 mb-5`}>Déduite une fois par jour, seulement quand la session dépasse 6 heures sans coupure. À régler si {nom} laisse la session tourner pendant le repas.</p>
          <Field label="Mail du comptable"><input type="email" className={FIELD} defaultValue={reglages.comptable ?? ''} onBlur={e => attempt(() => setDoc(doc(db, 'config', 'heures'), { comptable: e.target.value.trim() }, { merge: true }))} placeholder="paie@cabinet.fr" /></Field>
        </Sheet>
      )}
    </Page>
  );
}

function Saisie({ date, initial, jour, onClose, onSave, onDelete }: { date: string; initial?: SaisieHeures; jour?: JourHeures; onClose: () => void; onSave: (s: Omit<SaisieHeures, 'id' | 'personne'>) => void; onDelete: (id: string) => void }) {
  const [d, setD] = useState(date);
  const [type, setType] = useState<TypeHeures>(initial?.type ?? 'atelier');
  const [heures, setHeures] = useState<number | undefined>(initial?.heures ?? 7);
  const [note, setNote] = useState(initial?.note ?? '');
  return (
    <Sheet title={initial ? 'Modifier les heures' : 'Ajouter des heures'} icon={Clock} tone="teal" onClose={onClose} footer={<><Button className="ml-auto" onClick={onClose}>Annuler</Button><Button kind="primary" disabled={!heures || heures <= 0 || heures > 24 || !d} onClick={() => onSave({ date: d, type, heures: heures!, note: note.trim() || undefined })}>Enregistrer</Button></>}>
      {!!jour?.sessionsH && <p className={`text-sm ${MUTED} mb-3`}>{hhmm(jour.sessionsH)} viennent déjà du suivi ce jour-là. Ce que tu ajoutes ici s'y additionne.</p>}
      <Segmented light value={type} onChange={setType} options={(Object.keys(TYPES_HEURES) as TypeHeures[]).map(t => ({ value: t, label: TYPES_HEURES[t].label }))} />
      <div className="grid grid-cols-2 gap-3 mt-4">
        <Field label="Jour"><input type="date" className={FIELD} value={d} onChange={e => setD(e.target.value)} /></Field>
        <Field label="Durée" suffix="heures"><NumInput value={heures} onChange={setHeures} /></Field>
        <Field label="Note" className="col-span-2"><input className={FIELD} value={note} onChange={e => setNote(e.target.value)} placeholder="Entretien de la drague, trajet retour…" /></Field>
      </div>
      {!!jour?.saisies.length && !initial && (
        <ul className="mt-5 space-y-1.5">{jour.saisies.map(s => <li key={s.id} className="flex items-center gap-2 text-sm"><span className="flex-1">{TYPES_HEURES[s.type].label} · {hhmm(s.heures)}{s.note ? ` · ${s.note}` : ''}</span><button aria-label="Retirer" onClick={() => onDelete(s.id)} className="p-2 text-[#7B8580] hover:text-[#C4001A]"><Trash2 size={15} /></button></li>)}</ul>
      )}
      {initial && <Button kind="danger" icon={Trash2} className="mt-5" onClick={() => { onDelete(initial.id); onClose(); }}>Retirer ces heures</Button>}
    </Sheet>
  );
}
