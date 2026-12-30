import type { MailItem } from './dashboardApi';

export type Categorie = 'client' | 'facture' | 'paiement' | 'marche' | 'pub' | 'autre';
export const CATEGORIES: Record<Categorie, { label: string; tone: 'blue' | 'orange' | 'green' | 'gray' | 'red' }> = {
  client: { label: 'Client', tone: 'green' }, facture: { label: 'Facture reçue', tone: 'orange' }, paiement: { label: 'Paiement', tone: 'blue' },
  marche: { label: "Appel d'offres", tone: 'red' }, pub: { label: 'Info, pub', tone: 'gray' }, autre: { label: 'Autre', tone: 'gray' },
};

// Everyone's mailboxes: their domain says nothing about the sender
const PUBLICS = /^(gmail|googlemail|orange|wanadoo|free|sfr|neuf|laposte|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|bbox|bouygtel|numericable|aol|gmx|proton(mail)?|club-internet|cegetel|nordnet|aliceadsl)\.(com|fr|net|me|be)$/;
const domaine = (a: string) => a.split('@')[1] ?? '';
const LETTRE = /avis-verifies|bazaarvoice|trustpilot|wizville|brevosend|sendinblue|mailchimp|mailjet|mailgun|sendgrid|newsletter|marketing|promo|@(e|info|infos|mail|mailing|crm|com|mc|news|email|communication|notification|loc|salon[\w-]*)\./;
const AUTO = /(^|[._-])(no-?reply|ne-?pas-?repondre|nepasrepondre|do-?not-?reply|do_not_reply|noreply[\w-]*|mailer|mailer-daemon|notifications?|alertes?|newsletter|news|actualites?|infos?)([._-]|@)/;
// Public bodies he works for: their people write to him by name
const COLLECTIVITE = /(^|[.-])(mairie|commune|ville|cc|ca|cu|agglo|syndicat|sivom|sivu|siaep|sage|epage|eptb|cen|departement|region)([.-]|$)|\.gouv\.fr$/;
const METIER = /curage|dragage|faucard|faucardage|broyage|envasement|sédiment|sediment|étang|etang|fossé|fosse|berge|watergang|roselière|roseau|plan d.eau|cours d.eau|rivière|mare\b/;
export type Tri = Record<string, Categorie>; // senders he sorted himself
export const cleMail = (m: Pick<MailItem, 'from' | 'address'>) => (m.address || m.from).toLowerCase();

// Sorting rules, first match wins. "Client" is about who writes, never about a word of the trade in an advert.
export function categorie(m: Pick<MailItem, 'from' | 'address' | 'subject' | 'auto' | 'rep'>, mailsClients: Set<string>, tri: Tri = {}): Categorie {
  const a = (m.address ?? '').toLowerCase(), s = m.subject.toLowerCase().replace(/’/g, "'"), f = m.from.toLowerCase(), d = domaine(a), choisi = tri[cleMail(m)];
  if (choisi) return choisi;
  if (a && (mailsClients.has(a) || a === 'contact@curagevandaele.fr')) return 'client'; // his own site forwards the requests of its form
  if (/dematis|marches ?online|marchesonline|e-marchespublics|boamp|maximilien|achatpublic|marches-publics|klekoon/.test(`${a} ${f}`) || (!m.auto && /appels? d'offres|\bdce\b/.test(s))) return 'marche';
  const machine = !!m.auto || AUTO.test(a) || LETTRE.test(a);
  if (LETTRE.test(a) && !/relance|mise en demeure|impay/.test(s)) return 'pub';
  if (/votre avis|donnez.{0,12}avis|souhaite connaître|votre contrat arrive|crédit d'impôt|soyez les premiers|dernière chance|rendez-vous (à|au|aux)|salon |webinaire|découvrez|profitez|économisez|augmentez|rachetons|\bpromo|soldes|-\d+ ?%|offres?\b.{0,20}(exclusive|spéciale|du mois)|newsletter|désinscri|jusqu'à -?\d/.test(s)) return 'pub';
  if (/virement|règlement|reglement|paiement|impay|relance|échéance|echeance|mise en demeure/.test(s)) return 'paiement';
  if (/factur|avoir n|\bfac\b/.test(s)) return 'facture';
  if (machine) return 'pub';
  if (d && !PUBLICS.test(d) && [...mailsClients].some(x => domaine(x) === d)) return 'client'; // a colleague of a known client
  if (COLLECTIVITE.test(d)) return 'client';
  // Someone unknown: a private person asking for work, or an answer in a conversation about it
  if ((PUBLICS.test(d) || m.rep || /^(re|tr) ?:/.test(s)) && (METIER.test(s) || (PUBLICS.test(d) && /devis|travaux|chantier|intervention/.test(s)))) return 'client';
  return 'autre';
}

// Removes the quoted thread below the answer
export function sansCitation(t: string): { texte: string; reste: string } {
  const m = t.search(/\n(?:-{2,} ?(?:Message d'origine|Original Message)|_{10,}|De ?: .+\n(?:Envoyé|Date|À)|Le .{6,90} a écrit ?:|>.*\n>)/);
  return m > 20 ? { texte: t.slice(0, m).trim(), reste: t.slice(m).trim() } : { texte: t, reste: '' };
}
