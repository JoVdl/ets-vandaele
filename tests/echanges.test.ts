import { describe, expect, it } from 'vitest';
import type { Chiffrage } from '../src/lib/chiffrage';
import { contactDe, contacts, etatDe, fil, sansCitation, type Echange, type Envoi, type Suivi } from '../src/lib/filClient';
import { analyser, proposer } from '../src/lib/reponseClient';
import type { Demande } from '../src/lib/siteVitrine';

const now = new Date('2030-03-20T10:00:00Z'), D = (id: string, j: string, x: object = {}): Demande => ({ id, date: new Date(`${j}T09:00:00Z`), donnees: { type: 'contact', nom: 'Mme Exemple', email: 'a@exemple.fr', message: 'Bonjour, notre étang est envasé', statut: 'nouveau', ...x } });
const q = (x: object = {}) => ({ id: 'q', nom: 'Curage', client: 'Mme Exemple', statut: 'brouillon', creeLe: '2030-03-02T00:00:00Z', majLe: '', methode: 'temps', lignes: [], heuresVendues: 7, heuresReelles: 9, tvaPct: 20, facturation: 'forfait', type: 'x', ...x }) as unknown as Chiffrage;
const M = (id: string, le: string, sens: 'recu' | 'envoye', x: Partial<Echange> = {}): Echange => ({ id, le: `${le}T12:00:00.000Z`, sens, objet: 'O', texte: 'T', boite: 'pro@exemple.fr', pieces: [], ...x }), s = (x: Partial<Suivi>): Suivi => ({ id: 's', reperes: ['a@exemple.fr'], nom: 'Mme Exemple', majLe: '', ...x });
const C = (d: Demande[], v: Chiffrage[] = [], u: Suivi[] = []) => contactDe({ nom: 'Mme Exemple', mail: 'a@exemple.fr', demandes: d }, v, u), e = (c: ReturnType<typeof C>, m: Echange[] = []) => etatDe(c, now, {}, [], m).etape;
describe('où en est chaque client', () => {
  const d = D('1', '2030-03-10');
  it('à répondre, en attente, à relancer', () => {
    expect(etatDe(C([d]), now)).toMatchObject({ etape: 'repondre', jours: 10, phrase: 'Sans réponse depuis 10 jours' }); expect(e(C([d]), [M('a', '2030-03-17', 'envoye')])).toBe('attente'); expect(e(C([d]), [M('a', '2030-03-11', 'envoye')])).toBe('relancer');
    expect(etatDe(C([d]), now, { 'a@exemple.fr': { envoye: '2030-03-17T00:00:00.000Z', recu: '2030-03-19T08:00:00.000Z' } })).toMatchObject({ etape: 'repondre', phrase: 'Il a répondu depuis hier' });
    expect(etatDe(C([d]), now, {}, [{ id: 'x', a: 'a@exemple.fr', objet: '', texte: '', le: '2030-03-19T00:00:00.000Z', de: '', etat: 'envoye' }]).etape).toBe('attente'); expect(e(C([{ ...d, donnees: { ...d.donnees, statut: 'contacte' } }]))).toBe('attente');
  });
  it('appel noté, rendez-vous, rappel, fin', () => {
    expect(e(C([d], [], [s({ evenements: [{ id: 'e', le: '2030-03-18T00:00:00.000Z', genre: 'appel', texte: '' }] })]))).toBe('attente'); expect(e(C([d], [], [s({ evenements: [{ id: 'e', le: '2030-03-18T00:00:00.000Z', genre: 'note', texte: '' }] })]))).toBe('repondre');
    const v = [M('a', '2030-03-17', 'envoye')]; expect(e(C([d], [], [s({ prochaine: { le: '2030-03-25', quoi: 'Visite' } })]), v)).toBe('visite'); expect(e(C([d], [], [s({ prochaine: { le: '2030-03-20', quoi: 'Visite' } })]), v)).toBe('rappel'); expect(e(C([d], [], [s({ clos: 'perdu' })]))).toBe('perdu');
    expect(e(C([d], [q({ statut: 'accepte' })]))).toBe('gagne'); expect(e(C([d], [q({ statut: 'envoye', envoyeLe: '2030-03-15' })]))).toBe('devis'); expect(e(C([D('1', '2030-03-01')], [q({ statut: 'envoye', envoyeLe: '2030-03-09', relances: [] })]), [])).toBe('relancer');
  });
  it('distingue une simple estimation d\'une demande de contact', () => {
    const x = (recontact: unknown) => D('1', '2030-03-10', { type: 'estimation', travaux: ['curage'], recontact }); expect(e(C([x(false)]))).toBe('estimation'); expect(e(C([x(true)]))).toBe('repondre');  expect(etatDe(C([x(true)]), now).delai).toEqual(d.date); expect(etatDe(C([x(false)]), now).delai).toBeUndefined(); expect(etatDe(C([d]), now, {}, [], [M('a', '2030-03-12', 'envoye'), M('b', '2030-03-14', 'recu')]).delai).toBeUndefined(); expect(e(C([x(null)]))).toBe('repondre'); expect(e(C([x(false), d]))).toBe('repondre'); expect(e(C([x(false)]), [M('a', '2030-03-12', 'recu')])).toBe('repondre'); expect(e(C([x(false)]), [M('a', '2030-03-18', 'envoye')])).toBe('attente');
    expect(proposer({ demande: x(false), signature: 'S' })[0].cle).toBe('dispo'); expect(proposer({ demande: x(true), signature: 'S' }).map(m => m.cle)).not.toContain('dispo');
  });
  it('un client, une seule ligne', () => { const l = contacts([D('2', '2030-03-12'), d, D('3', '2030-03-01', { nom: 'Autre', email: 'b@exemple.fr' })], [q({ demandeId: '1' }), q({ id: 'z', client: 'Commune test', statut: 'envoye' }), q({ id: 'b', client: 'Brouillon seul' })], [s({}), s({ id: 't', reperes: ['612345678'], nom: 'Par téléphone' })]); expect(l.map(c => [c.nom, c.demandes.length, c.devis.length, c.suivi?.id])).toEqual([['Mme Exemple', 2, 1, 's'], ['Autre', 1, 0, undefined], ['Commune test', 0, 1, undefined], ['Par téléphone', 0, 0, 't']]); expect(l[3].tel).toBe('0612345678'); });
  it('le fil dans l\'ordre, sans mail en double', () => { const v: Envoi[] = [{ id: 'e1', a: 'a@exemple.fr', objet: 'R', texte: 'x', le: '2030-03-11T00:00:00.000Z', de: '', etat: 'envoye', messageId: '<1>' }, { id: 'e2', a: 'a@exemple.fr', objet: 'S', texte: 'y', le: '2030-03-12T00:00:00.000Z', de: '', etat: 'envoye', messageId: '<2>' }]; expect(fil(C([d], [q()]), [M('m', '2030-03-11', 'envoye', { messageId: '<1>' })], v).map(x => x.genre + x.id)).toEqual(['devisqq', 'demanded1', 'mailm', 'mailee2']); });
  it('ne garde que ce que la personne a écrit', () => { expect(sansCitation('Oui, mardi.\n\nLe mar. 3 mars 2030 à 10:00, ETS <a@b.fr> a écrit :\n> Bonjour')).toBe('Oui, mardi.'); expect(sansCitation('Ok\nLe 3 mars 2030, Une Personne Au Nom Long\n<a@b.fr> a écrit :\n\nx')).toBe('Ok'); expect(sansCitation('Bonjour\n--\nMoi')).toBe('Bonjour\n--\nMoi'); expect(sansCitation('Le chantier est prêt.\nMerci')).toBe('Le chantier est prêt.\nMerci'); });
});
describe('réponses proposées', () => {
  const signature = 'ETS Exemple';
  it('demande seulement ce qui manque', () => {
    const b = analyser({ demande: D('1', '2030-03-10', { message: 'Bonjour, étang de 2000 m² à curer par aspiration, 60 cm de vase, accès par un chemin large. Travaux à l\'automne.', telephone: '0600000000', adresse: 'Hesdin' }), signature }); expect(b.manques.join(' ')).not.toMatch(/surface|épaisseur|accès pour|période|téléphone|adresse/); expect(b.manques.join(' ')).toMatch(/photos/);
    const v = analyser({ demande: D('1', '2030-03-10', { message: 'Bonjour' }), signature }); expect(v.manques.join(' ')).toMatch(/adresse.*travaux.*surface.*photos.*période.*téléphone/);
  });
  it('choisit la réponse selon la demande', () => {
    const p = (message: string, x: object = {}, y: object = {}) => proposer({ demande: D('1', '2030-03-10', { message, telephone: '0600000000', adresse: '62140 Hesdin', ...x }), signature, ...y })[0]; expect(p('Bonjour').cle).toBe('infos'); expect(p('Étang de 2000 m² à curer, 50 cm de vase à évacuer, pouvez-vous passer le voir ? accès facile').cle).toBe('visite');
    const est = p('', { type: 'estimation', type_client: 'particulier', travaux: ['hydrocurage'], surface_ha: .2, estimation_min: 10000, estimation_max: 20000, details: { hydrocurage: { epaisseur_cm: 60 } } }); expect(est.cle).toBe('prix'); expect(est.corps).toContain('10 000 à 20 000 € TTC'); expect(est.corps).toContain('environ 2 000 m²'); expect(est.objet).toContain('Hesdin');
    expect(p('Étang envasé, pouvez-vous passer le voir ?').cle).toBe('visite'); expect(analyser({ signature, photos: true }).manques.join()).not.toMatch(/photos/); expect(p('Bonjour', {}, { attend: true, joursSansReponse: 8 }).cle).toBe('relance'); expect(p('Bonjour', {}, { devis: { nom: 'Curage', fait: true } }).cle).toBe('devis'); expect(p('Bonjour', {}, { dejaEcrit: true }).corps).toContain('Merci pour votre retour');
  });
  it('toujours signé, sans trou ni valeur vide', () => { for (const x of [{}, { type: 'estimation', travaux: ['berges', 'faucardage'] }, { travaux: [], message: '' }]) for (const m of proposer({ demande: D('1', '2030-03-10', x), signature, devis: { nom: 'N', fait: true, envoyeLe: '2030-03-01' } })) { expect(m.corps.endsWith('Bien cordialement,\nETS Exemple')).toBe(true); expect(m.corps + m.objet).not.toMatch(/undefined|null|NaN|\n{3,}| {2,}/); } expect(proposer({ signature }).length).toBeGreaterThan(4); });
});
