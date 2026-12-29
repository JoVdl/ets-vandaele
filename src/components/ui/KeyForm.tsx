import { useState } from 'react';

// Dashboard key entry, shown when no key is stored and again whenever the server refuses it.
export default function KeyForm({ error, onSubmit }: { error?: string | null; onSubmit: (key: string) => void }) {
  const [v, setV] = useState('');
  const [visible, setVisible] = useState(false);
  return (
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (v.trim()) { onSubmit(v); setV(''); } }}>
      {error
        ? <p className="text-red-300 text-xs">Clé refusée. Saisis la valeur du secret DASHBOARD_KEY.</p>
        : <p className="text-[#7FA895] text-xs">Saisis la clé du tableau de bord (une seule fois sur cet appareil).</p>}
      <div className="flex gap-1.5">
        <input value={v} onChange={e => setV(e.target.value)} type={visible ? 'text' : 'password'} placeholder="Clé"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off"
          className="flex-1 min-w-0 bg-[#2A4035] text-[#E9EFEB] text-base sm:text-xs rounded-lg px-2 py-1.5 border border-[#2F4A3F]" />
        <button type="button" onClick={() => setVisible(x => !x)} className="px-2 rounded-lg text-[#7FA895] text-xs">{visible ? 'Cacher' : 'Voir'}</button>
        <button type="submit" className="px-2.5 rounded-lg bg-[#2A4035] text-[#E9EFEB] text-xs">OK</button>
      </div>
    </form>
  );
}
