import type { MailItem } from './dashboardApi';

export type Categorie = 'client' | 'facture' | 'paiement' | 'marche' | 'pub' | 'autre';
export const CATEGORIES: Record<Categorie, { label: string; tone: 'blue' | 'orange' | 'green' | 'gray' | 'red' }> = {
  client: { label: 'Client', tone: 'green' }, facture: { label: 'Facture reçue', tone: 'orange' }, paiement: { label: 'Paiement', tone: 'blue' },
  marche: { label: "Appel d'offres", tone: 'red' }, pub: { label: 'Info, pub', tone: 'gray' }, autre: { label: 'Autre', tone: 'gray' },
};

// Sorting rules on the sender and the subject. The first one that matches wins.
export function categorie(m: Pick<MailItem, 'from' | 'address' | 'subject'>, mailsClients: Set<string>): Categorie {
  const a = (m.address ?? '').toLowerCase(), s = m.subject.toLowerCase(), f = m.from.toLowerCase();
  if (a && mailsClients.has(a)) return 'client';
  if (/dematis|marches ?online|marchesonline|e-marchespublics|boamp|maximilien|achatpublic|marches-publics|klekoon/.test(`${a} ${f}`) || /appels? d['’]offres|consultation|dce\b/.test(s)) return 'marche';
  if (/avis-verifies|bazaarvoice|trustpilot|wizville|brevosend|sendinblue|mailchimp|mailjet|@communication\.|@loc\.|@salon|@(e|info|mail|mailing|crm|com)\./.test(a) || /votre avis|donnez.{0,12}avis|souhaite connaître|votre contrat arrive|crédit d'impôt|soyez les premiers|dernière chance|rendez-vous (à|au|aux)|salon |webinaire|découvrez|profitez|économisez|augmentez|jusqu'à -?\d/.test(s.replace(/’/g, "'"))) return 'pub';
  if (/virement|règlement|reglement|paiement|impay|relance|échéance|echeance|mise en demeure/.test(s)) return 'paiement';
  if (/factur|avoir n|\bfac\b/.test(s)) return 'facture';
  if (/newsletter|no-?reply|noreply|marketing|promo|@email\.|@news|notification/.test(a) || /\bpromo|soldes|-\d+ ?%|offre exclusive|newsletter|désinscri/.test(s)) return 'pub';
  if (/devis|chantier|travaux|curage|faucard|broyage|étang|etang|fossé|berge|intervention|planning|bon de commande|contact@curagevandaele/.test(`${s} ${a}`)) return 'client';
  return 'autre';
}

// Removes the quoted thread below the answer
export function sansCitation(t: string): { texte: string; reste: string } {
  const m = t.search(/\n(?:-{2,} ?(?:Message d'origine|Original Message)|_{10,}|De ?: .+\n(?:Envoyé|Date|À)|Le .{6,90} a écrit ?:|>.*\n>)/);
  return m > 20 ? { texte: t.slice(0, m).trim(), reste: t.slice(m).trim() } : { texte: t, reste: '' };
}
