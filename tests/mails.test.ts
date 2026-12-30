import { describe, expect, it } from 'vitest';
import { categorie } from '../src/lib/mails';
const c = (address: string, subject: string, from = 'X') => categorie({ from, address, subject }, new Set(['maire@commune.test']));
describe('tri des mails', () => {
  it.each([['feedback@feedback.avis-verifies.com', 'Untel souhaite connaître votre avis', 'pub'], ['noreply@bazaarvoice.test', 'Donnez votre avis sur votre achat', 'pub'], ['a@travaux.test', 'Votre contrat arrive a échéance', 'pub'], ['a@coop.test', 'Augmentez votre CA auprès des particuliers', 'pub'], ['compta@fournisseur.test', 'Facture FA123', 'facture'], ['compta@cabinet.test', 'Relance règlement de vos cotisations', 'paiement'], ['x@mairie.test', 'Demande de devis curage', 'client'], ['maire@commune.test', 'Votre avis', 'client'], ['x@y.test', 'Bonjour', 'autre']])('%s : %s', (a, s, r) => { expect(c(a, s)).toBe(r); });
});
