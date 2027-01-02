import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, CalendarPlus, CircleAlert, DatabaseBackup, Globe, HardHat, Mail, Plus, ReceiptEuro, Search, StickyNote, Users, Wrench, type LucideIcon } from 'lucide-react';
import type { Chantier } from '../../types';
import type { Materiel } from '../../types/materiel';
import type { Client } from '../../lib/clients';
import type { Chiffrage } from '../../lib/chiffrage';
import type { MailItem } from '../../lib/dashboardApi';
import { cleClient, nomClient } from '../../lib/clients';
import type { Point } from '../../lib/plan';
import { sauvegarder } from '../../lib/sauvegarde';
import { Badge, MUTED, toast, toastError, type Tone } from '../ui/kit';
import { APPS } from './tools';

interface Resultat { id: string; titre: string; detail: string; icon: LucideIcon; tone: Tone; href?: string; action?: () => void }

// One field for everything: tools, jobs, clients, machines, quotes, mails, notes. Cmd or Ctrl + K opens it.
export default function Recherche({ chantiers, clients, materiel, chiffrages, mails, notes, points, onWidget, today, onClose }: {
  points: Point[]; onWidget: (id: string) => void;
  chantiers: Chantier[]; clients: Client[]; materiel: Materiel[]; chiffrages: Chiffrage[]; mails: MailItem[]; notes: { id: string; texte: string }[]; today: string; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const liste = useRef<HTMLUListElement>(null);
  const resultats = useMemo((): Resultat[] => {
    const mots = cleClient(q).split(' ').filter(Boolean);
    const ok = (t: string) => { const x = cleClient(t); return mots.every(m => x.includes(m)); };
    const outils: Resultat[] = [
      ...APPS.map(a => ({ id: a.href, titre: a.label, detail: 'Ouvrir', icon: a.icon, tone: a.tone, href: a.href, mots: a.mots })),
      { id: 'site', titre: 'Mon site', detail: 'Demandes reçues et visites', icon: Globe, tone: 'teal' as Tone, mots: 'site internet demandes formulaire estimation statistiques stats visiteurs', action: () => onWidget('site') },
      { id: 'rdv', titre: 'Ajouter un rendez-vous', detail: 'Dans ton agenda', icon: CalendarPlus, tone: 'red' as Tone, mots: 'agenda calendrier rdv nouveau', action: () => onWidget('agenda') },
      { id: 'simu', titre: 'Simuler l\'année', detail: 'Jours, prix, chantiers', icon: Calculator, tone: 'brand' as Tone, href: '#plan/chiffres', mots: 'plan chiffres scenario tresorerie objectif' },
      { id: 'dev', titre: 'Devis après une visite', detail: 'Notes ou dictée', icon: Plus, tone: 'orange' as Tone, href: '#devis/visite', mots: 'chiffrer nouveau visite notes' },
      { id: 'reprise', titre: 'Reprendre un devis déjà fait', detail: 'Coller le texte ou ouvrir le fichier', icon: Plus, tone: 'orange' as Tone, href: '#devis/reprise', mots: 'importer copier coller claude pdf word berge' },
      { id: 'site', titre: 'Demandes du site', detail: 'Pré-devis du simulateur', icon: Calculator, tone: 'orange' as Tone, href: '#devis/site', mots: 'simulateur estimation devis' },
      { id: 'sauv', titre: 'Sauvegarder les données', detail: "Télécharge une copie de tout sur cet appareil", icon: DatabaseBackup, tone: 'gray' as Tone, mots: 'export copie backup', action: () => { sauvegarder(today).then(n => toast(`${n} fiches sauvegardées`), () => toastError('Sauvegarde impossible. Vérifie la connexion.')); } },
    ].filter(a => ok(`${a.titre} ${a.mots}`));
    if (!mots.length) return outils;
    return [
      ...outils.slice(0, 3),
      ...points.filter(p => ok(`${p.titre} ${p.detail} ${p.quoiFaire}`)).slice(0, 4).map(p => ({ id: `pt${p.id}`, titre: p.titre, detail: p.detail, icon: CircleAlert, tone: 'red' as Tone, action: () => onWidget('actions') })),
      ...clients.filter(c => ok(`${c.nom} ${c.fiche?.contact ?? ''} ${c.fiche?.tel ?? ''}`)).slice(0, 5).map(c => ({ id: `cl${c.cle}`, titre: c.nom, detail: `Client, ${c.chantiers.length} chantier${c.chantiers.length > 1 ? 's' : ''}`, icon: Users, tone: 'purple' as Tone, href: `#clients/${encodeURIComponent(c.cle)}` })),
      ...chantiers.filter(c => ok(`${c.nom} ${nomClient(c) ?? ''} ${c.lieu ?? ''} ${c.adresse ?? ''}`)).sort((a, b) => b.dateDebut.localeCompare(a.dateDebut)).slice(0, 7).map(c => ({ id: `ch${c.id}`, titre: c.nom, detail: `Chantier du ${c.dateDebut.split('-').reverse().join('/')}`, icon: HardHat, tone: 'green' as Tone, href: `#planning/${c.id}` })),
      ...chantiers.filter(c => c.facturation?.factures?.some(f => f.numero && ok(f.numero))).map(c => ({ id: `fa${c.id}`, titre: c.nom, detail: 'Facture', icon: ReceiptEuro, tone: 'indigo' as Tone, href: '#factures' })),
      ...materiel.filter(m => ok(`${m.nom} ${m.marque ?? ''} ${m.modele ?? ''}`)).slice(0, 5).map(m => ({ id: `ma${m.id}`, titre: m.nom, detail: 'Matériel', icon: Wrench, tone: 'gray' as Tone, href: `#materiel/${m.id}` })),
      ...chiffrages.filter(c => ok(`${c.nom} ${c.client ?? ''} ${c.numero ?? ''}`)).slice(0, 4).map(c => ({ id: `de${c.id}`, titre: c.nom || 'Sans nom', detail: `Devis${c.client ? `, ${c.client}` : ''}`, icon: Calculator, tone: 'orange' as Tone, href: `#devis/${c.id}` })),
      ...mails.filter(m => ok(`${m.from} ${m.subject}`)).slice(0, 4).map((m, k) => ({ id: `m${m.uid ?? k}`, titre: m.subject, detail: `Mail de ${m.from}`, icon: Mail, tone: 'teal' as Tone, href: '#gestion' })),
      ...notes.filter(n => ok(n.texte)).slice(0, 3).map(n => ({ id: `n${n.id}`, titre: n.texte.slice(0, 80), detail: 'Note', icon: StickyNote, tone: 'yellow' as Tone })),
    ];
  }, [q, chantiers, clients, materiel, chiffrages, mails, notes, points, onWidget, today]);
  const sel = Math.min(i, Math.max(0, resultats.length - 1));
  useEffect(() => { liste.current?.children[sel]?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const ouvrir = (r?: Resultat) => { if (!r) return; onClose(); if (r.action) r.action(); else if (r.href) location.hash = r.href.slice(1); };
  return createPortal(
    <div className="ui ui-backdrop fixed inset-0 z-[700] bg-black/25 backdrop-blur-md flex justify-center items-start p-4 pt-[max(16px,9vh)]" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Rechercher" className="ui-sheet w-full max-w-xl rounded-[26px] bg-[#F6F9F7]/95 shadow-2xl overflow-hidden flex flex-col max-h-[76vh]">
        <div className="flex items-center gap-3 px-5 border-b border-black/[0.08]">
          <Search size={20} className="text-[#56635D]" />
          <input autoFocus value={q} onChange={e => { setQ(e.target.value); setI(0); }} placeholder="Chantier, client, engin, facture" aria-label="Rechercher" className="flex-1 min-w-0 bg-transparent py-4 text-lg outline-none placeholder:text-[#7B8580]"
            onKeyDown={e => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(sel + 1, resultats.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, sel - 1)); } else if (e.key === 'Enter') ouvrir(resultats[sel]); }} />
          <button onClick={onClose} className="text-sm font-medium text-[#0A5BD6] py-2">Fermer</button>
        </div>
        <ul ref={liste} className="overflow-y-auto p-2">
          {resultats.map((r, k) => <li key={r.id}><button onMouseMove={() => setI(k)} onClick={() => ouvrir(r)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left ${k === sel ? 'bg-black/[0.07]' : ''}`}><Badge icon={r.icon} tone={r.tone} size={32} /><span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{r.titre}</span><span className={`block text-xs truncate ${MUTED}`}>{r.detail}</span></span></button></li>)}
          {resultats.length === 0 && <li className={`px-4 py-8 text-center text-sm ${MUTED}`}>Rien trouvé pour « {q} »</li>}
        </ul>
      </div>
    </div>, document.body);
}
