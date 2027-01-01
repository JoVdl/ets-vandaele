import { useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { racine } from '../../lib/reseaux/bibliotheque';
import { ABONNES, parTheme, PUBLIES, RELEVE, vues } from '../../lib/reseaux/publies';
import { THEMES } from '../../lib/reseaux/types';
import ReseauxWidget from '../Dashboard/ReseauxWidget';
import { Button, Kpi, MUTED, num, Section } from '../ui/kit';
import { Affiche } from './Vignette';

const jour = (d: string) => format(new Date(`${d}T12:00`), 'd MMM yyyy', { locale: fr });
export default function Resultats() {
  const [tout, setTout] = useState(false), themes = parTheme(), max = Math.max(...themes.map(t => t.vues)), liste = [...PUBLIES].sort((a, b) => vues(b) - vues(a));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">{Object.entries(ABONNES).map(([n, v]) => <Kpi key={n} label={n} value={num(v)} hint="abonnés" />)}</div>
      <Section title="Ce qui marche chez toi">
        <ul className="space-y-2.5">{themes.map(t => <li key={t.theme}><div className="flex justify-between gap-3 text-sm"><span className="font-medium">{THEMES[t.theme]}</span><span className="tabular-nums">{num(t.vues)} vues</span></div><div className="h-2.5 rounded-full bg-black/[0.07] mt-1"><div className="h-full rounded-full bg-[#C2185B]" style={{ width: `${Math.max(2, t.vues / max * 100)}%` }} /></div><p className={`text-xs ${MUTED} mt-0.5`}>{t.nb} vidéos</p></li>)}</ul>
        <p className={`text-xs ${MUTED} mt-3`}>Vues habituelles d'une vidéo sur Facebook (la valeur du milieu).</p>
        <ul className="text-sm mt-4 space-y-2 list-disc pl-5"><li>La vase qu'on aspire et les plantes qu'on ramasse : tes meilleurs sujets.</li><li>Plusieurs vidéos commencent par un écran noir. L'image de départ doit déjà montrer l'action : les nouveaux montages le font.</li><li>Meilleurs moments : mercredi midi, et dimanche 20 h sur Instagram.</li></ul>
      </Section>
      <Section title="Tes vidéos, de la plus vue à la moins vue" flush>
        <ul className="divide-y divide-black/[0.07]">{(tout ? liste : liste.slice(0, 6)).map(p => (
          <li key={p.date} className="flex gap-3 p-3.5">
            <Affiche src={racine(p.vignette)} className="w-12 h-[84px] rounded-lg" />
            <div className="flex-1 min-w-0"><p className="font-semibold text-sm">{p.titre}</p><p className={`text-xs ${MUTED}`}>{jour(p.date)}, {THEMES[p.theme].toLowerCase()}</p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm mt-1.5">{([['Instagram', p.instagram], ['Facebook', p.facebook]] as const).map(([n, c]) => c && <a key={n} href={c.lien} target="_blank" rel="noreferrer" className="text-[#0A4FC0] font-medium">{n} : {num(c.vues)} vues, {num(c.aimes)} j'aime</a>)}</p></div>
          </li>))}</ul>
        {!tout && <div className="p-3 text-center"><Button onClick={() => setTout(true)}>Voir les {liste.length} vidéos</Button></div>}
      </Section>
      <p className={`text-xs ${MUTED} px-1`}>Chiffres relevés le {jour(RELEVE)} dans Metricool. Ils ne bougent pas seuls : demande à Claude de les actualiser.</p>
      <details className="ui-card rounded-[20px] p-4"><summary className="text-sm font-semibold cursor-pointer">Noter mes chiffres à la main</summary><div className="mt-3"><ReseauxWidget /></div></details>
    </div>
  );
}
