import { useMemo, useRef, useState } from 'react';
import { Calculator, FileUp, TriangleAlert, X } from 'lucide-react';
import type { Chiffrage } from '../../lib/chiffrage';
import { lireDevis } from '../../lib/repriseDevis';
import type { Piece } from '../../lib/dossier';
import { uploadChantierDocument } from '../../lib/storage';
import { Button, eur, Field, FIELD, MUTED, num, Section, toastError } from '../ui/kit';

// A file → plain text in which tables keep their columns
async function texteDe(f: File): Promise<string> {
  if (/\.(md|txt|csv)$/i.test(f.name)) return f.text();
  const L = await import('../../lib/lecture'), piece: Piece = { nom: f.name, type: /\.pdf$/i.test(f.name) ? 'pdf' : 'doc', octets: new Uint8Array(await f.arrayBuffer()) };
  const blocs = piece.type === 'pdf' ? await (async () => { const d = await (await import('../../lib/dossier')).ouvrirPdf(piece); try { return await L.lirePdf(d); } finally { d.loadingTask.destroy(); } })() : L.lireHtml(/\.html?$/i.test(f.name) ? await f.text() : await (await import('../../lib/documents')).versHtml(piece));
  return blocs.map(b => ('rangs' in b ? b.rangs.map(r => `| ${r.join(' | ')} |`).join('\n') : b.t === 'h' ? `## ${b.texte}` : b.texte)).join('\n');
}

// A quote already written somewhere else, a Claude conversation for instance: pasted or opened, never typed again
export default function Reprise({ busy, heures, onCreer }: { busy: boolean; heures: Pick<Chiffrage, 'personnes' | 'coutHeure'>; onCreer: (c: Omit<Chiffrage, 'id'>) => Promise<boolean> }) {
  const [texte, setTexte] = useState(''), [images, setImages] = useState<File[]>([]), [nom, setNom] = useState<string>(), [client, setClient] = useState<string>(), [lecture, setLecture] = useState(false), choix = useRef<HTMLInputElement>(null);
  const r = useMemo(() => lireDevis(texte), [texte]), somme = r.postes.reduce((a, p) => a + p.quantite * p.puHT, 0);
  const ouvrir = async (l: FileList | null) => {
    if (!l?.length) return; setLecture(true); const f = [...l]; setImages(x => [...x, ...f.filter(y => y.type.startsWith('image/'))]);
    for (const d of f.filter(y => !y.type.startsWith('image/'))) try { const t = await texteDe(d); setTexte(x => [x, t].filter(Boolean).join('\n\n')); } catch { toastError(`${d.name} : lecture impossible`); }
    setLecture(false); if (choix.current) choix.current.value = '';
  };
  const creer = async () => {
    const le = new Date().toISOString(), dossier = `devis-${le.replace(/\D/g, '')}`; let jointes: NonNullable<Chiffrage['presentation']>['images'] = [];
    try { jointes = await Promise.all(images.map(async f => { const d = await uploadChantierDocument(dossier, f); return { id: d.id, url: d.url, storagePath: d.storagePath }; })); } catch { toastError('Images non envoyées. Tu pourras les ajouter dans le devis.'); }
    const verif = [r.ecart !== undefined && `Le total du texte est de ${eur(r.totalHT!, 2)} HT, les lignes lues font ${eur(somme, 2)} : une ligne a pu être mal lue.`, 'Prix de revient à compléter pour connaître la marge'].filter((x): x is string => !!x);
    await onCreer(JSON.parse(JSON.stringify({
      nom: nom ?? r.nom ?? 'Devis repris', client: client ?? r.client, adresse: r.adresse, email: r.email, tel: r.tel, type: r.croquis?.berge ? 'defenses_berges' : /pelle|m[ée]canique/i.test(texte) ? 'curage_mecanique' : 'curage_aspiration', statut: 'brouillon', creeLe: le, majLe: le, methode: 'temps', heuresVendues: 7, heuresReelles: 9,
      lignes: [], tvaPct: r.tvaPct ?? 20, facturation: 'forfait', imprevusPct: 0, ...heures, postes: r.postes, aVerifier: verif, croquis: r.croquis, presentation: jointes.length ? { images: jointes } : undefined,
    })));
  };
  return (
    <div className="grid lg:grid-cols-[1fr_400px] gap-4 items-start">
      <Section title="Le devis déjà fait" action={<Button kind="soft" icon={FileUp} disabled={lecture} onClick={() => choix.current?.click()}>{lecture ? 'Lecture…' : 'Ouvrir un fichier'}</Button>}>
        <p className={`text-sm ${MUTED} mb-3`}>Dans ta conversation Claude, copie le devis et colle-le ici. Un PDF, un Word, un Excel marche aussi. Ajoute les images du visuel en même temps.</p>
        <textarea aria-label="Texte du devis" rows={14} className={`${FIELD} leading-relaxed`} value={texte} onChange={e => setTexte(e.target.value)} placeholder={'Enrochement de berge | 120 m | 95,00 € | 11 400,00 €\nMobilisation du matériel : 800 €'} />
        <input ref={choix} type="file" multiple hidden accept="image/*,.pdf,.doc,.docx,.odt,.rtf,.xls,.xlsx,.ods,.txt,.md,.csv,.html,.htm" onChange={e => ouvrir(e.target.files)} />
        {images.length > 0 && <ul className="flex flex-wrap gap-2 mt-3">{images.map((f, i) => <li key={i} className="flex items-center gap-1.5 rounded-full bg-black/[0.06] pl-3 pr-1.5 py-1.5 text-xs"><span className="max-w-[180px] truncate">{f.name}</span><button aria-label={`Retirer ${f.name}`} className="p-1" onClick={() => setImages(x => x.filter((_, j) => j !== i))}><X size={13} /></button></li>)}</ul>}
      </Section>
      <aside className="space-y-3 lg:sticky lg:top-0">
        <div className="ui-card rounded-[20px] p-5">
          {!r.postes.length ? <p className={`text-sm ${MUTED}`}>{texte.trim() ? 'Aucune ligne avec un prix trouvée. Vérifie que les montants sont bien dans le texte collé.' : 'Les lignes reconnues apparaissent ici.'}</p> : <>
            <p className="text-4xl font-bold tracking-tight tabular-nums">{eur(somme * (1 + (r.tvaPct ?? 20) / 100))}</p><p className={`text-sm ${MUTED}`}>TTC, soit {eur(somme, 2)} HT, {r.postes.length} ligne{r.postes.length > 1 ? 's' : ''}</p>
            {r.ecart !== undefined && <p className="mt-3 rounded-2xl bg-[#FF9500]/15 p-3 text-sm flex gap-2"><TriangleAlert size={16} className="flex-shrink-0 mt-0.5" />Le texte annonce {eur(r.totalHT!, 2)} HT. Il manque {eur(r.ecart, 2)} : regarde la ligne en question.</p>}
            <ul className="mt-4 divide-y divide-black/[0.07] text-sm">{r.postes.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span className="min-w-0"><span className="block">{p.libelle}</span><span className={`text-xs ${MUTED}`}>{num(p.quantite, 2)} {p.unite} × {eur(p.puHT, 2)}</span>{p.description && <span className={`block text-xs whitespace-pre-line ${MUTED}`}>{p.description}</span>}</span><b className="tabular-nums whitespace-nowrap">{eur(p.quantite * p.puHT)}</b></li>)}</ul>
          </>}
        </div>
        {r.postes.length > 0 && <div className="ui-card rounded-[20px] p-4 grid gap-3"><Field label="Nom du devis"><input className={FIELD} value={nom ?? r.nom ?? ''} onChange={e => setNom(e.target.value)} placeholder="Défense de berge" /></Field><Field label="Client"><input className={FIELD} value={client ?? r.client ?? ''} onChange={e => setClient(e.target.value)} /></Field></div>}
        <Button kind="primary" icon={Calculator} className="w-full !py-3" disabled={busy || !r.postes.length} onClick={creer}>{busy ? 'Création…' : 'Reprendre ce devis'}</Button>
      </aside>
    </div>
  );
}
