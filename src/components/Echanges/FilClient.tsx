import { useEffect, useRef, useState } from 'react';
import { Calculator, CalendarClock, Check, FileText, Globe, Mail, MessagesSquare, Paperclip, Phone, PhoneCall, Reply, StickyNote, Trash2, Users, type LucideIcon } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { oublierActivite, useBoites, useEchanges, useEnvois, useSuivis } from '../../hooks/useCourrier';
import type { CreerDevis } from '../../hooks/useCreerDevis';
import { calculer } from '../../lib/chiffrage';
import { distanceKm, lireDemande, normaliser, statutDe } from '../../lib/demandesSite';
import { estimationClient } from '../../lib/estimationDevis';
import { ETAPES, etatDe, fil, type Contact, type Genre, type Ligne, type Suivi } from '../../lib/filClient';
import { proposer } from '../../lib/reponseClient';
import Apercu from '../Site/Apercu';
import Compte48 from '../Site/Compte48';
import Recontact from '../Site/Recontact';
import FicheSite from '../Site/FicheSite';
import Segmented from '../ui/Segmented';
import { attempt, Button, eur, FIELD, MUTED, Pill, Sheet, toastError } from '../ui/kit';
import Redaction from './Redaction';

const ICONE: Record<Ligne['genre'], LucideIcon> = { demande: Globe, mail: Mail, devis: Calculator, appel: PhoneCall, visite: Users, note: StickyNote }, GENRES: { value: Genre; label: string }[] = [{ value: 'appel', label: 'Appel' }, { value: 'visite', label: 'Visite' }, { value: 'note', label: 'Note' }];
const quand = (le: string) => (le ? format(parseISO(le), 'EEE d MMM yyyy, HH:mm', { locale: fr }) : ''), T = 'text-[13px] font-bold mb-2';
const site = (id: string, statut: string) => import('../../lib/siteVitrine').then(m => m.changerDemande(id, { statut }));

// Everything about one customer: what was said, where it stands, and the next answer ready to send
export default function FilClient({ c, devis, ecrire = false, onClose }: { c: Contact; devis?: CreerDevis; ecrire?: boolean; onClose: () => void }) {
  const { items: suivis, add, update } = useSuivis(), { items: envois } = useEnvois(), courrier = useBoites(), s = suivis.find(x => x.id === c.suivi?.id || x.reperes.some(r => c.reperes.includes(r))), k: Contact = { ...c, suivi: s, reperes: [...new Set([...c.reperes, ...(s?.reperes ?? [])])], mail: c.mail || s?.reperes.find(r => r.includes('@')) };
  const { mails, manque, err, enCours, relire } = useEchanges(k.mail), [now] = useState(() => new Date()), etat = etatDe(k, now, {}, envois, mails), lignes = fil(k, mails, envois);
  const [vue, setVue] = useState<'fil' | 'fiche'>('fil'), [redige, setRedige] = useState(ecrire), [ouverte, setOuverte] = useState<string | null>(null), [saisie, setSaisie] = useState(false), [genre, setGenre] = useState<Genre>('appel'), [texte, setTexte] = useState(''), [quoi, setQuoi] = useState(''), [le, setLe] = useState(''), [adresse, setAdresse] = useState('');
  const bas = useRef<HTMLDivElement>(null); useEffect(() => { const e = bas.current; if (e) e.scrollTop = e.scrollHeight; }, [lignes.length, vue, redige]);
  // The follow-up record is created with the first thing noted
  const garder = (p: Partial<Suivi>) => { const majLe = new Date().toISOString(); return s ? update(s.id, { ...p, majLe, reperes: p.reperes ?? k.reperes }) : add({ nom: k.nom, reperes: k.reperes, majLe, ...p }); };
  const d = k.demandes[0], l = d && lireDemande(d), e = d && estimationClient(d), st = d && statutDe(d), fiche = k.demandes.find(x => x.id === ouverte), q = [...k.devis].sort((a, b) => b.creeLe.localeCompare(a.creeLe))[0], recus = mails.filter(m => m.sens === 'recu'), dernier = recus.at(-1);
  const modeles = proposer({ demande: d, recus: lignes.filter(x => x.genre === 'mail' && x.sens === 'recu').map(x => x.texte ?? ''), photos: recus.some(m => m.pieces.some(x => /\.(jpe?g|png|heic|webp)$/i.test(x))), attend: etat.etape === 'relancer' || etat.etape === 'devis' || etat.etape === 'attente', joursSansReponse: etat.jours, dejaEcrit: !!etat.envoye, signature: courrier.signature, devis: q && { nom: q.nom, numero: q.numero, envoyeLe: q.envoyeLe, fait: q.statut !== 'brouillon' || calculer(q).totalTTC > 0 } });
  const noter = async () => { if (await attempt(() => garder({ evenements: [...(s?.evenements ?? []), { id: crypto.randomUUID(), le: new Date().toISOString(), genre, texte: texte.trim() }] }), 'Noté')) { setTexte(''); setSaisie(false); if (genre !== 'note' && d && ['nouveau', 'a_traiter'].includes(st!)) site(d.id, 'contacte').catch(() => undefined); } };
  const clore = (x?: 'gagne' | 'perdu') => attempt(async () => { await garder({ clos: x, prochaine: undefined }); if (d) await site(d.id, x === 'gagne' ? 'chantier_gagne' : x === 'perdu' ? 'sans_suite' : 'contacte'); }, x ? 'Enregistré' : 'Suivi repris');
  const fermerFiche = () => setOuverte(null);
  const infos = (
    <div className="space-y-5">
      {d && l?.recontact && <Recontact d={d} demander />}
      {etat.delai && <Compte48 recue={etat.delai} />}
      <section><h3 className={T}>Coordonnées</h3><div className="space-y-2 text-sm">{k.tel && <a href={`tel:${k.tel.replace(/[^\d+]/g, '')}`} className="flex items-center gap-2 font-semibold"><Phone size={15} />{k.tel}</a>}{k.mail ? <p className="flex items-center gap-2 break-all"><Mail size={15} className="flex-shrink-0" />{k.mail}</p> : <form className="flex gap-2" onSubmit={async x => { x.preventDefault(); const m = normaliser(adresse); if (!m.includes('@')) { toastError('Cette adresse n\'est pas complète.'); return; } if (await attempt(() => garder({ reperes: [...k.reperes, m] }), 'Mail ajouté')) setAdresse(''); }}><input type="email" value={adresse} onChange={x => setAdresse(x.target.value)} placeholder="Mail du client" aria-label="Mail du client" className={FIELD} /><Button type="submit" disabled={!adresse.includes('@')}>OK</Button></form>}{l?.lieu && <p className={MUTED}>{l.lieu}</p>}</div></section>
      <section><h3 className={T}>Prochaine étape</h3>{s?.prochaine ? <div className="rounded-2xl bg-[#D3E4FF]/60 p-3 text-sm"><p className="font-semibold">{s.prochaine.quoi}</p><p>{format(parseISO(s.prochaine.le), 'EEEE d MMMM', { locale: fr })}</p><Button className="mt-2" icon={Check} onClick={() => attempt(() => garder({ prochaine: undefined, evenements: [...(s.evenements ?? []), { id: crypto.randomUUID(), le: new Date().toISOString(), genre: /visite|voir|rendez/i.test(s.prochaine!.quoi) ? 'visite' : /appel/i.test(s.prochaine!.quoi) ? 'appel' : 'note', texte: `${s.prochaine!.quoi} : fait` }] }), 'Fait')}>C'est fait</Button></div>
        : <form className="space-y-2" onSubmit={async x => { x.preventDefault(); if (await attempt(() => garder({ prochaine: { le, quoi: quoi.trim() } }), 'Prévu')) { setQuoi(''); setLe(''); } }}><input list="etapes-client" value={quoi} onChange={x => setQuoi(x.target.value)} placeholder="Visite, appel, envoi du devis…" aria-label="Prochaine étape" className={FIELD} /><datalist id="etapes-client">{['Visite sur place', 'Appeler', 'Envoyer le devis', 'Relancer'].map(x => <option key={x} value={x} />)}</datalist><div className="flex gap-2"><input type="date" aria-label="Date" value={le} onChange={x => setLe(x.target.value)} className={FIELD} /><Button type="submit" icon={CalendarClock} disabled={!quoi.trim() || !le}>Prévoir</Button></div></form>}</section>
      {d && l && (l.faits.length > 0 || l.lat != null || k.demandes.length > 1) && <section><h3 className={T}>{k.demandes.length > 1 ? `${k.demandes.length} demandes` : 'La demande'}</h3>{l.lat != null && l.lng != null && <div className="relative h-32 rounded-2xl overflow-hidden bg-[#DDE9E4] mb-2"><Apercu d={d} lat={l.lat} lng={l.lng} /></div>}
        <dl className="text-sm space-y-1">{l.faits.filter(([x]) => x !== 'Prix vu par le client' && x !== 'Lieu' && x !== 'Veut être recontacté').map(([x, v]) => <div key={x} className="flex gap-3"><dt className={`w-28 flex-shrink-0 ${MUTED}`}>{x}</dt><dd className="font-medium min-w-0 break-words">{v}</dd></div>)}{l.lat != null && <div className="flex gap-3"><dt className={`w-28 flex-shrink-0 ${MUTED}`}>Distance</dt><dd className="font-medium">{distanceKm(l.lat, l.lng!)} km à vol d'oiseau</dd></div>}{e && <div className="flex gap-3"><dt className={`w-28 flex-shrink-0 ${MUTED}`}>Prix vu</dt><dd className="font-semibold tabular-nums">{eur(Math.round(e.min))} à {eur(Math.round(e.max))} {e.ttc ? 'TTC' : 'HT'}</dd></div>}</dl>
        {d.donnees.type === 'estimation' && <Button className="mt-2.5" icon={FileText} onClick={() => setOuverte(d.id)}>Fiche complète</Button>}</section>}
      <section><h3 className={T}>Devis</h3>{k.devis.length > 0 ? <ul className="space-y-1.5">{k.devis.map(x => <li key={x.id}><a href={`#devis/${x.id}`} className="flex items-baseline gap-3 text-sm rounded-xl bg-black/[0.04] hover:bg-black/[0.07] px-3 py-2"><span className="flex-1 min-w-0 truncate font-medium">{x.nom || 'Sans nom'}</span><b className="tabular-nums">{eur(calculer(x).totalTTC)}</b></a></li>)}</ul> : d && l?.chiffrable && devis ? <Button icon={Calculator} disabled={devis.busy} onClick={() => devis.depuisDemande(d)}>{devis.busy ? 'Calcul…' : 'Faire le devis'}</Button> : <p className={`text-sm ${MUTED}`}>Aucun devis.</p>}</section>
      <section><h3 className={T}>Résultat</h3><div className="flex flex-wrap gap-2">{etat.etape === 'gagne' || etat.etape === 'perdu' ? <Button onClick={() => clore()}>Reprendre le suivi</Button> : <><Button onClick={() => clore('gagne')}>Gagné</Button><Button onClick={() => clore('perdu')}>Sans suite</Button></>}</div></section>
    </div>);
  return (
    <Sheet size="full" title={k.nom} icon={MessagesSquare} tone="teal" onClose={onClose}>
      {fiche && <FicheSite d={fiche} devis={devis} onClose={fermerFiche} onIllisible={() => { fermerFiche(); toastError('La fiche du site ne s\'ouvre pas. Vérifie la connexion.'); }} />}
      <div className="h-full flex flex-col">
        <div className="flex-shrink-0 flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 border-b border-black/[0.07]"><Pill tone={ETAPES[etat.etape].ton}>{ETAPES[etat.etape].nom}</Pill>{d && l?.recontact && etat.etape !== 'estimation' && <Recontact d={d} />}{etat.delai && <span className="lg:hidden"><Compte48 mini recue={etat.delai} /></span>}<p className="text-sm flex-1 min-w-[150px]">{enCours ? 'Lecture des mails…' : etat.phrase}</p><span className="lg:hidden"><Segmented light value={vue} onChange={setVue} options={[{ value: 'fil', label: 'Échanges' }, { value: 'fiche', label: 'Fiche' }]} /></span></div>
        <div className="flex-1 min-h-0 flex">
          <div className={`flex-1 min-w-0 flex-col ${vue === 'fil' ? 'flex' : 'hidden lg:flex'}`}>
            <div ref={bas} className={`flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 ${redige ? 'hidden sm:block' : ''}`}>
              {(err || manque.length > 0) && <p className="text-[13px] rounded-2xl bg-[#FF9500]/15 px-3.5 py-2.5 mb-3">{err ? `Mails non lus : ${err}` : `Boîte non lue : ${manque.join(', ')}`} <button type="button" onClick={relire} className="font-semibold text-[#0A4FC0]">Réessayer</button></p>}
              {!lignes.length && !enCours && <p className={`text-sm text-center py-10 ${MUTED}`}>Aucun échange pour l'instant.</p>}
              <ol className="space-y-3">{lignes.map(x => <Bulle key={x.id} x={x} onDemande={x.demande?.donnees.type === 'estimation' ? () => setOuverte(x.demande!.id) : undefined} onEffacer={s?.evenements?.some(y => y.id === x.id) ? () => attempt(() => garder({ evenements: s.evenements!.filter(y => y.id !== x.id) }), 'Effacé') : undefined} />)}</ol>
            </div>
            <div className={`flex-shrink-0 border-t border-black/[0.07] bg-white/70 px-4 sm:px-6 py-3 pb-[max(14px,env(safe-area-inset-bottom))] overflow-y-auto ${redige ? 'max-h-full sm:max-h-[72%]' : ''}`}>
              {redige && k.mail ? <Redaction key={`${k.mail}${enCours}${courrier.signature}`} cle={k.cle} mail={k.mail} modeles={modeles} reponseA={dernier?.messageId} courrier={courrier} onFermer={() => setRedige(false)} onEnvoye={() => { setRedige(false); oublierActivite(); relire(); if (d && ['nouveau', 'a_traiter'].includes(st!)) site(d.id, 'contacte').catch(() => undefined); }} />
                : saisie ? <div className="space-y-2.5"><Segmented light value={genre} onChange={setGenre} options={GENRES} /><textarea autoFocus value={texte} onChange={x => setTexte(x.target.value)} aria-label="Ce qui s'est dit" placeholder="Ce qui s'est dit, ce qui est convenu" className={`${FIELD} min-h-[90px]`} /><div className="flex gap-2 justify-end"><Button onClick={() => setSaisie(false)}>Annuler</Button><Button kind="primary" disabled={!texte.trim()} onClick={noter}>Enregistrer</Button></div></div>
                  : <div className="flex flex-wrap items-center gap-2"><Button kind="primary" icon={Reply} disabled={!k.mail || enCours} onClick={() => setRedige(true)}>{etat.etape === 'relancer' ? 'Relancer' : etat.envoye ? 'Écrire' : 'Répondre'}</Button><Button icon={StickyNote} onClick={() => setSaisie(true)}>Noter un appel</Button>{k.tel && <a href={`tel:${k.tel.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/[0.06] text-sm font-semibold"><Phone size={15} />Appeler</a>}{!k.mail && <p className={`text-xs ${MUTED}`}>Ajoute son mail dans la fiche pour lui écrire.</p>}</div>}
            </div>
          </div>
          <aside className={`lg:w-[340px] lg:flex-none lg:border-l border-black/[0.07] overflow-y-auto px-5 py-4 ${vue === 'fiche' ? 'flex-1' : 'hidden lg:block'}`}>{infos}</aside>
        </div>
      </div>
    </Sheet>
  );
}

function Bulle({ x, onDemande, onEffacer }: { x: Ligne; onDemande?: () => void; onEffacer?: () => void }) {
  const [tout, setTout] = useState(false), I = ICONE[x.genre], long = (x.texte?.length ?? 0) > 480, moi = x.sens === 'envoye';
  if (x.sens === 'interne') return <li className="flex items-start gap-2.5 text-[13px] px-1 py-0.5"><I size={15} className={`mt-0.5 flex-shrink-0 ${MUTED}`} /><p className="flex-1 min-w-0"><b className="font-semibold">{x.lien ? <a href={x.lien} className="text-[#0A4FC0]">{x.titre}</a> : x.titre}</b> <span className={MUTED}>{quand(x.le)}</span>{x.texte && <span className="block whitespace-pre-wrap break-words">{x.texte}</span>}</p>{onEffacer && <button type="button" onClick={onEffacer} aria-label={`Effacer : ${x.texte}`} className={`w-8 h-8 flex items-center justify-center rounded-full hover:bg-black/[0.06] ${MUTED}`}><Trash2 size={14} /></button>}</li>;
  return (
    <li className={`flex ${moi ? 'justify-end' : ''}`}><div className={`max-w-[92%] sm:max-w-[78%] rounded-[20px] px-4 py-3 ${moi ? 'bg-[#D5ECEA] rounded-br-md' : 'bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,.06)] rounded-bl-md'}`}>
      <p className={`text-xs flex items-center gap-1.5 ${MUTED}`}><I size={13} className="flex-shrink-0" />{moi ? 'Toi' : 'Le client'}, {quand(x.le)}</p><p className="font-semibold text-sm mt-1 break-words">{x.titre}</p>
      {x.texte && <p className="text-sm leading-relaxed whitespace-pre-wrap break-words mt-1">{long && !tout ? `${x.texte.slice(0, 420).trimEnd()}…` : x.texte}</p>}
      {(long || onDemande) && <div className="flex gap-4 mt-1.5 text-[13px] font-semibold text-[#0A4FC0]">{long && <button type="button" onClick={() => setTout(y => !y)}>{tout ? 'Réduire' : 'Lire la suite'}</button>}{onDemande && <button type="button" onClick={onDemande}>Voir la fiche</button>}</div>}
      {!!x.pieces?.length && <p className={`text-xs mt-2 flex items-start gap-1.5 ${MUTED}`}><Paperclip size={13} className="flex-shrink-0 mt-px" />{x.pieces.join(', ')}</p>}
    </div></li>
  );
}
