import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Segmented from '../ui/Segmented';
import MailsPanel from './MailsPanel';
import PostsPanel from './PostsPanel';
import { useRelances } from '../../hooks/useRelances';

type Onglet = 'mails' | 'reseaux' | 'facturation';

// Gestion: mails, social posts and billing follow-up, in one place
export default function GestionView({ onClose }: { onClose: () => void }) {
  const [onglet, setOnglet] = useState<Onglet>('mails');
  const { items: relances } = useRelances();
  const ouvertes = relances.filter(r => r.statut !== 'fait');
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="fixed inset-0 bg-[#131F19] flex flex-col text-slate-100">
      <header className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.07] flex-shrink-0">
        <button onClick={onClose} className="p-1.5 -ml-1 text-slate-300 hover:text-white"><ArrowLeft size={20} /></button>
        <h1 className="font-['Sora'] text-lg font-semibold flex-1">Gestion</h1>
      </header>
      <div className="px-4 py-3 flex-shrink-0">
        <Segmented<Onglet> value={onglet} onChange={setOnglet}
          options={[{ value: 'mails', label: 'Mails' }, { value: 'reseaux', label: 'Réseaux' }, { value: 'facturation', label: 'Facturation' }]} />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-10">
        {onglet === 'mails' && <MailsPanel />}
        {onglet === 'reseaux' && <PostsPanel />}
        {onglet === 'facturation' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-400 mb-2">Mails de facturation et de paiement</p>
              <MailsPanel onlyBilling />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-2">Relances à faire ({ouvertes.length}, dont {ouvertes.filter(r => r.dateRappel && r.dateRappel < today).length} en retard)</p>
              <ul className="space-y-1.5">
                {ouvertes.map(r => (
                  <li key={r.id} className="rounded-xl bg-white/[0.05] px-3 py-2 text-sm">
                    <span className="font-medium">{r.client}</span> <span className="text-slate-400">· {r.sujet}</span>
                  </li>
                ))}
                {ouvertes.length === 0 && <li className="text-sm text-slate-400">Rien à relancer.</li>}
              </ul>
              <p className="text-[11px] text-slate-500 mt-2">Les factures et la facturation par chantier restent dans Suivi, onglet Facturation.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
