import { describe, expect, it } from 'vitest';
import type { Chantier } from '../src/types';
import type { Materiel } from '../src/types/materiel';
import { controles, kmDepot, pret } from '../src/lib/preparation';
import { milieuDe, verdict, type JourMeteo } from '../src/lib/joursTravail';

const c = (o: Partial<Chantier> = {}) => ({ id: 'a', nom: 'X', client: 'Mairie Test', type: 'curage_mecanique', status: 'confirme', dateDebut: '2030-01-05', dateFin: '2030-01-06', chiffreAffaire: 1000, devisSigne: true, latitude: 48.85, longitude: 2.35, ...o }) as Chantier;
const pelle = (bloque: boolean) => ({ id: 'p', nom: 'Pelle A', famille: 'pelle', etat: 'operationnel', journal: [], suiviDepuis: '2029-01-01', taches: bloque ? [{ id: 't', texte: 'Fuite', bloquant: true, fait: false }] : [] }) as Materiel;

describe('chantier prêt', () => {
  it('voit la panne, le contact manquant et les cases cochées', () => {
    const l = controles(c(), [pelle(true)], [], { prevenu: '2030-01-01' }), ok = Object.fromEntries(l.map(x => [x.id, x.ok]));
    expect(ok).toMatchObject({ 'engin-pelle': false, lieu: true, contact: false, prix: true, prevenu: true, transport: false, logement: false });
    const tout = controles(c({ latitude: 50.3, longitude: 1.9 }), [pelle(false)], [{ id: 'f', nom: 'mairie test', tel: '01' }], { prevenu: 'x', transport: 'x', acces: 'x', carburant: 'x' });
    expect(tout.some(x => x.id === 'logement')).toBe(false); expect(pret(tout)).toBe(100);
  });
  it('distance du dépôt', () => { expect(kmDepot({})).toBeNull(); expect(kmDepot(c())!).toBeGreaterThan(150); });
});
describe('jour de travail selon la météo', () => {
  const j = (date: string, o: Partial<JourMeteo> = {}): JourMeteo => ({ date, code: 2, max: 9, min: 3, pluie: 0, vent: 20, ...o });
  it('le sol garde la pluie des deux jours précédents, pas l\'eau', () => {
    const js = [j('1', { pluie: 18 }), j('2', { pluie: 14 }), j('3')];
    expect(verdict(js, '3', 'terre')?.niveau).toBe('mauvais'); expect(verdict(js, '3', 'eau')?.niveau).toBe('bon');
  });
  it('vent et gel arrêtent la drague, le vent arrête le bois plus tôt que la pelle', () => {
    expect(verdict([j('1', { vent: 65 })], '1', 'eau')?.niveau).toBe('mauvais'); expect(verdict([j('1', { vent: 65 })], '1', 'bois')?.niveau).toBe('mauvais'); expect(verdict([j('1', { vent: 65 })], '1', 'terre')?.niveau).toBe('bon');
    expect(verdict([j('1', { min: -3 })], '1', 'eau')?.niveau).toBe('moyen'); expect(verdict([], '1', 'eau')).toBeNull(); expect(milieuDe('curage_aspiration')).toBe('eau');
  });
});
