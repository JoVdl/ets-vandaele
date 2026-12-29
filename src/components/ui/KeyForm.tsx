import { useState } from 'react';

// Dashboard key entry, shown when no key is stored and again whenever the server refuses it.
export default function KeyForm({ error, onSubmit, light = false }: { error?: string | null; light?: boolean; onSubmit: (key: string) => void }) {
  const [v, setV] = useState('');
  const [visible, setVisible] = useState(false);
  return (
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (v.trim()) { onSubmit(v); setV(''); } }}>
      {error
        ? <p className={`text-xs ${light ? 'text-[#C4001A]' : 'text-red-300'}`}>Clé refusée. Saisis la valeur du secret DASHBOARD_KEY.</p>
        : <p className={`text-xs ${light ? 'text-[#56635D]' : 'text-[#7FA895]'}`}>Saisis la clé du tableau de bord (une seule fois sur cet appareil).</p>}
      <div className="flex gap-1.5">
        <input value={v} onChange={e => setV(e.target.value)} type={visible ? 'text' : 'password'} placeholder="Clé"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off"
          className={`flex-1 min-w-0 text-base sm:text-xs rounded-lg px-2.5 py-1.5 ${light ? 'bg-black/[0.06] text-[#1C1C1E] placeholder:text-[#6B7671]' : 'bg-[#2A4035] text-[#E9EFEB] border border-[#2F4A3F]'}`} />
        <button type="button" onClick={() => setVisible(x => !x)} className={`px-1.5 text-xs ${light ? 'text-[#56635D]' : 'text-[#7FA895]'}`}>{visible ? 'Cacher' : 'Voir'}</button>
        <button type="submit" className={`px-3 rounded-lg text-xs font-semibold ${light ? 'bg-[#0A6CFF] text-white' : 'bg-[#2A4035] text-[#E9EFEB]'}`}>OK</button>
      </div>
    </form>
  );
}
