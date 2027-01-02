import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, ClipboardPaste, Plus, Copy, Printer, HardHat, Trash2, X, ChevronRight, TriangleAlert, Files, ListTree, Globe, MapPinned, Send, ExternalLink, type LucideIcon } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { useChiffrages, useClients, useSessionsDe, useToday } from '../../hooks/useMetier';
import { calculer, coutPoste, noteDeCalcul, texteDevis, totalPoste, type Chiffrage, type Methode, type StatutChiffrage } from '../../lib/chiffrage';
import { CHANTIER_TYPES } from '../../lib/constants';
import { chantierZones } from '../../lib/alignedVolumes';
import { defaultParams } from '../../lib/machineParams';
import { addWorkingDays } from '../../lib/workingDays';
import { esc, openPrint } from '../../lib/print';
import type { Chantier, ChantierType } from '../../types';
import PostesEditor from './PostesEditor';
import EstimationDevis from './EstimationDevis';
import Presentation from './Presentation';
import RetourHenrri from './RetourHenrri';
import { auNiveau } from '../../lib/chiffrageAuto';
import { empreinteIci } from '../../lib/henrriRetour';
import { ouvrirDossier } from '../../lib/dossierClient';
import PreparerDevis from './PreparerDevis';
import SuiviDevis, { HENRRI_WEB, LienHenrri, useSuiviDevis } from './SuiviDevis';
import { useHenrri } from '../../hooks/useHenrri';
import { cleClient, nomClient } from '../../lib/clients';
import Segmented from '../ui/Segmented';
import { attempt, Badge, Button, ConfirmButton, eur, Field, FIELD, MUTED, num, NumInput, Page, Section, toast, toastError } from '../ui/kit';

const STATUTS: Record<StatutChiffrage, { label: string; tone: 'gray' | 'blue' | 'green' | 'red' }> = {
  brouillon: { label: 'Brouillon', tone: 'gray' }, envoye: { label: 'Envoyé', tone: 'blue' }, accepte: { label: 'Accepté', tone: 'green' }, refuse: { label: 'Refusé', tone: 'red' },
};
const METHODE_DU_TYPE: Partial<Record<ChantierType, Methode>> = {
  curage_aspiration: 'volume', curage_mecanique: 'volume', terrassement: 'volume', defenses_berges: 'lineaire', location: 'temps',
  broyage_chenillette_sans: 'surface', broyage_chenillette_avec: 'surface', broyage_forestier: 'surface', faucardage: 'surface', deboisement: 'surface',
};

export default function DevisView({ id }: { id?: string }) {
  const { items, add, update, remove } = useChiffrages();
  const today = useToday();
  const open = items.find(c => c.id === id);
  const tri = useMemo(() => [...items].sort((a, b) => b.majLe.localeCompare(a.majLe)), [items]);

  // A new estimate starts with the rates of the last one of the same kind, never with its quantities
  const nouveau = async (from?: Chiffrage) => {
    const now = new Date().toISOString(), last = tri[0];
    const base: Omit<Chiffrage, 'id'> = from
      ? { ...from, nom: `${from.nom} (copie)`, statut: 'brouillon', creeLe: now, majLe: now, envoyeLe: undefined, numero: undefined, chantierId: undefined, henrri: undefined, relances: undefined }
      : {
        nom: '', type: last?.type ?? 'curage_aspiration', statut: 'brouillon', creeLe: now, majLe: now, methode: last?.methode ?? 'volume', imprevusPct: last?.imprevusPct ?? 10,
        heuresVendues: last?.heuresVendues ?? 7, heuresReelles: last?.heuresReelles ?? 9, prixJourHT: last?.prixJourHT, tvaPct: last?.tvaPct ?? 20, facturation: last?.facturation ?? 'prorata',
        lignes: last?.lignes ?? [{ id: 'mob', libelle: 'Mobilisation et démobilisation du matériel', montantHT: 0 }, { id: 'inst', libelle: 'Installation de chantier', montantHT: 0 }],
        personnes: last?.personnes ?? 1, coutHeure: last?.coutHeure, carburantLh: last?.carburantLh, prixLitre: last?.prixLitre, coutHebergementJour: last?.coutHebergementJour,
      };
    delete (base as Partial<Chiffrage>).id;
    try { location.hash = `devis/${await add(base)}`; } catch { toastError('Création impossible. Vérifie la connexion.'); }
  };

  if (id === 'nouveau' || id === 'visite' || id === 'site' || id === 'reprise') return <PreparerDevis key={id} source={id} />;
  if (id && open) {
    return <Editeur key={open.id} initial={open} today={today} onSave={p => update(open.id, p)} onCopy={() => nouveau(open)} onDelete={async () => { if (await attempt(() => remove(open.id), 'Chiffrage supprimé')) location.hash = 'devis'; }} />;
  }
  return <Liste onNouveau={() => nouveau()} />;
}

function Liste({ onNouveau }: { onNouveau: () => void }) {
  const d = useSuiviDevis();
  return (
    <Page title="Devis" subtitle="Mesurer, chiffrer, envoyer et suivre" icon={Calculator} tone="orange" actions={<Button kind="soft" icon={Plus} onClick={onNouveau}>Vide</Button>}>
      <div className="grid sm:grid-cols-2 gap-2.5">
        <Entree href="#devis/nouveau" icon={MapPinned} titre="Nouveau devis" texte="Mesure avec l'outil de ton site, le devis se fait tout seul" />
        <Entree href="#devis/site" icon={Globe} titre="Demandes du site" texte="Une demande de client devient un devis en un appui" />
      </div>
      <a href="#devis/reprise" className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A5BD6] py-1`}><ClipboardPaste size={15} />Reprendre un devis déjà fait ailleurs</a>
      <SuiviDevis d={d} />
    </Page>
  );
}

function Entree({ href, icon, titre, texte }: { href: string; icon: LucideIcon; titre: string; texte: string }) {
  return <a href={href} className="ui-card rounded-[20px] p-4 flex items-center gap-3.5 transition hover:-translate-y-0.5 active:scale-[.98]"><Badge icon={icon} tone="orange" size={42} /><span className="flex-1 min-w-0"><b className="block text-[15px]">{titre}</b><span className={`block text-xs ${MUTED}`}>{texte}</span></span><ChevronRight size={17} className="text-[#7B8580]" /></a>;
}

function Editeur({ initial, today, onSave, onCopy, onDelete }: { initial: Chiffrage; today: string; onSave: (p: Partial<Chiffrage>) => Promise<void>; onCopy: () => void; onDelete: () => void }) {
  const [c, setC] = useState(initial);
  const [etat, setEtat] = useState<'ok' | 'attente' | 'erreur'>('ok');
  const { chantiers, addChantier, updateChantier } = useChantiers();
  const { items: fiches } = useClients();
  const h = useHenrri(), [lien, setLien] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dirty = useRef<Partial<Chiffrage>>({});
  const saveRef = useRef(onSave);
  useEffect(() => { saveRef.current = onSave; });

  // Saved by itself, half a second after the last change and when leaving the screen
  const flush = useRef(async () => {
    clearTimeout(timer.current);
    const p = dirty.current;
    if (!Object.keys(p).length) return;
    dirty.current = {};
    try { await saveRef.current({ ...p, majLe: new Date().toISOString() }); setEtat(e => (Object.keys(dirty.current).length ? e : 'ok')); }
    catch { dirty.current = { ...p, ...dirty.current }; setEtat('erreur'); }
  });
  const set = (p: Partial<Chiffrage>) => {
    setC(x => ({ ...x, ...p })); dirty.current = { ...dirty.current, ...p }; setEtat('attente');
    clearTimeout(timer.current); timer.current = setTimeout(flush.current, 600);
  };
  useEffect(() => {
    const f = flush.current;
    const hide = () => { if (document.visibilityState === 'hidden') f(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); f(); };
  }, []);

  const r = calculer(c);
  const type = c.type as ChantierType;
  const clients = useMemo(() => [...new Set([...fiches.map(f => f.nom), ...chantiers.map(x => nomClient(x)).filter((x): x is string => !!x)])].sort((a, b) => a.localeCompare(b)), [fiches, chantiers]);

  // What similar jobs really gave, from the recorded sessions
  const semblables = useMemo(() => (c.methode === 'volume' ? chantiers.filter(x => x.status === 'confirme' && x.type === type && x.drague) : []), [chantiers, c.methode, type]);
  const sessions = useSessionsDe(semblables);
  const reels = useMemo(() => semblables.flatMap(x => {
    const ss = sessions[x.id] ?? [], h = ss.reduce((a, s) => a + s.dureeMinutes, 0) / 60;
    if (h < 14) return [];
    const p = defaultParams(x.type, x.drague);
    const { rects, hidden } = chantierZones(ss, [x], { vitesseMaxKmh: p.vitesseMaxKmh, largeurM: p.largeurTravailM, smoothAlpha: p.smoothAlpha });
    const vol = ss.reduce((a, s) => a + (hidden.has(s.id) ? 0 : rects.get(s.id)?.volumeM3 ?? 0), 0);
    const jours = new Set(ss.map(s => s.dateDebut.slice(0, 10))).size;
    return vol > 0 ? [{ nom: x.nom, parJour: (vol / h) * c.heuresVendues, hJour: h / jours }] : [];
  }), [semblables, sessions, c.heuresVendues]);

  const chantierLie = chantiers.find(x => x.id === c.chantierId);
  const creer = async () => {
    await flush.current();
    const debut = addWorkingDays(new Date(`${today}T12:00:00`), 10), fin = addWorkingDays(debut, Math.max(1, r.joursSite));
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const fiche: Omit<Chantier, 'id' | 'createdAt' | 'updatedAt'> = {
      nom: c.nom || 'Nouveau chantier', client: c.client || undefined, type, status: c.statut === 'accepte' ? 'confirme' : 'potentiel', dateDebut: iso(debut), dateFin: iso(fin), etat: 'a_venir',
      chiffreAffaire: Math.round(r.totalTTC), devisSigne: c.statut === 'accepte', acomptePaye: false, dureeEstimeeH: r.heures || undefined, surface: c.surfaceM2, nombrePersonnes: c.personnes || 1,
      drague: type === 'curage_aspiration', notes: `Calcul du devis${c.numero ? ` ${c.numero}` : ''}\n${noteDeCalcul(c, r)}`, chiffrageId: c.id,
      facturation: c.facturation === 'prorata' && c.prixJourHT
        ? { montantTotal: r.totalTTC, prorata: { prixJourHT: c.prixJourHT, heuresJour: c.heuresVendues, fraisFixesHT: r.fixesHT, tvaPct: c.tvaPct } }
        : { montantTotal: r.totalTTC },
    };
    await attempt(async () => { await addChantier(fiche); }, 'Chantier ajouté au planning, dates à ajuster');
  };
  // The new chantier carries the id of this estimate: remember it once it appears
  const cree = chantiers.find(x => x.chiffrageId === c.id);
  useEffect(() => { if (cree && c.chantierId !== cree.id) set({ chantierId: cree.id }); }); // eslint-disable-line react-hooks/exhaustive-deps
  const majChantier = () => chantierLie && attempt(() => updateChantier(chantierLie.id, {
    dureeEstimeeH: r.heures, chiffreAffaire: Math.round(r.totalTTC),
    facturation: { ...chantierLie.facturation, montantTotal: r.totalTTC, prorata: c.facturation === 'prorata' && c.prixJourHT ? { prixJourHT: c.prixJourHT, heuresJour: c.heuresVendues, fraisFixesHT: r.fixesHT, tvaPct: c.tvaPct } : undefined },
  }), 'Chantier mis à jour');
  const ecart = chantierLie && r.heures > 0 && Math.abs((chantierLie.dureeEstimeeH ?? 0) - r.heures) > 0.5;
  const ecartPrix = !!chantierLie && !!c.henrri?.maj && Math.abs((chantierLie.facturation?.montantTotal ?? r.totalTTC) - r.totalTTC) > 1;

  const statut = (s: StatutChiffrage) => {
    set({ statut: s, ...(s === 'envoye' && !c.envoyeLe ? { envoyeLe: today } : {}) });
    if (s === 'accepte' && chantierLie && chantierLie.status !== 'confirme') attempt(() => updateChantier(chantierLie.id, { status: 'confirme', devisSigne: true }), 'Chantier confirmé dans le planning');
  };
  const versHenrri = async () => {
    await flush.current();
    const x = await h.envoyer(c, fiches.find(f => c.client && cleClient(f.nom) === cleClient(c.client)));
    if (x) set({ henrri: { id: x.id, le: new Date().toISOString(), ici: empreinteIci(c) } });
  };
  const copier = async () => { try { await navigator.clipboard.writeText(texteDevis(c, r)); toast('Copié, à coller dans Henrri'); } catch { toastError('Copie refusée par le navigateur'); } };
  const sousTitre = [c.client, c.adresse, c.numero && `Devis ${c.numero}`].filter(Boolean).join(' · ');
  const totaux = `<tfoot><tr><td colspan="4">Total HT</td><td class="r">${eur(r.totalHT, 2)}</td></tr><tr><td colspan="4">TVA ${num(c.tvaPct, 1)} %</td><td class="r">${eur(r.tva, 2)}</td></tr><tr><td colspan="4">Total TTC</td><td class="r">${eur(r.totalTTC, 2)}</td></tr></tfoot>`;
  // With the cost breakdown and the margin: never for the client
  const imprimerInterne = () => openPrint(`Sous-détails de prix : ${c.nom || 'sans nom'}`, sousTitre, [...new Set(c.postes!.map(p => p.groupe))].map(g => `<h2>${esc(g)}</h2><table><thead><tr><th>Désignation</th><th>Unité</th><th class="r">Quantité</th><th class="r">Prix HT</th><th class="r">Total HT</th></tr></thead><tbody>${c.postes!.filter(p => p.groupe === g).map(p => `<tr><td><b>${esc(p.libelle)}</b>${p.calcul ? `<br><span class="m">${esc(p.calcul)}</span>` : ''}</td><td>${esc(p.unite)}</td><td class="r">${num(p.quantite, 2)}</td><td class="r">${eur(p.puHT, 2)}</td><td class="r">${eur(totalPoste(p), 2)}</td></tr>${p.details.map(l => `<tr class="we"><td style="padding-left:22px">${esc(l.libelle)}</td><td>${esc(l.unite)}</td><td class="r">${num(l.quantite, 2)}</td><td class="r">${l.prixHT != null ? eur(l.prixHT, 2) : 'à compléter'}</td><td class="r">${l.prixHT != null ? eur(l.quantite * l.prixHT, 2) : ''}</td></tr>`).join('') + (p.details.length ? `<tr class="we"><td colspan="4" style="padding-left:22px">Coût du poste, ${num(p.jours, 1)} jours</td><td class="r">${eur(coutPoste(p), 2)}</td></tr>` : '')}`).join('')}</tbody></table>`).join('') + `<h2>Total</h2><table>${totaux}</table>` + `<p>Durée : ${num(r.jours, 1)} journées, ${num(r.heures, 1)} heures. Coûts connus : ${eur(r.couts, 2)}. Marge : ${sansCout ? 'coût horaire à indiquer' : eur(r.marge, 2)}.</p><p class="m">Document interne.</p>`) || toastError('Fenêtre bloquée par le navigateur');
  const imprimer = () => openPrint(`Chiffrage : ${c.nom || 'sans nom'}`, [c.client, CHANTIER_TYPES[type]?.label, c.numero && `Devis ${c.numero}`].filter(Boolean).join(' · '),
    `<h2>Calcul</h2><p>${esc(noteDeCalcul(c, r)).replace(/\n/g, '<br>')}</p><h2>Prix</h2><table><tbody>${c.lignes.filter(l => l.montantHT).map(l => `<tr><td>${esc(l.libelle)}</td><td class="r">${eur(l.montantHT, 2)}</td></tr>`).join('')}<tr><td>${num(r.jours, 1)} journées × ${eur(c.prixJourHT ?? 0, 2)}</td><td class="r">${eur(r.prestationHT, 2)}</td></tr></tbody><tfoot><tr><td>Total HT</td><td class="r">${eur(r.totalHT, 2)}</td></tr><tr><td>TVA ${num(c.tvaPct, 1)} %</td><td class="r">${eur(r.tva, 2)}</td></tr><tr><td>Total TTC</td><td class="r">${eur(r.totalTTC, 2)}</td></tr></tfoot></table>${r.couts ? `<h2>Marge (document interne)</h2><p>Coûts estimés : ${eur(r.couts)} · Marge : ${eur(r.marge)} (${num(r.margePct ?? 0)} %)</p>` : ''}`) || toastError('Fenêtre bloquée par le navigateur');

  const U = { volume: 'm³/jour', surface: 'm²/jour', lineaire: 'm/jour', temps: '' }[c.methode];
  const pct = r.margePct;
  const sansCout = !!c.postes?.some(p => p.details.some(l => l.genre === 'main' && l.prixHT == null));
  // Which end of the range the prices are at; none once a price was typed by hand
  const niveau = c.postes ? ['0', '0.5', '1'].find(n => auNiveau(c.postes!, Number(n)).every((p, i) => Math.abs(p.puHT - c.postes![i].puHT) < 0.02)) ?? '' : '';
  return (
    <Page wide retour="#devis" title={c.nom || 'Nouveau chiffrage'} icon={Calculator} tone="orange"
      subtitle={etat === 'attente' ? 'Enregistrement…' : etat === 'erreur' ? <span className="text-[#A80016]">Non enregistré : vérifie la connexion</span> : 'Enregistré'}
      actions={<><Button kind="soft" icon={Copy} onClick={copier}><span className="hidden sm:inline">Copier pour Henrri</span></Button><Button kind="soft" icon={Printer} onClick={() => { if (c.postes) { if (!ouvrirDossier(c)) toastError('Fenêtre bloquée par le navigateur'); } else imprimer(); }} aria-label="Imprimer"><span className="hidden sm:inline">{c.postes ? 'Version client' : 'Imprimer'}</span></Button>{c.postes && <Button kind="soft" icon={ListTree} onClick={() => imprimerInterne()} aria-label="Sous-détails"><span className="hidden lg:inline">Sous-détails</span></Button>}</>}
      toolbar={<Segmented light value={c.statut} onChange={statut} options={(Object.keys(STATUTS) as StatutChiffrage[]).map(s => ({ value: s, label: STATUTS[s].label }))} />}>
      <div className="grid lg:grid-cols-[1fr_360px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <Section title="Chantier">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Nom"><input className={FIELD} value={c.nom} onChange={e => set({ nom: e.target.value })} placeholder="Curage de l'étang de…" /></Field>
              <Field label="Client"><input className={FIELD} list="clients-connus" value={c.client ?? ''} onChange={e => set({ client: e.target.value })} placeholder="Commune, ASA, particulier" /><datalist id="clients-connus">{clients.map(n => <option key={n} value={n} />)}</datalist></Field>
            </div>
            <p className={`text-xs font-medium ${MUTED} mt-3 mb-1.5`}>Type de travaux</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(CHANTIER_TYPES) as ChantierType[]).map(t => (
                <button key={t} type="button" aria-pressed={type === t} onClick={() => set({ type: t, methode: METHODE_DU_TYPE[t] ?? 'temps' })} className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${type === t ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06] hover:bg-black/[0.1]'}`}>
                  <span className="w-2 h-2 rounded-full" style={{ background: CHANTIER_TYPES[t].color }} />{CHANTIER_TYPES[t].label}
                </button>
              ))}
            </div>
          </Section>

          <Presentation c={c} set={set} />
          {c.postes ? <PostesEditor c={c} set={set} /> : <>
          <Section title="Quantité et durée">
            <Segmented light value={c.methode} onChange={m => set({ methode: m })} options={[{ value: 'volume', label: 'Au volume' }, { value: 'surface', label: 'À la surface' }, { value: 'lineaire', label: 'Au mètre' }, { value: 'temps', label: 'En journées' }]} />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              {(c.methode === 'volume' || c.methode === 'surface') && <Field label="Surface" suffix="m²"><NumInput value={c.surfaceM2} onChange={v => set({ surfaceM2: v })} /></Field>}
              {c.methode === 'volume' && <Field label="Épaisseur" suffix="m"><NumInput value={c.epaisseurM} onChange={v => set({ epaisseurM: v })} placeholder="0,80" /></Field>}
              {c.methode === 'lineaire' && <Field label="Longueur" suffix="m"><NumInput value={c.lineaireM} onChange={v => set({ lineaireM: v })} /></Field>}
              {c.methode === 'temps' ? <Field label="Journées à vendre" suffix="j"><NumInput value={c.joursDirects} onChange={v => set({ joursDirects: v })} /></Field>
                : <Field label="Rendement" suffix={U}><NumInput value={c.rendement} onChange={v => set({ rendement: v })} className="!pr-16" /></Field>}
              <Field label="Imprévus" suffix="%"><NumInput value={c.imprevusPct} onChange={v => set({ imprevusPct: v })} /></Field>
            </div>
            {reels.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
                <span className={MUTED}>Rendement réel de tes chantiers :</span>
                {reels.map(x => <button key={x.nom} type="button" onClick={() => set({ rendement: Math.round(x.parJour), heuresReelles: Math.round(x.hJour * 2) / 2 })} className="px-2.5 py-1 rounded-full bg-[#0A6CFF]/10 text-[#0A4FC0] font-semibold">{x.nom} : {num(x.parJour)} m³/jour</button>)}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-black/[0.07]">
              <Field label="Heures dans une journée vendue" suffix="h"><NumInput value={c.heuresVendues} onChange={v => set({ heuresVendues: v || 0 })} /></Field>
              <Field label="Heures faites par jour sur place" suffix="h"><NumInput value={c.heuresReelles} onChange={v => set({ heuresReelles: v || 0 })} /></Field>
            </div>
          </Section>

          <Section title="Prix de vente">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prix de la journée" suffix="€ HT"><NumInput value={c.prixJourHT} onChange={v => set({ prixJourHT: v })} className="!pr-14" /></Field>
              <Field label="TVA" suffix="%"><NumInput value={c.tvaPct} onChange={v => set({ tvaPct: v ?? 0 })} /></Field>
            </div>
            <p className={`text-xs font-medium ${MUTED} mt-4 mb-1.5`}>Frais fixes</p>
            <div className="space-y-2">
              {c.lignes.map(l => (
                <div key={l.id} className="flex gap-2 items-center">
                  <input aria-label="Libellé" className={FIELD} value={l.libelle} onChange={e => set({ lignes: c.lignes.map(x => (x.id === l.id ? { ...x, libelle: e.target.value } : x)) })} />
                  <div className="w-32 flex-shrink-0"><NumInput aria-label={`Montant ${l.libelle}`} value={l.montantHT || undefined} onChange={v => set({ lignes: c.lignes.map(x => (x.id === l.id ? { ...x, montantHT: v ?? 0 } : x)) })} placeholder="€ HT" /></div>
                  <button type="button" aria-label={`Retirer ${l.libelle}`} onClick={() => set({ lignes: c.lignes.filter(x => x.id !== l.id) })} className="p-2 text-[#7B8580] hover:text-[#C4001A]"><X size={15} /></button>
                </div>
              ))}
              <Button icon={Plus} onClick={() => set({ lignes: [...c.lignes, { id: `${Date.now()}`, libelle: '', montantHT: 0 }] })}>Ajouter une ligne</Button>
            </div>
            </Section></>}

          <Section title="Facturation">
            <p className={`text-xs font-medium ${MUTED} mt-4 mb-1.5`}>Comment sera-t-il facturé ?</p>
            <Segmented light value={c.facturation} onChange={v => set({ facturation: v })} options={[{ value: 'prorata', label: 'Au prorata des heures' }, { value: 'forfait', label: 'Au forfait' }]} />
            <p className={`text-xs ${MUTED} mt-2`}>{c.facturation === 'prorata' ? `Le client paie les heures faites : il faudra faire ${num(r.heures, 1)} heures pour facturer le total.` : 'Le prix est dû en entier, même si le chantier va plus vite. Il doit être écrit noir sur blanc sur le devis.'}</p>
          </Section>

          <Section title="Autres coûts (pour toi, jamais sur le devis)">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {c.postes && <Field label="Une heure de travail" suffix="€/h"><NumInput value={c.coutHeure} onChange={v => set({ coutHeure: v, ...(v ? { aVerifier: c.aVerifier?.filter(a => !a.startsWith('Coût d\'une heure')) } : {}), postes: c.postes!.map(p => ({ ...p, details: p.details.map(l => (l.genre === 'main' ? { ...l, prixHT: v } : l)) })) })} /></Field>}
              {!c.postes && <><Field label="Personnes"><NumInput value={c.personnes} onChange={v => set({ personnes: v })} /></Field>
              <Field label="Coût horaire" suffix="€/h"><NumInput value={c.coutHeure} onChange={v => set({ coutHeure: v })} /></Field>
              <Field label="Gasoil" suffix="L/h"><NumInput value={c.carburantLh} onChange={v => set({ carburantLh: v })} /></Field>
              <Field label="Prix du litre" suffix="€"><NumInput value={c.prixLitre} onChange={v => set({ prixLitre: v })} /></Field></>}
              <Field label="Transport" suffix="€"><NumInput value={c.coutTransport} onChange={v => set({ coutTransport: v })} /></Field>
              <Field label="Hébergement" suffix="€/jour"><NumInput value={c.coutHebergementJour} onChange={v => set({ coutHebergementJour: v })} className="!pr-14" /></Field>
              <Field label="Autres" suffix="€"><NumInput value={c.autresCouts} onChange={v => set({ autresCouts: v })} /></Field>
            </div>
          </Section>

          <Section title="Suivi">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Numéro Henrri"><input className={FIELD} value={c.numero ?? ''} onChange={e => set({ numero: e.target.value })} placeholder="D-2027-01" /></Field>
              <Field label="Mail du client"><input type="email" className={FIELD} value={c.email ?? ''} onChange={e => set({ email: e.target.value })} /></Field>
              <Field label="Téléphone"><input type="tel" className={FIELD} value={c.tel ?? ''} onChange={e => set({ tel: e.target.value })} /></Field>
              <Field label="Envoyé le"><input type="date" className={FIELD} value={c.envoyeLe ?? ''} onChange={e => set({ envoyeLe: e.target.value || undefined })} /></Field>
              <Field label="Ce que tu as convenu, ce dont tu veux te souvenir" className="col-span-2"><textarea className={`${FIELD} min-h-[80px]`} value={c.note ?? ''} onChange={e => set({ note: e.target.value })} /></Field>
            </div>
            <div className="flex flex-wrap gap-2 mt-4"><Button icon={Files} onClick={onCopy}>Dupliquer</Button><ConfirmButton onConfirm={() => { dirty.current = {}; onDelete(); }}><Trash2 size={15} />Supprimer</ConfirmButton></div>
          </Section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-0">
          <div className="ui-card rounded-[20px] p-5">
            {c.postes?.some(p => p.puMin !== p.puMax) && <div className="mb-3"><Segmented light value={niveau} onChange={n => set({ postes: auNiveau(c.postes!, Number(n)) })} options={[{ value: '0', label: 'Prix bas' }, { value: '0.5', label: 'Moyen' }, { value: '1', label: 'Haut' }]} /></div>}
            <p className={`text-xs ${MUTED}`}>Total TTC</p>
            <p className="text-4xl font-bold tracking-tight tabular-nums">{eur(r.totalTTC)}</p>
            <p className={`text-sm ${MUTED} tabular-nums`}>{eur(r.totalHT, 2)} HT{r.prixUnitaire ? `, soit ${eur(r.prixUnitaire, 2)} HT par ${r.unite}` : ''}</p>
            <dl className="mt-4 space-y-2 text-sm">
              {([[r.quantite ? 'Quantité' : '', r.quantite ? `${num(r.quantite)} ${r.unite}` : ''], ['Journées vendues', r.jours ? num(r.jours, 1) : '—'], ['Heures à faire', r.heures ? `${num(r.heures, 1)} h` : '—'], ['Jours sur place', r.joursSite ? `environ ${r.joursSite}` : '—']] as const).filter(x => x[0]).map(([l, v]) => (
                <div key={l} className="flex justify-between gap-3"><dt className={MUTED}>{l}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
              ))}
            </dl>
            {sansCout && <p className="mt-4 pt-4 border-t border-black/[0.07] text-sm text-[#A34A00]">Marge : indique le coût d'une heure de travail, dans « Autres coûts ». Une seule fois suffit pour les devis suivants.</p>}
            {r.couts > 0 && !sansCout && (
              <div className="mt-4 pt-4 border-t border-black/[0.07]">
                <div className="flex justify-between text-sm"><span className={MUTED}>Marge</span><b className={`tabular-nums ${r.marge < 0 ? 'text-[#C4001A]' : ''}`}>{eur(r.marge)}{pct != null ? ` · ${num(pct)} %` : ''}</b></div>
                <div className="h-2 rounded-full bg-black/[0.08] mt-2 overflow-hidden"><div className={`h-full rounded-full ${r.marge < 0 ? 'bg-[#E0231C]' : 'bg-[#34C759]'}`} style={{ width: `${Math.max(3, Math.min(100, Math.abs(pct ?? 0)))}%` }} /></div>
                <p className={`text-xs ${MUTED} mt-1.5`}>Coûts estimés : {eur(r.couts)}. Hors usure des machines et frais généraux.</p>
              </div>
            )}
          </div>
          <EstimationDevis c={c} set={set} />
          <div className="ui-card rounded-[18px] p-4 text-sm">
            <p className="font-semibold">{c.henrri ? 'Brouillon créé dans Henrri' : 'Envoyer dans Henrri'}</p>
            <p className={`mt-1 ${MUTED}`}>{c.henrri ? `Le ${c.henrri.le.slice(0, 10).split('-').reverse().join('/')}. Ce que tu changes là-bas revient ici tout seul : lignes, prix, numéro et accord.` : h.etat?.relie === false ? 'Relie ton compte une seule fois, puis chaque devis part en un appui.' : 'Le client, les lignes et les prix sont créés en brouillon. Rien n\'est envoyé au client.'}</p>
            <div className="flex flex-wrap gap-2 mt-3">{h.etat?.relie === false ? <Button kind="primary" onClick={() => setLien(true)}>Relier Henrri</Button> : c.henrri ? <><a href={HENRRI_WEB} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-[#0A6CFF] text-white"><ExternalLink size={15} />Ouvrir Henrri</a><ConfirmButton confirm="Oui, en créer un autre" onConfirm={versHenrri}>Renvoyer</ConfirmButton></> : <Button kind="primary" icon={Send} disabled={h.envoi || !c.client?.trim() || !r.totalHT} onClick={versHenrri}>{h.envoi ? 'Création…' : 'Créer dans Henrri'}</Button>}</div>
            {c.henrri && h.etat?.relie !== false && <RetourHenrri key={c.henrri.id} c={c} set={set} />}
            {!c.client?.trim() && !c.henrri && <p className="text-xs text-[#A34A00] mt-2">Écris d'abord le nom du client.</p>}
          </div>
          {lien && <LienHenrri h={h} onClose={() => setLien(false)} />}
          {(ecart || ecartPrix) && (
            <div className="rounded-[18px] bg-[#FF9500]/15 p-4 text-sm">
              <p className="font-semibold flex items-center gap-1.5"><TriangleAlert size={15} />Le chantier n'a pas {ecart ? 'les mêmes heures' : 'le même montant'}</p>
              <p className="mt-1">{ecart ? `Planning : ${num(chantierLie!.dureeEstimeeH ?? 0, 1)} h. Devis : ${num(r.heures, 1)} h.` : `Planning : ${eur(chantierLie!.facturation?.montantTotal ?? 0)} TTC. Devis : ${eur(r.totalTTC)} TTC.`}</p>
              <Button className="mt-2.5" onClick={majChantier}>Reprendre le devis</Button>
            </div>
          )}
          {chantierLie ? <a href="#planning" className="ui-card rounded-[18px] p-4 flex items-center gap-3 text-sm"><HardHat size={18} /><span className="flex-1 min-w-0"><b className="block truncate">{chantierLie.nom}</b><span className={MUTED}>Dans le planning</span></span><ChevronRight size={16} /></a>
            : <Button kind="primary" icon={HardHat} className="w-full !py-3" disabled={!r.jours} onClick={creer}>Ajouter au planning</Button>}
          <details className="ui-card rounded-[18px] p-4 text-sm"><summary className="font-semibold cursor-pointer">Le calcul en toutes lettres</summary><p className={`mt-2 whitespace-pre-line text-[13px] ${MUTED}`}>{noteDeCalcul(c, r)}</p></details>
        </aside>
      </div>
    </Page>
  );
}
