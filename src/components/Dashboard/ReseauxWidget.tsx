import { useMemo, useState } from 'react';
import { differenceInCalendarDays, format } from 'date-fns';
import { useReseaux, RESEAUX, type Reseau } from '../../hooks/useReseaux';
import Segmented from '../ui/Segmented';

const CIBLE_JOURS = 3; // rhythm: a post at least every 3 days

export default function ReseauxWidget({ compact = false }: { compact?: boolean }) {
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
  const input = 'bg-black/[0.06] text-[#1C1C1E] placeholder:text-[#6B7671] text-base sm:text-sm rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A6CFF]/40 min-w-0';

  if (compact) return (
    <ul className="space-y-2">
      {stats.map(({ r, jours, aReposter }) => (
        <li key={r} className="flex items-center gap-2 text-[13px]">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${aReposter ? 'bg-[#FF9500]' : 'bg-[#34C759]'}`} />
          <span className="flex-1 truncate font-medium">{RESEAUX[r]}</span>
          <span className="text-[#56635D] text-xs tabular-nums">{jours == null ? 'aucun post' : jours === 0 ? "aujourd'hui" : `il y a ${jours} j`}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-2">
        {stats.map(({ r, dernier, jours, mois, abo, croissance, aReposter }) => (
          <div key={r} className="flex items-center gap-3 py-2 border-b border-black/[0.08] last:border-0">
            <div className="flex-1 min-w-0">
              <p className="text-[#1C1C1E] text-xs font-medium">{RESEAUX[r]}</p>
              <p className="text-[11px] text-[#56635D] truncate">
                {dernier ? `Dernier post ${format(new Date(dernier.date), 'dd/MM')}${jours != null ? ` · il y a ${jours} j` : ''}` : 'Aucun post enregistré'}
              </p>
            </div>
            <div className="text-right text-[11px] tabular-nums">
              <p className="text-[#56635D]">{mois} posts / 30 j</p>
              <p className="text-[#56635D]">{abo != null ? `${abo.toLocaleString('fr-FR')} abonnés` : ''}{croissance != null ? ` · ${croissance >= 0 ? '+' : ''}${croissance.toFixed(1)} %` : ''}</p>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${aReposter ? 'bg-[#FF9500]/15 text-[#8A4B00]' : 'bg-[#34C759]/15 text-[#176B2C]'}`}>
              {aReposter ? 'À reposter' : 'À jour'}
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <Segmented light value={reseau} onChange={setReseau}
            options={(Object.keys(RESEAUX) as Reseau[]).map(r => ({ value: r, label: RESEAUX[r] }))} />
        </div>
        <input value={abonnes} onChange={e => setAbonnes(e.target.value)} onKeyDown={e => e.key === 'Enter' && enregistrerAbos()} placeholder="Abonnés (nombre)" inputMode="numeric" className={input} />
        <input value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre du post publié" className={`${input} col-span-2`} />
        <input value={portee} onChange={e => setPortee(e.target.value)} placeholder="Portée (optionnel)" inputMode="numeric" className={input} />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={enregistrerPost} className="rounded-xl py-2 bg-[#0A6CFF] text-white text-sm font-medium active:scale-95 transition-transform">+ Post</button>
          <button onClick={enregistrerAbos} className="rounded-xl py-2 bg-[#0A6CFF] text-white text-sm font-medium active:scale-95 transition-transform">+ Abonnés</button>
        </div>
      </div>
      <p className="text-[10px] text-[#56635D]">Rythme cible : un post tous les {CIBLE_JOURS} jours. Saisie manuelle ; les données Metricool ne sont pas encore reliées.</p>
    </div>
  );
}
