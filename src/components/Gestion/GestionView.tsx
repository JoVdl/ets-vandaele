import { Inbox } from 'lucide-react';
import Segmented from '../ui/Segmented';
import { Page } from '../ui/kit';
import MailsPanel from './MailsPanel';
import RelancesPanel from './RelancesPanel';
import ReseauxPanel from '../Reseaux/ReseauxPanel';

type Onglet = 'mails' | 'relances' | 'reseaux';
const TITRES: Record<Onglet, string> = { mails: 'Lire, trier et transformer en action', relances: 'Les personnes à rappeler', reseaux: 'Préparer les publications' };

// Mails, call-backs and social posts. The tab is in the address: "#gestion/relances"
export default function GestionView({ tab }: { tab?: string }) {
  const onglet: Onglet = tab === 'relances' || tab === 'reseaux' ? tab : 'mails';
  return (
    <Page title="Messages" subtitle={TITRES[onglet]} icon={Inbox} tone="teal"
      toolbar={<Segmented<Onglet> light value={onglet} onChange={v => { location.hash = `gestion/${v}`; }} options={[{ value: 'mails', label: 'Mails' }, { value: 'relances', label: 'Rappels' }, { value: 'reseaux', label: 'Réseaux sociaux' }]} />}>
      {onglet === 'mails' ? <MailsPanel /> : onglet === 'relances' ? <RelancesPanel /> : <ReseauxPanel />}
    </Page>
  );
}
