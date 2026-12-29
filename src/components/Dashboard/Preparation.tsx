import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BellPlus, Calculator, CalendarOff, Check, Copy, Mail, Map, Megaphone, Phone, ReceiptEuro, ShoppingCart, Wrench, X, type LucideIcon } from 'lucide-react';
import type { Chantier } from '../../types';
import type { Materiel } from '../../types/materiel';
import type { Chiffrage } from '../../lib/chiffrage';
import { calculer } from '../../lib/chiffrage';
import { versVisite } from '../../lib/devisAuto';
import { analyser, type Analyse, type Intention } from '../../lib/assistant';
import { cleClient, nomClient, type Client } from '../../lib/clients';
import { caDe, lignesFactures, plusJours } from '../../lib/factures';
import { computeBilling } from '../../lib/billing';
import { joursReleve } from '../../lib/releve';
import { CHANTIER_TYPES } from '../../lib/constants';
import { loadSuiviConfig } from '../../lib/suiviConfig';
import { mailto } from '../../lib/print';
import { useRelances } from '../../hooks/useRelances';
import { useMateriel } from '../../hooks/useMateriel';
import { usePosts } from '../../hooks/usePosts';
import { useChiffrages, useSaisies, useSessionsDe } from '../../hooks/useMetier';
import { attempt, Badge, Button, eur, MUTED, num, toast, toastError, type Tone } from '../ui/kit';

export interface Contexte { chantiers: Chantier[]; clients: Client[]; materiel: Materiel[]; today: string }
export const CE_QUI_EST_PRET: Record<Intention, string> = { facture: 'Facture', paiement: 'Relance de paiement', devis: 'Devis', rappel: 'Rappel', reparation: 'Réparation', achat: 'Achat', post: 'Post', conge: 'Absence', suivi: 'Suivi GPS' };
const fr = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function Carte({ icon, tone, titre, lignes, manque = [], children }: { icon: LucideIcon; tone: Tone; titre: string; lignes: (string | false | undefined)[]; manque?: (string | false | undefined)[]; children: ReactNode }) {
  const m = manque.filter(Boolean);
  return (
    <div className="rounded-2xl bg-white/80 p-4">
      <p className="flex items-center gap-2.5 font-semibold text-[15px]"><Badge icon={icon} tone={tone} size={28} />{titre}</p>
      <ul className="mt-2 space-y-1 text-sm">{lignes.filter(Boolean).map((l, i) => <li key={i} className="flex gap-2"><Check size={15} className="text-[#14803A] mt-0.5 flex-shrink-0" />{l}</li>)}</ul>
      {m.length > 0 && <p className="mt-2 text-sm text-[#854700]"><b>Il manque :</b> {m.join(', ')}.</p>}
      <div className="flex flex-wrap gap-2 mt-3">{children}</div>
    </div>
  );
}

// What the app can prepare from a note. Every button is a choice of the patron: nothing is created or sent by itself.
export default function Preparation({ texte, ctx, onClose }: { texte: string; ctx: Contexte; onClose: () => void }) {
  const a = useMemo(() => analyser(texte, ctx), [texte, ctx]);
  const cartes = a.intentions.length ? a.intentions : (['rappel'] as Intention[]);
  return (
    <section aria-label="Préparation" className="rounded-[20px] bg-[#0A6CFF]/[0.08] p-3 space-y-2.5">
      <div className="flex items-start gap-2 px-1"><p className="flex-1 text-sm"><b>Préparé d'après ta note</b><span className={`block text-xs ${MUTED} line-clamp-2`}>« {texte} »</span></p><button onClick={onClose} aria-label="Fermer la préparation" className="p-1.5 text-[#56635D]"><X size={16} /></button></div>
      {!a.intentions.length && <p className={`text-sm px-1 ${MUTED}`}>Je n'ai pas reconnu de tâche précise. Tu peux au moins en faire un rappel.</p>}
      {cartes.map(i => i === 'facture' ? <Facture key={i} a={a} ctx={ctx} /> : i === 'paiement' ? <Paiement key={i} a={a} ctx={ctx} /> : i === 'devis' ? <Devis key={i} a={a} texte={texte} />
        : i === 'reparation' || i === 'achat' ? <Atelier key={i} a={a} texte={texte} achat={i === 'achat'} /> : i === 'post' ? <Publication key={i} a={a} />
          : i === 'conge' ? <Conge key={i} a={a} ctx={ctx} texte={texte} /> : i === 'suivi' ? <Suivi key={i} a={a} /> : <Rappel key={i} a={a} texte={texte} ctx={ctx} />)}
    </section>
  );
}

function Facture({ a, ctx }: { a: Analyse; ctx: Contexte }) {
  const c = a.chantier;
  const sessions = useSessionsDe(useMemo(() => (c ? [c] : []), [c]))[c?.id ?? ''] ?? [];
  if (!c) return <Carte icon={ReceiptEuro} tone="indigo" titre="Facture" lignes={[]} manque={['le chantier, que je n\'ai pas reconnu dans la note']}><a href="#factures" className="text-sm font-semibold text-[#0A5BD6] py-2">Choisir dans la liste à facturer</a></Carte>;
  const f = c.facturation, b = computeBilling(c, sessions), detail = f?.factures ?? [], jours = joursReleve(sessions).length, h = b.heuresFaites;
  const total = f?.prorata ? b.facturable : Number(f?.montantTotal) || caDe(c);
  const deja = detail.length ? detail.reduce((x, y) => x + y.montant, 0) : c.factureFaite ? total : c.montantPaye ?? 0, reste = Math.round((total - deja) * 100) / 100;
  const ht = Math.round((reste / (1 + (f?.prorata?.tvaPct ?? 20) / 100)) * 100) / 100;
  const client = nomClient(c), fiche = ctx.clients.find(x => x.cle === cleClient(client ?? ''))?.fiche;
  const copie = [`Client : ${client ?? 'à compléter'}`, fiche?.adresse, fiche?.siret && `SIRET ${fiche.siret}`, `Objet : ${detail.length ? 'Solde, ' : ''}${c.nom}`, h > 0 && `Travaux réalisés : ${jours} jours sur place, ${num(h, 2)} heures`, `Montant TTC : ${eur(reste, 2)}`, `Soit HT, avec TVA à ${num(f?.prorata?.tvaPct ?? 20, 1)} % : ${eur(ht, 2)}`, deja > 0 && `Déjà facturé ou reçu : ${eur(deja, 2)} sur ${eur(total, 2)}`].filter(Boolean).join('\n');
  return (
    <Carte icon={ReceiptEuro} tone="indigo" titre={`Facture ${c.nom}`}
      lignes={[client && `Client : ${client}`, h > 0 && `${jours} jours sur place, ${num(h, 1)} heures enregistrées`, total > 0 && `${eur(total, 2)} TTC au total, ${eur(deja, 2)} déjà facturés ou reçus`, reste > 0 && `Reste à facturer : ${eur(reste, 2)} TTC`]}
      manque={[!client && 'le client', client && !fiche?.adresse && 'son adresse (dans Clients)', !(total > 0) && 'le prix du chantier', h > 0 && !f?.prorata && !!f?.montantTotal && 'la confirmation du mode de prix : si le devis est au prorata des heures, règle-le dans Suivi, Facturation, avant de facturer']}>
      {reste > 0 ? <><Button kind="primary" icon={ReceiptEuro} onClick={() => { location.hash = `factures/${c.id}`; }}>Ouvrir la facture</Button><Button icon={Copy} onClick={() => navigator.clipboard.writeText(copie).then(() => toast('Copié, à coller dans Henrri'), () => toastError('Copie refusée par le navigateur'))}>Copier pour Henrri</Button></>
        : total > 0 ? <p className={`text-sm ${MUTED}`}>Tout est déjà facturé.</p> : <Button onClick={() => { location.hash = `planning/${c.id}`; }}>Compléter le chantier</Button>}
    </Carte>
  );
}

function Paiement({ a, ctx }: { a: Analyse; ctx: Contexte }) {
  const l = lignesFactures(ctx.chantiers, ctx.today).filter(x => x.statut !== 'payee' && (a.chantier ? x.chantier.id === a.chantier.id : a.client ? cleClient(nomClient(x.chantier) ?? '') === a.client.cle : false));
  return (
    <Carte icon={ReceiptEuro} tone="red" titre="Relance de paiement" lignes={l.map(x => `${x.chantier.nom} : ${eur(x.reste, 2)} dus, facture du ${x.facture.date.split('-').reverse().join('/')}`)} manque={[!l.length && 'une facture impayée à ce nom']}>
      <Button kind="primary" onClick={() => { location.hash = 'factures'; }}>{l.length ? 'Voir le texte de relance' : 'Ouvrir les factures'}</Button>
    </Carte>
  );
}

function Devis({ a, texte }: { a: Analyse; texte: string }) {
  const { items } = useChiffrages();
  const last = [...items].sort((x, y) => y.majLe.localeCompare(x.majLe))[0], q = a.quantites;
  const type = a.type ?? a.chantier?.type ?? 'curage_aspiration', now = new Date().toISOString(), client = a.client?.nom ?? a.qui;
  const methode = q.jours ? 'temps' : q.surfaceM2 && q.epaisseurM ? 'volume' : q.surfaceM2 && !a.methode ? 'surface' : a.methode ?? 'volume';
  const c: Omit<Chiffrage, 'id'> = {
    nom: a.chantier?.nom ?? `${CHANTIER_TYPES[type].label}${client ? ` ${client}` : ''}`, client, type, statut: 'brouillon', creeLe: now, majLe: now, methode, surfaceM2: q.surfaceM2 ?? a.chantier?.surface, epaisseurM: q.epaisseurM, lineaireM: q.lineaireM, joursDirects: q.jours,
    // a daily output only makes sense for the same kind of work
    rendement: last?.type === type && last.methode === methode ? last.rendement : undefined, imprevusPct: last?.imprevusPct ?? 10, heuresVendues: last?.heuresVendues ?? 7, heuresReelles: last?.heuresReelles ?? 9, prixJourHT: last?.type === type ? last.prixJourHT : undefined,
    lignes: last?.lignes ?? [{ id: 'mob', libelle: 'Mobilisation et démobilisation du matériel', montantHT: 0 }], tvaPct: 20, facturation: last?.facturation ?? 'prorata', personnes: last?.personnes ?? 1, coutHeure: last?.coutHeure, note: `D'après la note : ${texte}`,
  };
  const r = calculer({ ...c, id: '' });
  return (
    <Carte icon={Calculator} tone="orange" titre={`Devis ${c.nom}`}
      lignes={[client && `Client : ${client}`, `Travaux : ${CHANTIER_TYPES[type].label}`, !!r.quantite && `Quantité : ${num(r.quantite)} ${r.unite}`, r.jours > 0 && `${num(r.jours, 1)} journées, ${num(r.heures, 1)} heures`, r.prestationHT > 0 && `Environ ${eur(r.totalHT)} HT avec tes derniers tarifs`]}
      manque={[!client && 'le client', methode !== 'temps' && !r.quantite && (methode === 'volume' ? 'la surface et l\'épaisseur' : methode === 'lineaire' ? 'la longueur' : 'la surface'), methode !== 'temps' && !c.rendement && 'le rendement par jour', !c.prixJourHT && 'le prix de la journée']}>
      <Button kind="primary" icon={Calculator} onClick={() => versVisite(`${client ? `Client : ${client}\n` : ''}${texte}`)}>Préparer le devis détaillé</Button>
    </Carte>
  );
}

function Rappel({ a, texte, ctx }: { a: Analyse; texte: string; ctx: Contexte }) {
  const { items, add } = useRelances();
  const qui = a.client?.nom ?? a.qui ?? a.chantier?.nom, sujet = texte.replace(/\s+/g, ' ').trim().slice(0, 120), date = a.date ?? plusJours(ctx.today, 1), tel = a.client?.fiche?.tel, email = a.client?.fiche?.email;
  const fait = items.some(r => r.sujet === sujet && r.statut !== 'fait');
  return (
    <Carte icon={BellPlus} tone="purple" titre={qui ? `Rappel : ${qui}` : 'Rappel'} lignes={[`Pour ${fr(date)}${a.date ? '' : ' (aucune date dans la note)'}`, tel && `Téléphone : ${tel}`]} manque={[!!qui && !tel && 'le numéro de téléphone (dans Clients)']}>
      <Button kind="primary" icon={fait ? Check : BellPlus} disabled={fait} onClick={() => attempt(() => add({ client: qui ?? 'Note', sujet, dateRappel: date, statut: 'a_faire', creeLe: new Date().toISOString() }), 'Rappel créé')}>{fait ? 'Rappel créé' : 'Créer le rappel'}</Button>
      {tel && <a href={`tel:${tel.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-black/[0.06]"><Phone size={15} />Appeler</a>}
      {email && <a href={mailto(email, a.chantier?.nom ?? '', 'Bonjour,\n\n\n\nCordialement,\nETS Vandaele Marcel et Fils')} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-black/[0.06]"><Mail size={15} />Écrire</a>}
    </Carte>
  );
}

function Atelier({ a, texte, achat }: { a: Analyse; texte: string; achat: boolean }) {
  const { items, update } = useMateriel();
  const m = items.find(x => x.id === a.engin?.id), t = texte.replace(/\s+/g, ' ').trim(), fait = !!m?.taches.some(x => x.texte === t);
  const objet = t.replace(/^(commander|acheter|racheter|trouver)\s+/i, ''), deja = m?.taches.filter(x => !x.fait) ?? [];
  const mail = `Bonjour,\n\nNous recherchons : ${objet}.\n${m ? `\nVéhicule ou engin : ${[m.marque, m.modele, m.annee].filter(Boolean).join(' ') || m.nom}\n${Object.entries(m.specs ?? {}).filter(([k]) => /moteur|serie|série|immat|puissance/i.test(k)).map(([k, v]) => `${k} : ${v}`).join('\n')}\n` : ''}\nPouvez-vous nous indiquer votre prix, la disponibilité et le délai de livraison ?\n\nCordialement,\nETS Vandaele Marcel et Fils`.replace(/\n{3,}/g, '\n\n');
  return (
    <Carte icon={achat ? ShoppingCart : Wrench} tone="gray" titre={achat ? `Achat : ${objet}` : `Réparation${m ? ` : ${m.nom}` : ''}`}
      lignes={[m && `Engin reconnu : ${m.nom}${m.annee ? `, ${m.annee}` : ''}`, deja.length > 0 && `Déjà noté sur cet engin : ${deja.map(x => x.texte).join(', ')}`, achat && 'Demande de prix rédigée pour ton fournisseur']} manque={[!m && 'l\'engin, que je n\'ai pas reconnu']}>
      {achat && <a href={mailto('', `Demande de prix : ${objet}`, mail)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold bg-[#0A6CFF] text-white"><Mail size={15} />Ouvrir la demande de prix</a>}
      {m ? <Button kind={achat ? 'plain' : 'primary'} icon={fait ? Check : Wrench} disabled={fait} onClick={() => attempt(() => update(m.id, { taches: [...m.taches, { id: crypto.randomUUID(), texte: t, bloquant: false, fait: false }] }), `Ajouté à ${m.nom}`)}>{fait ? 'Dans la liste de l\'engin' : 'Ajouter à la liste de l\'engin'}</Button> : <Button onClick={() => { location.hash = 'materiel'; }}>Choisir l'engin</Button>}
    </Carte>
  );
}

function Publication({ a }: { a: Analyse }) {
  const { add } = usePosts();
  const c = a.chantier, texte = c ? `Chantier de ${CHANTIER_TYPES[c.type].label.toLowerCase()}${c.lieu ? ` à ${c.lieu}` : ''}.\n\n[Ce qu'on voit sur la photo, le résultat.]\n\nUn étang, un fossé ou des berges à remettre en état ? Contactez-nous : curagevandaele.fr\n\n#travaux #zoneshumides #Vandaele` : '[Ton texte]\n\n#travaux #zoneshumides #Vandaele';
  return (
    <Carte icon={Megaphone} tone="pink" titre={`Post${c ? ` : ${c.nom}` : ''}`} lignes={['Texte de départ rédigé, avec les mots-clés']} manque={['la photo', !c && 'le chantier']}>
      <Button kind="primary" icon={Megaphone} onClick={async () => { if (await attempt(() => add({ texte, plateformes: ['Facebook', 'Instagram'], date: a.date, statut: 'brouillon', creeLe: new Date().toISOString() }), 'Brouillon créé')) location.hash = 'gestion/reseaux'; }}>Créer le brouillon</Button>
    </Carte>
  );
}

function Conge({ a, ctx, texte }: { a: Analyse; ctx: Contexte; texte: string }) {
  const { items, add } = useSaisies();
  const [nom, setNom] = useState('Salarié');
  useEffect(() => { loadSuiviConfig().then(c => { if (c.salarieName) setNom(c.salarieName); }); }, []);
  const date = a.date ?? ctx.today, type = /malad/i.test(texte) ? 'maladie' as const : 'conge' as const, fait = items.some(s => s.date === date && s.type === type);
  return (
    <Carte icon={CalendarOff} tone="teal" titre={type === 'maladie' ? 'Arrêt maladie' : 'Congé'} lignes={[`${nom}, ${fr(date)}, 7 heures`]} manque={[!a.date && 'le jour, j\'ai mis aujourd\'hui']}>
      <Button kind="primary" icon={Check} disabled={fait} onClick={() => attempt(() => add({ personne: nom, date, heures: 7, type, note: texte.slice(0, 80) }), 'Ajouté à la feuille d\'heures')}>{fait ? 'Dans la feuille d\'heures' : 'Ajouter à la feuille d\'heures'}</Button>
      <Button onClick={() => { location.hash = 'heures'; }}>Ouvrir les heures</Button>
    </Carte>
  );
}

function Suivi({ a }: { a: Analyse }) {
  const c = a.chantier;
  const sessions = useSessionsDe(useMemo(() => (c ? [c] : []), [c]))[c?.id ?? ''] ?? [];
  return (
    <Carte icon={Map} tone="green" titre={`Emprise et volumes${c ? ` : ${c.nom}` : ''}`} lignes={[sessions.length > 0 && `${sessions.length} sessions GPS enregistrées, visuel 2D / 3D et rapport disponibles dans la fiche`]} manque={[!c && 'le chantier', !!c && !sessions.length && 'des sessions GPS sur ce chantier']}>
      <Button kind="primary" icon={Map} onClick={() => { location.hash = 'suivi'; }}>Ouvrir le suivi</Button>
    </Carte>
  );
}
