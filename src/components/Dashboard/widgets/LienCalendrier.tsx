import { useState } from 'react';
import { lienCalendrier } from '../../../lib/connexion';
import { Button, MUTED, toast, toastError } from '../../ui/kit';

// The private address to add once to the phone's calendar
export default function LienCalendrier() {
  const [lien, setLien] = useState('');
  const obtenir = async () => { try { setLien(await lienCalendrier()); } catch (e) { toastError(e instanceof Error ? e.message : 'Lien indisponible'); } };
  return (
    <div className="mt-5 rounded-2xl bg-black/[0.04] p-4 text-sm">
      <p className="font-semibold">Tes chantiers dans le calendrier du téléphone</p>
      {lien ? <><p className={`text-xs ${MUTED} mt-1 mb-2.5`}>Ce lien est privé : ne le donne qu'à qui peut voir tes chantiers.</p>
        <div className="flex flex-wrap gap-2"><a href={lien.replace(/^https/, 'webcal')} className="inline-flex items-center rounded-full px-4 py-2 bg-[#0A6CFF] text-white font-semibold">Ajouter au calendrier</a><Button onClick={() => navigator.clipboard.writeText(lien).then(() => toast('Lien copié'), () => toastError('Copie refusée par le navigateur'))}>Copier le lien</Button></div></>
        : <Button className="mt-2" onClick={obtenir}>Obtenir le lien privé</Button>}
    </div>
  );
}
