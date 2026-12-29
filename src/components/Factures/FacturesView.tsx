import { useMemo, useState } from 'react';
import { ReceiptEuro, Download, Plus, Check, Mail, Undo2, Trash2, Search } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { useClients, useDelai, useFacturable, useToday } from '../../hooks/useMetier';
import { chantiersAFacturer, resteDe, exerciceDe, facturesCsv, lignesFactures, plusJours, texteRelance, type AFacturer, type LigneFacture } from '../../lib/factures';
import { cleClient, nomClient } from '../../lib/clients';
import { setChantierFacturation } from '../../lib/chantierBilling';
import { download, mailto } from '../../lib/print';
import type { Chantier, Facture } from '../../types';
import Segmented from '../ui/Segmented';
import { attempt, Button, ConfirmButton, Empty, eur, Field, FIELD, Kpi, MUTED, NumInput, Page, Pill, Section, Sheet, toast } from '../ui/kit';

type Filtre = 'facturer' | 'retard' | 'attente' | 'payee' | 'verifier';
const frDate = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '—');

// "#factures/<chantier>" opens the invoice of that job, already filled in
export default function FacturesView({ id }: { id?: string }) {
  const { chantiers, loading, updateChantier } = useChantiers();
  return (
    <Page wide title="Factures" subtitle="Ce qui est dû, ce qui reste à facturer" icon={ReceiptEuro} tone="indigo">
      <FacturesPanel chantiers={chantiers} loading={loading} onUpdateChantier={updateChantier} ouvrir={id} />
    </Page>
  );
}

// Also shown in the planning, where a tap on the job name opens its record
export function FacturesPanel({ chantiers, loading = false, onUpdateChantier, onOpenChantier, ouvrir }: {
  ouvrir?: string; chantiers: Chantier[]; loading?: boolean; onUpdateChantier: (id: string, data: Partial<Chantier>) => Promise<void>; onOpenChantier?: (c: Chantier) => void;
}) {
  const today = useToday();
  const { items: fiches } = useClients();
  const delaiDe = useDelai(fiches);
  const facturableDe = useFacturable(chantiers);
  const [choix, setFiltre] = useState<Filtre | null>(null);
  const [q, setQ] = useState('');
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [aFaire, setAFaire] = useState<AFacturer | null>(null);

  const lignes = useMemo(() => lignesFactures(chantiers, today, delaiDe), [chantiers, today, delaiDe]);
  const reste = useMemo(() => chantiersAFacturer(chantiers, today, facturableDe), [chantiers, today, facturableDe]);
  const exo = exerciceDe(today);
  const cible = ouvrir ? chantiers.find(c => c.id === ouvrir) : undefined;
  const demande = aFaire ?? (cible && (!cible.facturation?.prorata || facturableDe(cible) != null) ? reste.find(r => r.chantier.id === cible.id) ?? resteDe(cible, today, facturableDe(cible)) : null);
  const s = useMemo(() => {
    const sum = (l: LigneFacture[]) => l.reduce((a, x) => a + x.reste, 0);
    const v = lignes.filter(l => l.statut === 'verifier');
    return {
      verifier: sum(v), nVerifier: v.length,
      retard: sum(lignes.filter(l => l.statut === 'retard')), nRetard: lignes.filter(l => l.statut === 'retard').length,
      attente: sum(lignes.filter(l => l.statut === 'attente')), nAttente: lignes.filter(l => l.statut === 'attente').length,
      facturer: reste.reduce((a, x) => a + x.reste, 0),
      paye: lignes.filter(l => l.facture.date >= exo.debut && l.facture.date <= exo.fin).reduce((a, x) => a + x.paye, 0),
    };
  }, [lignes, reste, exo.debut, exo.fin]);
  // Opens on what is most useful: late payments first, else what has to be invoiced
  const filtre: Filtre = choix ?? (s.nVerifier ? 'verifier' : s.nRetard ? 'retard' : reste.length ? 'facturer' : 'attente');
  const cherche = (c: Chantier, x = '') => cleClient(`${c.nom} ${nomClient(c) ?? ''} ${x}`).includes(cleClient(q));
  const vues = lignes.filter(l => l.statut === filtre && cherche(l.chantier, l.facture.numero));
  const vuesReste = reste.filter(r => cherche(r.chantier));
  const sel = lignes.find(l => l.key === ouverte) ?? null;
  const emailDe = (c: Chantier) => fiches.find(f => cleClient(f.nom) === cleClient(nomClient(c) ?? ''))?.email;

  // Writes one invoice back where it lives: detailed list, or the simple fields of the chantier
  const majFacture = (l: LigneFacture, patch: Partial<Facture>) => {
    const c = l.chantier, f = c.facturation ?? {};
    if (l.simple) {
      const keys = Object.keys(patch);
      if (keys.every(k => k === 'payeLe' || k === 'date')) {
        return onUpdateChantier(c.id, {
          ...('payeLe' in patch ? { datePaiement: patch.payeLe, montantPaye: patch.payeLe ? l.facture.montant : 0 } : {}),
          ...(patch.date ? { dateFacture: patch.date } : {}),
        });
      }
      // more detail than a tick box can hold: turn it into a real invoice, keeping what was already received
      const deja = l.paye > 0 && l.reste > 0;
      const base: Facture = { ...l.facture, id: `${Date.now()}`, ...patch };
      const factures = deja
        ? [{ id: `${Date.now()}-a`, date: l.facture.date, montant: l.paye, note: 'Déjà réglé', payeLe: c.datePaiement || l.facture.date }, { ...base, montant: l.reste }]
        : [base];
      setOuverte(o => (o === l.key ? `${c.id}:${base.id}` : o)); // stays open on the same invoice
      return setChantierFacturation(c.id, { ...f, factures });
    }
    return setChantierFacturation(c.id, { ...f, factures: (f.factures ?? []).map(x => (x.id === l.facture.id ? { ...x, ...patch } : x)) });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi label="En retard" value={eur(s.retard)} hint={`${s.nRetard} facture${s.nRetard > 1 ? 's' : ''}`} tone={s.retard ? 'text-[#C4001A]' : ''} onClick={() => setFiltre('retard')} active={filtre === 'retard'} />
        <Kpi label="À facturer" value={eur(s.facturer)} hint={`${reste.length} chantier${reste.length > 1 ? 's' : ''} terminé${reste.length > 1 ? 's' : ''}`} onClick={() => setFiltre('facturer')} active={filtre === 'facturer'} />
        <Kpi label="En attente" value={eur(s.attente)} hint={`${s.nAttente} dans les délais`} onClick={() => setFiltre('attente')} active={filtre === 'attente'} />
        <Kpi label={`Encaissé ${exo.label}`} value={eur(s.paye)} hint="exercice au 30 juin" onClick={() => setFiltre('payee')} active={filtre === 'payee'} />
      </div>

      {s.nVerifier > 0 && <p className="ui-card rounded-[18px] px-4 py-3 text-sm"><b>{s.nVerifier} factures à pointer, {eur(s.verifier)}.</b> L'application ne sait pas encore si elles sont payées. Réponds une fois pour chacune : les retards seront ensuite calculés tout seuls.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<Filtre> light value={filtre} onChange={setFiltre} options={[...(s.nVerifier ? [{ value: 'verifier' as const, label: `À pointer (${s.nVerifier})` }] : []), { value: 'retard', label: 'En retard' }, { value: 'facturer', label: 'À facturer' }, { value: 'attente', label: 'En attente' }, { value: 'payee', label: 'Payées' }]} />
        <div className="relative flex-1 min-w-[160px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Chantier, client, numéro" className={`${FIELD} !bg-white/70 !pl-9 !py-2`} />
        </div>
        <Button kind="soft" icon={Download} onClick={() => { download(`factures-${today}.csv`, facturesCsv(lignes), 'text/csv'); toast('Fichier pour Excel téléchargé'); }}>Exporter</Button>
      </div>

      <Section flush>
        {loading ? <p className={`p-5 text-sm ${MUTED}`}>Chargement…</p> : filtre === 'facturer' ? (
          vuesReste.length === 0 ? <Empty icon={Check} title="Rien à facturer">Les chantiers terminés apparaissent ici tant qu'ils ne sont pas facturés.</Empty> : (
            <ul className="divide-y divide-black/[0.07]">
              {vuesReste.map(r => (
                <li key={r.chantier.id} className="flex items-center gap-3 px-4 py-3">
                  <button className="flex-1 min-w-0 text-left" onClick={() => (onOpenChantier ? onOpenChantier(r.chantier) : setAFaire(r))}>
                    <p className="font-semibold text-[15px] truncate">{r.chantier.nom}</p>
                    <p className={`text-xs ${MUTED}`}>{nomClient(r.chantier) ?? 'Client à préciser'} · fini le {frDate(r.chantier.dateFin)}{r.dejaFacture > 0 ? ` · ${eur(r.dejaFacture)} déjà facturés ou reçus` : ''}</p>
                  </button>
                  <p className="font-bold tabular-nums whitespace-nowrap">{eur(r.reste)}</p>
                  <Button kind="primary" icon={Plus} onClick={() => setAFaire(r)}><span className="hidden sm:inline">Facturée</span></Button>
                </li>
              ))}
            </ul>)
        ) : vues.length === 0 ? <Empty icon={Check} title={q ? 'Aucun résultat' : filtre === 'retard' ? 'Aucun retard de paiement' : 'Aucune facture ici'} /> : (
          <ul className="divide-y divide-black/[0.07]">
            {vues.map(l => (
              <li key={l.key} className={`flex items-center gap-x-3 gap-y-2 px-4 py-3 ${l.statut === 'verifier' ? 'flex-wrap sm:flex-nowrap' : ''}`}>
                <button className={`flex-1 text-left ${l.statut === 'verifier' ? 'min-w-[62%] sm:min-w-0' : 'min-w-0'}`} onClick={() => setOuverte(l.key)}>
                  <p className="font-semibold text-[15px] truncate">{l.chantier.nom}</p>
                  <p className={`text-xs ${MUTED} truncate`}>{[nomClient(l.chantier), l.facture.numero && `n° ${l.facture.numero}`, l.facture.note, `du ${frDate(l.facture.date)}`].filter(Boolean).join(' · ')}</p>
                  <span className="flex flex-wrap gap-1.5 mt-1">
                    {l.statut === 'retard' && <Pill tone={l.joursRetard > 30 ? 'red' : 'orange'}>{l.joursRetard} j de retard</Pill>}
                    {l.statut === 'attente' && <Pill tone="blue">Échéance {frDate(l.echeance)}</Pill>}
                    {l.statut === 'payee' && <Pill tone="green">{l.facture.montant < 0 ? 'Avoir' : l.facture.payeLe ? `Payée le ${frDate(l.facture.payeLe)}` : 'Payée'}</Pill>}
                    {!!l.facture.relances?.length && l.statut !== 'payee' && <Pill>Relancée {l.facture.relances.length} fois</Pill>}
                  </span>
                </button>
                <div className="text-right">
                  <p className="font-bold tabular-nums whitespace-nowrap">{eur(l.statut === 'payee' ? l.facture.montant : l.reste)}</p>
                  {l.paye > 0 && l.reste > 0 && <p className={`text-xs ${MUTED} tabular-nums`}>sur {eur(l.facture.montant)}</p>}
                </div>
                {l.statut === 'verifier' && <Button onClick={() => attempt(() => majFacture(l, { echeance: l.echeance }), 'Notée comme impayée')}>Non payée</Button>}
                {l.statut !== 'payee' && <Button icon={Check} aria-label={`Marquer payée : ${l.chantier.nom}`} onClick={() => attempt(() => majFacture(l, { payeLe: today }), 'Marquée payée')}><span className={l.statut === 'verifier' ? '' : 'hidden sm:inline'}>Payée</span></Button>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {demande && <NouvelleFacture key={demande.chantier.id} r={demande} today={today} delai={delaiDe(demande.chantier)} onClose={() => { setAFaire(null); if (ouvrir) location.hash = 'factures'; }} />}
      {sel && <DetailFacture l={sel} today={today} email={emailDe(sel.chantier)} onClose={() => setOuverte(null)} onOpenChantier={onOpenChantier}
        onUpdate={patch => attempt(() => majFacture(sel, patch))}
        onDelete={() => attempt(() => (sel.simple
          ? onUpdateChantier(sel.chantier.id, { factureFaite: false, dateFacture: undefined, datePaiement: undefined })
          : setChantierFacturation(sel.chantier.id, { ...sel.chantier.facturation, factures: sel.chantier.facturation!.factures!.filter(x => x.id !== sel.facture.id) })), 'Facture retirée').then(ok => { if (ok) setOuverte(null); })} />}
    </div>
  );
}

function NouvelleFacture({ r, today, delai, onClose }: { r: AFacturer; today: string; delai: number; onClose: () => void }) {
  const c = r.chantier;
  const [montant, setMontant] = useState<number | undefined>(r.reste);
  const [date, setDate] = useState(today);
  const [numero, setNumero] = useState('');
  const [note, setNote] = useState(r.dejaFacture > 0 ? 'Solde' : '');
  const [echeance, setEcheance] = useState(plusJours(today, delai));
  const trop = montant != null && montant > r.reste + 1;
  const save = async () => {
    if (!montant || !date) return;
    const avant = c.facturation?.factures ?? [];
    // an amount already received but never detailed stays visible as its own line
    const deja: Facture[] = !avant.length && (c.montantPaye ?? 0) > 0 ? [{ id: `${Date.now()}-a`, date: c.dateFacture || c.dateDebut, montant: c.montantPaye!, note: 'Acompte', payeLe: c.datePaiement || c.dateDebut }] : [];
    const f: Facture = { id: `${Date.now()}`, date, montant, numero: numero.trim() || undefined, note: note.trim() || undefined, echeance };
    if (await attempt(() => setChantierFacturation(c.id, { ...c.facturation, factures: [...avant, ...deja, f] }), 'Facture enregistrée')) onClose();
  };
  return (
    <Sheet title="Facture émise" icon={ReceiptEuro} tone="indigo" onClose={onClose} footer={<><Button className="ml-auto" onClick={onClose}>Annuler</Button><Button kind="primary" disabled={!montant} onClick={save}>Enregistrer</Button></>}>
      <p className={`text-sm ${MUTED} mb-4`}><b className="text-[#1C1C1E]">{c.nom}</b>. Crée la facture dans Henrri, puis note-la ici pour suivre son paiement.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant TTC" suffix="€" hint={trop ? <span className="text-[#A80016]">Plus que le reste à facturer ({eur(r.reste, 2)})</span> : `Reste à facturer : ${eur(r.reste, 2)}`}><NumInput value={montant} onChange={setMontant} autoFocus /></Field>
        <Field label="Numéro Henrri"><input className={FIELD} value={numero} onChange={e => setNumero(e.target.value)} placeholder="F-2027-01" /></Field>
        <Field label="Date"><input type="date" className={FIELD} value={date} onChange={e => { setDate(e.target.value); if (e.target.value) setEcheance(plusJours(e.target.value, delai)); }} /></Field>
        <Field label="Échéance"><input type="date" className={FIELD} value={echeance} onChange={e => setEcheance(e.target.value)} /></Field>
        <Field label="Note" className="col-span-2"><input className={FIELD} value={note} onChange={e => setNote(e.target.value)} placeholder="Acompte, solde…" /></Field>
      </div>
    </Sheet>
  );
}

function DetailFacture({ l, today, email, onClose, onUpdate, onDelete, onOpenChantier }: {
  l: LigneFacture; today: string; email?: string; onClose: () => void; onUpdate: (p: Partial<Facture>) => Promise<boolean>; onDelete: () => void; onOpenChantier?: (c: Chantier) => void;
}) {
  const f = l.facture;
  const [numero, setNumero] = useState(f.numero ?? '');
  const relance = texteRelance(l);
  const [corps, setCorps] = useState(relance.corps);
  return (
    <Sheet title={l.chantier.nom} icon={ReceiptEuro} tone="indigo" onClose={onClose} footer={<>
      <ConfirmButton onConfirm={onDelete}><Trash2 size={15} />Retirer</ConfirmButton>
      <span className="flex-1" />
      {l.statut === 'payee' && f.montant > 0 ? <Button icon={Undo2} onClick={() => onUpdate({ payeLe: undefined })}>Pas encore payée</Button>
        : l.statut !== 'payee' && <Button kind="primary" icon={Check} onClick={() => onUpdate({ payeLe: today }).then(ok => { if (ok) { toast('Marquée payée'); onClose(); } })}>Payée aujourd'hui</Button>}
    </>}>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <Kpi label="Montant TTC" value={eur(f.montant, 2)} /><Kpi label="Reçu" value={eur(l.paye, 2)} /><Kpi label="Reste dû" value={eur(l.reste, 2)} tone={l.statut === 'retard' ? 'text-[#C4001A]' : ''} />
      </div>
      {l.simple && <p className={`text-xs ${MUTED} mb-3`}>Facture seulement cochée dans le planning : son montant est le prix du chantier. Vérifie la date, elle sert à calculer le retard.</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date de facture"><input type="date" className={FIELD} value={f.date} onChange={e => e.target.value && onUpdate({ date: e.target.value })} /></Field>
        <Field label="Numéro"><input className={FIELD} value={numero} onChange={e => setNumero(e.target.value)} onBlur={() => numero.trim() !== (f.numero ?? '') && onUpdate({ numero: numero.trim() || undefined })} placeholder="F-2027-01" /></Field>
        <Field label="Échéance"><input type="date" className={FIELD} value={l.echeance} onChange={e => e.target.value && onUpdate({ echeance: e.target.value })} /></Field>
        <Field label="Payée le"><input type="date" className={FIELD} value={f.payeLe ?? ''} onChange={e => onUpdate({ payeLe: e.target.value || undefined })} /></Field>
      </div>
      {onOpenChantier && <Button className="mt-3" onClick={() => { onClose(); onOpenChantier(l.chantier); }}>Ouvrir le chantier</Button>}
      {l.statut !== 'payee' && (
        <div className="mt-5">
          <h3 className="text-sm font-bold mb-1">{f.relances?.length ? `Relance n° ${f.relances.length + 1}` : 'Relancer le client'}</h3>
          <p className={`text-xs ${MUTED} mb-2`}>{f.relances?.length ? `Déjà relancé le ${f.relances.map(frDate).join(', ')}. ` : ''}Relis le texte : il s'ouvre dans ta messagerie, c'est toi qui l'envoies.</p>
          <textarea className={`${FIELD} min-h-[190px] leading-relaxed`} value={corps} onChange={e => setCorps(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <a href={mailto(email, relance.objet, corps)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-[#0A6CFF] text-white"><Mail size={15} />Ouvrir le mail</a>
            <Button onClick={() => onUpdate({ relances: [...(f.relances ?? []), today] }).then(ok => { if (ok) toast('Relance notée'); })}>Noter comme relancé</Button>
          </div>
          {!email && <p className={`text-xs ${MUTED} mt-2`}>Ajoute l'adresse mail du client dans sa fiche pour qu'elle soit remplie d'avance.</p>}
        </div>
      )}
    </Sheet>
  );
}
