import { useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, FileText, ImagePlus, MapPinned, X } from 'lucide-react';
import { BERGES } from '../../lib/devisAuto';
import { berge3dSvg } from '../../lib/berge3d';
import { chiffrer, PRIX_VIDE, type Croquis } from '../../lib/chiffrageAuto';
import type { Chiffrage, Partie, Presentation as Donnees } from '../../lib/chiffrage';
import { coupeSvg, planSvg, vue3dSvg } from '../../lib/croquis';
import { ouvrirDossier, PARTIES, travauxDe } from '../../lib/dossierClient';
import type { Forme, Releve } from '../../lib/outilSite';
import { uploadChantierDocument } from '../../lib/storage';
import { ajuster, avecCarte, totalBerges, totalVase, zonesDe } from '../../lib/zones';
import Segmented from '../ui/Segmented';
import { attempt, Button, Field, FIELD, MUTED, num, NumInput, Section, Sheet, toastError } from '../ui/kit';
import OutilSite from './OutilSite';

const Dessin = ({ s }: { s: string }) => <div dangerouslySetInnerHTML={{ __html: s }} />; // our own drawing: every text in it is escaped
const pur = <T,>(o: T): T => JSON.parse(JSON.stringify(o)); // the database refuses undefined values
type Vue = 'plan' | 'vue3d' | 'berge' | 'coupe';

// What the customer will see: the map with its measures, the drawings made from it, and the words around
export default function Presentation({ c, set }: { c: Chiffrage; set: (p: Partial<Chiffrage>) => void }) {
  const k = c.croquis, p: Donnees = c.presentation ?? {}, [carte, setCarte] = useState(false), [vue, setVue] = useState<Vue>('plan'), [angle, setAngle] = useState(30), [apres, setApres] = useState(false), [ouvert, setOuvert] = useState(-1), [envoi, setEnvoi] = useState(false), choix = useRef<HTMLInputElement>(null);
  const majK = (x: Partial<Croquis>) => set({ croquis: pur({ ...(k ?? { formes: [] }), ...x }) }), majP = (x: Partial<Donnees>) => set({ presentation: pur({ ...p, ...x }) }), majF = (i: number, x: Partial<Forme>) => majK({ formes: k!.formes.map((f, j) => (j === i ? { ...f, ...x } : f)) });
  const toutes = k ? zonesDe({ ...k, formes: k.formes.map(f => ({ ...f, cache: false })) }) : [], visibles = k ? zonesDe(k) : [], travaux = travauxDe(c), lg = k ? totalBerges(k) || k.berge?.longueurM || 0 : 0, curage = travaux.includes('aspiration') || travaux.includes('pelle');
  const vues = k ? ([['plan', 'Carte', !!planSvg(k, 90, 56, false)], ['vue3d', 'Vue 3D', !!vue3dSvg(k)], ['berge', 'Berge en 3D', !!berge3dSvg(k.berge?.type)], ['coupe', 'Coupe', !!coupeSvg(k)]] as [Vue, string, boolean][]).filter(v => v[2]) : [], v = vues.some(x => x[0] === vue) ? vue : vues[0]?.[0];
  const s = !k || !v ? null : v === 'plan' ? planSvg(k) : v === 'vue3d' ? vue3dSvg(k, angle, apres) : v === 'berge' ? berge3dSvg(k.berge?.type, lg, k.berge?.hauteurM) : coupeSvg(k);
  const prendre = (r: Releve) => { const q = chiffrer(r, PRIX_VIDE), n = q.croquis!; if (!n.formes.length) { toastError('Rien n\'est encore tracé sur la carte'); return; } set({ croquis: avecCarte(k, n), ...(c.lat == null && r.lat != null ? { lat: r.lat, lng: r.lng } : {}), ...(!c.adresse && r.adresse ? { adresse: r.adresse } : {}), ...(q.estimation && c.estimation?.source !== 'client' ? { estimation: q.estimation } : {}) }); setVue('plan'); setCarte(false); };
  // The map and the price can say different things: shown, and corrected only on a tap
  const ecarts = !k ? [] : [
    { q: totalBerges(k), p: c.postes?.find(x => x.unite === 'm' && /berge|enroch|palplanch|gabion|fascin|reprofil/i.test(`${x.groupe} ${x.libelle}`)), u: 'm de berge' }, { q: k.vaseCm && visibles.some(z => z.volumeM3) ? totalVase(k) : 0, p: c.postes?.find(x => x.unite === 'm³' && /^curage/i.test(x.libelle)), u: 'm³ de vase' },
  ].flatMap(e => (e.p && e.q > 0 && Math.abs(e.p.quantite - e.q) > e.q * 0.02 ? [{ ...e, p: e.p }] : []));
  const images = async (l: FileList | null) => {
    if (!l?.length) return; setEnvoi(true);
    await attempt(async () => { const neuves = await Promise.all([...l].filter(f => f.type.startsWith('image/')).map(async f => { const d = await uploadChantierDocument(`devis-${c.id}`, f); return { id: d.id, url: d.url, storagePath: d.storagePath }; })); majP({ images: [...(p.images ?? []), ...neuves] }); }); setEnvoi(false); if (choix.current) choix.current.value = '';
  };
  const bascule = (x: Partie) => majP({ sans: p.sans?.includes(x) ? p.sans.filter(y => y !== x) : [...(p.sans ?? []), x] });
  return (
    <Section title="Dossier client" action={<Button kind="primary" icon={FileText} onClick={() => { if (!ouvrirDossier(c)) toastError('Fenêtre bloquée par le navigateur'); }}>Voir le dossier</Button>}>
      {vues.length > 1 && <div className="mb-3"><Segmented light value={v!} onChange={setVue} options={vues.map(([value, label]) => ({ value, label }))} /></div>}
      {s ? <Dessin s={s} /> : <p className={`text-sm ${MUTED}`}>Pas encore de carte. Mesure sur la carte du site : le plan légendé et les vues en 3D se font tout seuls.</p>}
      {v === 'vue3d' && <div className="flex flex-wrap items-center gap-3 mt-3">
        <Segmented light value={apres ? 'apres' : 'avant'} onChange={x => setApres(x === 'apres')} options={[{ value: 'avant', label: 'Avant' }, { value: 'apres', label: 'Après' }]} />
        <label className="flex-1 min-w-[160px] flex items-center gap-2 text-sm"><span className={MUTED}>Tourner</span><input type="range" min={0} max={360} value={angle} onChange={e => setAngle(Number(e.target.value))} className="flex-1 accent-[#0A6CFF]" /></label>
      </div>}
      <div className="mt-3"><Button icon={MapPinned} onClick={() => setCarte(true)}>{k?.formes.length ? 'Refaire la carte' : 'Mesurer sur la carte'}</Button></div>
      {ecarts.map(e => <div key={e.u} className="mt-3 rounded-2xl bg-[#FF9500]/15 p-3.5 text-sm flex flex-wrap items-center gap-2"><span className="flex-1 min-w-[200px]">La carte donne <b>{num(e.q)} {e.u}</b>, le prix en compte {num(e.p.quantite)}.</span><Button onClick={() => set({ postes: c.postes!.map(x => (x.id === e.p.id ? ajuster(x, e.q) : x)) })}>Mettre {num(e.q)} dans le prix</Button></div>)}

      {toutes.length > 0 && <ul className="mt-4 divide-y divide-black/[0.07] border-y border-black/[0.07]">{toutes.map(z => { const f = k!.formes[z.i], o = ouvert === z.i, lu = visibles.find(x => x.i === z.i); return (
        <li key={z.i} className={`py-2.5 ${f.cache ? 'opacity-60' : ''}`}>
          <div className="flex items-center gap-2.5">
            <button className="flex-1 min-w-0 text-left flex items-center gap-2.5" aria-expanded={o} onClick={() => setOuvert(o ? -1 : z.i)}><span className="min-w-[34px] h-7 px-1.5 rounded-full bg-[#1F3129] text-white text-xs font-bold grid place-items-center">{lu?.code ?? '–'}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{lu?.titre ?? z.titre}, {z.mesure}</span><span className={`block text-xs ${MUTED}`}>{lu?.travaux ?? 'Pas montré au client'}</span></span><ChevronDown size={16} className={`transition-transform ${o ? 'rotate-180' : ''}`} /></button>
            <button className="p-2" aria-label={f.cache ? `Montrer ${z.titre}` : `Cacher ${z.titre}`} onClick={() => majF(z.i, { cache: !f.cache })}>{f.cache ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          </div>
          {o && <div className="grid grid-cols-2 gap-3 mt-2.5"><Field label="Nom sur la carte"><input className={FIELD} value={f.titre ?? ''} placeholder={z.titre} onChange={e => majF(z.i, { titre: e.target.value })} /></Field>{f.t === 'etang' && !!k!.vaseCm && <Field label="Vase à retirer ici" suffix="cm"><NumInput value={f.prof ?? k!.vaseCm} onChange={x => majF(z.i, { prof: x })} /></Field>}</div>}
        </li>); })}</ul>}

      {(travaux.includes('berges') || curage) && <div className="mt-4 space-y-3">
        {travaux.includes('berges') && <><div><p className={`text-xs font-medium ${MUTED} mb-1`}>Technique de berge</p><Segmented light value={(k?.berge?.type ?? 'conseil') as keyof typeof BERGES} onChange={type => { majK({ berge: { ...k?.berge, type, longueurM: k?.berge?.longueurM ?? c.lineaireM ?? 0 } }); setVue('berge'); }} options={(Object.keys(BERGES) as (keyof typeof BERGES)[]).map(value => ({ value, label: BERGES[value] }))} /></div>
          <div className="grid grid-cols-2 gap-3">{!totalBerges(k ?? { formes: [] }) && <Field label="Longueur de berge" suffix="m"><NumInput value={k?.berge?.longueurM} onChange={x => majK({ berge: { type: 'conseil', ...k?.berge, longueurM: x ?? 0 } })} /></Field>}<Field label="Hauteur de berge" suffix="m"><NumInput value={k?.berge?.hauteurM} onChange={x => majK({ berge: { type: 'conseil', longueurM: 0, ...k?.berge, hauteurM: x } })} /></Field></div></>}
        {curage && <div className="grid grid-cols-2 gap-3"><Field label="Épaisseur de vase" suffix="cm"><NumInput value={k?.vaseCm} onChange={x => majK({ vaseCm: x })} /></Field></div>}
      </div>}

      <details className="mt-4"><summary className="text-sm font-semibold cursor-pointer py-1">Textes et images</summary>
        <div className="space-y-4 mt-3">
          <Field label="Mot d'introduction"><textarea rows={3} className={FIELD} value={p.intro ?? ''} onChange={e => majP({ intro: e.target.value })} placeholder="Suite à notre visite, voici ce que nous vous proposons…" /></Field>
          <div><p className={`text-xs font-medium ${MUTED} mb-1.5`}>Dans le dossier</p><div className="flex flex-wrap gap-1.5">{PARTIES.map(([x, n]) => { const on = !p.sans?.includes(x); return <button key={x} type="button" aria-pressed={on} onClick={() => bascule(x)} className={`px-3 py-2 rounded-full text-sm font-medium ${on ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06] line-through'}`}>{n}</button>; })}</div></div>
          <div><p className={`text-xs font-medium ${MUTED} mb-1.5`}>Photos ou visuels déjà faits</p>
            {!!p.images?.length && <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">{p.images.map(i => <li key={i.id} className="relative"><img src={i.url} alt={i.legende ?? ''} className="w-full aspect-[4/3] object-cover rounded-xl" /><button aria-label="Retirer l'image" className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-black/60 text-white" onClick={() => { majP({ images: p.images!.filter(x => x.id !== i.id) }); }}><X size={14} /></button><input aria-label="Légende" className={`${FIELD} mt-1.5 !py-1.5`} placeholder="Légende" value={i.legende ?? ''} onChange={e => majP({ images: p.images!.map(x => (x.id === i.id ? { ...x, legende: e.target.value } : x)) })} /></li>)}</ul>}
            <input ref={choix} type="file" accept="image/*" multiple hidden onChange={e => images(e.target.files)} /><Button icon={ImagePlus} disabled={envoi} onClick={() => choix.current?.click()}>{envoi ? 'Envoi…' : 'Ajouter des images'}</Button></div>
        </div>
      </details>
      {carte && <Sheet title="Mesurer sur la carte" icon={MapPinned} tone="orange" size="lg" onClose={() => setCarte(false)}><p className={`text-sm ${MUTED} mb-3`}>Choisis les travaux, trace, puis reprends la carte ici. Le prix de ce devis ne change pas.</p><OutilSite busy={false} action="Prendre cette carte" onReleve={prendre} /></Sheet>}
    </Section>
  );
}
