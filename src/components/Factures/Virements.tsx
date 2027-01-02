import { useState } from 'react';
import { ArrowDownLeft, Check, Landmark, Search, X } from 'lucide-react';
import type { useBanque } from '../../hooks/useBanque';
import { libre, resteApres, titreOp, type Op } from '../../lib/banque';
import { cleClient } from '../../lib/clients';
import type { LigneFacture } from '../../lib/factures';
import { Button, eur, FIELD, MUTED } from '../ui/kit';

type O = ReturnType<typeof useBanque>;
const jour = (d: string) => d.split('-').reverse().join('/'), maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// One question at a time: did this transfer pay this invoice?
export function VirementAConfirmer({ o, compact = false }: { o: O; compact?: boolean }) {
  const p = o.propositions[0]; if (!p) return null;
  const n = o.propositions.length, l = p.lignes[0], reste = resteApres(p), petit = reste > l.reste * 0.1, b = compact ? '!px-3 !py-1 !text-[13px]' : '';
  return (
    <div data-actif className={compact ? 'mt-2 rounded-xl bg-white/65 px-3 py-2 cursor-default' : 'ui-card rounded-[18px] px-4 py-3.5'}>
      {!compact && <p className="text-sm font-bold mb-2 flex items-center gap-2"><Landmark size={15} />C'est ce virement-là ?{n > 1 && <a href="#banque/pointer" className="ml-auto text-[13px] font-semibold text-[#0A5BD6]">Voir les {n}</a>}</p>}
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className={`font-semibold truncate ${compact ? 'text-[13px]' : 'text-[15px]'}`}>{compact ? 'Payé ? ' : ''}{p.lignes.map(x => x.chantier.nom).join(' et ')}</p>
        {!compact && <p className={`text-xs ${MUTED}`}>{l.aFaire ? `Chantier fini le ${jour(l.facture.date)}, facture pas encore notée` : p.lignes.map(x => `Facture ${x.facture.numero ?? ''} du ${jour(x.facture.date)}, ${eur(x.reste, 2)}`).join(' et ')}</p>}
        <p className={compact ? `text-xs truncate ${MUTED}` : 'text-sm mt-1.5 break-words'}><ArrowDownLeft size={13} className="inline mr-1 text-[#14602A]" />{titreOp(p.op, o.noms)}, le {jour(p.op.d)}</p>{!compact && <p className="text-xs font-semibold text-[#8A4B00] mt-0.5">{maj(p.pourquoi)}</p>}</div>
        <b className={`tabular-nums whitespace-nowrap text-[#14602A] ${compact ? 'text-[13px]' : ''}`}>{eur(p.op.m, 2)}</b></div>
      <div className="flex flex-wrap items-center gap-1.5 mt-2"><Button kind={petit ? 'plain' : 'primary'} icon={Check} className={`${b} ${petit ? 'order-1' : ''}`} onClick={() => o.accepter([p])}>{reste ? 'Oui, soldée' : 'Oui'}</Button>{reste > 0 && <Button kind={petit ? 'primary' : 'plain'} className={b} onClick={() => o.relier(p.op, l)}>{compact ? 'Acompte' : `Oui, acompte : reste ${eur(reste, 2)}`}</Button>}<Button className={`${b} order-2`} onClick={() => o.refuser(p)}>Non</Button>{compact && n > 1 && <a href="#banque/pointer" className="order-3 ml-auto text-[13px] font-semibold text-[#0A5BD6]">Voir les {n}</a>}</div>
    </div>
  );
}

const LIGNE = 'w-full text-left flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition';
export function LigneVirement({ op, o, detail, choisi, onClick }: { op: Op; o: O; detail?: string; choisi?: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={!!choisi} onClick={onClick} className={`${LIGNE} ${choisi ? 'bg-[#CDF2D3]' : 'bg-black/[0.05] hover:bg-black/[0.09]'}`}><span className="flex-1 min-w-0"><b className="block text-[15px] truncate">{titreOp(op, o.noms)}</b><span className={`block text-xs ${MUTED}`}>{jour(op.d)}{detail ? `. ${maj(detail)}` : ''}</span></span><b className="tabular-nums whitespace-nowrap">{eur(op.m, 2)}</b>{choisi && <Check size={16} className="text-[#14602A]" />}</button>;
}

// On an invoice: the transfer that paid it, or the closest ones, or any transfer received
export function QuelVirement({ l, o }: { l: LigneFacture; o: O }) {
  const [tous, setTous] = useState(false), [q, setQ] = useState(''), [choix, setChoix] = useState<Op | null>(null);
  if (o.etat === 'sans_cle' || l.facture.montant <= 0) return null;
  const lie = o.b.ops.find(x => x.f?.includes(l.key)), ancien = lie ? undefined : o.b.ops.find(x => o.anciennes.get(x.i) === l.key), recu = lie ?? ancien, titre = <h3 className="text-sm font-bold mb-2 flex items-center gap-2"><Landmark size={15} />{recu ? 'Payée par ce virement' : 'Quel virement l\'a payée ?'}</h3>;
  if (recu) return <section className="mt-5">{titre}<div className={`${LIGNE} bg-[#CDF2D3]`}><span className="flex-1 min-w-0"><b className="block text-[15px] truncate">{titreOp(recu, o.noms)}</b><span className="block text-xs">{jour(recu.d)}{recu.a ? '. Retrouvé automatiquement' : ''}</span></span><b className="tabular-nums whitespace-nowrap">{eur(recu.m, 2)}</b></div><Button className="mt-2" icon={X} onClick={() => o.delier(recu, l)}>Ce n'est pas lui</Button></section>;
  const du = l.statut === 'payee' ? l.facture.montant : l.reste, cands = o.pour(l).slice(0, 4), k = cleClient(q), dernier = o.b.ops.reduce((a, x) => (x.d > a ? x.d : a), '');
  const autres = tous ? o.b.ops.filter(x => libre(x, l, o.anciennes) && cleClient(`${x.l} ${titreOp(x, o.noms)} ${x.m.toFixed(2)}`).includes(k)).sort((a, b) => Math.abs(a.m - du) - Math.abs(b.m - du)).slice(0, 40) : [];
  const prendre = (x: Op) => { if (resteApres({ op: x, lignes: [l] }) > 0) setChoix(x); else o.relier(x, l); };
  return (
    <section className="mt-5">{titre}
      {!o.b.ops.length ? <p className="text-sm"><a href="#banque" className="font-semibold text-[#0A5BD6]">Ajoute un relevé dans Banque</a> pour retrouver le paiement.</p> : <>
        {choix ? <div className="rounded-2xl bg-[#FFF1DC] px-3.5 py-3 text-sm"><p><b>{titreOp(choix, o.noms)}</b>, {eur(choix.m, 2)} le {jour(choix.d)}. Il manque {eur(resteApres({ op: choix, lignes: [l] }), 2)}.</p><div className="flex flex-wrap gap-1.5 mt-2.5"><Button kind="primary" onClick={() => { o.relier(choix, l); setChoix(null); }}>C'est un acompte</Button><Button onClick={() => { o.relier(choix, l, true); setChoix(null); }}>La facture est soldée</Button><Button onClick={() => setChoix(null)}>Annuler</Button></div></div>
          : <><div className="space-y-2">{cands.map(c => <LigneVirement key={c.op.i} op={c.op} o={o} detail={c.pourquoi} onClick={() => prendre(c.op)} />)}</div>{!cands.length && !tous && <p className="text-sm">Aucun virement proche de {eur(du, 2)}.</p>}
            {tous ? <><div className="relative my-3"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7671]" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Nom ou montant" aria-label="Chercher un virement" className={`${FIELD} !pl-9`} /></div><div className="space-y-2">{autres.filter(x => !cands.some(c => c.op.i === x.i)).map(x => <LigneVirement key={x.i} op={x} o={o} onClick={() => prendre(x)} />)}</div>{!autres.length && <p className="text-sm">Aucun virement libre à ce nom.</p>}</> : <Button className="mt-2" icon={Search} onClick={() => setTous(true)}>Voir tous les virements reçus</Button>}</>}
        <p className={`text-xs ${MUTED} mt-2`}>Tes relevés vont jusqu'au {jour(dernier)}. Un virement plus récent apparaîtra au prochain relevé.</p></>}
    </section>
  );
}
