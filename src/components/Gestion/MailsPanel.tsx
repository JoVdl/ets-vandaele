import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, PhoneCall } from 'lucide-react';
import { format } from 'date-fns';
import Segmented from '../ui/Segmented';
import KeyForm from '../ui/KeyForm';
import { fetchMails, getDashboardKey, setDashboardKey, type MailItem } from '../../lib/dashboardApi';
import { useRelances } from '../../hooks/useRelances';

type Categorie = 'facturation' | 'paiement' | 'chantier' | 'autre';

// Simple keyword rules on the subject line; the mail body is not read.
export function categorie(subject: string): Categorie {
  const s = subject.toLowerCase();
  if (/paiement|virement|règlement|reglement|échéance|echeance|impay|relance|rappel de facture/.test(s)) return 'paiement';
  if (/factur|invoice|avoir|devis|bon de commande/.test(s)) return 'facturation';
  if (/chantier|intervention|planning|livraison|engin/.test(s)) return 'chantier';
  return 'autre';
}

const CAT_LABEL: Record<Categorie, string> = { facturation: 'Facturation', paiement: 'Paiement', chantier: 'Chantier', autre: 'Autre' };
const CAT_STYLE: Record<Categorie, string> = {
  facturation: 'bg-blue-400/20 text-blue-200', paiement: 'bg-amber-400/20 text-amber-200',
  chantier: 'bg-emerald-400/20 text-emerald-200', autre: 'bg-white/10 text-slate-300',
};

const FILTRES = [
  { value: 'tous', label: 'Tous' }, { value: 'non_lus', label: 'Non lus' },
  { value: 'facturation', label: 'Facturation' }, { value: 'paiement', label: 'Paiement' },
  { value: 'chantier', label: 'Chantier' }, { value: 'autre', label: 'Autre' },
] as const;
type Filtre = typeof FILTRES[number]['value'];

export default function MailsPanel({ onlyBilling = false }: { onlyBilling?: boolean }) {
  const [mails, setMails] = useState<MailItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<Filtre>(onlyBilling ? 'facturation' : 'tous');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const { add: addRelance } = useRelances();
  const [hasKey, setHasKey] = useState(() => !!getDashboardKey());

  const load = async () => {
    if (!getDashboardKey()) return;
    setBusy(true); setErr(null);
    try { setMails((await fetchMails()).items); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Erreur'); }
    finally { setBusy(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const visibles = useMemo(() => (mails ?? []).filter(m => {
    const c = categorie(m.subject);
    if (onlyBilling && c !== 'facturation' && c !== 'paiement') return false;
    if (filtre === 'tous') return true;
    if (filtre === 'non_lus') return m.unseen;
    return c === filtre;
  }), [mails, filtre, onlyBilling]);

  const relancer = async (m: MailItem) => {
    const client = m.from.replace(/<.*>/, '').replace(/"/g, '').trim() || m.from;
    await addRelance({ client, sujet: m.subject.slice(0, 120), dateRappel: format(new Date(), 'yyyy-MM-dd'), statut: 'a_faire', creeLe: new Date().toISOString() });
    setDone(prev => new Set(prev).add(m.subject + m.date));
  };

  if (!hasKey || err === 'clé invalide') return (
    <div className="rounded-2xl bg-white/[0.04] p-4">
      <KeyForm error={hasKey ? err : null} onSubmit={k => { setDashboardKey(k); setHasKey(true); load(); }} />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {!onlyBilling && <Segmented<Filtre> size="sm" value={filtre} onChange={setFiltre} options={[...FILTRES]} />}
        <button onClick={load} disabled={busy} className="ml-auto p-2 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white">
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      {mails === null && !err && <p className="text-sm text-slate-400">Chargement…</p>}
      {mails && visibles.length === 0 && <p className="text-sm text-slate-400">Aucun mail dans cette catégorie.</p>}
      <ul className="space-y-2">
        {visibles.map((m, i) => {
          const c = categorie(m.subject);
          const fait = done.has(m.subject + m.date);
          return (
            <li key={i} className="rounded-2xl bg-white/[0.05] p-3 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {m.unseen && <span className="w-1.5 h-1.5 rounded-full bg-sky-300 flex-shrink-0" />}
                  <p className={`text-sm truncate ${m.unseen ? 'font-semibold text-white' : 'text-slate-200'}`}>{m.subject || '(sans objet)'}</p>
                </div>
                <p className="text-xs text-slate-400 truncate mt-0.5">{m.from} · {m.date ? format(new Date(m.date), 'dd/MM HH:mm') : ''}</p>
                <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${CAT_STYLE[c]}`}>{CAT_LABEL[c]}</span>
              </div>
              <button onClick={() => relancer(m)} disabled={fait}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.08] text-xs text-slate-200 hover:bg-white/15 disabled:opacity-50 flex-shrink-0">
                <PhoneCall size={12} /> {fait ? 'Ajoutée' : 'Relancer'}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
