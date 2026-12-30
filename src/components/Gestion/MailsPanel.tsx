import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Reply, BellPlus, Calculator, UserPlus, Paperclip, Search, Mail, ExternalLink } from 'lucide-react';
import { format, isSameDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { fetchMail, fetchMails, fetchPiece, getDashboardKey, setDashboardKey, type MailComplet, type MailItem } from '../../lib/dashboardApi';
import { categorie, CATEGORIES, cleMail, sansCitation, type Categorie } from '../../lib/mails';
import { cleClient } from '../../lib/clients';
import { versVisite } from '../../lib/devisAuto';
import { plusJours } from '../../lib/factures';
import { mailto } from '../../lib/print';
import { useTriMails } from '../../hooks/useTriMails';
import { useRelances } from '../../hooks/useRelances';
import { useClients, useToday } from '../../hooks/useMetier';
import KeyForm from '../ui/KeyForm';
import Segmented from '../ui/Segmented';
import { attempt, Button, Empty, FIELD, MUTED, Pill, Section, Sheet, toastError } from '../ui/kit';

const VU = 'mails_ouverts'; // mails opened here (the inbox itself is never changed)
const lus = (): string[] => { try { return JSON.parse(localStorage.getItem(VU) ?? '[]'); } catch { return []; } };
let cache: MailItem[] | null = null; // shown at once when coming back to the screen

export default function MailsPanel() {
  const [mails, setMails] = useState<MailItem[] | null>(cache);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filtre, setFiltre] = useState<'tous' | 'non_lus' | Categorie>('tous');
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useState<MailItem | null>(null);
  const [vus, setVus] = useState(lus);
  const [hasKey, setHasKey] = useState(() => !!getDashboardKey());
  const { items: clients } = useClients(), { tri } = useTriMails();
  const adresses = useMemo(() => new Set(clients.map(c => c.email?.toLowerCase()).filter((x): x is string => !!x)), [clients]);

  const load = useCallback(async () => {
    if (!getDashboardKey()) return;
    setBusy(true); setErr(null);
    try { cache = (await fetchMails(40)).items; setMails(cache); } catch (e) { setErr(e instanceof Error ? e.message : 'Erreur'); } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  const liste = useMemo(() => (mails ?? []).map(m => ({ m, cat: categorie(m, adresses, tri), nonLu: m.unseen && !vus.includes(`${m.uid}`) })), [mails, adresses, vus, tri]);
  const compte = (c: Categorie) => liste.filter(x => x.cat === c).length;
  const visibles = liste.filter(x => (filtre === 'tous' || (filtre === 'non_lus' ? x.nonLu : x.cat === filtre)) && cleClient(`${x.m.from} ${x.m.subject}`).includes(cleClient(q)));
  const ouvrir = (m: MailItem) => {
    setOuvert(m);
    const v = [`${m.uid}`, ...vus.filter(x => x !== `${m.uid}`)].slice(0, 300); setVus(v);
    try { localStorage.setItem(VU, JSON.stringify(v)); } catch { /* storage unavailable */ }
  };

  if (!hasKey || err === 'clé invalide') return <Section><KeyForm light error={hasKey ? err : null} onSubmit={k => { setDashboardKey(k); setHasKey(true); load(); }} /></Section>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Expéditeur ou objet" className={`${FIELD} !bg-white/70 !pl-9`} /></div>
        <Button kind="soft" onClick={load} disabled={busy} aria-label="Actualiser"><RefreshCw size={15} className={busy ? 'animate-spin' : ''} /></Button>
      </div>
      <div className="overflow-x-auto -mx-1 px-1"><Segmented light value={filtre} onChange={setFiltre} options={[{ value: 'tous', label: 'Tous' }, { value: 'non_lus', label: `Non lus (${liste.filter(x => x.nonLu).length})` }, ...(Object.keys(CATEGORIES) as Categorie[]).filter(compte).map(c => ({ value: c, label: `${CATEGORIES[c].label} (${compte(c)})` }))]} /></div>
      {err && <Section><p className="text-sm text-[#A80016]">{err}</p></Section>}
      <Section flush>
        {mails === null ? <p className={`p-5 text-sm ${MUTED}`}>{err ? 'Aucun mail chargé.' : 'Chargement…'}</p> : visibles.length === 0 ? <Empty icon={Mail} title="Aucun mail ici" /> : (
          <ul className="divide-y divide-black/[0.07]">
            {visibles.map(({ m, cat, nonLu }, i) => (
              <li key={m.uid ?? i}><button onClick={() => ouvrir(m)} className="w-full text-left flex gap-2.5 px-4 py-3 hover:bg-white/60">
                <span className={`w-2.5 h-2.5 mt-1.5 rounded-full flex-shrink-0 ${nonLu ? 'bg-[#0A6CFF]' : ''}`} />
                <span className="flex-1 min-w-0">
                  <span className="flex gap-2 items-baseline"><span className={`flex-1 truncate text-[15px] ${nonLu ? 'font-semibold' : ''}`}>{m.from}</span><span className={`text-xs ${MUTED} tabular-nums`}>{m.date && format(new Date(m.date), isSameDay(new Date(m.date), new Date()) ? 'HH:mm' : 'd MMM', { locale: fr })}</span></span>
                  <span className={`block text-sm truncate ${MUTED}`}>{m.subject}</span>
                  {cat !== 'autre' && <span className="block mt-1"><Pill tone={CATEGORIES[cat].tone}>{CATEGORIES[cat].label}</Pill></span>}
                </span></button></li>
            ))}
          </ul>)}
      </Section>
      {ouvert && <Lecture m={ouvert} connu={adresses.has((ouvert.address ?? '').toLowerCase())} cat={categorie(ouvert, adresses, tri)} onClose={() => setOuvert(null)} />}
    </div>
  );
}

export function Lecture({ m, connu, cat, onClose }: { m: MailItem; connu: boolean; cat: Categorie; onClose: () => void }) {
  const today = useToday(), { ranger } = useTriMails();
  const [mail, setMail] = useState<MailComplet | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  const [piece, setPiece] = useState<number | null>(null);
  const { items: relances, add: addRelance } = useRelances();
  const { add: addClient } = useClients();
  useEffect(() => {
    if (!m.uid) return;
    let stale = false;
    fetchMail(m.uid).then(x => { if (!stale) setMail(x); }).catch(e => { if (!stale) setErr(e instanceof Error ? e.message : 'Erreur'); });
    return () => { stale = true; };
  }, [m.uid]);
  const adresse = mail?.address || m.address || '';
  const { texte, reste } = sansCitation(mail?.text ?? '');
  const suivi = relances.some(r => r.statut !== 'fait' && r.sujet === m.subject.slice(0, 120));

  // Opened from the tap itself: the browser would block a window that comes after the download
  const ouvrirPiece = async (f: MailComplet['files'][number]) => {
    const visible = /^(application\/pdf|image\/(png|jpe?g|gif|webp)|text\/plain)$/.test(f.type);
    const w = visible ? window.open('', '_blank') : null;
    setPiece(f.piece);
    try {
      const url = URL.createObjectURL(await fetchPiece(m.uid!, f));
      if (w) w.location.href = url; else { const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); }
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (e) { w?.close(); toastError(e instanceof Error ? e.message : 'Ouverture impossible'); } finally { setPiece(null); }
  };
  const chiffrer = () => versVisite(`Client : ${m.from.replace(/"/g, '')}\n${adresse}\n${m.subject.replace(/^((re|tr|fwd?) ?: ?)+/i, '')}\n${texte}`);
  return (
    <Sheet title={m.subject || '(sans objet)'} icon={Mail} tone="teal" size="lg" onClose={onClose} footer={<>
      <a href={mailto(adresse, /^re ?:/i.test(m.subject) ? m.subject : `RE: ${m.subject}`, '\n\nCordialement,\nETS Vandaele Marcel et Fils')} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-[#0A6CFF] text-white"><Reply size={15} />Répondre</a>
      <Button icon={BellPlus} disabled={suivi} onClick={() => attempt(() => addRelance({ client: m.from, sujet: m.subject.slice(0, 120), dateRappel: plusJours(today, 2), statut: 'a_faire', creeLe: new Date().toISOString() }), 'À traiter dans 2 jours')}>{suivi ? 'Rappel créé' : 'Me le rappeler'}</Button>
      <Button icon={Calculator} onClick={chiffrer}>Préparer un devis</Button>
      {!connu && adresse && <Button icon={UserPlus} onClick={() => attempt(() => addClient({ nom: m.from.replace(/"/g, ''), email: adresse.toLowerCase(), prospect: true }), 'Ajouté aux clients')}>Ajouter aux clients</Button>}
    </>}>
      <p className={`text-sm ${MUTED} mb-4`}>{m.from}{adresse && adresse !== m.from ? ` · ${adresse}` : ''}{m.date && ` · ${format(new Date(m.date), "d MMMM yyyy 'à' HH:mm", { locale: fr })}`}</p>
      <label className="flex flex-wrap items-center gap-2 text-sm mb-4"><span className={MUTED}>Ranger cet expéditeur dans</span><select value={cat} onChange={e => ranger(cleMail(m), e.target.value as Categorie)} className="rounded-xl bg-black/[0.06] px-3 py-2 font-semibold">{(Object.keys(CATEGORIES) as Categorie[]).map(c => <option key={c} value={c}>{CATEGORIES[c].label}</option>)}</select></label>
      {!!mail?.files.length && <div className="flex flex-wrap gap-2 mb-4">{mail.files.map(f => <button key={f.piece} disabled={piece !== null} onClick={() => ouvrirPiece(f)} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/[0.06] hover:bg-black/[0.1] text-sm max-w-full disabled:opacity-60">{piece === f.piece ? <RefreshCw size={14} className="animate-spin" /> : <Paperclip size={14} />}<span className="truncate">{f.name}</span><span className={`text-xs ${MUTED}`}>{f.size > 1e6 ? `${(f.size / 1e6).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(f.size / 1000))} ko`}</span><ExternalLink size={13} className="text-[#7B8580]" /></button>)}</div>}
      {err ? <p className="text-sm text-[#A80016]">{err}</p> : !m.uid ? <p className={`text-sm ${MUTED}`}>Le contenu sera lisible après la prochaine actualisation.</p> : !mail ? <p className={`text-sm ${MUTED}`}>Ouverture…</p> : (
        <div className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
          {texte || <span className={MUTED}>Ce mail n'a pas de texte.</span>}
          {reste && (tout ? <div className={`mt-4 pt-4 border-t border-black/[0.08] text-sm ${MUTED}`}>{reste}</div> : <Button className="mt-4 block" onClick={() => setTout(true)}>Voir les messages précédents</Button>)}
        </div>)}
    </Sheet>
  );
}
