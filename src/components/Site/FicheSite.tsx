import { useEffect, useRef, useState } from 'react';
import { Calculator, FileText, Mail, Phone, User } from 'lucide-react';
import type { useCreerDevis } from '../../hooks/useCreerDevis';
import { lireDemande } from '../../lib/demandesSite';
import { montrerFiche, pageFiche } from '../../lib/ficheSite';
import type { Demande } from '../../lib/siteVitrine';
import { Button, MUTED, Sheet, toast } from '../ui/kit';

const LIEN = 'inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-black/[0.06] hover:bg-black/[0.1] text-sm font-semibold';
// One request exactly as the administration of the site shows it, with the quote one tap away
export default function FicheSite({ d, devis, mienne = false, onMienne, onClose, onIllisible }: { d: Demande; mienne?: boolean; onMienne?: () => void; devis?: ReturnType<typeof useCreerDevis>; onClose: () => void; onIllisible: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null), [page, setPage] = useState<string>(), [pret, setPret] = useState(false), l = lireDemande(d), fait = devis?.items.find(x => x.demandeId === d.id);
  const fermer = useRef(onClose), rate = useRef(onIllisible); useEffect(() => { fermer.current = onClose; rate.current = onIllisible; });
  useEffect(() => { let vieux = false; pageFiche().then(h => { if (!vieux) setPage(h); }).catch(() => { if (!vieux) rate.current(); }); return () => { vieux = true; }; }, []);
  // Escape closes this view only, not the panel under it
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); fermer.current(); } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const charge = async () => {
    try {
      const m = await import('../../lib/siteVitrine'), w = ref.current?.contentWindow; if (!w) return;
      montrerFiche(w, d, { changer: m.changerDemande, supprimer: async id => { await m.supprimerDemande(id); toast('Demande supprimée'); fermer.current(); } }); setPret(true);
    } catch { rate.current(); }
  };
  return (
    <Sheet size="full" title="Demande d'estimation" icon={FileText} tone="teal" onClose={onClose} footer={<>
      {!devis ? null : fait ? <Button kind="primary" icon={Calculator} onClick={() => { location.hash = `devis/${fait.id}`; }}>Ouvrir le devis</Button> : <Button kind="primary" icon={Calculator} disabled={devis.busy || !l.chiffrable} onClick={() => devis.depuisDemande(d)}>{devis.busy ? 'Calcul…' : 'Faire le devis'}</Button>}
      {l.tel && <a className={LIEN} href={`tel:${l.tel.replace(/[^\d+]/g, '')}`}><Phone size={15} />Appeler</a>}{l.mail && <a className={LIEN} href={`mailto:${l.mail}`}><Mail size={15} />Écrire</a>}{onMienne && <Button icon={User} onClick={onMienne}>{mienne ? 'Pas de moi' : 'Vient de moi'}</Button>}</>}>
      {!pret && <p className={`p-5 text-sm ${MUTED}`}>Ouverture de la fiche du site…</p>}
      {page && <iframe ref={ref} srcDoc={page} onLoad={charge} title="Fiche de la demande sur le site" allow="clipboard-write" className={`w-full border-0 ${pret ? 'h-full' : 'h-0'}`} />}
    </Sheet>
  );
}
