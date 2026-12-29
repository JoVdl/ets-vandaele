import { useMemo, useState } from 'react';
import { BellRing, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRelances, type Relance } from '../../hooks/useRelances';
import { useToday } from '../../hooks/useMetier';
import { plusJours } from '../../lib/factures';
import { attempt, Button, Empty, FIELD, MUTED, Pill, Section } from '../ui/kit';

// The list of people to call back; also shown in the dashboard sheet
export default function RelancesPanel() {
  const { items, add, update, remove } = useRelances();
  const today = useToday();
  const [client, setClient] = useState('');
  const [sujet, setSujet] = useState('');
  const [date, setDate] = useState('');
  const ouvertes = useMemo(() => items.filter(r => r.statut !== 'fait').sort((a, b) => (a.dateRappel ?? '9999').localeCompare(b.dateRappel ?? '9999')), [items]);
  const faites = useMemo(() => items.filter(r => r.statut === 'fait').sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 8), [items]);
  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim() || !sujet.trim()) return;
    if (await attempt(() => add({ client: client.trim(), sujet: sujet.trim(), dateRappel: date || undefined, statut: 'a_faire', creeLe: new Date().toISOString() }), 'Rappel ajouté')) { setClient(''); setSujet(''); setDate(''); }
  };
  const ligne = (r: Relance) => {
    const retard = r.statut !== 'fait' && !!r.dateRappel && r.dateRappel < today;
    return (
      <li key={r.id} className="flex items-center gap-3 px-4 py-3">
        <button onClick={() => attempt(() => update(r.id, { statut: r.statut === 'fait' ? 'a_faire' : 'fait' }), r.statut === 'fait' ? 'Remis à faire' : 'Fait')} aria-label={r.statut === 'fait' ? `Remettre ${r.client} à faire` : `Marquer ${r.client} comme fait`} className={`w-6 h-6 rounded-full border-2 flex-shrink-0 ${r.statut === 'fait' ? 'bg-[#34C759] border-[#34C759]' : 'border-[#9AA5A0] hover:border-[#34C759]'}`} />
        <div className={`flex-1 min-w-0 ${r.statut === 'fait' ? 'opacity-50' : ''}`}>
          <p className="font-semibold text-[15px] truncate">{r.client}</p><p className={`text-sm ${MUTED}`}>{r.sujet}</p>
          <p className="mt-0.5 flex gap-1.5">{r.dateRappel && <Pill tone={retard ? 'red' : r.dateRappel === today ? 'orange' : 'gray'}>{retard ? 'En retard, ' : r.dateRappel === today ? "Aujourd'hui, " : ''}{format(new Date(`${r.dateRappel}T12:00`), 'EEE d MMM', { locale: fr })}</Pill>}{r.statut === 'en_attente' && <Pill tone="blue">En attente</Pill>}</p>
        </div>
        {r.statut !== 'fait' && <Button className="!px-3" onClick={() => attempt(() => update(r.id, { dateRappel: plusJours(r.dateRappel && r.dateRappel > today ? r.dateRappel : today, 7) }), 'Reporté d\'une semaine')}>+7 j</Button>}
        <button onClick={() => attempt(() => remove(r.id), 'Supprimé')} aria-label={`Supprimer le rappel ${r.client}`} className="p-2 text-[#7B8580] hover:text-[#C4001A]"><Trash2 size={16} /></button>
      </li>);
  };
  return (
    <div className="space-y-4">
      <Section title="Nouveau rappel"><form onSubmit={ajouter} className="grid grid-cols-2 sm:grid-cols-[1fr_1.4fr_160px_auto] gap-2">
        <input className={FIELD} value={client} onChange={e => setClient(e.target.value)} placeholder="Qui ?" aria-label="Client" /><input className={FIELD} value={sujet} onChange={e => setSujet(e.target.value)} placeholder="Pourquoi ? (devis, date, paiement)" aria-label="Sujet" />
        <input type="date" className={FIELD} value={date} onChange={e => setDate(e.target.value)} aria-label="Date de rappel" /><Button kind="primary" type="submit" icon={Plus} disabled={!client.trim() || !sujet.trim()}>Ajouter</Button>
      </form></Section>
      <Section flush>{ouvertes.length ? <ul className="divide-y divide-black/[0.07]">{ouvertes.map(ligne)}</ul> : <Empty icon={BellRing} title="Personne à rappeler">Ajoute un rappel ici, ou depuis un mail avec « Me le rappeler ».</Empty>}</Section>
      {faites.length > 0 && <Section flush title="Derniers faits"><ul className="divide-y divide-black/[0.07]">{faites.map(ligne)}</ul></Section>}
    </div>
  );
}
