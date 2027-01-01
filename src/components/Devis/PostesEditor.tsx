import { useState } from 'react';
import { ChevronDown, Plus, X, TriangleAlert } from 'lucide-react';
import { coutPoste, totalPoste, type Chiffrage, type LignePoste, type Poste } from '../../lib/chiffrage';
import { Button, eur, FIELD, MUTED, num, NumInput, Section } from '../ui/kit';

const id = () => `${Date.now()}-${Math.round(performance.now())}`;

// Lines of the itemised quote; each one opens on its cost breakdown (labour, fuel, materials, transport)
export default function PostesEditor({ c, set }: { c: Chiffrage; set: (p: Partial<Chiffrage>) => void }) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const postes = c.postes ?? [];
  const maj = (pid: string, x: Partial<Poste>) => set({ postes: postes.map(p => (p.id === pid ? { ...p, ...x } : p)) });
  const majLigne = (p: Poste, lid: string, x: Partial<LignePoste>) => maj(p.id, { details: p.details.map(l => (l.id === lid ? { ...l, ...x } : l)) });
  const groupes = [...new Set(postes.map(p => p.groupe))];
  return (
    <>
      {!!c.aVerifier?.length && (
        <div className="rounded-[18px] bg-[#FF9500]/15 p-4 text-sm"><p className="font-semibold flex items-center gap-1.5"><TriangleAlert size={15} />À vérifier avant l'envoi</p>
          <ul className="mt-1.5 space-y-1">{c.aVerifier.map(a => <li key={a} className="flex gap-2"><span className="flex-1">{a}</span><button aria-label={`Vérifié : ${a}`} onClick={() => set({ aVerifier: c.aVerifier!.filter(x => x !== a) })} className="font-semibold text-[#0A4FC0]">OK</button></li>)}</ul></div>)}
      {groupes.map(g => (
        <Section key={g} flush title={g} action={<b className="text-[13px] tabular-nums">{eur(postes.filter(p => p.groupe === g).reduce((a, p) => a + totalPoste(p), 0), 2)} HT</b>}>
          <ul className="divide-y divide-black/[0.07]">
            {postes.filter(p => p.groupe === g).map(p => { const o = ouvert === p.id, cout = coutPoste(p), sans = p.details.filter(l => l.prixHT == null).length; return (
              <li key={p.id} className="px-4 py-3">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input aria-label="Libellé du poste" className={`${FIELD} !bg-transparent !px-0 font-semibold sm:flex-1`} value={p.libelle} onChange={e => maj(p.id, { libelle: e.target.value })} />
                  <div className="w-24"><NumInput aria-label={`Quantité ${p.libelle}`} value={p.quantite} onChange={v => maj(p.id, { quantite: v ?? 0 })} /></div>
                  <input aria-label={`Unité ${p.libelle}`} className={`${FIELD} !w-20`} value={p.unite} onChange={e => maj(p.id, { unite: e.target.value })} />
                  <div className="w-24"><NumInput aria-label={`Prix unitaire ${p.libelle}`} value={p.puHT} onChange={v => maj(p.id, { puHT: v ?? 0 })} /></div>
                  <b className="ml-auto w-24 text-right tabular-nums text-sm">{eur(totalPoste(p))}</b>
                  <button aria-label={`Sous-détail ${p.libelle}`} aria-expanded={o} onClick={() => setOuvert(o ? null : p.id)} className="p-2 text-[#56635D]"><ChevronDown size={17} className={`transition-transform ${o ? 'rotate-180' : ''}`} /></button>
                </div>
                {!o && <p className={`text-xs ${MUTED}`}>{[p.jours > 0 && `${num(p.jours, 1)} j`, cout > 0 && `coût ${eur(cout)}`, sans > 0 && `${sans} prix à compléter`].filter(Boolean).join(' · ')}</p>}
                {o && (
                  <div className="mt-2 rounded-2xl bg-black/[0.04] p-3">
                    <label className="block mb-3"><span className="text-xs font-semibold">Détail, montré au client</span><textarea rows={2} className={`${FIELD} mt-1`} value={p.description ?? ''} onChange={e => maj(p.id, { description: e.target.value })} /></label>
                    {p.calcul && <p className={`text-xs ${MUTED} mb-2`}>{p.calcul}</p>}
                    <p className="text-xs font-semibold mb-1.5">Sous-détail, pour toi</p>
                    <ul className="space-y-1.5">{p.details.map(l => (
                      <li key={l.id} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                        <input aria-label="Fourniture ou main d'œuvre" className={`${FIELD} !py-1.5 sm:flex-1`} value={l.libelle} onChange={e => majLigne(p, l.id, { libelle: e.target.value })} />
                        <div className="w-20"><NumInput aria-label={`Quantité ${l.libelle}`} className="!py-1.5" value={l.quantite} onChange={v => majLigne(p, l.id, { quantite: v ?? 0 })} /></div>
                        <input aria-label={`Unité ${l.libelle}`} className={`${FIELD} !py-1.5 !w-16`} value={l.unite} onChange={e => majLigne(p, l.id, { unite: e.target.value })} />
                        <div className="w-24"><NumInput aria-label={`Prix ${l.libelle}`} className={`!py-1.5 ${l.prixHT == null ? 'ring-1 ring-[#FF9500]' : ''}`} placeholder="€ HT" value={l.prixHT} onChange={v => majLigne(p, l.id, { prixHT: v })} /></div>
                        <span className="w-16 ml-auto text-right text-xs tabular-nums">{l.prixHT != null ? eur(l.quantite * l.prixHT) : '—'}</span>
                        <button aria-label={`Retirer ${l.libelle}`} onClick={() => maj(p.id, { details: p.details.filter(x => x.id !== l.id) })} className="p-1.5 text-[#7B8580]"><X size={14} /></button>
                      </li>))}</ul>
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <Button className="!py-1.5" icon={Plus} onClick={() => maj(p.id, { details: [...p.details, { id: id(), genre: 'materiau', libelle: '', unite: 'u', quantite: 1 }] })}>Fourniture</Button>
                      <label className="flex items-center gap-1.5 text-xs"><span className={MUTED}>Durée</span><span className="w-20"><NumInput className="!py-1.5" value={p.jours} onChange={v => maj(p.id, { jours: v ?? 0 })} /></span><span className={MUTED}>jours</span></label>
                      <Button kind="danger" className="!py-1.5 ml-auto" onClick={() => set({ postes: postes.filter(x => x.id !== p.id) })}>Retirer le poste</Button>
                    </div>
                  </div>)}
              </li>); })}
          </ul>
        </Section>))}
      <Button kind="soft" icon={Plus} onClick={() => { const n = id(); set({ postes: [...postes, { id: n, groupe: groupes.at(-1) ?? 'Travaux', libelle: 'Nouveau poste', unite: 'forfait', quantite: 1, puHT: 0, jours: 0, details: [] }] }); setOuvert(n); }}>Ajouter un poste</Button>
    </>
  );
}
