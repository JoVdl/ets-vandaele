import { describe, expect, it } from 'vitest';
import { categorie, type Categorie, type Tri } from '../src/lib/mails';
const c = (address: string, subject: string, x: { auto?: true; rep?: true } = {}, tri: Tri = {}) => categorie({ from: 'X', address, subject, ...x }, new Set(['maire@commune.test', 'jean@syndic.test', 'paul@gmail.com']), tri), auto = { auto: true } as const, rep = { rep: true } as const;
describe('tri des mails', () => {
  it.each<[string, string, { auto?: true; rep?: true }, Categorie]>([
    // adverts that used to pass for clients
    ['daniel-magasin@info.magasin.test', "Fin d'année, fin de chantier : terminez en beauté", {}, 'pub'], ['noreply@mc.marque.test', 'Chaque chantier commence par le bon équipement', {}, 'pub'], ['info@negoce.test', "Nous rachetons vos engins de travaux publics", {}, 'pub'], ['info@logiciel.test', 'Faites pro dès votre prochain devis', {}, 'pub'], ['vente@marque.test', 'Curage : la nouvelle gamme', auto, 'pub'], ['commercial@fabricant.test', 'Devis pour une machine', {}, 'autre'],
    ['feedback@feedback.avis-verifies.com', 'Untel souhaite connaître votre avis', {}, 'pub'], ['a@travaux.test', 'Votre contrat arrive a échéance', {}, 'pub'],
    // real ones
    ['maire@commune.test', 'Votre avis', {}, 'client'], ['anne@syndic.test', 'Bonjour', {}, 'client'], ['autre@gmail.com', 'Bonjour', {}, 'autre'], ['particulier@orange.fr', 'Demande de devis', {}, 'client'], ['x@entreprise.test', 'RE: Curage sédiments', {}, 'client'], ['x@entreprise.test', 'Curage du lac', rep, 'client'], ['accueil@mairie-exemple.fr', 'Rendez-vous sur place', {}, 'client'], ['y@cen-exemple.org', 'Report', {}, 'client'], ['contact@curagevandaele.fr', 'Nouvelle demande', auto, 'client'],
    ['compta@fournisseur.test', 'Facture FA123', auto, 'facture'], ['relances@notification.caisse.test', 'Relance règlement de vos cotisations', auto, 'paiement'], ['marchesonline@x.test', 'Curage', auto, 'marche'], ['x@y.test', 'Bonjour', {}, 'autre'],
  ])('%s : %s', (a, s, x, r) => { expect(c(a, s, x)).toBe(r); });
  it('un choix fait à la main passe avant tout', () => { expect(c('maire@commune.test', 'Curage', {}, { 'maire@commune.test': 'pub' })).toBe('pub'); });
});
