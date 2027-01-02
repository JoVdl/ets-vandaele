import { useMemo, useState } from 'react';
import { Search, Plus, X, Trash2, Camera, Home, Wrench, ArrowLeft, ArrowDownUp, Check, TriangleAlert, Clock, Link2 } from 'lucide-react';
import { format } from 'date-fns';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMateriel } from '../../hooks/useMateriel';
import { useToday } from '../../hooks/useMetier';
import { FAMILLES, type FamilleMateriel, type EtatMateriel, type Entretien, type Materiel, type MaterielJournal } from '../../types/materiel';
import { heuresCompteur, tachesOuvertes, etatEffectif } from '../../lib/materielStats';
import { entretiensDus } from '../../lib/entretien';
import { cleClient } from '../../lib/clients';
import PhotoCropper from './PhotoCropper';
import { PhotoView, type Crop } from './PhotoView';
import Segmented from '../ui/Segmented';
import { ROND, attempt, Button, ConfirmButton, Empty, Field, FIELD, Kpi, MUTED, num, NumInput, Page, Pill, Section, Sheet, toastError } from '../ui/kit';
import { imageToDataUrl } from '../../lib/imageResize';

const uid = () => crypto.randomUUID();
const ETAT: Record<EtatMateriel, { label: string; tone: 'green' | 'orange' | 'red' | 'gray' }> = {
  operationnel: { label: 'Opérationnel', tone: 'green' }, maintenance: { label: 'En maintenance', tone: 'orange' }, panne: { label: 'En panne', tone: 'red' }, non_utilisable: { label: 'Non utilisable', tone: 'gray' },
};
const parOrdre = (a: Materiel, b: Materiel) => (a.ordre ?? 1e6) - (b.ordre ?? 1e6) || a.nom.localeCompare(b.nom);
type Patch = Partial<Omit<Materiel, 'id'>>;

export default function MaterielView({ id }: { id?: string }) {
  const { items, loaded, add, update, remove } = useMateriel();
  const today = useToday();
  const [query, setQuery] = useState('');
  const [filtre, setFiltre] = useState<'tous' | 'prets' | 'reparer' | 'entretien'>('tous');
  const [creating, setCreating] = useState(false);
  const [ordonner, setOrdonner] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const aFaire = (m: Materiel) => entretiensDus(m, today).some(e => e.etat !== 'ok');
  const enPanne = (m: Materiel) => etatEffectif(m) !== 'operationnel';
  const visibles = items.filter(m => (filtre === 'tous' || (filtre === 'prets' ? !enPanne(m) : filtre === 'reparer' ? enPanne(m) : aFaire(m)))
    && cleClient([m.nom, m.marque, m.modele, m.annee].filter(Boolean).join(' ')).includes(cleClient(query)));
  const groupes = (Object.keys(FAMILLES) as FamilleMateriel[]).map(f => ({ f, list: visibles.filter(m => m.famille === f).sort(parOrdre) })).filter(g => g.list.length);

  const deplacer = (list: Materiel[]) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = list.map(m => m.id), next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    attempt(() => Promise.all(next.map((x, i) => (list.find(m => m.id === x)!.ordre === i ? null : update(x, { ordre: i })))));
  };

  const sel = id ? items.find(m => m.id === id) : undefined;
  if (sel) return <Detail key={sel.id} m={sel} today={today} onUpdate={(p, ok) => attempt(() => update(sel.id, p), ok)} onDelete={async () => { if (await attempt(() => remove(sel.id), 'Engin supprimé')) location.hash = 'materiel'; }} />;

  return (
    <Page wide title="Matériel" subtitle={loaded ? `${items.filter(m => !enPanne(m)).length} prêts sur ${items.length}` : 'Chargement…'} icon={Wrench} tone="gray"
      actions={<><Button kind={ordonner ? 'primary' : 'soft'} icon={ordonner ? Check : ArrowDownUp} onClick={() => { setOrdonner(o => !o); setFiltre('tous'); setQuery(''); }}>{ordonner ? 'Terminé' : <span className="hidden sm:inline">Réordonner</span>}</Button>{!ordonner && <Button kind="primary" icon={Plus} onClick={() => setCreating(true)}>Engin</Button>}</>}>
      {ordonner ? <p className="text-sm text-[#40504A]">Glisse les engins pour les ranger dans leur famille.</p> : (
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Engin, marque, année" className={`${FIELD} !bg-white/70 !pl-9`} /></div>
          <Segmented light value={filtre} onChange={setFiltre} options={[{ value: 'tous', label: 'Tous' }, { value: 'prets', label: 'Prêts' }, { value: 'reparer', label: `À remettre en état (${items.filter(enPanne).length})` }, { value: 'entretien', label: `Entretien (${items.filter(aFaire).length})` }]} />
        </div>
      )}
      {loaded && groupes.length === 0 && <Section><Empty icon={Wrench} title={filtre === 'entretien' ? 'Aucun entretien à prévoir' : 'Aucun engin ici'}>{filtre === 'entretien' && 'Ouvre un engin pour programmer ses vidanges et contrôles.'}</Empty></Section>}
      {groupes.map(g => (
        <section key={g.f}>
          <h2 className="flex items-center gap-2 text-[15px] font-bold mb-2 px-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: FAMILLES[g.f].color }} />{FAMILLES[g.f].label.split(' (')[0]}<span className={`text-sm font-normal ${MUTED}`}>{g.list.length}</span></h2>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={deplacer(g.list)}>
            <SortableContext items={g.list.map(m => m.id)} strategy={rectSortingStrategy} disabled={!ordonner}>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">{g.list.map(m => <Carte key={m.id} m={m} entretien={aFaire(m)} ordonner={ordonner} />)}</div>
            </SortableContext>
          </DndContext>
        </section>
      ))}
      {creating && <EditSheet title="Nouvel engin" initial={null} onCancel={() => setCreating(false)} onSave={async data => {
        let nid = '';
        if (await attempt(async () => { nid = await add({ ...data, journal: [], taches: [], suiviDepuis: new Date().toISOString() } as Omit<Materiel, 'id'>); }, 'Engin ajouté')) { setCreating(false); location.hash = `materiel/${nid}`; }
      }} />}
    </Page>
  );
}

function Carte({ m, entretien, ordonner }: { m: Materiel; entretien: boolean; ordonner: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: m.id });
  const etat = etatEffectif(m), t = m.taches.filter(x => !x.fait).sort((a, b) => Number(b.bloquant) - Number(a.bloquant));
  const h = heuresCompteur(m);
  const corps = (
    <>
      <div className="aspect-[4/3] relative overflow-hidden"><PhotoView src={m.photoUrl} crop={m.photoCrop} fill />{etat !== 'operationnel' && <span className="absolute top-2 left-2 rounded-full bg-white/95"><Pill tone={ETAT[etat].tone}>{ETAT[etat].label}</Pill></span>}</div>
      <div className="p-3">
        <p className="font-semibold text-sm leading-tight line-clamp-2">{m.nom}</p>
        <p className={`text-xs ${MUTED} truncate mt-0.5`}>{[m.annee, h > 0 && `${num(h)} h`].filter(Boolean).join(' · ') || m.marque || '\u00a0'}</p>
        {t[0] ? <p className={`text-xs mt-1.5 flex items-center gap-1 ${t[0].bloquant ? 'text-[#A80016]' : 'text-[#854700]'}`}><TriangleAlert size={12} className="flex-shrink-0" /><span className="truncate">{t[0].texte}</span>{t.length > 1 && <b>+{t.length - 1}</b>}</p>
          : entretien && <p className="text-xs mt-1.5 flex items-center gap-1 text-[#854700]"><Clock size={12} />Entretien à prévoir</p>}
      </div>
    </>);
  const cls = 'block w-full text-left ui-card rounded-[20px] overflow-hidden';
  return ordonner
    ? <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`${cls} cursor-grab touch-none ring-2 ring-[#0A6CFF]/40 ${isDragging ? 'opacity-80 shadow-2xl relative z-10' : ''}`} {...attributes} {...listeners}>{corps}</div>
    : <a href={`#materiel/${m.id}`} className={`${cls} transition hover:-translate-y-0.5 active:scale-[.98]`}>{corps}</a>;
}

function Detail({ m, today, onUpdate, onDelete }: { m: Materiel; today: string; onUpdate: (p: Patch, ok?: string) => Promise<boolean>; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [tache, setTache] = useState('');
  const [bloquant, setBloquant] = useState(false);
  const [entretien, setEntretien] = useState<Partial<Entretien> | null>(null);
  const [noter, setNoter] = useState(false);
  const [toCrop, setToCrop] = useState<{ src: string; initial?: Crop } | null>(null);
  const [lien, setLien] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const etat = etatEffectif(m), h = heuresCompteur(m), dus = entretiensDus(m, today);
  const journal = useMemo(() => [...m.journal].sort((a, b) => b.date.localeCompare(a.date)), [m.journal]);

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { setToCrop({ src: await imageToDataUrl(file, 1200, 0.85) }); } catch { toastError('Photo illisible'); } finally { setBusy(false); }
  };
  const entretienFait = (e: Entretien) => onUpdate({
    entretiens: (m.entretiens ?? []).map(x => (x.id === e.id ? { ...x, dernierLe: today, dernierH: h } : x)),
    journal: [...m.journal, { id: uid(), date: new Date().toISOString(), type: 'entretien', note: `${e.libelle} à ${num(h)} h` }],
  }, 'Entretien noté');

  return (
    <div className="ui ui-wall fixed inset-0 overflow-y-auto" onPaste={e => { const f = Array.from(e.clipboardData.files).find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); onPhoto(f); } }}>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-4 pb-10 space-y-4">
        <header className="flex items-center gap-3">
          <a href="#materiel" aria-label="Retour au matériel" className="w-10 h-10 -ml-1 rounded-full bg-white/60 hover:bg-white/90 flex items-center justify-center"><ArrowLeft size={19} /></a>
          <a href="#" aria-label="Accueil" title="Accueil" className={`${ROND} -ml-1.5`}><Home size={18} /></a>
          <div className="flex-1 min-w-0"><h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">{m.nom}</h1><p className="text-sm text-[#40504A]">{[m.marque, m.modele, m.annee].filter(Boolean).join(' · ')}</p></div>
          <Button kind="soft" onClick={() => setEditing(true)}>Modifier</Button>
        </header>
        <div className="grid md:grid-cols-[300px_1fr] gap-4 items-start">
          <div className="space-y-4">
            <div className="ui-card rounded-[24px] overflow-hidden">
              <div className="aspect-[3/4] max-h-[420px] w-full relative">
                {m.photoUrl ? <PhotoView src={m.photoUrl} crop={m.photoCrop} fill /> : <div className="h-full flex flex-col items-center justify-center text-[#7B8580] gap-2"><Camera size={30} /><p className="text-xs">Aucune photo</p></div>}
                {busy && <div className="absolute inset-0 bg-black/40 text-white text-sm flex items-center justify-center">Un instant…</div>}
              </div>
              <div className="flex gap-1.5 p-2.5">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold bg-black/[0.06] cursor-pointer"><Camera size={14} />Photo<input type="file" accept="image/*" className="hidden" onChange={e => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} /></label>
                {m.photoUrl && <Button className="!text-xs !px-3" onClick={() => setToCrop({ src: m.photoUrl!, initial: m.photoCrop })}>Recadrer</Button>}
                <Button className="!px-3" icon={Link2} aria-label="Photo depuis un lien" onClick={() => setLien('')} />
              </div>
            </div>
            <Section title="Caractéristiques" flush>
              <dl className="divide-y divide-black/[0.06] text-sm">{Object.entries(m.specs ?? {}).map(([k, v]) => <div key={k} className="flex justify-between gap-3 px-4 py-2.5"><dt className={MUTED}>{k}</dt><dd className="font-medium text-right">{v}</dd></div>)}</dl>
              {!Object.keys(m.specs ?? {}).length && <p className={`p-4 text-sm ${MUTED}`}>Rien de renseigné. Touche « Modifier » pour ajouter poids, largeur…</p>}
            </Section>
          </div>
          <div className="space-y-4 min-w-0">
            <div className="grid grid-cols-3 gap-2.5">
              <Kpi label="Compteur" value={`${num(h)} h`} /><Kpi label="État" value={ETAT[etat].label} tone={etat === 'operationnel' ? '!text-base text-[#14602A]' : '!text-base text-[#A80016]'} /><Kpi label="À réparer" value={String(tachesOuvertes(m).total)} hint={tachesOuvertes(m).bloquantes ? `${tachesOuvertes(m).bloquantes} bloquant` : undefined} />
            </div>
            <Section title="À réparer" flush>
              <ul className="divide-y divide-black/[0.06]">{[...m.taches].sort((a, b) => Number(a.fait) - Number(b.fait) || Number(b.bloquant) - Number(a.bloquant)).map(t => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <button aria-label={t.fait ? `Rouvrir ${t.texte}` : `Marquer réparé : ${t.texte}`} onClick={() => onUpdate({ taches: m.taches.map(x => (x.id === t.id ? { ...x, fait: !x.fait } : x)), ...(t.fait ? {} : { journal: [...m.journal, { id: uid(), date: new Date().toISOString(), type: 'reparation', note: t.texte } as MaterielJournal] }) }, t.fait ? undefined : 'Réparé, noté dans l\'historique')} className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${t.fait ? 'bg-[#34C759] border-[#34C759] text-white' : 'border-[#9AA5A0]'}`}>{t.fait && <Check size={13} strokeWidth={3} />}</button>
                  <span className={`flex-1 ${t.fait ? `line-through ${MUTED}` : ''}`}>{t.texte}</span>
                  {!t.fait && <button onClick={() => onUpdate({ taches: m.taches.map(x => (x.id === t.id ? { ...x, bloquant: !x.bloquant } : x)) })}><Pill tone={t.bloquant ? 'red' : 'gray'}>{t.bloquant ? 'Bloquant' : 'Peut attendre'}</Pill></button>}
                  <button aria-label="Retirer" onClick={() => onUpdate({ taches: m.taches.filter(x => x.id !== t.id) })} className="p-1.5 text-[#7B8580] hover:text-[#C4001A]"><X size={15} /></button>
                </li>))}</ul>
              <form className="flex flex-wrap gap-2 p-3 bg-black/[0.02]" onSubmit={async e => { e.preventDefault(); if (tache.trim() && await onUpdate({ taches: [...m.taches, { id: uid(), texte: tache.trim(), bloquant, fait: false }] })) { setTache(''); setBloquant(false); } }}>
                <input className={`${FIELD} !flex-1 !w-auto min-w-[150px]`} value={tache} onChange={e => setTache(e.target.value)} placeholder="Fuite, pneu, filtre…" /><label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="w-4 h-4" checked={bloquant} onChange={e => setBloquant(e.target.checked)} />Empêche de travailler</label><Button type="submit" kind="primary" disabled={!tache.trim()}>Ajouter</Button>
              </form>
            </Section>
            <Section title="Entretien programmé" action={<button className="text-[13px] font-semibold text-[#0A5BD6]" onClick={() => setEntretien({ dernierLe: today, dernierH: h })}>Programmer</button>} flush>
              {dus.length === 0 ? <p className={`p-4 text-sm ${MUTED}`}>Vidange, graissage, contrôle : programme-les par heures ou par mois, l'échéance remontera toute seule sur le tableau de bord.</p> : (
                <ul className="divide-y divide-black/[0.06]">{dus.map(d => (
                  <li key={d.entretien.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <button className="flex-1 min-w-0 text-left" onClick={() => setEntretien(d.entretien)}><span className="block font-medium">{d.entretien.libelle}</span><span className={`text-xs ${MUTED}`}>{[d.entretien.toutesLesH && `toutes les ${num(d.entretien.toutesLesH)} h`, d.entretien.tousLesMois && `tous les ${d.entretien.tousLesMois} mois`].filter(Boolean).join(' ou ')}</span></button>
                    <Pill tone={d.etat === 'du' ? 'red' : d.etat === 'bientot' ? 'orange' : 'green'}>{d.texte}</Pill><Button className="!px-3" onClick={() => entretienFait(d.entretien)}>Fait</Button>
                  </li>))}</ul>)}
            </Section>
            <Section title="Historique" action={<button className="text-[13px] font-semibold text-[#0A5BD6]" onClick={() => setNoter(true)}>Noter</button>} flush>
              {journal.length === 0 ? <p className={`p-4 text-sm ${MUTED}`}>Heures d'utilisation, entretiens et réparations apparaîtront ici.</p> : (
                <ul className="divide-y divide-black/[0.06]">{journal.map(j => <li key={j.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className={`w-16 tabular-nums text-xs ${MUTED}`}>{format(new Date(j.date), 'dd/MM/yy')}</span><Pill tone={j.type === 'utilisation' ? 'blue' : j.type === 'entretien' ? 'green' : 'orange'}>{j.type === 'utilisation' ? `${num(j.heures ?? 0, 1)} h` : j.type === 'entretien' ? 'Entretien' : 'Réparation'}</Pill><span className="flex-1 min-w-0">{j.note}</span><button aria-label="Retirer cette ligne" onClick={() => onUpdate({ journal: m.journal.filter(x => x.id !== j.id) })} className="p-1.5 text-[#7B8580] hover:text-[#C4001A]"><X size={14} /></button></li>)}</ul>)}
            </Section>
            <ConfirmButton confirm="Supprimer définitivement" onConfirm={onDelete}><Trash2 size={15} />Supprimer l'engin</ConfirmButton>
          </div>
        </div>
      </div>
      {toCrop && <PhotoCropper src={toCrop.src} initial={toCrop.initial} onCancel={() => setToCrop(null)} onDone={crop => { const src = toCrop.src; setToCrop(null); onUpdate({ photoUrl: src, photoCrop: crop, photoPath: '' }, 'Photo enregistrée'); }} />}
      {lien !== null && <Sheet title="Photo depuis un lien" icon={Link2} tone="gray" onClose={() => setLien(null)} footer={<Button kind="primary" className="ml-auto" disabled={!/^https:\/\//.test(lien.trim())} onClick={() => { setToCrop({ src: lien.trim() }); setLien(null); }}>Utiliser</Button>}><Field label="Adresse de l'image" hint="Sur le site : clic droit sur l'image, puis « Copier l'adresse de l'image »"><input className={FIELD} value={lien} onChange={e => setLien(e.target.value)} placeholder="https://" autoFocus /></Field></Sheet>}
      {editing && <EditSheet title="Modifier l'engin" initial={m} onCancel={() => setEditing(false)} onSave={async data => { if (await onUpdate(data, 'Enregistré')) setEditing(false); }} />}
      {entretien && <EntretienSheet initial={entretien} compteur={h} onClose={() => setEntretien(null)}
        onDelete={entretien.id ? () => { onUpdate({ entretiens: (m.entretiens ?? []).filter(x => x.id !== entretien.id) }, 'Retiré'); setEntretien(null); } : undefined}
        onSave={async e => { const l = m.entretiens ?? []; if (await onUpdate({ entretiens: e.id ? l.map(x => (x.id === e.id ? (e as Entretien) : x)) : [...l, { ...e, id: uid() } as Entretien] }, 'Entretien programmé')) setEntretien(null); }} />}
      {noter && <NoterSheet compteur={h} onClose={() => setNoter(false)} onSave={async j => { if (await onUpdate({ journal: [...m.journal, { ...j, id: uid() }] }, 'Noté')) setNoter(false); }} />}
    </div>
  );
}

function EntretienSheet({ initial, compteur, onClose, onSave, onDelete }: { initial: Partial<Entretien>; compteur: number; onClose: () => void; onSave: (e: Partial<Entretien>) => void; onDelete?: () => void }) {
  const [e, setE] = useState(initial);
  const ok = !!e.libelle?.trim() && !!(e.toutesLesH || e.tousLesMois) && !!e.dernierLe;
  return (
    <Sheet title="Entretien programmé" icon={Clock} tone="orange" onClose={onClose} footer={<>{onDelete && <Button kind="danger" icon={Trash2} onClick={onDelete}>Retirer</Button>}<Button kind="primary" className="ml-auto" disabled={!ok} onClick={() => onSave({ ...e, libelle: e.libelle!.trim(), dernierH: e.dernierH ?? compteur })}>Enregistrer</Button></>}>
      <div className="flex flex-wrap gap-1.5 mb-3">{['Vidange moteur', 'Filtre à gasoil', 'Filtre hydraulique', 'Graissage', 'Contrôle technique', 'VGP'].map(x => <button key={x} onClick={() => setE({ ...e, libelle: x })} className={`px-3 py-1.5 rounded-full text-xs font-medium ${e.libelle === x ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>{x}</button>)}</div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Entretien" className="col-span-2"><input className={FIELD} value={e.libelle ?? ''} onChange={x => setE({ ...e, libelle: x.target.value })} /></Field>
        <Field label="Toutes les" suffix="heures"><NumInput value={e.toutesLesH} onChange={v => setE({ ...e, toutesLesH: v })} /></Field>
        <Field label="Ou tous les" suffix="mois"><NumInput value={e.tousLesMois} onChange={v => setE({ ...e, tousLesMois: v ? Math.round(v) : undefined })} /></Field>
        <Field label="Fait pour la dernière fois le"><input type="date" className={FIELD} value={e.dernierLe ?? ''} onChange={x => setE({ ...e, dernierLe: x.target.value })} /></Field>
        <Field label="Compteur ce jour-là" suffix="heures"><NumInput value={e.dernierH} onChange={v => setE({ ...e, dernierH: v })} /></Field>
      </div>
    </Sheet>
  );
}

function NoterSheet({ compteur, onClose, onSave }: { compteur: number; onClose: () => void; onSave: (j: Omit<MaterielJournal, 'id'>) => void }) {
  const [type, setType] = useState<MaterielJournal['type']>('utilisation');
  const [mode, setMode] = useState<'plus' | 'compteur'>('plus');
  const [v, setV] = useState<number>();
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const heures = type !== 'utilisation' ? undefined : mode === 'plus' ? v : v != null ? v - compteur : undefined;
  const ok = !!date && (type === 'utilisation' ? !!heures && heures > 0 : !!note.trim());
  return (
    <Sheet title="Noter dans l'historique" icon={Wrench} tone="gray" onClose={onClose} footer={<Button kind="primary" className="ml-auto" disabled={!ok} onClick={() => onSave({ date: new Date(`${date}T12:00`).toISOString(), type, heures, note: note.trim() || undefined })}>Enregistrer</Button>}>
      <Segmented light value={type} onChange={setType} options={[{ value: 'utilisation', label: 'Heures' }, { value: 'entretien', label: 'Entretien' }, { value: 'reparation', label: 'Réparation' }]} />
      {type === 'utilisation' && <div className="mt-3"><Segmented light size="sm" value={mode} onChange={setMode} options={[{ value: 'plus', label: 'Heures faites' }, { value: 'compteur', label: 'Relevé du compteur' }]} /></div>}
      <div className="grid grid-cols-2 gap-3 mt-3">
        {type === 'utilisation' && <Field label={mode === 'plus' ? 'Heures faites' : 'Compteur lu'} suffix="h" hint={mode === 'compteur' ? (heures != null && heures <= 0 ? <span className="text-[#A80016]">Le compteur est déjà à {num(compteur)} h</span> : `Dernier connu : ${num(compteur)} h`) : undefined}><NumInput value={v} onChange={setV} autoFocus /></Field>}
        <Field label="Date"><input type="date" className={FIELD} value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Note" className="col-span-2"><input className={FIELD} value={note} onChange={e => setNote(e.target.value)} placeholder="Chantier, pièce changée…" /></Field>
      </div>
    </Sheet>
  );
}

function EditSheet({ title, initial, onCancel, onSave }: { title: string; initial: Materiel | null; onCancel: () => void; onSave: (data: Patch) => Promise<void> }) {
  const [f, setF] = useState({ nom: initial?.nom ?? '', famille: initial?.famille ?? ('pelle' as FamilleMateriel), marque: initial?.marque ?? '', modele: initial?.modele ?? '', annee: initial?.annee, etat: initial?.etat ?? ('operationnel' as EtatMateriel), heuresInitiales: initial?.heuresInitiales });
  const [specs, setSpecs] = useState(Object.entries(initial?.specs ?? {}).map(([k, v]) => ({ k, v })));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    // empty strings and null clear a field that was filled before
    await onSave({ nom: f.nom.trim(), famille: f.famille, etat: f.etat, marque: f.marque.trim(), modele: f.modele.trim(), annee: f.annee ? Math.round(f.annee) : undefined, heuresInitiales: f.heuresInitiales ?? 0, specs: Object.fromEntries(specs.filter(s => s.k.trim() && s.v.trim()).map(s => [s.k.trim(), s.v.trim()])) });
    setBusy(false);
  };
  return (
    <Sheet title={title} icon={Wrench} tone="gray" onClose={onCancel} footer={<><Button className="ml-auto" onClick={onCancel}>Annuler</Button><Button kind="primary" disabled={busy || !f.nom.trim()} onClick={save}>Enregistrer</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom" className="col-span-2"><input className={FIELD} value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} placeholder="Pelle 8 t" /></Field>
        <div className="col-span-2"><p className={`text-xs font-medium ${MUTED} mb-1`}>Famille</p><Segmented light value={f.famille} onChange={v => setF({ ...f, famille: v })} options={(Object.keys(FAMILLES) as FamilleMateriel[]).map(x => ({ value: x, label: FAMILLES[x].label.split(' (')[0], dot: FAMILLES[x].color }))} /></div>
        <div className="col-span-2"><p className={`text-xs font-medium ${MUTED} mb-1`}>État</p><Segmented light value={f.etat} onChange={v => setF({ ...f, etat: v })} options={(Object.keys(ETAT) as EtatMateriel[]).map(x => ({ value: x, label: ETAT[x].label }))} /></div>
        <Field label="Marque"><input className={FIELD} value={f.marque} onChange={e => setF({ ...f, marque: e.target.value })} /></Field>
        <Field label="Modèle"><input className={FIELD} value={f.modele} onChange={e => setF({ ...f, modele: e.target.value })} /></Field>
        <Field label="Année"><NumInput value={f.annee} onChange={v => setF({ ...f, annee: v })} /></Field>
        <Field label="Compteur au départ" suffix="h"><NumInput value={f.heuresInitiales} onChange={v => setF({ ...f, heuresInitiales: v })} /></Field>
      </div>
      <p className={`text-xs font-medium ${MUTED} mt-4 mb-1.5`}>Caractéristiques</p>
      <div className="space-y-2">
        {specs.map((s, i) => <div key={i} className="flex gap-2"><input aria-label="Caractéristique" className={`${FIELD} !w-2/5`} value={s.k} onChange={e => setSpecs(specs.map((x, k) => (k === i ? { ...x, k: e.target.value } : x)))} placeholder="Poids" /><input aria-label="Valeur" className={FIELD} value={s.v} onChange={e => setSpecs(specs.map((x, k) => (k === i ? { ...x, v: e.target.value } : x)))} placeholder="8 t" /><button aria-label="Retirer" onClick={() => setSpecs(specs.filter((_, k) => k !== i))} className="p-2 text-[#7B8580]"><X size={15} /></button></div>)}
        <Button icon={Plus} onClick={() => setSpecs([...specs, { k: '', v: '' }])}>Ajouter une ligne</Button>
      </div>
    </Sheet>
  );
}
