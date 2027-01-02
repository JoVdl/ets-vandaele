import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Landmark, ReceiptEuro, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { useFacturesHenrri } from '../../hooks/useHenrri';
import { banqueDe, nomsConnus, titreOp, type Banque } from '../../lib/banque';
import { setChantierFacturation } from '../../lib/chantierBilling';
import { nomClient } from '../../lib/clients';
import { useCoffre } from '../../lib/coffre';
import { plusJours, type AFacturer } from '../../lib/factures';
import { dejaNotees, facturesAvec, listeClients, proposer, virementsDe, type ClientHenrri, type FactureHenrri } from '../../lib/facturesHenrri';
import type { Chantier, Facture } from '../../types';
import { attempt, Button, eur, Field, FIELD, MUTED, NumInput, Pill, Sheet } from '../ui/kit';

const jour = (iso?: string | null) => (iso ? iso.split('-').reverse().join('/') : 'sans date');
const LIGNE = 'w-full text-left flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition';

function Carte({ f, detail, onClick, prise }: { f: FactureHenrri; detail?: string; onClick: () => void; prise?: string }) {
  return (
    <button type="button" disabled={!!prise} onClick={onClick} className={`${LIGNE} ${prise ? 'bg-black/[0.03]' : 'bg-black/[0.05] hover:bg-black/[0.09]'}`}>
      <span className="flex-1 min-w-0"><b className="block text-[15px] truncate">{f.client ?? 'Client sans nom'}</b><span className={`block text-xs ${MUTED}`}>n° {f.numero ?? '?'} du {jour(f.date)}{f.titre ? `, ${f.titre}` : ''}</span>{(prise || detail) && <span className={`block text-xs font-semibold ${prise ? MUTED : 'text-[#0A5BD6]'}`}>{prise ? `Déjà notée sur ${prise}` : detail}</span>}</span>
      <span className="text-right flex-shrink-0"><b className="block tabular-nums whitespace-nowrap">{eur(f.ttc, 2)}</b>{f.payee && <Pill tone="green">Payée</Pill>}</span>
    </button>
  );
}

// An invoice made in Henrri, written on its job: found automatically, or chosen by customer, or typed by hand
export default function NouvelleFacture({ r, chantiers, today, delai, onClose, onUpdateChantier }: { r: AFacturer; chantiers: Chantier[]; today: string; delai: number; onClose: () => void; onUpdateChantier: (id: string, p: Partial<Chantier>) => Promise<void> }) {
  const c = r.chantier, h = useFacturesHenrri(true, true), { valeur } = useCoffre<Banque>('banque'), banque = useMemo(() => banqueDe(valeur), [valeur]);
  const props = useMemo(() => proposer(r, h.factures, chantiers), [r, h.factures, chantiers]), notees = useMemo(() => dejaNotees(chantiers), [chantiers]);
  const [choisie, setChoisie] = useState<FactureHenrri | null>(null), [parcourir, setParcourir] = useState(false), [cherche, setCherche] = useState(''), [client, setClient] = useState<ClientHenrri | null>(null);
  const [montant, setMontant] = useState<number | undefined>(r.reste > 1 ? r.reste : r.total), [date, setDate] = useState(today), [numero, setNumero] = useState(''), [note, setNote] = useState(r.dejaFacture > 0 && r.reste > 1 ? 'Solde' : ''), [echeance, setEcheance] = useState(plusJours(today, delai)), [payeLe, setPayeLe] = useState('');
  const [solde, setSolde] = useState(false), [retenir, setRetenir] = useState(!nomClient(c));
  const attendu = r.reste > 1 ? r.reste : r.total, plafond = c.facturation?.factures?.length ? r.reste : r.total, trop = montant != null && montant > plafond + 1, moins = montant != null && montant < attendu - 1;
  const vir = virementsDe(banque.ops, montant ?? 0, choisie?.date ?? c.dateDebut, c.id).slice(0, 3), noms = useMemo(() => nomsConnus(banque.ops), [banque]);
  const choisir = (f: FactureHenrri) => {
    const d = f.date ?? today, e = plusJours(d, delai), v = virementsDe(banque.ops, f.ttc, d, c.id)[0];
    setChoisie(f); setParcourir(false); setMontant(f.ttc); setDate(d); setNumero(f.numero ?? ''); setEcheance(e); setNote(f.acompte ? 'Acompte' : note);
    setPayeLe(v ? v.d : f.payee ? (e < today ? e : today) : '');
  };
  const save = async () => {
    if (!montant || !date) return;
    const id = `${Date.now()}`, f: Facture = { id, date, montant, numero: numero.trim() || undefined, note: note.trim() || undefined, echeance, payeLe: payeLe || undefined, ...(choisie ? { henrri: { id: choisie.id, clientId: choisie.clientId ?? undefined, client: choisie.client ?? undefined } } : {}) };
    const ok = await attempt(async () => {
      await setChantierFacturation(c.id, { ...c.facturation, factures: facturesAvec(c, r.total, f, id), ...(moins && solde ? { soldee: true } : {}) });
      if (choisie?.client && retenir) await onUpdateChantier(c.id, { client: choisie.client });
    }, 'Facture enregistrée');
    if (ok) onClose();
  };
  const liste = parcourir && !client ? listeClients(h.clients, h.factures, cherche) : [], siennes = client ? h.factures.filter(f => f.clientId === client.id) : [];
  const pied = parcourir ? <Button icon={ArrowLeft} onClick={() => (client ? setClient(null) : setParcourir(false))}>{client ? 'Tous les clients' : 'Retour'}</Button> : <><Button className="ml-auto" onClick={onClose}>Annuler</Button><Button kind="primary" disabled={!montant} onClick={save}>Enregistrer</Button></>;
  return (
    <Sheet title={parcourir ? client?.nom ?? 'Choisis le client' : 'Facture émise'} icon={ReceiptEuro} tone="indigo" onClose={onClose} footer={pied}>
      <p className={`text-sm ${MUTED} mb-3`}><b className="text-[#1C1C1E]">{c.nom}</b>, fini le {jour(c.dateFin)}, {eur(attendu, 2)} prévus.</p>
      {parcourir ? (client ? (siennes.length ? <div className="space-y-2">{siennes.map(f => <Carte key={f.id} f={f} prise={notees.de(f)?.nom} detail={props.find(p => p.f.id === f.id)?.pourquoi} onClick={() => choisir(f)} />)}</div> : <p className="text-sm">Aucune facture envoyée à ce client dans Henrri. Un brouillon n'apparaît pas ici : il faut le finaliser dans Henrri.</p>) : (
        <>
          <div className="relative mb-3"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input autoFocus value={cherche} onChange={e => setCherche(e.target.value)} placeholder="Nom du client" aria-label="Nom du client" className={`${FIELD} !pl-9`} /></div>
          <ul className="space-y-1.5">{liste.slice(0, 80).map(x => <li key={x.id}><button type="button" onClick={() => setClient(x)} className={`${LIGNE} bg-black/[0.05] hover:bg-black/[0.09]`}><span className="flex-1 min-w-0 truncate font-semibold text-[15px]">{x.nom}</span><span className={`text-xs ${MUTED} whitespace-nowrap`}>{x.n ? `${x.n} facture${x.n > 1 ? 's' : ''}` : 'aucune facture'}</span><ChevronRight size={16} className={MUTED} /></button></li>)}</ul>
          {!liste.length && <p className="text-sm">{h.charge ? 'Lecture de Henrri…' : 'Aucun client à ce nom dans Henrri.'}</p>}{liste.length > 80 && <p className={`text-xs ${MUTED} mt-2`}>Tape un nom pour voir les autres.</p>}
        </>)) : (
        <>
          <section className="mb-5">
            {choisie ? (
              <div className="rounded-2xl bg-[#DCEBFF] px-3.5 py-3"><div className="flex items-start gap-3"><Check size={18} className="text-[#0A5BD6] mt-0.5 flex-shrink-0" /><div className="flex-1 min-w-0"><b className="block text-[15px]">{choisie.client ?? 'Client sans nom'}</b><span className="block text-xs">Facture Henrri n° {choisie.numero ?? '?'} du {jour(choisie.date)}, {eur(choisie.ttc, 2)}</span></div><button type="button" aria-label="Enlever cette facture" onClick={() => { setChoisie(null); setNumero(''); setPayeLe(''); }} className="w-8 h-8 -m-1 rounded-full hover:bg-black/[0.06] flex items-center justify-center"><X size={16} /></button></div>
                {choisie.client && <label className="flex items-center gap-2.5 mt-2.5 text-sm cursor-pointer"><input type="checkbox" checked={retenir} onChange={e => setRetenir(e.target.checked)} className="w-4 h-4 accent-[#0A6CFF]" />{nomClient(c) ? `Remplacer le client du chantier (${nomClient(c)})` : 'Noter ce client sur le chantier'}</label>}</div>
            ) : (
              <>
                {h.relie !== false && <h3 className="text-sm font-bold mb-2 flex items-center gap-2"><Sparkles size={15} />{props.length ? 'C\'est une de ces factures ?' : h.charge ? 'Lecture de Henrri…' : 'Aucune facture ressemblante trouvée'}<button type="button" aria-label="Relire Henrri" title="Relire Henrri" onClick={h.relire} disabled={h.charge} className="ml-auto w-8 h-8 rounded-full hover:bg-black/[0.06] flex items-center justify-center"><RefreshCw size={15} className={h.charge ? 'animate-spin' : ''} /></button></h3>}
                <div className="space-y-2">{props.slice(0, 3).map(p => <Carte key={p.f.id} f={p.f} detail={p.pourquoi} onClick={() => choisir(p.f)} />)}</div>
                {h.relie === false ? <p className="text-sm">Henrri n'est pas relié : <a href="#devis" className="font-semibold text-[#0A5BD6]">relie-le dans Devis</a> pour retrouver tes factures ici.</p> : h.erreur && !h.factures.length ? <p className="text-sm text-[#A80016]">{h.erreur}</p> : <Button className="mt-2" icon={Search} onClick={() => { setParcourir(true); setClient(null); }}>Choisir le client dans Henrri</Button>}
              </>)}
          </section>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant TTC" suffix="€" hint={trop && choisie && Math.abs(choisie.ht - attendu) <= 1 ? 'Le montant du chantier était hors taxes' : trop ? <span className="text-[#A80016]">Plus que prévu ({eur(plafond, 2)})</span> : `Reste à facturer : ${eur(Math.max(0, r.reste), 2)}`}><NumInput value={montant} onChange={setMontant} /></Field>
            <Field label="Numéro Henrri"><input className={FIELD} value={numero} onChange={e => setNumero(e.target.value)} placeholder="F-2027-01" /></Field>
            <Field label="Date"><input type="date" className={FIELD} value={date} onChange={e => { setDate(e.target.value); if (e.target.value) setEcheance(plusJours(e.target.value, delai)); }} /></Field>
            <Field label="Échéance"><input type="date" className={FIELD} value={echeance} onChange={e => setEcheance(e.target.value)} /></Field>
            <Field label="Payée le" hint={vir.some(v => v.d === payeLe) ? 'Date du virement reçu' : choisie?.payee ? 'Henrri la donne payée, sans la date : corrige si besoin' : 'Laisse vide si elle n\'est pas payée'}><input type="date" className={FIELD} value={payeLe} onChange={e => setPayeLe(e.target.value)} /></Field>
            <Field label="Note"><input className={FIELD} value={note} onChange={e => setNote(e.target.value)} placeholder="Acompte, solde…" /></Field>
          </div>
          {vir.length > 0 && <div className="mt-4"><h3 className="text-sm font-bold mb-2 flex items-center gap-2"><Landmark size={15} />Reçu sur ton compte, même montant</h3><div className="space-y-2">{vir.map(v => <button key={v.i} type="button" aria-pressed={v.d === payeLe} onClick={() => setPayeLe(v.d === payeLe ? '' : v.d)} className={`${LIGNE} ${v.d === payeLe ? 'bg-[#CDF2D3]' : 'bg-black/[0.05] hover:bg-black/[0.09]'}`}><span className="flex-1 min-w-0"><b className="block text-[15px] truncate">{titreOp(v, noms)}</b><span className={`block text-xs ${MUTED}`}>{jour(v.d)}</span></span><b className="tabular-nums whitespace-nowrap">{eur(v.m, 2)}</b>{v.d === payeLe && <Check size={16} className="text-[#14602A]" />}</button>)}</div></div>}
          {moins && <label className="flex items-start gap-2.5 mt-4 text-sm cursor-pointer"><input type="checkbox" checked={solde} onChange={e => setSolde(e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#0A6CFF]" /><span><b>Il ne reste rien d'autre à facturer.</b> <span className={MUTED}>Sinon, {eur(attendu - (montant ?? 0), 2)} resteront à facturer.</span></span></label>}
        </>)}
    </Sheet>
  );
}
