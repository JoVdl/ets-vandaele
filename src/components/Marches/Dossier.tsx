import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, FileText, FolderOpen, Pencil, Plus, Search, Sparkles, TriangleAlert } from 'lucide-react';
import { ajouter, chercher, enregistrerSous, famille, lireDossier, plier, ranger, recuperer, textes, type Dossier as D, type PageTexte, type Piece } from '../../lib/dossier';
import type { Lecture } from '../../lib/plan';
import { Button, FIELD, MUTED } from '../ui/kit';

const Lecteur = lazy(() => import('./Lecteur'));
// What usually decides whether to answer, searched in every document at once
const QUESTIONS: [string, string][] = [['Visite', 'visite'], ['Critères de choix', 'ponderation|criteres? (d.attribution|de (choix|jugement)|intervenant)|valeur technique'], ['Pénalités', 'penalite'], ['Dates de travaux', 'periode d.(intervention|execution)|delais? d.execution|entre (le|septembre|octobre|novembre)|date de demarrage'], ['Matériel exigé', 'engins?\\b|pelle\\b|chenille|pression au sol|barge|drague'], ['Déchets et vase', 'evacuation|epandage|compost|sediments?|bordereau de suivi'], ['Assurance', 'assurance'], ['Paiement', 'delai (global )?de paiement|avance\\b|retenue de garantie']];
const taille = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1e3))} Ko`);

export function MaLecture({ l }: { l: Lecture }) {
  return (
    <section className="mt-4 rounded-2xl bg-[#AF52DE]/[0.08] p-4 text-[15px]">
      <h3 className="font-bold flex items-center gap-1.5"><Sparkles size={15} className="text-[#7A2FA6]" />J'ai lu le dossier</h3>
      <p className="mt-1.5 leading-relaxed">{l.avis}</p>
      <dl className="grid sm:grid-cols-2 gap-x-6 mt-3">{l.faits.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-1.5 border-b border-black/[0.06] text-sm"><dt className={MUTED}>{k}</dt><dd className="font-semibold text-right">{v}</dd></div>)}</dl>
      {l.pieges.length > 0 && <ul className="mt-3 space-y-1.5">{l.pieges.map(t => <li key={t} className="flex gap-2 text-sm"><TriangleAlert size={15} className="text-[#C4001A] flex-shrink-0 mt-0.5" />{t}</li>)}</ul>}
    </section>
  );
}

export default function DossierMarche({ id, libre, lien, onTexte }: { id: string; libre: boolean; lien?: string; onTexte?: (t: string) => void }) {
  const [d, setD] = useState<D | null | undefined>(undefined), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [vu, setVu] = useState<{ piece: Piece; page?: number; cherche?: string } | null>(null);
  const [texte, setTexte] = useState<PageTexte[] | null>(null), [q, setQ] = useState(''), [puce, setPuce] = useState<string | null>(null), choix = useRef<HTMLInputElement>(null);
  useEffect(() => { let fini = false; lireDossier(id).then(x => { if (!fini) setD(x ?? null); }); return () => { fini = true; }; }, [id]);
  useEffect(() => { if (!d) return; let fini = false; textes([...ranger(d.pieces).lire, ...ranger(d.pieces).remplir.filter(p => !d.pieces.some(x => x.type === 'pdf' && x.nom.replace(/\.\w+$/, '') === p.nom.replace(/\.\w+$/, '')))]).then(t => { if (!fini) { setTexte(t); onTexte?.(t.map(x => x.texte).join('\n')); } }); return () => { fini = true; }; }, [d, onTexte]);
  const faire = async (f: () => Promise<D>) => { setBusy(true); setErr(''); try { const x = await f(); setTexte(null); setD(x); } catch (e) { setErr(e instanceof Error ? e.message : 'Dossier indisponible'); } finally { setBusy(false); } };
  const importer = (l: FileList | null) => { if (l?.length) faire(() => ajouter(id, [...l], d?.pieces)); };
  const saisie = <input ref={choix} type="file" multiple accept=".zip,.pdf,.docx,.doc,.odt,.rtf,.xlsx,.xls,.ods,.png,.jpg,.jpeg" aria-label="Fichiers du dossier" className="hidden" onChange={e => { importer(e.target.files); e.target.value = ''; }} />;
  const site = lien && <a href={lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-4 py-2 text-sm font-semibold">Site du marché<ExternalLink size={14} /></a>;
  if (d === undefined) return null;
  const alerte = err && <p role="alert" className="text-sm font-medium text-[#A80016] mt-2.5">{err}</p>;
  if (!d) return (
    <section className="mt-4 rounded-2xl bg-white/80 p-4" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); importer(e.dataTransfer.files); }}>
      <h3 className="font-bold text-[15px]">Les pièces du marché</h3>
      <p className={`text-sm ${MUTED} mt-1`}>{libre ? 'CCTP, règlement, prix : je vais les chercher et tu les lis ici.' : 'Ce site vérifie que tu n\'es pas un robot : je ne peux pas y aller à ta place. Télécharge le dossier là-bas, puis ajoute le fichier zip ici sans l\'ouvrir.'}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        {libre ? <Button kind="primary" icon={FolderOpen} disabled={busy} onClick={() => faire(() => recuperer(id))}>{busy ? 'Je récupère le dossier…' : 'Voir les pièces'}</Button> : lien && <a href={lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6CFF] text-white px-4 py-2 text-sm font-semibold">1. Télécharger sur le site<ExternalLink size={14} /></a>}
        <Button icon={Plus} disabled={busy} onClick={() => choix.current?.click()}>{libre || !lien ? 'Ajouter un fichier' : busy ? 'Ouverture…' : '2. Ajouter le zip'}</Button>{libre && site}
      </div>{saisie}{alerte}
    </section>
  );
  const { lire, remplir } = ranger(d.pieces), motif = q.trim().length > 2 ? plier(q.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : QUESTIONS.find(x => x[0] === puce)?.[1], trouves = motif && texte ? chercher(texte, motif) : [];
  const ligne = (p: Piece) => { const lisible = p.type !== 'autre'; return (
    <li key={p.nom}><button type="button" onClick={() => (lisible ? setVu({ piece: p }) : enregistrerSous(p))} className="w-full text-left flex items-center gap-3 py-2.5"><span className="w-9 h-9 rounded-xl bg-[#0A6CFF]/10 text-[#0A5BD6] flex items-center justify-center flex-shrink-0">{lisible ? <FileText size={17} /> : <Download size={16} />}</span><span className="flex-1 min-w-0"><span className="block font-semibold text-[15px] truncate">{famille(p.nom).titre}</span><span className={`block text-xs ${MUTED} truncate`}>{p.nom}, {taille(p.octets.length)}</span></span><span className="text-sm font-semibold text-[#0A5BD6]">{lisible ? 'Lire' : 'Enregistrer'}</span></button></li>); };
  return (
    <section className="mt-4 rounded-2xl bg-white/80 p-4">
      <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-[15px]">Les pièces du marché</h3><span className={`text-xs ${MUTED}`}>Copie du {d.le.slice(8, 10)}/{d.le.slice(5, 7)}, sur cet appareil</span></div>
      <ul className="divide-y divide-black/[0.06] mt-1">{lire.map(ligne)}</ul>
      {remplir.length > 0 && <details className="mt-2" open={lire.length === 0}><summary className="cursor-pointer text-sm font-semibold py-1.5"><Pencil size={13} className="inline mr-1.5 -mt-0.5" />À remplir (Word, Excel) ({remplir.length})</summary><ul className="divide-y divide-black/[0.06]">{remplir.map(ligne)}</ul></details>}
      {d.pieces.some(p => p.type !== 'autre') && <div className="mt-3 pt-3 border-t border-black/[0.07]">
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => { setQ(e.target.value); setPuce(null); }} placeholder="Chercher dans toutes les pièces" className={`${FIELD} !pl-9`} /></div>
        <div className="flex flex-wrap gap-1.5 mt-2">{QUESTIONS.map(([t]) => <button key={t} type="button" aria-pressed={puce === t} onClick={() => { setQ(''); setPuce(puce === t ? null : t); }} className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${puce === t ? 'bg-[#0A6CFF] text-white' : 'bg-black/[0.06]'}`}>{t}</button>)}</div>
        {motif && (!texte ? <p className={`text-sm ${MUTED} mt-3`}>Lecture des pièces…</p> : !texte.some(t => t.texte.length > 80) ? <p className={`text-sm ${MUTED} mt-3`}>Ces pièces sont des images scannées : la recherche ne peut pas les lire.</p> : !trouves.length ? <p className={`text-sm ${MUTED} mt-3`}>Rien trouvé. Vérifie quand même dans la pièce.</p> : <ul className="mt-2 divide-y divide-black/[0.06] max-h-[360px] overflow-y-auto">{trouves.map((r, i) => <li key={i}><button type="button" onClick={() => setVu({ piece: d.pieces.find(p => p.nom === r.piece)!, page: r.page || undefined, cherche: r.mot + r.apres })} className="w-full text-left py-2.5 text-sm leading-snug"><span className="block text-xs font-semibold text-[#0A5BD6] mb-0.5">{famille(r.piece).titre}{r.page > 0 && `, page ${r.page}`}</span>…{r.avant}<mark className="bg-[#FFD60A]/50 rounded px-0.5">{r.mot}</mark>{r.apres}…</button></li>)}</ul>)}
      </div>}
      <div className="flex flex-wrap gap-2 mt-4"><Button icon={Plus} disabled={busy} onClick={() => choix.current?.click()}>Ajouter un fichier</Button>{libre && <Button icon={FolderOpen} disabled={busy} onClick={() => faire(() => recuperer(id))}>{busy ? 'Je récupère…' : 'Reprendre la dernière version'}</Button>}{site}</div>
      <p className={`text-xs ${MUTED} mt-2.5`}>L'acheteur peut modifier le dossier en cours de route. Reprends-le avant de répondre, et retire-le avec ton compte sur le site pour être prévenu.</p>
      {saisie}{alerte}
      {vu && <Suspense fallback={null}><Lecteur piece={vu.piece} page={vu.page} cherche={vu.cherche} onClose={() => setVu(null)} /></Suspense>}
    </section>
  );
}
