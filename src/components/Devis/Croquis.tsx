import { useState } from 'react';
import { planSvg, coupeSvg, vue3dSvg } from '../../lib/croquis';
import type { Croquis as Donnees } from '../../lib/chiffrageAuto';
import Segmented from '../ui/Segmented';
import { MUTED, Section } from '../ui/kit';

const Dessin = ({ s }: { s: string }) => <div dangerouslySetInnerHTML={{ __html: s }} />; // our own drawing: every text in it is escaped

// Plan, 3D and cross-section drawn from what was traced on the site
export default function Croquis({ c }: { c: Donnees }) {
  const vues = ([['plan', 'Plan', !!planSvg(c, 90, 56, false)], ['3d', '3D', !!vue3dSvg(c)], ['coupe', 'Coupe', !!coupeSvg(c)]] as const).filter(v => v[2]);
  const [vue, setVue] = useState<'plan' | '3d' | 'coupe'>(vues[0]?.[0] ?? 'plan'), [angle, setAngle] = useState(30), [apres, setApres] = useState(false);
  if (!vues.length) return null;
  const s = vue === 'plan' ? planSvg(c) : vue === '3d' ? vue3dSvg(c, angle, apres) : coupeSvg(c);
  return (
    <Section title="Dessins du chantier" action={vues.length > 1 ? <Segmented light value={vue} onChange={setVue} options={vues.map(([value, label]) => ({ value, label }))} /> : undefined}>
      {s && <Dessin s={s} />}
      {vue === '3d' && <div className="flex flex-wrap items-center gap-3 mt-3">
        <Segmented light value={apres ? 'apres' : 'avant'} onChange={v => setApres(v === 'apres')} options={[{ value: 'avant', label: 'Avant' }, { value: 'apres', label: 'Après' }]} />
        <label className="flex-1 min-w-[160px] flex items-center gap-2 text-sm"><span className={MUTED}>Tourner</span><input type="range" min={0} max={360} value={angle} onChange={e => setAngle(Number(e.target.value))} className="flex-1 accent-[#0A6CFF]" /></label>
      </div>}
      <p className={`text-xs ${MUTED} mt-2`}>Faits à partir de ton tracé sur le site. Ils partent aussi avec la version client imprimée.</p>
    </Section>
  );
}
