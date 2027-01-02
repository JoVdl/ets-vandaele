import { Calculator, CircleHelp, PhoneCall } from 'lucide-react';
import { lireDemande } from '../../lib/demandesSite';
import type { Demande } from '../../lib/siteVitrine';
import { attempt, MUTED, Pill } from '../ui/kit';

// What the customer answered to "do you wish to be contacted?" at the end of the estimation tool.
// When the site could not record it, the patron can fill it in from the mail the site sends
export default function Recontact({ d, demander = false }: { d: Demande; demander?: boolean }) {
  const r = lireDemande(d).recontact; if (!r) return null;
  if (r === 'oui') return <Pill tone="orange"><PhoneCall size={12} className="mr-1" />Veut être recontacté</Pill>;
  if (r === 'non') return <Pill><Calculator size={12} className="mr-1" />Juste une estimation</Pill>;
  if (!demander) return <Pill><CircleHelp size={12} className="mr-1" />Recontact : réponse inconnue</Pill>;
  const noter = (oui: boolean) => attempt(() => import('../../lib/siteVitrine').then(m => m.changerDemande(d.id, { recontact: oui })), 'Enregistré, aussi sur le site');
  return (
    <div className="w-full rounded-2xl bg-[#FF9500]/15 px-3.5 py-2.5 text-[13px] flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="flex-1 min-w-[190px]"><b>Veut-il être recontacté ? Réponse inconnue.</b><span className={`block text-xs ${MUTED}`}>Regarde « Souhaite être recontacté » dans le mail envoyé par le site. Pas de mail : il est sans doute parti sans répondre.</span></p>
      <span className="flex gap-1.5">{([['Oui', true], ['Non', false]] as const).map(([t, oui]) => <button key={t} type="button" onClick={() => noter(oui)} className="rounded-full bg-white px-3.5 py-1.5 font-semibold">{t}</button>)}</span>
    </div>
  );
}
