import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Calculator, ClipboardPen, Globe, LogOut, MapPin, RefreshCw, TriangleAlert, Mic } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { User } from 'firebase/auth';
import { useChiffrages } from '../../hooks/useMetier';
import { ACCES, BERGES, BROUILLON, construire, SAISIE, COUPE, depuisSimulateur, lireVisite, PROFILS, TRAVAUX, VASE, versChiffrage, VISITE_VIDE, type Couts, type Tarifs, type Travail, type Visite } from '../../lib/devisAuto';
import { calculer, totalPoste, type Mesure } from '../../lib/chiffrage';
import { geocode } from '../../lib/geocoder';
import type { Demande } from '../../lib/siteVitrine';
import Segmented from '../ui/Segmented';
import { attempt, Button, Empty, eur, Field, FIELD, MUTED, num, NumInput, Page, Pill, Section, toastError } from '../ui/kit';

const MesureCarte = lazy(() => import('./MesureCarte')), mesurer = () => import('./MesureCarte');
const site = () => import('../../lib/siteVitrine'); // loaded only when a quote is prepared
const opts = <T extends string>(o: Record<T, string>) => (Object.keys(o) as T[]).map(value => ({ value, label: o[value] }));

// Two entries, one result: the notes of a visit, or a request sent from the simulator of the website
export default function PreparerDevis({ source }: { source: 'visite' | 'site' }) {
  const [tarifs, setTarifs] = useState<{ tarifs: Tarifs; frais: boolean } | null>(null);
  const [err, setErr] = useState(false);
  const [demande, setDemande] = useState<Visite | null>(null);
  useEffect(() => { site().then(m => m.lireTarifs()).then(setTarifs).catch(() => setErr(true)); }, []);
  return (
    <Page wide title={source === 'site' ? 'Demandes du site' : 'Nouveau devis'} subtitle={source === 'site' ? 'Reprendre un pré-devis du simulateur' : 'Mesure, dicte, le prix se calcule'} icon={source === 'site' ? Globe : ClipboardPen} tone="orange" retour="#devis"
      toolbar={<Segmented light value={source} onChange={v => { setDemande(null); location.hash = `devis/${v}`; }} options={[{ value: 'visite', label: 'Nouveau devis' }, { value: 'site', label: 'Demandes du site' }]} />}>
      {err && <Section><p className="text-sm text-[#A80016]">La grille de prix du site n'a pas pu être lue. Vérifie la connexion, puis recharge la page.</p></Section>}
      {tarifs && !tarifs.frais && <Section><p className="text-sm text-[#854700]">Hors connexion : calcul avec la dernière grille de prix connue.</p></Section>}
      {source === 'site' && !demande ? <Demandes onChoisir={setDemande} /> : <Formulaire key={demande ? 'site' : 'visite'} initial={demande} tarifs={tarifs?.tarifs ?? null} onRetour={demande ? () => setDemande(null) : undefined} />}
    </Page>
  );
}

function Demandes({ onChoisir }: { onChoisir: (v: Visite) => void }) {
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
        <ul className="divide-y divide-black/[0.07]">{liste.map(d => { const v = depuisSimulateur(d.donnees); return (
          <li key={d.id}><button onClick={() => onChoisir(v)} className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-white/60">
            <span className="flex-1 min-w-0"><span className="block font-semibold text-[15px] truncate">{v.client || 'Sans nom'}</span><span className={`block text-xs truncate ${MUTED}`}>{[v.travaux.map(t => TRAVAUX[t]).join(', ') || 'Contact ou diagnostic', v.adresse, v.surfaceM2 && `${num(v.surfaceM2)} m²`].filter(Boolean).join(' · ')}</span></span>
            {d.donnees.statut === 'nouveau' && <Pill tone="blue">Nouveau</Pill>}<span className={`text-xs ${MUTED}`}>{d.date && format(d.date, 'd MMM', { locale: fr })}</span></button></li>); })}</ul>)}
    </Section>
  );
}

function Formulaire({ initial, tarifs, onRetour }: { initial: Visite | null; tarifs: Tarifs | null; onRetour?: () => void }) {
  const { items, add } = useChiffrages();
  const last = useMemo(() => [...items].sort((a, b) => b.majLe.localeCompare(a.majLe))[0], [items]);
  const [texte, setTexte] = useState(() => { if (initial) return initial.note ?? ''; try { return localStorage.getItem(BROUILLON) ?? ''; } catch { return ''; } });
  // What the patron changes by hand always wins over what is read in the notes
  const [main, setMain] = useState<Partial<Visite>>(() => { if (initial) return initial; try { return JSON.parse(localStorage.getItem(SAISIE) ?? '{}'); } catch { return {}; } });
  const [tour, setTour] = useState(0); // a new map only when everything starts again
  const [niveau, setNiveau] = useState<'0' | '0.5' | '1'>('0.5');
  const [mesCouts, setMesCouts] = useState<Partial<Couts>>({});
  const [busy, setBusy] = useState(false);
  const v: Visite = useMemo(() => {
    const lu = initial ? {} : Object.fromEntries(Object.entries(lireVisite(texte) as Partial<Visite>).filter(([, x]) => x !== undefined));
    return { ...VISITE_VIDE, ...lu, ...main, note: texte.trim() || undefined };
  }, [texte, main, initial]);
  const couts: Couts = { personnes: last?.personnes ?? 1, coutHeure: last?.coutHeure, carburantLh: last?.carburantLh, prixLitre: last?.prixLitre, ...mesCouts };
  const r = tarifs ? construire(v, tarifs, Number(niveau), couts) : null;
  const c = r && v.travaux.length ? versChiffrage(v, r, last, couts, tarifs?.temps?.heuresJour ?? 7) : null;
  const k = c && calculer({ ...c, id: '' });
  const set = (x: Partial<Visite>) => setMain(m => { const n = { ...m, ...x }; if (!initial) try { localStorage.setItem(SAISIE, JSON.stringify(n)); } catch { /* storage unavailable */ } return n; });
  // Drawn on the map: the measures fill the form, which stays editable
  const tracer = async (mesures: Mesure[]) => { const t = (await mesurer()).totaux(mesures), berge = t.ligneM || (v.travaux.includes('berges') ? t.perimetreM : 0); set({ mesures, ...(t.surfaceM2 ? { surfaceM2: t.surfaceM2 } : mesures.length ? {} : { surfaceM2: undefined }), ...(berge ? { lineaireM: berge } : {}), ...(t.lat != null ? { lat: t.lat, lng: t.lng } : {}) }); };
  const recommencer = () => { setTour(n => n + 1); setTexte(''); setMain({}); try { localStorage.removeItem(BROUILLON); localStorage.removeItem(SAISIE); } catch { /* storage unavailable */ } };
  const noter = (t: string) => { setTexte(t); if (!initial) try { localStorage.setItem(BROUILLON, t); } catch { /* storage unavailable */ } };
  const localiser = async () => {
    if (!v.adresse?.trim()) return;
    const g = await geocode(v.adresse).catch(() => null);
    if (g) set({ lat: g.lat, lng: g.lon }); else toastError('Adresse introuvable');
  };
  const creer = async () => {
    if (!c) return;
    setBusy(true);
    let id = '';
    if (await attempt(async () => { id = await add(c); }, 'Devis créé, à relire')) { if (!initial) try { localStorage.removeItem(BROUILLON); localStorage.removeItem(SAISIE); } catch { /* storage unavailable */ } location.hash = `devis/${id}`; }
    setBusy(false);
  };
  const a = (t: Travail) => v.travaux.includes(t), curage = a('hydrocurage') || a('curage'), coupe = a('faucardage') || a('broyage-roseaux');
  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
      <div className="space-y-4 min-w-0">
        <Section title="Mesurer sur la vue aérienne" action={!initial && (texte.trim() || Object.keys(main).length > 0) ? <button className="text-[13px] font-semibold text-[#0A5BD6]" onClick={recommencer}>Tout recommencer</button> : undefined}>
          <Suspense fallback={<p className={`text-sm ${MUTED} py-16 text-center`}>Ouverture de la carte…</p>}><MesureCarte key={tour} mesures={v.mesures ?? []} centre={v.lat != null && v.lng != null ? { lat: v.lat, lng: v.lng } : undefined} onChange={tracer} onLieu={g => set({ adresse: g.shortName || g.displayName, lat: g.lat, lng: g.lon })} /></Suspense>
        </Section>
        <Section title="Tes notes" action={onRetour && <button className="text-[13px] font-semibold text-[#0A5BD6]" onClick={onRetour}>Autre demande</button>}>
          <textarea value={texte} onChange={e => noter(e.target.value)} rows={5} aria-label="Notes de visite" className={`${FIELD} leading-relaxed`} placeholder="Étang communal 60 x 40 m, 80 cm de vase, curage par aspiration. Accès par un chemin boueux, bassin possible dans le champ à 150 m." />
          {!initial && <p className={`text-xs ${MUTED} mt-2 flex gap-1.5`}><Mic size={14} className="flex-shrink-0" />Sur le téléphone, touche le micro du clavier pour dicter. Les notes restent sur l'appareil, même sans réseau.</p>}
        </Section>
        <Section title={initial ? 'Ce que le client a indiqué' : 'Ce que j\'ai compris, à corriger si besoin'}>
          <div className="flex flex-wrap gap-1.5 mb-4">{opts(TRAVAUX).map(t => <button key={t.value} type="button" aria-pressed={a(t.value)} onClick={() => set({ travaux: a(t.value) ? v.travaux.filter(x => x !== t.value) : [...v.travaux, t.value] })} className={`px-3 py-2 rounded-full text-sm font-medium ${a(t.value) ? 'bg-[#1C1C1E] text-white' : 'bg-black/[0.06] hover:bg-black/[0.1]'}`}>{t.label}</button>)}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Client" className="col-span-2"><input className={FIELD} value={v.client ?? ''} onChange={e => set({ client: e.target.value })} /></Field>
            <Field label="Mail du client" className="col-span-2"><input type="email" className={FIELD} value={v.email ?? ''} onChange={e => set({ email: e.target.value })} /></Field><Field label="Téléphone" className="col-span-2"><input type="tel" className={FIELD} value={v.tel ?? ''} onChange={e => set({ tel: e.target.value })} /></Field>
            <Field label="Adresse ou commune" className="col-span-2" hint={r?.km != null ? `${r.km} km de route depuis Tortefontaine` : undefined}><input className={FIELD} value={v.adresse ?? ''} onChange={e => set({ adresse: e.target.value, lat: undefined, lng: undefined })} onBlur={() => { if (v.lat == null) localiser(); }} /></Field>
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
        <details className="ui-card rounded-[20px] p-4"><summary className="font-semibold text-sm cursor-pointer">Tes coûts, pour la marge</summary>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3"><Field label="Personnes"><NumInput value={couts.personnes} onChange={x => setMesCouts(m => ({ ...m, personnes: x ?? 0 }))} /></Field><Field label="Coût horaire" suffix="€/h"><NumInput value={couts.coutHeure} onChange={x => setMesCouts(m => ({ ...m, coutHeure: x }))} /></Field><Field label="Gasoil" suffix="L/h"><NumInput value={couts.carburantLh} onChange={x => setMesCouts(m => ({ ...m, carburantLh: x }))} /></Field><Field label="Prix du litre" suffix="€"><NumInput value={couts.prixLitre} onChange={x => setMesCouts(m => ({ ...m, prixLitre: x }))} /></Field></div>
        </details>
      </div>
      <aside className="space-y-3 lg:sticky lg:top-0">
        <div className="ui-card rounded-[20px] p-5">
          <Segmented light value={niveau} onChange={setNiveau} options={[{ value: '0', label: 'Prix bas' }, { value: '0.5', label: 'Moyen' }, { value: '1', label: 'Haut' }]} />
          {!c || !k || !r?.postes.length ? <p className={`text-sm ${MUTED} mt-4`}>{!tarifs ? 'Lecture de la grille de prix…' : v.travaux.length ? 'Complète les mesures pour voir le prix.' : 'Écris tes notes ou choisis les travaux.'}</p> : <>
            <p className="text-4xl font-bold tracking-tight tabular-nums mt-4">{eur(k.totalTTC)}</p><p className={`text-sm ${MUTED}`}>TTC, soit {eur(k.totalHT)} HT · {num(k.jours, 1)} journées</p>
            <ul className="mt-4 divide-y divide-black/[0.07] text-sm">{r.postes.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span><span className="block">{p.libelle}</span><span className={`text-xs ${MUTED}`}>{num(p.quantite, 2)} {p.unite} × {eur(p.puHT, 2)}</span></span><b className="tabular-nums whitespace-nowrap">{eur(totalPoste(p))}</b></li>)}</ul>
          </>}
        </div>
        {!!r && v.travaux.length > 0 && r.manque.length > 0 && <div className="rounded-[18px] bg-[#FF9500]/15 p-4 text-sm"><p className="font-semibold flex items-center gap-1.5"><TriangleAlert size={15} />Il manque</p><ul className="mt-1 list-disc pl-5">{r.manque.map(m => <li key={m}>{m}</li>)}</ul>{v.adresse && v.lat == null && <Button className="mt-2" icon={MapPin} onClick={localiser}>Localiser l'adresse</Button>}</div>}
        <Button kind="primary" icon={Calculator} className="w-full !py-3" disabled={busy || !r?.postes.length} onClick={creer}>Créer le devis détaillé</Button>
        <p className={`text-xs ${MUTED} px-1`}>Prix et rendements : la grille du simulateur de ton site. Tout reste modifiable, ligne par ligne, avant de passer dans Henrri.</p>
      </aside>
    </div>
  );
}

function Choix({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><p className={`text-xs font-medium ${MUTED} mb-1`}>{label}</p>{children}</div>;
}
