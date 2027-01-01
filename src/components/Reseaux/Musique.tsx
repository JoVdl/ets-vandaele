import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { fichierMusique, MUSIQUES } from '../../lib/reseaux/musiques';

// Choice of the music, each track can be listened to
export default function Musique({ valeur, onChange }: { valeur?: string; onChange: (id?: string) => void }) {
  const son = useRef<HTMLAudioElement>(null), [joue, setJoue] = useState<string | null>(null);
  useEffect(() => { const a = son.current; return () => a?.pause(); }, []);
  const ecouter = (id: string) => { const a = son.current; if (!a) return; if (joue === id) { a.pause(); setJoue(null); return; } a.src = fichierMusique(id); a.play().then(() => setJoue(id), () => setJoue(null)); };
  return (
    <div role="radiogroup" aria-label="Musique" className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5">
      <audio ref={son} onEnded={() => setJoue(null)} />
      {Object.entries(MUSIQUES).map(([id, m]) => (
        <div key={id} className={`flex items-center rounded-full ${valeur === id ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06]'}`}>
          <button type="button" aria-label={`${joue === id ? 'Arrêter' : 'Écouter'} ${m.nom}`} onClick={() => ecouter(id)} className="w-10 h-10 flex items-center justify-center flex-shrink-0">{joue === id ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
          <button type="button" role="radio" aria-checked={valeur === id} onClick={() => onChange(id)} className="flex-1 min-w-0 truncate text-left text-[13px] font-semibold py-2.5 pr-3">{m.nom}</button>
        </div>))}
      <button type="button" role="radio" aria-checked={!valeur} onClick={() => onChange(undefined)} className={`rounded-full text-left text-[13px] font-semibold px-4 py-2.5 ${valeur ? 'bg-black/[0.06]' : 'bg-[#1C1C1E] text-white'}`}>Sans musique</button>
    </div>
  );
}
