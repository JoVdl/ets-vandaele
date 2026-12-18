import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Radio, HardHat, Wrench, Euro, PhoneCall, CalendarDays, Mail, Plus, Trash2, StickyNote, Share2 } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { useLiveSessions } from '../../hooks/useLiveSessions';
import { useMateriel } from '../../hooks/useMateriel';
import { useRelances } from '../../hooks/useRelances';
import { fetchAllChantierSessions } from '../../hooks/useSuiviSessions';
import type { SuiviSession } from '../../types/suivi';
import { computeBilling } from '../../lib/billing';
import { estimateEnd } from '../../lib/estimateEnd';
import { etatEffectif } from '../../lib/materielStats';
import { getEffectiveEtat } from '../../lib/etat';
import { ETATS } from '../../types/materiel';
import NotesWidget from './NotesWidget';
import ReseauxWidget from './ReseauxWidget';
import { fetchMails, fetchAgenda, getDashboardKey, setDashboardKey, type MailItem, type AgendaItem } from '../../lib/dashboardApi';

// Loads mails and agenda, refreshes every 5 minutes; asks for the key once
function useFeeds() {
  const [key, setKey] = useState(getDashboardKey());
  const [mails, setMails] = useState<MailItem[] | null>(null);
  const [agenda, setAgenda] = useState<AgendaItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const load = () => {
      Promise.all([fetchMails(), fetchAgenda()])
        .then(([m, a]) => { setMails(m.items); setAgenda(a.items); setErr(null); })
        .catch(e => setErr(e instanceof Error ? e.message : 'erreur'));
    };
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [key]);
  return { key, setKey: (k: string) => { setDashboardKey(k); setKey(k.trim()); }, mails, agenda, err };
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}

const eur = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €`;

function Card({ title, icon: Icon, children, href, accent = 'text-slate-400' }: {
  title: string; icon: typeof Radio; children: React.ReactNode; href?: string; accent?: string;
}) {
  return (
    <section className="group rounded-3xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/[0.04] transition-shadow hover:shadow-[0_12px_32px_-14px_rgba(15,23,42,0.18)] p-5 flex flex-col min-h-0">
      <header className="flex items-center gap-2.5 mb-4">
        <span className={`w-7 h-7 rounded-xl bg-slate-100 flex items-center justify-center ${accent}`}><Icon size={14} /></span>
        <h2 className="text-slate-900 text-[13px] font-medium tracking-tight flex-1">{title}</h2>
        {href && <a href={href} className="text-[11px] text-slate-400 hover:text-slate-800 opacity-0 group-hover:opacity-100 transition-opacity">Ouvrir</a>}
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
    </section>
  );
}

// Shows a feed, or asks for the patron key the first time
function FeedBody({ feed, empty, children }: { feed: ReturnType<typeof useFeeds>; empty: string; children: React.ReactNode }) {
  const [v, setV] = useState('');
  if (!feed.key) return (
    <div className="space-y-2">
      <p className="text-slate-400 text-xs">Saisis la clé du tableau de bord (une seule fois sur cet appareil).</p>
      <div className="flex gap-1.5">
        <input value={v} onChange={e => setV(e.target.value)} type="password" placeholder="Clé" className="flex-1 min-w-0 bg-slate-100 text-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-200" />
        <button onClick={() => v.trim() && feed.setKey(v)} className="px-2.5 rounded-lg bg-slate-100 text-slate-800 text-xs">OK</button>
      </div>
    </div>
  );
  if (feed.err) return <p className="text-red-600 text-xs">{feed.err}</p>;
  if (feed.mails === null && feed.agenda === null) return <p className="text-slate-400 text-xs">Chargement…</p>;
  const count = Array.isArray(children) ? children.length : children ? 1 : 0;
  return count ? <>{children}</> : <p className="text-slate-400 text-xs">{empty}</p>;
}

export default function Dashboard() {
  const { chantiers } = useChantiers();
  const { liveSessions } = useLiveSessions();
  const { items: materiel } = useMateriel();
  const { items: relances, add: addRelance, update: updateRelance, remove: removeRelance } = useRelances();
  const [sessionsParChantier, setSessionsParChantier] = useState<Record<string, SuiviSession[]>>({});

  const enCours = useMemo(() => chantiers.filter(c => getEffectiveEtat(c) === 'en_cours'), [chantiers]);

  // All sessions of each active chantier (not just the 50 most recent), for billing and estimates
  useEffect(() => {
    let cancelled = false;
    Promise.all(enCours.map(async c => [c.id, await fetchAllChantierSessions(c.id)] as const))
      .then(pairs => { if (!cancelled) setSessionsParChantier(Object.fromEntries(pairs)); })
      .catch(() => { /* offline — keep last */ });
    return () => { cancelled = true; };
  }, [enCours]);

  const lignes = useMemo(() => enCours.map(c => {
    const ss = sessionsParChantier[c.id] ?? [];
    const billing = computeBilling(c, ss);
    const fin = c.dureeEstimeeH ? estimateEnd(ss, c.dureeEstimeeH, new Set(c.joursOff ?? [])) : null;
    const pct = c.dureeEstimeeH ? Math.min(100, (billing.heuresFaites / c.dureeEstimeeH) * 100) : null;
    return { c, billing, fin, pct };
  }), [enCours, sessionsParChantier]);

  const totaux = useMemo(() => lignes.reduce((a, l) => ({
    facturable: a.facturable + l.billing.facturable,
    facture: a.facture + l.billing.facture,
    aFacturer: a.aFacturer + l.billing.aFacturer,
  }), { facturable: 0, facture: 0, aFacturer: 0 }), [lignes]);

  const nonUtil = useMemo(() => materiel.filter(m => etatEffectif(m) === 'non_utilisable'), [materiel]);
  const bloquants = useMemo(() => materiel.flatMap(m => m.taches.filter(t => !t.fait && t.bloquant).map(t => ({ m, t }))), [materiel]);

  const relancesOuvertes = useMemo(() => relances.filter(r => r.statut !== 'fait')
    .sort((a, b) => (a.dateRappel ?? '9999').localeCompare(b.dateRappel ?? '9999')), [relances]);

  const feeds = useFeeds();
  const [nouvClient, setNouvClient] = useState('');
  const [nouvSujet, setNouvSujet] = useState('');
  const [nouvDate, setNouvDate] = useState('');
  const ajouterRelance = async () => {
    if (!nouvClient.trim() || !nouvSujet.trim()) return;
    await addRelance({ client: nouvClient.trim(), sujet: nouvSujet.trim(), dateRappel: nouvDate || undefined, statut: 'a_faire', creeLe: new Date().toISOString() });
    setNouvClient(''); setNouvSujet(''); setNouvDate('');
  };
  const today = format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="fixed inset-0 bg-[#f4f7f6] flex flex-col">
      <header className="px-6 sm:px-10 pt-7 pb-5 flex-shrink-0 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-slate-400 text-[11px] uppercase tracking-[0.2em]">{format(new Date(), 'EEEE d MMMM yyyy')}</p>
          <h1 className="text-slate-900 text-3xl sm:text-4xl font-semibold tracking-tight mt-1">{greeting()}</h1>
        </div>
        <nav className="flex gap-1.5 p-1 rounded-2xl bg-slate-50 ring-1 ring-slate-900/[0.06]">
          {[['#planning', 'Plan de charge'], ['#suivi', 'Suivi'], ['#materiel', 'Matériel']].map(([h, l]) => (
            <a key={h} href={h} className="px-3.5 py-1.5 rounded-xl text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition-colors">{l}</a>
          ))}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-10 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-min">

          <Card title="En direct" icon={Radio} href="#suivi" accent="text-orange-500">
            {liveSessions.length === 0 ? (
              <p className="text-slate-400 text-xs">Aucune session en cours</p>
            ) : liveSessions.map(l => (
              <div key={l.sessionId} className="flex items-center justify-between py-1.5 text-xs">
                <span className="text-slate-800 truncate"><span className="inline-block w-2 h-2 rounded-full bg-orange-400 mr-2 animate-pulse" />{l.chantierNom}</span>
                <span className="text-slate-400 tabular-nums">{(l.dureeMinutes / 60).toFixed(1)} h</span>
              </div>
            ))}
          </Card>

          <Card title="Chantiers en cours" icon={HardHat} href="#suivi" accent="text-[#56B57A]">
            {lignes.length === 0 ? <p className="text-slate-400 text-xs">Aucun chantier en cours</p> : lignes.map(({ c, billing, fin, pct }) => (
              <div key={c.id} className="py-2 border-b border-slate-200 last:border-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-900 font-medium truncate">{c.nom}</span>
                  <span className="text-slate-400 tabular-nums">{billing.heuresFaites.toFixed(0)} / {c.dureeEstimeeH ?? '—'} h</span>
                </div>
                {pct != null && <div className="h-1.5 mt-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-green-500" style={{ width: `${pct}%` }} /></div>}
                <p className="text-[11px] text-slate-400 mt-1">Fin estimée : {fin ? format(fin.date, 'dd/MM/yyyy') : '—'}</p>
              </div>
            ))}
          </Card>

          <Card title="Compta (chantiers en cours)" icon={Euro} href="#planning" accent="text-[#266E7B]">
            <div className="grid grid-cols-3 gap-2 text-center mb-3">
              <div className="bg-slate-50 rounded-xl py-2"><p className="text-slate-900 text-sm font-bold tabular-nums">{eur(totaux.facturable)}</p><p className="text-[9px] text-slate-400 uppercase">gagné</p></div>
              <div className="bg-slate-50 rounded-xl py-2"><p className="text-slate-900 text-sm font-bold tabular-nums">{eur(totaux.facture)}</p><p className="text-[9px] text-slate-400 uppercase">facturé</p></div>
              <div className="bg-emerald-50 rounded-xl py-2"><p className="text-emerald-700 text-sm font-bold tabular-nums">{eur(totaux.aFacturer)}</p><p className="text-[9px] text-emerald-600 uppercase">à facturer</p></div>
            </div>
            <p className="text-[10px] text-slate-400">Calcul à partir des tarifs saisis dans Suivi (Facturation). Les factures émises par Henrri ne sont pas encore reliées.</p>
          </Card>

          <Card title="Relances clients" icon={PhoneCall} accent="text-violet-600">
            <div className="space-y-1.5 mb-3">
              {relancesOuvertes.length === 0 && <p className="text-slate-400 text-xs">Rien à relancer</p>}
              {relancesOuvertes.map(r => {
                const enRetard = r.dateRappel && r.dateRappel < today;
                return (
                  <div key={r.id} className="flex items-center gap-2 text-xs py-1">
                    <button onClick={() => updateRelance(r.id, { statut: 'fait' })} title="Marquer fait" className="w-4 h-4 rounded border border-slate-500 flex-shrink-0 hover:border-emerald-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-900 truncate">{r.client} · <span className="text-slate-400">{r.sujet}</span></p>
                      <p className={`text-[10px] ${enRetard ? 'text-red-600' : 'text-slate-400'}`}>
                        {r.dateRappel ? `à rappeler le ${format(new Date(r.dateRappel), 'dd/MM')}${enRetard ? ' (en retard)' : ''}` : 'sans date'}
                        {r.statut === 'en_attente' ? ' · en attente' : ''}
                      </p>
                    </div>
                    <button onClick={() => updateRelance(r.id, { statut: r.statut === 'en_attente' ? 'a_faire' : 'en_attente' })} className="text-[10px] text-slate-400 hover:text-slate-900">{r.statut === 'en_attente' ? 'Reprendre' : 'Attente'}</button>
                    <button onClick={() => removeRelance(r.id)} className="text-slate-400 hover:text-red-600"><Trash2 size={12} /></button>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input value={nouvClient} onChange={e => setNouvClient(e.target.value)} placeholder="Client" className="bg-slate-100 text-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-200" />
              <input value={nouvSujet} onChange={e => setNouvSujet(e.target.value)} placeholder="Sujet (ex. devis, appel)" className="bg-slate-100 text-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-200" />
              <input type="date" value={nouvDate} onChange={e => setNouvDate(e.target.value)} className="bg-slate-100 text-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-200" />
              <button onClick={ajouterRelance} className="flex items-center justify-center gap-1 rounded-lg bg-[#266E7B] text-white text-xs font-semibold"><Plus size={12} />Ajouter</button>
            </div>
          </Card>

          <Card title="Matériel" icon={Wrench} href="#materiel" accent="text-amber-600">
            <div className="flex gap-2 mb-3 text-center">
              <div className="flex-1 bg-slate-50 rounded-xl py-2"><p className="text-slate-900 text-sm font-bold">{materiel.length}</p><p className="text-[9px] text-slate-400 uppercase">engins</p></div>
              <div className="flex-1 bg-slate-100 rounded-xl py-2"><p className="text-slate-900 text-sm font-bold">{nonUtil.length}</p><p className="text-[9px] text-slate-400 uppercase">non utilisables</p></div>
              <div className="flex-1 bg-red-50 rounded-xl py-2"><p className="text-red-600 text-sm font-bold">{bloquants.length}</p><p className="text-[9px] text-red-600 uppercase">bloquants</p></div>
            </div>
            {bloquants.slice(0, 5).map(({ m, t }) => (
              <p key={t.id} className="text-xs text-red-600 truncate py-0.5">⚠ {m.nom} · {t.texte}</p>
            ))}
            {materiel.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-2">{materiel.filter(m => etatEffectif(m) === 'operationnel').length} opérationnels · {ETATS.operationnel.label}</p>
            )}
            {materiel.length === 0 && <p className="text-slate-400 text-xs">Aucun engin enregistré</p>}
          </Card>

          <Card title="Agenda (7 jours)" icon={CalendarDays} accent="text-sky-600">
            <FeedBody feed={feeds} empty="Rien d'agendé">
              {(feeds.agenda ?? []).map((a, i) => (
                <div key={i} className="py-1.5 border-b border-slate-200 last:border-0 text-xs">
                  <p className="text-slate-900 truncate">{a.title}</p>
                  <p className="text-[10px] text-slate-400">{format(new Date(a.start), 'EEE dd/MM HH:mm')}</p>
                </div>
              ))}
            </FeedBody>
          </Card>

          <Card title="Notes" icon={StickyNote} accent="text-yellow-600">
            <NotesWidget />
          </Card>

          <Card title="Réseaux sociaux" icon={Share2} accent="text-pink-500">
            <ReseauxWidget />
          </Card>

          <Card title="Derniers mails" icon={Mail} accent="text-rose-500">
            <FeedBody feed={feeds} empty="Aucun mail">
              {(feeds.mails ?? []).map((m, i) => (
                <div key={i} className="py-1.5 border-b border-slate-200 last:border-0 text-xs">
                  <p className={`truncate ${m.unseen ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>{m.subject}</p>
                  <p className="text-[10px] text-slate-400 truncate">{m.from} · {m.date ? format(new Date(m.date), 'dd/MM HH:mm') : ''}</p>
                </div>
              ))}
            </FeedBody>
          </Card>

        </div>
      </div>
    </div>
  );
}
