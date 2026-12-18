import { useMemo, useState } from 'react';
import { differenceInCalendarDays, format } from 'date-fns';
import { useReseaux, RESEAUX, type Reseau } from '../../hooks/useReseaux';

const CIBLE_JOURS = 3; // rhythm: a post at least every 3 days

export default function ReseauxWidget() {
  const { items, add } = useReseaux();
  const [reseau, setReseau] = useState<Reseau>('instagram');
  const [titre, setTitre] = useState('');
  const [portee, setPortee] = useState('');
  const [abonnes, setAbonnes] = useState('');

  const stats = useMemo(() => (Object.keys(RESEAUX) as Reseau[]).map(r => {
    const posts = items.filter(i => i.type === 'post' && i.reseau === r).sort((a, b) => b.date.localeCompare(a.date));
    const abos = items.filter(i => i.type === 'abonnes' && i.reseau === r).sort((a, b) => b.date.localeCompare(a.date));
    const dernier = posts[0];
    const jours = dernier ? differenceInCalendarDays(new Date(), new Date(dernier.date)) : null;
    const mois = posts.filter(p => differenceInCalendarDays(new Date(), new Date(p.date)) <= 30).length;
    const abo = abos[0]?.nombre;
    // growth over the last 30 days, from the snapshot closest to 30 days ago
    const ancien = abos.find(a => differenceInCalendarDays(new Date(), new Date(a.date)) >= 30) ?? abos[abos.length - 1];
    const croissance = abo != null && ancien?.nombre != null && ancien.nombre > 0 && abos.length > 1
      ? ((abo - ancien.nombre) / ancien.nombre) * 100 : null;
    return { r, dernier, jours, mois, abo, croissance, aReposter: jours == null || jours >= CIBLE_JOURS };
  }), [items]);

  const enregistrerPost = () => {
    if (!titre.trim()) return;
    add({ type: 'post', reseau, date: new Date().toISOString(), titre: titre.trim(), portee: parseInt(portee, 10) || undefined });
    setTitre(''); setPortee('');
  };
  const enregistrerAbos = () => {
    const n = parseInt(abonnes, 10);
    if (!(n >= 0)) return;
    add({ type: 'abonnes', reseau, date: new Date().toISOString(), nombre: n });
    setAbonnes('');
  };
  const input = 'bg-slate-50 text-slate-800 text-xs rounded-xl px-3 py-2 outline-none ring-1 ring-slate-900/[0.06] focus:ring-[#266E7B]/40 min-w-0';

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-2">
        {stats.map(({ r, dernier, jours, mois, abo, croissance, aReposter }) => (
          <div key={r} className="flex items-center gap-3 py-2 border-b border-slate-200 last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-slate-900 text-xs font-medium">{RESEAUX[r]}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {dernier ? `Dernier post ${format(new Date(dernier.date), 'dd/MM')}${jours != null ? ` · il y a ${jours} j` : ''}` : 'Aucun post enregistré'}
              </p>
            </div>
            <div className="text-right text-[11px] tabular-nums">
              <p className="text-slate-400">{mois} posts / 30 j</p>
              <p className="text-slate-400">{abo != null ? `${abo.toLocaleString('fr-FR')} abonnés` : ''}{croissance != null ? ` · ${croissance >= 0 ? '+' : ''}${croissance.toFixed(1)} %` : ''}</p>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${aReposter ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
              {aReposter ? 'À reposter' : 'À jour'}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select value={reseau} onChange={e => setReseau(e.target.value as Reseau)} className={input}>
          {(Object.keys(RESEAUX) as Reseau[]).map(r => <option key={r} value={r}>{RESEAUX[r]}</option>)}
        </select>
        <input value={abonnes} onChange={e => setAbonnes(e.target.value)} onKeyDown={e => e.key === 'Enter' && enregistrerAbos()} placeholder="Abonnés (nombre)" inputMode="numeric" className={input} />
        <input value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre du post publié" className={`${input} col-span-2`} />
        <input value={portee} onChange={e => setPortee(e.target.value)} placeholder="Portée (optionnel)" inputMode="numeric" className={input} />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={enregistrerPost} className="rounded-xl bg-slate-100 text-slate-800 text-xs hover:bg-slate-200">+ Post</button>
          <button onClick={enregistrerAbos} className="rounded-xl bg-slate-100 text-slate-800 text-xs hover:bg-slate-200">+ Abonnés</button>
        </div>
      </div>
      <p className="text-[10px] text-slate-400">Rythme cible : un post tous les {CIBLE_JOURS} jours. Saisie manuelle ; les données Metricool ne sont pas encore reliées.</p>
    </div>
  );
}
