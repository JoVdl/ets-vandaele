import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Wand2 } from 'lucide-react';
import { BIBLIOTHEQUE, racine } from '../../lib/reseaux/bibliotheque';
import { caler } from '../../lib/reseaux/musiques';
import type { Lot } from '../../lib/reseaux/programme';
import { dureeMontage, STYLES, type Montage, type NomSchema, type Plan, type Style } from '../../lib/reseaux/types';
import { Button, FIELD, MUTED } from '../ui/kit';
import Segmented from '../ui/Segmented';
import Musique from './Musique';
import { Affiche, Image } from './Vignette';

const SCHEMAS: [NomSchema, string][] = [['envasement', 'La vase monte'], ['envase', 'Étang envasé'], ['aspiration', 'La drague aspire'], ['retour', 'L\'eau claire repart'], ['sechage', 'La vase sèche'], ['propre', 'Étang propre'], ['faucardage', 'Le bateau faucarde'], ['mesure', 'Mesurer la vase']];
const rond = 'w-9 h-9 rounded-full bg-black/[0.06] hover:bg-black/[0.1] flex items-center justify-center disabled:opacity-30';
// Shots of a video: change the words, the order, the length, or add a picture. The video is made again afterwards.
export default function Atelier({ depart, lots, onFini, onAnnuler }: { depart: Montage; lots: Lot[]; onFini: (m: Montage) => void; onAnnuler: () => void }) {
  const [plans, setPlans] = useState<Plan[]>(depart.plans), [style, setStyle] = useState<Style>(depart.style ?? 'cartouche'), [musique, setMusique] = useState(depart.musique), [ajout, setAjout] = useState(false), [source, setSource] = useState<'moi' | 'site' | 'dessins'>(lots.length ? 'moi' : 'site');
  const poser = (i: number, p: Partial<Plan>) => setPlans(l => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const bouger = (i: number, d: number) => setPlans(l => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; });
  const inserer = (p: Plan) => { setPlans(l => { const k = l.findIndex(x => x.fin); return k < 0 ? [...l, p] : [...l.slice(0, k), p, ...l.slice(k)]; }); setAjout(false); };
  const total = dureeMontage({ plans });
  return (
    <div>
      <p className={`text-sm ${MUTED} mb-3`}>{plans.length} plan{plans.length > 1 ? 's' : ''}, {Math.round(total)} secondes.</p>
      <div className="ui-card rounded-[18px] p-3.5 mb-3 space-y-4">
        <div><p className="text-sm font-semibold mb-2">Musique</p><Musique valeur={musique} onChange={setMusique} /></div>
        <div><p className="text-sm font-semibold mb-2">Style des textes</p><Segmented<Style> light value={style} onChange={setStyle} options={(Object.keys(STYLES) as Style[]).map(s => ({ value: s, label: STYLES[s] }))} /></div>
      </div>
      <ol className="space-y-3">{plans.map((p, i) => (
        <li key={i} className="ui-card rounded-[18px] p-3 flex gap-3">
          <Image plan={p} style={style} className="w-[92px] h-[164px] rounded-xl flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            {(p.titre !== undefined || i === 0 || p.fin) && <input aria-label={`Titre du plan ${i + 1}`} value={p.titre ?? ''} placeholder="Titre" maxLength={60} onChange={e => poser(i, { titre: e.target.value || undefined })} className={`${FIELD} !font-semibold`} />}
            <input aria-label={`Texte du plan ${i + 1}`} value={p.texte ?? ''} placeholder="Texte sur l'image" maxLength={90} onChange={e => poser(i, { texte: e.target.value || undefined })} className={FIELD} />
            <div className="flex flex-wrap items-center gap-1.5">
              <label className={`flex items-center gap-1.5 text-xs ${MUTED}`}><input type="number" aria-label={`Durée du plan ${i + 1}`} min={1} max={15} step={.5} value={Math.round(p.duree * 10) / 10} onChange={e => { const d = Number(e.target.value); if (d >= 1 && d <= 15) poser(i, { duree: d }); }} className={`${FIELD} !w-[68px] !py-1.5`} />s</label>
              {p.media && (BIBLIOTHEQUE[p.media]?.type ?? (p.debut != null ? 'video' : 'photo')) === 'video' && <label className={`flex items-center gap-1.5 text-xs ${MUTED}`}>à partir de<input type="number" aria-label={`Début du plan ${i + 1}`} min={0} step={.5} value={p.debut ?? 0} onChange={e => poser(i, { debut: Math.max(0, Number(e.target.value)) })} className={`${FIELD} !w-[68px] !py-1.5`} />s</label>}
              <span className="ml-auto flex gap-1"><button type="button" aria-label="Monter" className={rond} disabled={i === 0} onClick={() => bouger(i, -1)}><ArrowUp size={15} /></button><button type="button" aria-label="Descendre" className={rond} disabled={i === plans.length - 1} onClick={() => bouger(i, 1)}><ArrowDown size={15} /></button><button type="button" aria-label="Retirer ce plan" className={rond} disabled={plans.length < 2} onClick={() => setPlans(l => l.filter((_, j) => j !== i))}><Trash2 size={15} /></button></span>
            </div>
          </div>
        </li>))}</ol>
      {ajout ? (
        <div className="ui-card rounded-[18px] p-3 mt-3">
          <Segmented light value={source} onChange={setSource} options={[...(lots.length ? [{ value: 'moi' as const, label: 'Mon contenu' }] : []), { value: 'site', label: 'Mes chantiers' }, { value: 'dessins', label: 'Dessins animés' }]} />
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-3 max-h-[320px] overflow-y-auto">
            {source === 'moi' && lots.flatMap(l => l.fichiers).map(f => <button type="button" key={f.chemin} onClick={() => inserer(f.type === 'video' ? { duree: 3, media: f.url, debut: 0, son: true } : { duree: 2.6, media: f.url, zoom: [1, 1.1] })}><Affiche src={f.affiche ?? (f.type === 'photo' ? f.url : undefined)} lecture={f.type === 'video'} className="aspect-[3/4] rounded-xl" /></button>)}
            {source === 'site' && Object.entries(BIBLIOTHEQUE).filter(([, m]) => m.type !== 'ecran').map(([id, m]) => <button type="button" key={id} className="text-left" onClick={() => inserer(m.type === 'video' ? { duree: 3, media: id, debut: 0 } : { duree: 2.6, media: id, zoom: [1, 1.1] })}>{m.type === 'photo' ? <Affiche src={racine(m.fichier)} className="aspect-[3/4] rounded-xl" /> : <video src={`${racine(m.fichier)}#t=1`} preload="metadata" muted playsInline className="aspect-[3/4] w-full object-cover rounded-xl bg-[#1F5039]" />}<span className={`block text-[11px] leading-tight mt-1 ${MUTED}`}>{m.titre}</span></button>)}
            {source === 'dessins' && SCHEMAS.map(([s, n]) => <button type="button" key={s} className="text-left" onClick={() => inserer({ duree: 4, schema: s })}><Image plan={{ duree: 4, schema: s }} className="aspect-[3/4] rounded-xl" /><span className={`block text-[11px] leading-tight mt-1 ${MUTED}`}>{n}</span></button>)}
          </div>
        </div>) : <Button icon={Plus} className="mt-3" onClick={() => setAjout(true)}>Ajouter un plan</Button>}
      <div className="flex flex-wrap gap-2 mt-5"><Button kind="primary" icon={Wand2} onClick={() => onFini(caler({ plans, style, ...(musique ? { musique } : {}) }))}>Refaire la vidéo</Button><Button onClick={onAnnuler}>Annuler</Button></div>
    </div>
  );
}
