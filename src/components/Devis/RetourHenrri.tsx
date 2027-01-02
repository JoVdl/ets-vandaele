import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, TriangleAlert, Undo2 } from 'lucide-react';
import { lireDevis } from '../../hooks/useHenrri';
import type { Chiffrage } from '../../lib/chiffrage';
import { annuler, decider, empreinteIci, garder, prendre, type DevisLu, type Retour } from '../../lib/henrriRetour';
import { Button, eur, MUTED, toast, toastError } from '../ui/kit';

// Reads the quote in Henrri when this screen opens and each time the patron comes back to it
export default function RetourHenrri({ c, set }: { c: Chiffrage; set: (p: Partial<Chiffrage>) => void }) {
  const [lu, setLu] = useState<{ d: DevisLu; r: Retour; choisir: boolean } | null>(null), [busy, setBusy] = useState(false), vif = useRef({ c, set }), dernier = useRef(0), id = c.henrri?.id;
  useEffect(() => { vif.current = { c, set }; });
  const lire = useCallback(async (demande = false) => {
    if (!id || (!demande && Date.now() - dernier.current < 8000)) return; dernier.current = Date.now(); if (demande) setBusy(true);
    try {
      const d = await lireDevis(id), x = vif.current; if (x.c.henrri?.id !== id) return;
      if (d.supprime) { setLu({ d, r: { patch: {}, changements: [], ecartHT: 0 }, choisir: false }); return; }
      const z = decider(x.c, d); if (z.patch) x.set(z.patch); setLu({ d, r: z.retour, choisir: z.etat === 'choisir' });
      if (z.etat === 'pris') toast('Devis mis à jour depuis Henrri'); else if (demande && z.etat === 'rien') toast('Aucun nouveau changement dans Henrri');
    } catch (e) { if (demande) toastError(e instanceof Error ? e.message : 'Henrri indisponible'); } finally { if (demande) setBusy(false); }
  }, [id]);
  useEffect(() => { const t = setTimeout(() => lire(), 50), f = () => { if (document.visibilityState === 'visible') lire(); }; document.addEventListener('visibilitychange', f); window.addEventListener('focus', f); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f); }; }, [lire]);
  const h = c.henrri; if (!h) return null;
  const m = h.maj, ici = !lu?.choisir && ((h.ici && h.ici !== empreinteIci(c)) || h.garde), Liste = ({ l }: { l: string[] }) => <ul className="mt-1.5 space-y-1 text-[13px]">{l.slice(0, 8).map((x, i) => <li key={i} className="break-words">{x}</li>)}{l.length > 8 && <li className={MUTED}>Et {l.length - 8} autres changements</li>}</ul>;
  return (
    <div className="mt-3 pt-3 border-t border-black/[0.07] space-y-3">
      {lu?.d.supprime ? <p className="text-[#8A4300]">Ce devis n'existe plus dans Henrri. Renvoie-le si tu en as besoin.</p> : lu?.choisir ? (
        <div className="rounded-[14px] bg-[#FF9500]/15 p-3">
          <p className="font-semibold flex gap-1.5"><TriangleAlert size={15} className="flex-shrink-0 mt-0.5" />Les deux devis sont différents</p><p className="mt-1 text-[13px]">Celui de l'application a aussi changé depuis l'envoi. Ce que Henrri changerait ici :</p>{Liste({ l: lu.r.changements })}
          <div className="flex flex-wrap gap-2 mt-3"><Button kind="primary" onClick={() => { set(prendre(c, lu.d)); setLu({ ...lu, choisir: false }); toast('Devis mis à jour depuis Henrri'); }}>Prendre Henrri</Button><Button onClick={() => { set(garder(c, lu.d)); setLu({ ...lu, choisir: false }); }}>Garder le mien</Button></div>
        </div>
      ) : m && <div><p className="font-semibold">Mis à jour depuis Henrri le {m.le.slice(0, 10).split('-').reverse().join('/')}</p>{Liste({ l: m.changements })}<Button icon={Undo2} className="mt-2.5" onClick={() => { set(annuler(c)); toast('Ancien devis remis ici'); }}>Annuler</Button></div>}
      {ici && <p className="text-[13px] text-[#8A4300]">Le devis de l'application n'est pas le même que dans Henrri. Tes changements faits ici n'y sont pas envoyés.</p>}
      {lu && !lu.choisir && !lu.d.supprime && !ici && Math.abs(lu.r.ecartHT) > .5 && <p className="text-[13px] text-[#8A4300]">Le total HT dans Henrri est de {eur(lu.d.ht, 2)}. L'écart vient sans doute d'une remise sur tout le devis : ajoute-la ici si besoin.</p>}
      <Button icon={RefreshCw} disabled={busy} onClick={() => lire(true)}>{busy ? 'Lecture…' : 'Vérifier maintenant'}</Button>
    </div>
  );
}
