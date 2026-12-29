import { useMemo, useState } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Chantier } from '../../types';
import type { SuiviSession } from '../../types/suivi';
import { computeBilling } from '../../lib/billing';
import { setChantierFacturation } from '../../lib/chantierBilling';
import { DELAI_JOURS, plusJours } from '../../lib/factures';
import { openPrint } from '../../lib/print';
import { releveHtml } from '../../lib/releve';
import { attempt, eur, num, parseNum, toastError } from '../ui/kit';
import Segmented from '../ui/Segmented';

type Mode = 'prorata' | 'heure' | 'total';
type Facturation = NonNullable<Chantier['facturation']>;
const champ = 'mt-1 w-full bg-white/[0.06] text-slate-200 text-sm rounded-lg px-2.5 py-2 border border-white/[0.08]';
const txt = (n?: number) => (n == null ? '' : String(n).replace('.', ','));

// Patron-only billing follow-up: how the job was sold, hours done, what can be billed and what is still to invoice.
export default function BillingPanel({ chantier, sessions, liveMinutes = 0, volumeOf }: { chantier: Chantier; sessions: SuiviSession[]; liveMinutes?: number; volumeOf?: (s: SuiviSession) => number }) {
  const f = chantier.facturation ?? {};
  const [mode, setMode] = useState<Mode>(f.prorata ? 'prorata' : f.tarifHoraire != null && f.montantTotal == null ? 'heure' : 'total');
  const [regler, setRegler] = useState(!f.prorata && f.tarifHoraire == null && f.montantTotal == null);
  const [v, setV] = useState({ prixJour: txt(f.prorata?.prixJourHT), heuresJour: txt(f.prorata?.heuresJour ?? 7), frais: txt(f.prorata?.fraisFixesHT), tva: txt(f.prorata?.tvaPct ?? 20), tarif: txt(f.tarifHoraire), total: txt(f.montantTotal) });
  const [fDate, setFDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [fMontant, setFMontant] = useState('');
  const [fNote, setFNote] = useState('');
  const b = useMemo(() => computeBilling(chantier, sessions, liveMinutes), [chantier, sessions, liveMinutes]);
  const factures = f.factures ?? [];
  const hj = f.prorata?.heuresJour ?? 7;
  const champs = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }), inputMode: 'decimal' as const, className: champ });

  const save = (next: Facturation, ok?: string) => attempt(() => setChantierFacturation(chantier.id, next), ok);
  const savePrix = async () => {
    const reste: Facturation = { factures: f.factures };
    const total = parseNum(v.total), tarif = parseNum(v.tarif), pj = parseNum(v.prixJour), h = parseNum(v.heuresJour);
    let next: Facturation;
    if (mode === 'prorata') {
      if (!pj || !h) { toastError('Prix de la journée et heures par journée requis'); return; }
      next = { ...reste, montantTotal: total || f.montantTotal, prorata: { prixJourHT: pj, heuresJour: h, fraisFixesHT: parseNum(v.frais) ?? 0, tvaPct: parseNum(v.tva) ?? 20 } };
    } else if (mode === 'heure') {
      if (!tarif) { toastError('Tarif requis'); return; }
      next = { ...reste, tarifHoraire: tarif };
    } else {
      if (!total) { toastError('Montant requis'); return; }
      next = { ...reste, montantTotal: total };
    }
    if (await save(next, 'Prix enregistré')) setRegler(false);
  };
  const addFacture = async () => {
    const m = parseNum(fMontant);
    if (!m || !fDate) { toastError('Date et montant requis'); return; }
    if (await save({ ...f, factures: [...factures, { id: `${Date.now()}`, date: fDate, montant: m, note: fNote.trim() || undefined, echeance: plusJours(fDate, DELAI_JOURS) }] }, 'Facture ajoutée')) { setFMontant(''); setFNote(''); }
  };
  const releve = () => {
    const l = [...sessions].sort((x, y) => x.dateDebut.localeCompare(y.dateDebut)), jour = (x: SuiviSession) => format(new Date(x.dateDebut), 'dd/MM/yyyy');
    if (!openPrint(`Relevé des journées : ${chantier.nom}`, `Du ${jour(l[0])} au ${jour(l[l.length - 1])}`, releveHtml(chantier, l, hj, volumeOf))) toastError('Fenêtre bloquée par le navigateur');
  };
  const trop = b.aFacturer < -1;

  return (
    <div className="px-3 py-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-slate-300 text-xs font-semibold">Facturation</p>
        {sessions.length > 0 && <button onClick={releve} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] text-slate-200 text-xs font-medium"><FileText size={13} />Relevé des journées</button>}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className={`rounded-xl p-3 border ${trop ? 'bg-red-900/30 border-red-700/50' : 'bg-emerald-900/30 border-emerald-800/40'}`}>
          <p className={`text-lg font-bold tabular-nums ${trop ? 'text-red-300' : 'text-emerald-300'}`}>{eur(Math.abs(b.aFacturer))}</p>
          <p className="text-slate-400 text-[11px]">{trop ? 'facturés en trop par rapport au travail fait' : 'à facturer maintenant'}</p>
        </div>
        <div className="bg-white/[0.04] rounded-xl p-3"><p className="text-white text-lg font-bold tabular-nums">{eur(b.facture)}</p><p className="text-slate-400 text-[11px]">déjà facturé</p></div>
        <div className="bg-white/[0.04] rounded-xl p-3"><p className="text-white text-sm font-bold tabular-nums">{eur(b.facturable)}</p><p className="text-slate-400 text-[11px]">gagné : {num(b.heuresFaites, 1)} h, {num(b.heuresFaites / hj, 1)} journées de {num(hj, 1)} h{liveMinutes > 0 ? ` (dont ${num(liveMinutes / 60, 1)} h en cours)` : ''}</p></div>
        <div className="bg-white/[0.04] rounded-xl p-3"><p className="text-white text-sm font-bold tabular-nums">{f.montantTotal ? eur(f.montantTotal) : b.tarifEffectif && b.budgetH ? eur(b.tarifEffectif * b.budgetH) : '—'}</p><p className="text-slate-400 text-[11px]">montant du devis{b.budgetH ? `, ${num(b.budgetH, 1)} h prévues` : ''}</p></div>
      </div>
      {f.prorata && f.montantTotal && b.facturable < f.montantTotal - 1 && (
        <p className="text-xs text-amber-200/90 bg-amber-500/10 rounded-xl px-3 py-2">Vendu au prorata : il faudrait {num(((f.montantTotal / (1 + (f.prorata.tvaPct ?? 20) / 100) - (f.prorata.fraisFixesHT ?? 0)) / f.prorata.prixJourHT) * hj, 1)} h pour facturer tout le devis.</p>
      )}

      {!regler ? (
        <button onClick={() => setRegler(true)} className="w-full text-left rounded-xl bg-white/[0.04] px-3 py-2.5 text-xs text-slate-300 flex justify-between gap-2">
          <span>{f.prorata ? `Au prorata : ${eur(f.prorata.prixJourHT)} HT par journée de ${num(f.prorata.heuresJour, 1)} h${f.prorata.fraisFixesHT ? `, plus ${eur(f.prorata.fraisFixesHT)} HT de frais fixes` : ''}` : f.tarifHoraire != null ? `${eur(f.tarifHoraire, 2)} de l'heure${f.montantTotal ? `, devis de ${eur(f.montantTotal)}` : ''}` : f.montantTotal ? `Prix total : ${eur(f.montantTotal)}` : 'Aucun prix saisi'}</span><span className="text-emerald-300 font-semibold">Modifier</span>
        </button>
      ) : (
        <div className="rounded-xl bg-white/[0.04] p-3 space-y-3">
          <Segmented<Mode> size="sm" value={mode} onChange={setMode} options={[{ value: 'prorata', label: 'À la journée, au prorata' }, { value: 'heure', label: "À l'heure" }, { value: 'total', label: 'Prix total' }]} />
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
            {mode === 'prorata' && <><label>Prix de la journée (€ HT)<input {...champs('prixJour')} /></label><label>Heures par journée<input {...champs('heuresJour')} /></label><label>Frais fixes (€ HT)<input {...champs('frais')} /></label><label>TVA (%)<input {...champs('tva')} /></label><label className="col-span-2">Total du devis (€ TTC, facultatif)<input {...champs('total')} /></label></>}
            {mode === 'heure' && <label className="col-span-2">Tarif vendu (€ TTC de l'heure)<input {...champs('tarif')} /></label>}
            {mode === 'total' && <label className="col-span-2">Montant total (€ TTC), gagné au fil des heures prévues<input {...champs('total')} /></label>}
          </div>
          <div className="flex gap-2"><button onClick={() => setRegler(false)} className="flex-1 py-2 rounded-lg bg-white/[0.06] text-slate-300 text-xs">Annuler</button><button onClick={savePrix} className="flex-1 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Enregistrer</button></div>
        </div>
      )}

      <div className="space-y-2 pt-2 border-t border-white/[0.06]">
        <p className="text-slate-300 text-xs font-semibold">Factures émises</p>
        {factures.length > 0 && (
          <div className="divide-y divide-white/[0.05]">
            {[...factures].sort((x, y) => x.date.localeCompare(y.date)).map(x => (
              <div key={x.id} className="flex items-center justify-between py-1.5 text-xs text-slate-300">
                <span>{format(new Date(`${x.date}T12:00`), 'dd/MM/yyyy')}{x.numero ? ` · n° ${x.numero}` : ''}{x.note ? ` · ${x.note}` : ''}{x.payeLe ? <span className="text-emerald-300"> · payée</span> : ''}</span>
                <span className="flex items-center gap-2 tabular-nums">{eur(x.montant)}<button onClick={() => save({ ...f, factures: factures.filter(y => y.id !== x.id) }, 'Facture retirée')} className="p-1.5 text-slate-500 hover:text-red-400" aria-label="Supprimer la facture"><Trash2 size={13} /></button></span>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input type="date" aria-label="Date de la facture" value={fDate} onChange={e => setFDate(e.target.value)} className={champ.replace('mt-1 ', '')} />
          <input inputMode="decimal" placeholder="€ TTC" value={fMontant} onChange={e => setFMontant(e.target.value)} className={champ.replace('mt-1 ', '')} />
          <button onClick={addFacture} className="rounded-lg bg-emerald-600 text-white text-xs font-semibold px-4">Ajouter</button>
        </div>
        <input placeholder="Note (acompte, solde…)" value={fNote} onChange={e => setFNote(e.target.value)} className={champ.replace('mt-1 ', '')} />
      </div>
    </div>
  );
}
