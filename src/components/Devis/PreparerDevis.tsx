import { useEffect, useMemo, useState } from 'react';
import { Calculator, ClipboardPen, Globe, LogOut, MapPin, MapPinned, Mic, RefreshCw, TriangleAlert } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { User } from 'firebase/auth';
import { useChiffrages } from '../../hooks/useMetier';
import { usePlan } from '../../hooks/usePlan';
import { ACCES, BERGES, BROUILLON, SAISIE, COUPE, depuisSimulateur, lireVisite, PROFILS, TRAVAUX, VASE, VISITE_VIDE, type Travail, type Visite } from '../../lib/devisAuto';
import { calculer, totalPoste, type Chiffrage } from '../../lib/chiffrage';
import { chiffrer, PRIX_VIDE, type PrixInternes } from '../../lib/chiffrageAuto';
import { etatVisite, moteur, releveDemande, versReleve, type Releve } from '../../lib/outilSite';
import { geocode } from '../../lib/geocoder';
import type { Demande } from '../../lib/siteVitrine';
import OutilSite from './OutilSite';
import Reprise from './Reprise';
import Segmented from '../ui/Segmented';
import { attempt, Button, Empty, eur, Field, FIELD, MUTED, num, NumInput, Page, Pill, Section, toastError } from '../ui/kit';

const site = () => import('../../lib/siteVitrine'); // loaded only when a quote is prepared
const opts = <T extends string>(o: Record<T, string>) => (Object.keys(o) as T[]).map(value => ({ value, label: o[value] }));
export type Source = 'nouveau' | 'visite' | 'site' | 'reprise';
const TITRES: Record<Source, [string, string]> = { nouveau: ['Nouveau devis', 'Mesure avec l\'outil de ton site, le devis se fait tout seul'], visite: ['Devis depuis tes notes', 'Dicte, le site calcule'], site: ['Demandes du site', 'Touche une demande, son devis est chiffré'], reprise: ['Reprendre un devis', 'Colle-le, rien à retaper'] };

// Three ways in, one result: the tool of the site, notes of a visit, or a request a customer sent from the site
export default function PreparerDevis({ source }: { source: Source }) {
  const { items, add } = useChiffrages(), { plan } = usePlan(), [busy, setBusy] = useState(false);
  const last = useMemo(() => [...items].sort((a, b) => b.majLe.localeCompare(a.majLe)).find(x => x.coutHeure), [items]);
  const prix: PrixInternes = useMemo(() => { const p = plan?.prix ?? PRIX_VIDE; return { ...p, coutHeure: p.coutHeure ?? last?.coutHeure }; }, [plan, last]);
  const creer = async (r: Releve | (() => Promise<Releve>), plus: Partial<Chiffrage> = {}) => {
    if (busy) return false; setBusy(true); let id = '';
    const ok = await attempt(async () => { id = await add({ ...chiffrer(typeof r === 'function' ? await r() : r, prix), ...plus }); }, 'Devis chiffré, à relire'); setBusy(false);
    if (ok) location.hash = `devis/${id}`; return ok;
  };
  const reprendre = async (c: Omit<Chiffrage, 'id'>) => { if (busy) return false; setBusy(true); let id = ''; const ok = await attempt(async () => { id = await add(c); }, 'Devis repris, à relire'); setBusy(false); if (ok) location.hash = `devis/${id}`; return ok; };
  return (
    <Page wide title={TITRES[source][0]} subtitle={TITRES[source][1]} icon={source === 'site' ? Globe : source === 'visite' ? ClipboardPen : MapPinned} tone="orange" retour="#devis"
      toolbar={<Segmented light value={source} onChange={v => { location.hash = `devis/${v}`; }} options={[{ value: 'nouveau', label: 'Mesurer' }, { value: 'visite', label: 'Mes notes' }, { value: 'site', label: 'Demandes' }, { value: 'reprise', label: 'Déjà fait' }]} />}>
      {source === 'nouveau' ? <OutilSite busy={busy} onReleve={r => creer(r)} />
        : source === 'reprise' ? <Reprise busy={busy} heures={{ personnes: prix.personnes, ...(prix.coutHeure != null ? { coutHeure: prix.coutHeure } : {}) }} onCreer={reprendre} />
        : source === 'site' ? <Demandes busy={busy} faits={items} onChoisir={d => creer(() => releveDemande(d.donnees), { demandeId: d.id })} />
          : <Formulaire prix={prix} busy={busy} onCreer={creer} />}
    </Page>
  );
}

function Demandes({ onChoisir, busy: creation, faits }: { onChoisir: (d: Demande) => void; busy: boolean; faits: Chiffrage[] }) {
  const [choisie, setChoisie] = useState('');
  const [compte, setCompte] = useState<User | null | undefined>(undefined);
  const [liste, setListe] = useState<Demande[] | null>(null);
  const [err, setErr] = useState('');
  const [mail, setMail] = useState('');
  const [mdp, setMdp] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stop: (() => void) | undefined, fini = false;
    site().then(m => { if (!fini) stop = m.suivreCompte(setCompte); }).catch(() => setErr('Site injoignable. Vérifie la connexion.'));
    return () => { fini = true; stop?.(); };
  }, []);
  const charger = async () => {
    setBusy(true); setErr('');
    try { setListe(await (await site()).lireDemandes()); }
    catch (e) { setErr((e as { code?: string }).code === 'permission-denied' ? 'Ce compte n\'a pas le droit de lire les demandes.' : 'Lecture impossible. Vérifie la connexion.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (compte) charger(); }, [compte]); // eslint-disable-line react-hooks/set-state-in-effect
  const entrer = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await (await site()).connecter(mail, mdp); setMdp(''); }
    catch (x) { setErr(/network/.test((x as { code?: string }).code ?? '') ? 'Connexion impossible. Vérifie le réseau.' : 'Adresse ou mot de passe refusé.'); }
    finally { setBusy(false); }
  };
  if (err && compte === undefined) return <Section><p className="text-sm text-[#A80016]">{err}</p></Section>;
  if (compte === undefined) return <Section><p className={`text-sm ${MUTED}`}>Connexion au site…</p></Section>;
  if (!compte) return (
    <Section title="Compte administrateur du site"><form onSubmit={entrer} className="max-w-md space-y-3">
      <p className={`text-sm ${MUTED}`}>C'est le compte que tu utilises pour l'administration de curagevandaele.fr. À saisir une seule fois sur cet appareil ; le mot de passe n'est pas conservé ici.</p>
      <Field label="Adresse mail"><input type="email" autoComplete="username" className={FIELD} value={mail} onChange={e => setMail(e.target.value)} /></Field>
      <Field label="Mot de passe"><input type="password" autoComplete="current-password" className={FIELD} value={mdp} onChange={e => setMdp(e.target.value)} /></Field>
      {err && <p className="text-sm text-[#A80016]">{err}</p>}
      <Button type="submit" kind="primary" disabled={busy || !mail || !mdp}>Se connecter</Button>
    </form></Section>);
  return (
    <Section flush title={liste ? `${liste.length} dernières demandes` : 'Demandes'} action={<span className="flex gap-1"><Button kind="soft" className="!px-3" aria-label="Actualiser" onClick={charger} disabled={busy}><RefreshCw size={15} className={busy ? 'animate-spin' : ''} /></Button><Button kind="soft" className="!px-3" icon={LogOut} aria-label="Se déconnecter du site" onClick={async () => { await (await site()).deconnecter(); setListe(null); }} /></span>}>
      {err ? <p className="p-5 text-sm text-[#A80016]">{err}</p> : !liste ? <p className={`p-5 text-sm ${MUTED}`}>Chargement…</p> : liste.length === 0 ? <Empty icon={Globe} title="Aucune demande" /> : (
        <ul className="divide-y divide-black/[0.07]">{liste.map(d => { const v = depuisSimulateur(d.donnees), fait = faits.find(x => x.demandeId === d.id); return (
          <li key={d.id}><button disabled={creation || (!fait && !v.travaux.length)} onClick={() => { if (fait) location.hash = `devis/${fait.id}`; else { setChoisie(d.id); onChoisir(d); } }} className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-white/60">
            <span className="flex-1 min-w-0"><span className="block font-semibold text-[15px] truncate">{v.client || 'Sans nom'}</span><span className={`block text-xs truncate ${MUTED}`}>{[v.travaux.map(t => TRAVAUX[t]).join(', ') || 'Contact ou diagnostic, à voir dans les mails', v.adresse, v.surfaceM2 && `${num(v.surfaceM2)} m²`].filter(Boolean).join(' · ')}</span></span>
            {creation && choisie === d.id ? <Pill tone="orange">Calcul…</Pill> : fait ? <Pill tone="green">Devis fait</Pill> : d.donnees.statut === 'nouveau' && <Pill tone="blue">Nouveau</Pill>}<span className={`text-xs ${MUTED}`}>{d.date && format(d.date, 'd MMM', { locale: fr })}</span></button></li>); })}</ul>)}
    </Section>
  );
}

function Formulaire({ prix, busy, onCreer }: { prix: PrixInternes; busy: boolean; onCreer: (r: Releve) => Promise<boolean> }) {
  const [texte, setTexte] = useState(() => { try { return localStorage.getItem(BROUILLON) ?? ''; } catch { return ''; } });
  // What the patron changes by hand always wins over what is read in the notes
  const [main, setMain] = useState<Partial<Visite>>(() => { try { return JSON.parse(localStorage.getItem(SAISIE) ?? '{}'); } catch { return {}; } });
  const v: Visite = useMemo(() => ({ ...VISITE_VIDE, ...Object.fromEntries(Object.entries(lireVisite(texte) as Partial<Visite>).filter(([, x]) => x !== undefined)), ...main, note: texte.trim() || undefined }), [texte, main]);
  const [calcul, setCalcul] = useState<{ r?: Releve; err?: string }>({}), etat = JSON.stringify(etatVisite(v)), aCalculer = v.travaux.length > 0;
  // The site calculates, in its own hidden page; the answer is dropped when the notes have changed since
  useEffect(() => { if (!aCalculer) return; let vieux = false; const t = setTimeout(() => { moteur().then(({ pont, prixDuSite }) => { if (!vieux) setCalcul({ r: versReleve(JSON.parse(pont.simuler(etat)), prixDuSite) }); }).catch(e => { if (!vieux) setCalcul({ err: (e as Error).message }); }); }, 350); return () => { vieux = true; clearTimeout(t); }; }, [etat, aCalculer]);
  const releve = calcul.r && { ...calcul.r, adresse: v.adresse, note: v.note, client: { nom: v.client?.trim() || undefined, email: v.email, tel: v.tel } };
  const c = releve && aCalculer ? chiffrer(releve, prix) : null, k = c && calculer({ ...c, id: '' });
  const set = (x: Partial<Visite>) => setMain(m => { const n = { ...m, ...x }; try { localStorage.setItem(SAISIE, JSON.stringify(n)); } catch { /* storage unavailable */ } return n; });
  const oublier = () => { try { localStorage.removeItem(BROUILLON); localStorage.removeItem(SAISIE); } catch { /* storage unavailable */ } };
  const recommencer = () => { setTexte(''); setMain({}); setCalcul({}); oublier(); };
  const noter = (t: string) => { setTexte(t); try { localStorage.setItem(BROUILLON, t); } catch { /* storage unavailable */ } };
  const localiser = async () => {
    if (!v.adresse?.trim()) return;
    const g = await geocode(v.adresse).catch(() => null);
    if (g) set({ lat: g.lat, lng: g.lon }); else toastError('Adresse introuvable');
  };
  const a = (t: Travail) => v.travaux.includes(t), curage = a('hydrocurage') || a('curage'), coupe = a('faucardage') || a('broyage-roseaux');
  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
      <div className="space-y-4 min-w-0">
        <Section title="Tes notes" action={(texte.trim() || Object.keys(main).length > 0) && <button className="text-[13px] font-semibold text-[#0A5BD6]" onClick={recommencer}>Tout recommencer</button>}>
          <textarea value={texte} onChange={e => noter(e.target.value)} rows={5} aria-label="Notes de visite" className={`${FIELD} leading-relaxed`} placeholder="Étang communal 60 x 40 m, 80 cm de vase, curage par aspiration. Accès par un chemin boueux, bassin possible dans le champ à 150 m." />
          <p className={`text-xs ${MUTED} mt-2 flex gap-1.5`}><Mic size={14} className="flex-shrink-0" />Sur le téléphone, touche le micro du clavier pour dicter. Les notes restent sur l'appareil, même sans réseau.</p>
        </Section>
        <Section title="Ce que j'ai compris, à corriger si besoin">
          <div className="flex flex-wrap gap-1.5 mb-4">{opts(TRAVAUX).map(t => <button key={t.value} type="button" aria-pressed={a(t.value)} onClick={() => set({ travaux: a(t.value) ? v.travaux.filter(x => x !== t.value) : [...v.travaux, t.value] })} className={`px-3 py-2 rounded-full text-sm font-medium ${a(t.value) ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06] hover:bg-black/[0.1]'}`}>{t.label}</button>)}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Client" className="col-span-2"><input className={FIELD} value={v.client ?? ''} onChange={e => set({ client: e.target.value })} /></Field>
            <Field label="Mail du client" className="col-span-2"><input type="email" className={FIELD} value={v.email ?? ''} onChange={e => set({ email: e.target.value })} /></Field><Field label="Téléphone" className="col-span-2"><input type="tel" className={FIELD} value={v.tel ?? ''} onChange={e => set({ tel: e.target.value })} /></Field>
            <Field label="Adresse ou commune" className="col-span-2"><input className={FIELD} value={v.adresse ?? ''} onChange={e => set({ adresse: e.target.value, lat: undefined, lng: undefined })} onBlur={() => { if (v.lat == null) localiser(); }} /></Field>
            {a('berges') && v.travaux.length === 1 ? null : <Field label="Surface" suffix="m²"><NumInput value={v.surfaceM2} onChange={x => set({ surfaceM2: x })} /></Field>}
            {curage && <Field label="Épaisseur de vase" suffix="cm"><NumInput value={v.epaisseurCm} onChange={x => set({ epaisseurCm: x })} /></Field>}
            {a('berges') && <Field label="Longueur de berge" suffix="m"><NumInput value={v.lineaireM} onChange={x => set({ lineaireM: x })} /></Field>}
            {a('faucardage') && <Field label="Nombre d'étangs"><NumInput value={v.nbEtangs} onChange={x => set({ nbEtangs: x })} placeholder="1" /></Field>}
          </div>
          <div className="space-y-3 mt-4">
            <Choix label="Accès"><Segmented light value={v.acces} onChange={x => set({ acces: x })} options={opts(ACCES)} /></Choix>
            {curage && <Choix label="La vase"><Segmented light value={v.vase} onChange={x => set({ vase: x })} options={opts(VASE)} /></Choix>}
            {coupe && <Choix label="Les végétaux"><Segmented light value={v.coupe} onChange={x => set({ coupe: x })} options={opts(COUPE)} /></Choix>}
            {a('berges') && <Choix label="Technique de berge"><Segmented light value={v.berge} onChange={x => set({ berge: x })} options={opts(BERGES)} /></Choix>}
            {a('broyage-forestier') && <Choix label="Végétation"><Segmented light value={v.densite} onChange={x => set({ densite: x })} options={[{ value: 'legere', label: 'Légère' }, { value: 'moyenne', label: 'Moyenne' }, { value: 'dense', label: 'Dense' }]} /></Choix>}
            <Choix label="Grille de prix"><Segmented light value={v.profil} onChange={x => set({ profil: x })} options={opts(PROFILS)} /></Choix>
          </div>
        </Section>
      </div>
      <aside className="space-y-3 lg:sticky lg:top-0">
        <div className="ui-card rounded-[20px] p-5">
          {!c || !k || !c.postes?.length ? <p className={`text-sm ${calcul.err ? 'text-[#A80016]' : MUTED}`}>{calcul.err ?? (aCalculer ? 'Le site calcule…' : 'Écris tes notes ou choisis les travaux.')}</p> : <>
            <p className="text-4xl font-bold tracking-tight tabular-nums">{eur(k.totalTTC)}</p><p className={`text-sm ${MUTED}`}>TTC, soit {eur(k.totalHT)} HT · {num(k.jours, 1)} journées</p>
            <ul className="mt-4 divide-y divide-black/[0.07] text-sm">{c.postes.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span><span className="block">{p.libelle}</span><span className={`text-xs ${MUTED}`}>{num(p.quantite, 2)} {p.unite} × {eur(p.puHT, 2)}</span></span><b className="tabular-nums whitespace-nowrap">{eur(totalPoste(p))}</b></li>)}</ul>
          </>}
        </div>
        {!!c?.aVerifier?.length && <div className="rounded-[18px] bg-[#FF9500]/15 p-4 text-sm"><p className="font-semibold flex items-center gap-1.5"><TriangleAlert size={15} />À vérifier</p><ul className="mt-1 list-disc pl-5">{c.aVerifier.map(m => <li key={m}>{m}</li>)}</ul>{v.adresse && v.lat == null && <Button className="mt-2" icon={MapPin} onClick={localiser}>Localiser l'adresse</Button>}</div>}
        <Button kind="primary" icon={Calculator} className="w-full !py-3" disabled={busy || !releve || !c?.postes?.length} onClick={async () => { if (releve && await onCreer(releve)) oublier(); }}>Créer le devis détaillé</Button>
        <p className={`text-xs ${MUTED} px-1`}>Prix et rendements : ceux de l'outil de ton site, à jour. Tout reste modifiable, ligne par ligne.</p>
      </aside>
    </div>
  );
}

function Choix({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><p className={`text-xs font-medium ${MUTED} mb-1`}>{label}</p>{children}</div>;
}
