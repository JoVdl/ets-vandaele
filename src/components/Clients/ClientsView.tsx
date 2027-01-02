import { useMemo, useState } from 'react';
import { Users, Plus, Search, Phone, Mail, MapPin, ChevronRight, Trash2, UserPlus } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { useChiffrages, useClients, useDelai, useToday } from '../../hooks/useMetier';
import { useRelances } from '../../hooks/useRelances';
import { cleClient, nomClient, regrouper, type Client, type FicheClient } from '../../lib/clients';
import { caDe, lignesFactures } from '../../lib/factures';
import { calculer } from '../../lib/chiffrage';
import { CHANTIER_TYPES } from '../../lib/constants';
import { getEffectiveEtat, ETAT_LABELS } from '../../lib/etat';
import type { Chantier } from '../../types';
import ListeEchanges from '../Echanges/ListeEchanges';
import FilClient from '../Echanges/FilClient';
import { contactDe } from '../../lib/filClient';
import { useSuivis } from '../../hooks/useCourrier';
import Segmented from '../ui/Segmented';
import { attempt, Button, ConfirmButton, Empty, eur, Field, FIELD, Kpi, MUTED, NumInput, Page, Pill, Section, Sheet } from '../ui/kit';

const frDate = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '—');

export default function ClientsView({ id }: { id?: string }) {
  const today = useToday();
  const { chantiers, loading, updateChantier } = useChantiers();
  const { items: fiches, add, update, remove } = useClients();
  const delaiDe = useDelai(fiches);
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<'tous' | 'actifs' | 'doivent' | 'prospects'>('tous');
  const [nouveau, setNouveau] = useState(false);
  const [aRanger, setARanger] = useState(false);
  const clients = useMemo(() => regrouper(chantiers, fiches, lignesFactures(chantiers, today, delaiDe), today), [chantiers, fiches, today, delaiDe]);
  const sans = chantiers.filter(c => !nomClient(c) && c.status !== 'annule' && !/^test\b/i.test(c.nom));
  const vus = clients.filter(c => cleClient(`${c.nom} ${c.fiche?.contact ?? ''} ${c.chantiers.map(x => x.nom).join(' ')}`).includes(cleClient(q))
    && (filtre === 'tous' || (filtre === 'actifs' ? !!c.prochain || c.chantiers.some(x => x.status === 'confirme' && getEffectiveEtat(x) === 'en_cours') : filtre === 'doivent' ? c.du > 0 : !!c.fiche?.prospect || (c.caSigne === 0 && c.caPotentiel > 0))));
  const echanges = id === 'echanges', sel = id ? clients.find(c => c.cle === id) : undefined;
  const fermer = () => { location.hash = 'clients'; };

  return (
    <Page title="Clients" subtitle={`${clients.length} clients`} icon={Users} tone="purple" actions={<Button kind="primary" icon={Plus} onClick={() => setNouveau(true)}>Client</Button>}
      toolbar={<Segmented light value={echanges ? 'echanges' : 'clients'} onChange={v => { location.hash = v === 'echanges' ? 'clients/echanges' : 'clients'; }} options={[{ value: 'clients', label: 'Mes clients' }, { value: 'echanges', label: 'Échanges en cours' }]} />}>
      {echanges ? <ListeEchanges /> : <>
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Nom, contact, chantier" className={`${FIELD} !bg-white/70 !pl-9`} /></div>
        <Segmented light value={filtre} onChange={setFiltre} options={[{ value: 'tous', label: 'Tous' }, { value: 'actifs', label: 'Chantier prévu' }, { value: 'doivent', label: 'Doivent' }, { value: 'prospects', label: 'Prospects' }]} />
      </div>
      {sans.length > 0 && !q && filtre === 'tous' && (
        <button onClick={() => setARanger(true)} className="w-full ui-card rounded-[18px] px-4 py-3 flex items-center gap-3 text-left">
          <UserPlus size={18} className="text-[#AF52DE]" /><span className="flex-1 text-sm"><b>{sans.length} chantiers sans client</b><span className={`block text-xs ${MUTED}`}>Choisis leur client pour compléter l'historique</span></span><ChevronRight size={16} />
        </button>
      )}
      <Section flush>
        {loading ? <p className={`p-5 text-sm ${MUTED}`}>Chargement…</p> : vus.length === 0 ? <Empty icon={Users} title="Aucun client ici" /> : (
          <ul className="divide-y divide-black/[0.07]">
            {vus.map(c => (
              <li key={c.cle} className="flex items-center gap-3 px-4 py-3 hover:bg-white/60">
                <a href={`#clients/${encodeURIComponent(c.cle)}`} className="flex-1 min-w-0 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-[#AF52DE]/[0.12] text-[#7A2FA0] font-bold flex items-center justify-center flex-shrink-0">{c.nom.replace(/^(mairie|commune) (de |d')?/i, '').slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[15px] truncate">{c.nom}</span>
                    <span className={`block text-xs ${MUTED} truncate`}>{[`${c.chantiers.length} chantier${c.chantiers.length > 1 ? 's' : ''}`, c.fiche?.contact, c.prochain ? `prochain le ${frDate(c.prochain)}` : c.dernier && `dernier le ${frDate(c.dernier)}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="text-right"><span className="block font-bold tabular-nums">{eur(c.caSigne || c.caPotentiel)}</span>
                    {c.retard > 0 ? <Pill tone="red">{eur(c.retard)} en retard</Pill> : c.du > 0 ? <Pill tone="blue">{eur(c.du)} dû</Pill> : !c.caSigne && c.caPotentiel ? <Pill>potentiel</Pill> : null}</span>
                </a>
                {c.fiche?.tel && <a href={`tel:${c.fiche.tel.replace(/\s/g, '')}`} aria-label={`Appeler ${c.nom}`} className="w-9 h-9 rounded-full bg-[#34C759]/[0.18] text-[#14602A] flex items-center justify-center"><Phone size={16} /></a>}
              </li>
            ))}
          </ul>
        )}
      </Section></>}
      {nouveau && <FicheSheet onClose={() => setNouveau(false)} onSave={async f => { if (await attempt(() => add(f), 'Client ajouté')) { setNouveau(false); location.hash = `clients/${encodeURIComponent(cleClient(f.nom))}`; } }} existe={n => clients.some(c => c.cle === cleClient(n))} />}
      {aRanger && <Ranger chantiers={sans} noms={clients.map(c => c.nom)} onClose={() => setARanger(false)} onSet={(c, client) => attempt(() => updateChantier(c.id, { client }), `${c.nom} rattaché à ${client}`)} />}
      {sel && !nouveau && <Detail key={sel.cle} c={sel} onClose={fermer} onSave={f => attempt(() => (sel.fiche ? update(sel.fiche.id, f) : add({ ...f, nom: f.nom ?? sel.nom })), 'Fiche enregistrée')} onDelete={sel.fiche && !sel.chantiers.length ? () => { remove(sel.fiche!.id); fermer(); } : undefined} />}
    </Page>
  );
}

function Detail({ c, onClose, onSave, onDelete }: { c: Client; onClose: () => void; onSave: (f: Omit<FicheClient, 'id'>) => Promise<boolean>; onDelete?: () => void }) {
  const [edit, setEdit] = useState(false);
  const { items: relances, add: addRelance, update: updateRelance } = useRelances();
  const { items: chiffrages } = useChiffrages();
  const { items: suivis } = useSuivis(), [fil, setFil] = useState(false);
  const [sujet, setSujet] = useState('');
  const [date, setDate] = useState('');
  const f = c.fiche;
  const mes = relances.filter(r => cleClient(r.client) === c.cle && r.statut !== 'fait');
  const devis = chiffrages.filter(x => cleClient(x.client ?? '') === c.cle);
  const icone = 'flex-1 flex flex-col items-center gap-1 rounded-2xl bg-black/[0.05] py-2.5 text-xs font-medium';
  if (edit) return <FicheSheet initial={{ nom: c.nom, ...f }} verrouNom={c.chantiers.length > 0} onClose={() => setEdit(false)} onSave={async x => { if (await onSave(x)) setEdit(false); }} />;
  return (
    <Sheet title={c.nom} icon={Users} tone="purple" onClose={onClose} actions={<Button onClick={() => setEdit(true)}>Modifier</Button>}>
      {fil && <FilClient c={contactDe({ nom: c.nom, mail: f?.email, tel: f?.tel }, chiffrages, suivis)} onClose={() => setFil(false)} />}
      <div className="flex gap-2 mb-4">
        {f?.tel ? <a className={icone} href={`tel:${f.tel.replace(/\s/g, '')}`}><Phone size={18} className="text-[#14803A]" />Appeler</a> : null}
        <button type="button" className={icone} onClick={() => setFil(true)}><Mail size={18} className="text-[#0A6CFF]" />Échanges</button>
        {f?.adresse ? <a className={icone} href={`https://maps.apple.com/?q=${encodeURIComponent(f.adresse)}`} target="_blank" rel="noreferrer"><MapPin size={18} className="text-[#E0231C]" />Itinéraire</a> : null}
        {!f?.tel && !f?.email && !f?.adresse && <button className={`${icone} text-[#0A4FC0]`} onClick={() => setEdit(true)}><UserPlus size={18} />Ajouter téléphone, mail et adresse</button>}
      </div>
      <div className="grid grid-cols-3 gap-2 mb-4"><Kpi label="Signé" value={eur(c.caSigne)} /><Kpi label="Potentiel" value={eur(c.caPotentiel)} /><Kpi label="Doit encore" value={eur(c.du)} hint={c.retard ? `dont ${eur(c.retard)} en retard` : undefined} tone={c.retard ? 'text-[#C4001A]' : ''} /></div>
      {(f?.contact || f?.siret || f?.notes || f?.delaiJours) && (
        <dl className="rounded-2xl bg-black/[0.04] px-4 py-3 text-sm space-y-1.5 mb-4">
          {([['Contact', f.contact], ['SIRET', f.siret], ['Paiement', f.delaiJours ? `${f.delaiJours} jours` : undefined], ['Type', f.secteur === 'public' ? 'Public (Chorus Pro)' : f.secteur === 'prive' ? 'Privé' : undefined]] as const).filter(x => x[1]).map(([l, v]) => <div key={l} className="flex gap-3"><dt className={`w-20 ${MUTED}`}>{l}</dt><dd className="flex-1">{v}</dd></div>)}
          {f.notes && <p className="whitespace-pre-line pt-1">{f.notes}</p>}
        </dl>
      )}
      <h3 className="text-sm font-bold mb-1.5">À rappeler</h3>
      <ul className="space-y-1 mb-2">{mes.map(r => <li key={r.id} className="flex items-center gap-2.5 text-sm"><button aria-label={`Marquer fait : ${r.sujet}`} onClick={() => attempt(() => updateRelance(r.id, { statut: 'fait' }), 'Fait')} className="w-5 h-5 rounded-full border-2 border-[#9AA5A0] hover:border-[#34C759]" /><span className="flex-1">{r.sujet}</span><span className={`text-xs ${MUTED}`}>{r.dateRappel ? frDate(r.dateRappel) : ''}</span></li>)}</ul>
      <form className="flex gap-2 mb-5" onSubmit={async e => { e.preventDefault(); if (sujet.trim() && await attempt(() => addRelance({ client: c.nom, sujet: sujet.trim(), dateRappel: date || undefined, statut: 'a_faire', creeLe: new Date().toISOString() }), 'Rappel ajouté')) { setSujet(''); setDate(''); } }}>
        <input className={FIELD} value={sujet} onChange={e => setSujet(e.target.value)} placeholder="Sujet du rappel" /><input type="date" aria-label="Date du rappel" className={`${FIELD} !w-40`} value={date} onChange={e => setDate(e.target.value)} /><Button kind="primary" type="submit" icon={Plus} aria-label="Ajouter le rappel" disabled={!sujet.trim()} />
      </form>
      {devis.length > 0 && <><h3 className="text-sm font-bold mb-1">Chiffrages</h3><ul className="divide-y divide-black/[0.07] mb-5">{devis.map(d => <li key={d.id}><a href={`#devis/${d.id}`} className="flex justify-between gap-3 py-2 text-sm"><span className="truncate">{d.nom || 'Sans nom'}</span><span className="font-semibold tabular-nums">{eur(calculer(d).totalTTC)}</span></a></li>)}</ul></>}
      <h3 className="text-sm font-bold mb-1">Chantiers</h3>
      {c.chantiers.length === 0 && <p className={`text-sm ${MUTED}`}>Aucun chantier pour l'instant.</p>}
      <ul className="divide-y divide-black/[0.07]">
        {c.chantiers.map(x => (
          <li key={x.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CHANTIER_TYPES[x.type]?.color }} />
            <span className="flex-1 min-w-0"><span className="block font-medium truncate">{x.nom}</span><span className={`text-xs ${MUTED}`}>{frDate(x.dateDebut)} · {x.status === 'confirme' ? ETAT_LABELS[getEffectiveEtat(x)] : { potentiel: 'Potentiel', refuse: 'Refusé', annule: 'Annulé' }[x.status]}</span></span>
            <span className={`font-semibold tabular-nums ${x.status === 'refuse' || x.status === 'annule' ? 'line-through text-[#7B8580]' : ''}`}>{eur(caDe(x))}</span>
          </li>
        ))}
      </ul>
      {onDelete && <div className="mt-5"><ConfirmButton onConfirm={onDelete}><Trash2 size={15} />Supprimer la fiche</ConfirmButton></div>}
    </Sheet>
  );
}

function FicheSheet({ initial, verrouNom = false, onClose, onSave, existe }: { initial?: Partial<FicheClient>; verrouNom?: boolean; onClose: () => void; onSave: (f: Omit<FicheClient, 'id'>) => void; existe?: (n: string) => boolean }) {
  const [f, setF] = useState<Partial<FicheClient>>(initial ?? {});
  const t = (k: 'nom' | 'contact' | 'email' | 'tel' | 'adresse' | 'siret') => ({ value: f[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), className: FIELD });
  const double = !!f.nom && !!existe?.(f.nom);
  const save = () => {
    const x = { ...f }; delete x.id;
    for (const k of ['contact', 'email', 'tel', 'adresse', 'siret', 'notes'] as const) x[k] = x[k]?.trim() || undefined;
    onSave({ ...x, nom: f.nom!.trim() });
  };
  return (
    <Sheet title={initial?.nom ?? 'Nouveau client'} icon={Users} tone="purple" onClose={onClose} footer={<><Button className="ml-auto" onClick={onClose}>Annuler</Button><Button kind="primary" disabled={!f.nom?.trim() || double} onClick={save}>Enregistrer</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom" className="col-span-2" hint={double ? <span className="text-[#A80016]">Ce client existe déjà</span> : verrouNom ? 'Le nom vient des chantiers.' : undefined}><input {...t('nom')} disabled={verrouNom} autoFocus={!verrouNom} /></Field>
        <Field label="Personne à contacter"><input {...t('contact')} autoComplete="off" /></Field>
        <Field label="Téléphone"><input {...t('tel')} type="tel" autoComplete="off" /></Field>
        <Field label="Mail" className="col-span-2"><input {...t('email')} type="email" autoComplete="off" /></Field>
        <Field label="Adresse" className="col-span-2"><input {...t('adresse')} autoComplete="off" /></Field>
        <Field label="SIRET"><input {...t('siret')} inputMode="numeric" /></Field>
        <Field label="Délai de paiement" suffix="jours"><NumInput value={f.delaiJours} onChange={v => setF({ ...f, delaiJours: v })} placeholder="30" /></Field>
        <div className="col-span-2 flex flex-wrap gap-3 items-center">
          <Segmented light value={f.secteur ?? 'prive'} onChange={v => setF({ ...f, secteur: v })} options={[{ value: 'prive', label: 'Privé' }, { value: 'public', label: 'Public (Chorus Pro)' }]} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-4 h-4" checked={!!f.prospect} onChange={e => setF({ ...f, prospect: e.target.checked })} />Prospect</label>
        </div>
        <Field label="Notes" className="col-span-2"><textarea className={`${FIELD} min-h-[80px]`} value={f.notes ?? ''} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}

function Ranger({ chantiers, noms, onClose, onSet }: { chantiers: Chantier[]; noms: string[]; onClose: () => void; onSet: (c: Chantier, client: string) => void }) {
  const [t, setT] = useState<Record<string, string>>({});
  return (
    <Sheet title="Chantiers sans client" icon={UserPlus} tone="purple" onClose={onClose}>
      <datalist id="noms-clients">{noms.map(n => <option key={n} value={n} />)}</datalist>
      {chantiers.length === 0 && <Empty title="Tout est rangé" />}
      <ul className="divide-y divide-black/[0.07]">
        {chantiers.map(c => (
          <li key={c.id} className="py-2.5 flex flex-wrap items-center gap-2">
            <span className="flex-1 min-w-[160px] text-sm"><b className="block truncate">{c.nom}</b><span className={`text-xs ${MUTED}`}>{frDate(c.dateDebut)} · {eur(caDe(c))}</span></span>
            <form className="flex gap-2 w-full sm:w-auto" onSubmit={e => { e.preventDefault(); if (t[c.id]?.trim()) onSet(c, t[c.id].trim()); }}><input list="noms-clients" aria-label={`Client de ${c.nom}`} className={`${FIELD} sm:!w-52`} placeholder="Client" value={t[c.id] ?? ''} onChange={e => setT({ ...t, [c.id]: e.target.value })} /><Button type="submit" kind="primary" disabled={!t[c.id]?.trim()}>OK</Button></form>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
