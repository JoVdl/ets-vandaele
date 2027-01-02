import { describe, expect, it } from 'vitest';
import { avecReponses, aFaire, contient, distanceKm, estMienne, estPub, lireDemande, nomDe, parClient, repereNom, normaliser, reperes, statutDe } from '../src/lib/demandesSite';
import { preparerFiche } from '../src/lib/ficheSite';
import { entonnoir, statsSite, dernieresVisites, visitesDuJour, type Visite } from '../src/lib/statsSite';

const now = new Date(2027, 0, 10, 12), v = (j: number, h: number, sid: string, x: Partial<Visite> = {}): Visite => ({ t: new Date(2027, 0, j, h), sid, path: '/', duration: 30, source: 'direct', device: 'mobile', referrer: '', ...x });
describe('statistiques du site', () => {
  const l = [v(9, 10, 'a', { vid: 'V', vnew: true, entry: true }), v(9, 11, 'a', { vid: 'V', path: '/estimation.html', source: 'interne', referrer: 'curagevandaele.fr', duration: 90 }), v(10, 9, 'b', { vid: 'V', source: 'moteur de recherche', referrer: 'www.google.com' }), v(10, 10, 'c'), v(10, 11, 'moi', { source: 'équipe' }), v(1, 9, 'd'), v(1, 10, 'e')];
  it('compte comme l\'administration du site, sans les visites de l\'équipe', () => {
    const s = statsSite(l, 7, now, true); expect(s).toMatchObject({ visiteurs: 2, nouveaux: 1, visites: 3, pages: 4, secondes: 45, equipe: 1, avant: 2 });
    expect(s.jours).toHaveLength(7); expect(s.jours[6]).toEqual({ jour: '2027-01-10', visiteurs: 2, visites: 2, pages: 2 }); expect(s.heures[10]).toBe(2); expect(s.heures[11]).toBe(0);
    expect(s.parPage[0]).toMatchObject({ nom: 'Accueil', n: 3 }); expect(s.entrees).toEqual([{ nom: 'Accueil', n: 1 }]); expect(s.sites).toEqual([{ nom: 'google.com', n: 1 }]);
    expect(statsSite([], 7, now)).toMatchObject({ visiteurs: 0, secondes: 0 });
  });
  it('les dernières visites, la plus récente en premier, sans l\'équipe', () => { const v = (sid: string, t: string, path: string, source: string): Visite => ({ sid, t: new Date(t), path, source }), d = dernieresVisites([v('a', '2030-03-19T10:00:00', '/', 'direct'), v('b', '2030-03-20T08:05:00', '/estimation.html', 'interne'), v('b', '2030-03-20T08:00:00', '/', 'moteur de recherche'), v('b', '2030-03-20T08:02:00', '/', 'interne'), v('c', '2030-03-20T09:00:00', '/', 'équipe'), v('d', '2030-03-12T09:00:00', '/', 'x')], 9, new Date('2030-03-20T12:00:00')); expect(d.map(x => [x.cle, x.quand, x.source, x.outil])).toEqual([['b', '08:00', 'Recherche web', true], ['a', 'Hier 10:00', 'En direct', false], ['d', '12/03 09:00', 'x', false]]); expect(d[0].pages).toEqual(['Accueil', 'Outil d\'estimation']); });
  it('détaille un jour, visite par visite', () => { const d = visitesDuJour(l, '2027-01-09'); expect(d).toHaveLength(1); expect(d[0]).toMatchObject({ pages: ['Accueil', 'Outil d\'estimation'], secondes: 120, mobile: true }); });
  it('suit l\'outil d\'estimation étape par étape', () => { expect(entonnoir([{ last_panel: 1 }, { last_panel: 3 }, { completed: true, last_panel: 5 }]).map(e => e.n)).toEqual([3, 2, 2, 1, 1, 1]); });
});
describe('demandes du site', () => {
  it('lit un message du formulaire', () => { const d = { id: 'a', donnees: { type: 'contact', nom: 'Mme Exemple', email: 'a@exemple.fr', telephone: '06 00 00 00 00', message: 'Bonjour', statut: 'nouveau' } }, l = lireDemande(d); expect(l).toMatchObject({ nom: 'Mme Exemple', origine: 'Formulaire de contact', message: 'Bonjour', resume: 'Bonjour', carte: '', chiffrable: false }); expect(l.faits).toEqual([]); expect(aFaire(d)).toBe(true); });
  it('remet la réponse du client sur sa demande', () => { const x = (id: string, recontact: unknown, type = 'estimation') => ({ id, donnees: { type, recontact } }), m = new Map([['a', true], ['b', false], ['c', true], ['f', true]]); expect(avecReponses([x('a', null), x('b', undefined), x('c', false), x('d', null), x('f', undefined, 'contact')], m).map(d => d.donnees.recontact)).toEqual([true, false, false, null, undefined]); });
  it('lit une estimation, et survit à une demande incomplète', () => {
    const l = lireDemande({ id: 'b', donnees: { type: 'estimation', prenom: 'Jean', nom: 'Exemple', travaux: ['hydrocurage'], surface_ha: .25, adresse: 'Hesdin', lat: 50.3, lng: 2, recontact: true, details: { hydrocurage: { epaisseur_cm: 60 } } } });
    expect(l).toMatchObject({ nom: 'Jean Exemple', origine: 'Outil d\'estimation', chiffrable: true, carte: 'https://www.google.com/maps?q=50.3,2' }); expect(l.faits.map(f => f[0])).toEqual(expect.arrayContaining(['Travaux', 'Lieu', 'Surface', 'Épaisseur de vase', 'Veut être recontacté']));
    expect(lireDemande({ id: 'c', donnees: {} }).nom).toBe('Sans nom'); expect(statutDe({ id: 'c', donnees: { statut: 'inconnu' } })).toBe('nouveau'); expect(aFaire({ id: 'd', donnees: { archived: true } })).toBe(false);
  });
});
describe('demandes envoyées par le patron', () => {
  const de = (id: string, donnees: object) => ({ id, donnees: donnees as Record<string, unknown> });
  it('reconnaît un mail ou un téléphone, quelle que soit l\'écriture', () => {
    const moi = [normaliser(' Moi@Exemple.fr '), normaliser('06 00 00 00 09')]; expect(moi).toEqual(['moi@exemple.fr', '600000009']); expect(normaliser('06 12')).toBe('');
    expect(estMienne(de('a', { email: 'MOI@exemple.fr' }), moi)).toBe(true); expect(estMienne(de('b', { email: 'x@exemple.fr', telephone: '+33600000009' }), moi)).toBe(true); expect(estMienne(de('c', { email: 'client@exemple.fr', telephone: '0611111111' }), moi)).toBe(false);
  });
  it('sans coordonnées, seule la demande marquée est concernée', () => { const d = de('AbC', {}); expect(reperes(d)).toEqual(['id:abc']); expect(estMienne(d, reperes(d))).toBe(true); expect(estMienne(de('autre', {}), reperes(d))).toBe(false); });
});
describe('tri des demandes', () => {
  const de = (id: string, donnees: object) => ({ id, donnees: donnees as Record<string, unknown> });
  it('reconnaît un nom complet, et le mail du compte qui le contient', () => {
    expect(repereNom('Dupont  Élodie')).toBe('nom:dupont elodie'); expect(repereNom('Dupont')).toBe(''); expect(repereNom('a@b.fr test')).toBe(''); const d = de('x', { prenom: 'Élodie', nom: 'DUPONT', email: 'autre@exemple.fr' }); expect(nomDe(d)).toBe('nom:dupont elodie');
    expect(estMienne(d, [])).toBe(false); expect(estMienne(d, ['nom:dupont elodie'])).toBe(true); expect(estMienne(d, [], 'elodiedupont.ed@exemple.fr')).toBe(true); expect(estMienne(d, [], 'contact@exemple.fr')).toBe(false); expect(estMienne(d, [], 'elodiedupont@exemple.fr', ['nom:dupont elodie'])).toBe(false); expect(estMienne(d, ['autre@exemple.fr'], '', ['id:x'])).toBe(false);
  });
  it('met de côté les publicités, jamais un vrai message', () => {
    const p = (message: string, x: object = {}) => estPub(de('a', { type: 'contact', message, ...x })); expect(p('Suppression d\'avis négatifs Google. SEO local. WhatsApp : +880 1700000000')).toBe(true); expect(p('We improve your website ranking and traffic, https://exemple.com')).toBe(true);
    expect(p('Bonjour, j\'ai vu votre site internet, mon étang est envasé. Joignable sur WhatsApp')).toBe(false); expect(p('Bonjour, pouvez-vous me rappeler ?')).toBe(false); expect(p('Bonjour, je vous ai trouvé sur votre site internet')).toBe(false); expect(p('seo https://x.fr', { type: 'estimation' })).toBe(false);
  });
  it('regroupe les demandes d\'un même client', () => { const g = parClient([de('1', { email: 'a@b.fr', telephone: '0600000001' }), de('2', { email: 'c@b.fr' }), de('3', { telephone: '06 00 00 00 01' }), de('4', {})]); expect(g.map(x => [x.d.id, ...x.autres.map(a => a.id)])).toEqual([['1', '3'], ['2'], ['4']]); });
  it('cherche sans accent et mesure la distance', () => { const d = de('1', { nom: 'Mme Éloïse', message: 'Étang envasé' }); expect(contient(d, 'eloise etang')).toBe(true); expect(contient(d, 'fosse')).toBe(false); expect(distanceKm(50.327, 1.921)).toBe(0); expect(distanceKm(50.63, 3.06)).toBeGreaterThan(80); });
});
describe('fiche du site dans l\'application', () => {
  const html = '<html><head><title>x</title></head><body><div id="detail-pane"></div><script src="js/env-zones.js?v=1"></script><script src="js/admin.js?v=3"></script><script src="js/simulateur.js?v=1"></script></body></html>';
  it('place la protection avant les scripts du site et retire ceux qui ne servent pas', () => { const p = preparerFiche(html); expect(p.indexOf('__fiche')).toBeLessThan(p.indexOf('js/env-zones.js')); expect(p).toContain('<base href="/site-vandaele/">'); expect(p).not.toContain('simulateur.js'); });
  it('refuse une page qu\'elle ne reconnaît pas', () => { expect(() => preparerFiche('<html><head></head></html>')).toThrow(); });
});
