import { useEffect } from 'react';
import { Compass, KeyRound, Share } from 'lucide-react';
import { useChantiers } from '../../hooks/useChantiers';
import { usePlan, useVeille } from '../../hooks/usePlan';
import { lienPartage, poserCle } from '../../lib/coffre';
import { etapes, etatPhases, pointsOuverts } from '../../lib/plan';
import Segmented from '../ui/Segmented';
import { Button, Empty, Page, Section, toast, toastError } from '../ui/kit';
import Cap from './Cap';
import { OuvrirPlan } from './OuvrirPlan';
import Etapes from './Etapes';
import Chiffres from './Chiffres';
import Robot from './Robot';
import Marche from './Marche';
import Vendredi from './Vendredi';

const ONGLETS = { cap: 'Cap', etapes: 'Étapes', chiffres: 'Chiffres', robot: 'Robot', marche: 'Marché', vendredi: 'Vendredi' } as const;
type Onglet = keyof typeof ONGLETS;

export default function PlanView({ arg }: { arg?: string }) {
  const p = usePlan(), v = useVeille(), { chantiers } = useChantiers();
  // The private link carries the key: kept on the device, then removed from the address
  useEffect(() => {
    if (!arg?.startsWith('cle=')) return;
    if (poserCle(arg)) toast('Plan ouvert sur cet appareil'); else toastError('Lien incomplet');
    history.replaceState(null, '', '#plan'); window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [arg]);
  const onglet: Onglet = arg && arg in ONGLETS ? (arg as Onglet) : 'cap';
  const partager = async () => {
    const url = lienPartage();
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Plan', url }); else { await navigator.clipboard.writeText(url); toast('Lien privé copié. Ouvre-le sur ton autre appareil'); } } catch { /* cancelled */ }
  };
  const plan = p.plan;
  if (!plan || !p.pret) return (
    <Page title="Plan" icon={Compass} tone="brand">
      <Section>{p.etat === 'chargement' || (plan && !p.pret) ? <p className="py-10 text-center text-sm">Ouverture du plan…</p> : p.etat === 'hors_ligne' ? <Empty icon={KeyRound} title="Pas de réseau">Le plan s'ouvrira dès que la connexion revient.</Empty> : (
        <Empty icon={KeyRound} title={p.etat === 'sans_cle' ? 'Ouvre d\'abord ton lien privé' : p.etat === 'illisible' ? 'Ce lien n\'ouvre pas le plan' : 'Aucun plan enregistré'} action={<OuvrirPlan />}>
          Le plan contient tes chiffres. Il est chiffré, et seul un appareil qui a reçu le lien peut le lire.</Empty>)}</Section>
    </Page>
  );
  const suivies = etapes(plan, p.suivi, p.today), aFaire = suivies.filter(e => !e.faitLe), retard = aFaire.filter(e => e.retard > 0).length;
  const phase = etatPhases(plan, p.suivi, p.today).find(x => x.statut !== 'reussie');
  return (
    <Page wide title={`Plan ${plan.annee}`} subtitle={`${suivies.length - aFaire.length} étape${suivies.length - aFaire.length > 1 ? 's' : ''} sur ${suivies.length}${retard ? `, ${retard} en retard` : ''}${phase ? `. Robot : ${phase.nom.toLowerCase()}` : ''}`} icon={Compass} tone="brand"
      actions={<Button kind="soft" icon={Share} onClick={partager} aria-label="Ouvrir sur un autre appareil"><span className="hidden sm:inline">Autre appareil</span></Button>}
      toolbar={<div className="overflow-x-auto -mx-1 px-1"><Segmented light value={onglet} onChange={o => { location.hash = o === 'cap' ? 'plan' : `plan/${o}`; }} options={(Object.keys(ONGLETS) as Onglet[]).map(o => ({ value: o, label: ONGLETS[o] }))} /></div>}>
      {onglet === 'cap' && <Cap plan={plan} o={p} chantiers={chantiers} points={pointsOuverts(v.veille, p.suivi, p.today)} />}
      {onglet === 'etapes' && <Etapes plan={plan} o={p} />}
      {onglet === 'chiffres' && <Chiffres plan={plan} o={p} chantiers={chantiers} />}
      {onglet === 'robot' && <Robot plan={plan} o={p} />}
      {onglet === 'marche' && <Marche plan={plan} o={p} />}
      {onglet === 'vendredi' && <Vendredi plan={plan} o={p} chantiers={chantiers} />}
    </Page>
  );
}
