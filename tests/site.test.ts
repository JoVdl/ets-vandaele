import { describe, expect, it } from 'vitest';
import { aFaire, lireDemande, statutDe } from '../src/lib/demandesSite';
import { entonnoir, statsSite, visitesDuJour, type Visite } from '../src/lib/statsSite';

const now = new Date(2027, 0, 10, 12), v = (j: number, h: number, sid: string, x: Partial<Visite> = {}): Visite => ({ t: new Date(2027, 0, j, h), sid, path: '/', duration: 30, source: 'direct', device: 'mobile', referrer: '', ...x });
describe('statistiques du site', () => {
  const l = [v(9, 10, 'a', { vid: 'V', vnew: true, entry: true }), v(9, 11, 'a', { vid: 'V', path: '/estimation.html', source: 'interne', referrer: 'curagevandaele.fr', duration: 90 }), v(10, 9, 'b', { vid: 'V', source: 'moteur de recherche', referrer: 'www.google.com' }), v(10, 10, 'c'), v(10, 11, 'moi', { source: 'équipe' }), v(1, 9, 'd'), v(1, 10, 'e')];
  it('compte comme l\'administration du site, sans les visites de l\'équipe', () => {
    const s = statsSite(l, 7, now, true); expect(s).toMatchObject({ visiteurs: 2, nouveaux: 1, visites: 3, pages: 4, secondes: 45, equipe: 1, avant: 2 });
    expect(s.jours).toHaveLength(7); expect(s.jours[6]).toEqual({ jour: '2027-01-10', visiteurs: 2, visites: 2, pages: 2 }); expect(s.heures[10]).toBe(2); expect(s.heures[11]).toBe(0);
    expect(s.parPage[0]).toMatchObject({ nom: 'Accueil', n: 3 }); expect(s.entrees).toEqual([{ nom: 'Accueil', n: 1 }]); expect(s.sites).toEqual([{ nom: 'google.com', n: 1 }]);
    expect(statsSite([], 7, now)).toMatchObject({ visiteurs: 0, secondes: 0 });
  });
  it('détaille un jour, visite par visite', () => { const d = visitesDuJour(l, '2027-01-09'); expect(d).toHaveLength(1); expect(d[0]).toMatchObject({ pages: ['Accueil', 'Outil d\'estimation'], secondes: 120, mobile: true }); });
  it('suit l\'outil d\'estimation étape par étape', () => { expect(entonnoir([{ last_panel: 1 }, { last_panel: 3 }, { completed: true, last_panel: 5 }]).map(e => e.n)).toEqual([3, 2, 2, 1, 1, 1]); });
});
describe('demandes du site', () => {
  it('lit un message du formulaire', () => { const d = { id: 'a', donnees: { type: 'contact', nom: 'Mme Exemple', email: 'a@exemple.fr', telephone: '06 00 00 00 00', message: 'Bonjour', statut: 'nouveau' } }, l = lireDemande(d); expect(l).toMatchObject({ nom: 'Mme Exemple', origine: 'Formulaire de contact', message: 'Bonjour', resume: 'Bonjour', carte: '', chiffrable: false }); expect(l.faits).toEqual([]); expect(aFaire(d)).toBe(true); });
  it('lit une estimation, et survit à une demande incomplète', () => {
    const l = lireDemande({ id: 'b', donnees: { type: 'estimation', prenom: 'Jean', nom: 'Exemple', travaux: ['hydrocurage'], surface_ha: .25, adresse: 'Hesdin', lat: 50.3, lng: 2, recontact: true, details: { hydrocurage: { epaisseur_cm: 60 } } } });
    expect(l).toMatchObject({ nom: 'Jean Exemple', origine: 'Outil d\'estimation', chiffrable: true, carte: 'https://www.google.com/maps?q=50.3,2' }); expect(l.faits.map(f => f[0])).toEqual(expect.arrayContaining(['Travaux', 'Lieu', 'Surface', 'Épaisseur de vase', 'Veut être rappelé']));
    expect(lireDemande({ id: 'c', donnees: {} }).nom).toBe('Sans nom'); expect(statutDe({ id: 'c', donnees: { statut: 'inconnu' } })).toBe('nouveau'); expect(aFaire({ id: 'd', donnees: { archived: true } })).toBe(false);
  });
});
