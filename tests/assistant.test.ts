import { describe, expect, it } from 'vitest';
import { analyser, dateDans, quantitesDans } from '../src/lib/assistant';
import { regrouper } from '../src/lib/clients';
import type { Chantier } from '../src/types';
import type { Materiel } from '../src/types/materiel';

const today = '2026-12-30'; // Wednesday
const ch = (nom: string, client?: string): Chantier => ({ id: nom, nom, client, type: 'curage_aspiration', status: 'confirme', dateDebut: '2026-11-02', dateFin: '2026-12-14', devisSigne: true, acomptePaye: false, createdAt: '', updatedAt: '' });
const chantiers = [ch('Lac des Aulnes'), ch('Curage Valbourg', 'Martel'), ch('CEN - Rochefontaine', 'CEN'), ch('Curage à la pelle Bellona')];
const materiel = ['Véhicule Ford Ranger', 'Komatsu PC160LC-7', 'Petite benne tracteur'].map(nom => ({ id: nom, nom, famille: 'pelle', etat: 'operationnel', journal: [], taches: [], suiviDepuis: '' }) as Materiel);
const ctx = { chantiers, materiel, clients: regrouper(chantiers, [], [], today), today };
const a = (t: string) => analyser(t, ctx);

describe('lecture des notes', () => {
  it('comprend les notes courantes', () => {
    const g = a('Faire emprise GPS lac des aulnes + facture');
    expect(g.intentions).toEqual(['facture', 'suivi']); expect(g.chantier?.nom).toBe('Lac des Aulnes');
    const s = a('Appeler le chateau de Montclair\nMessage laissé');
    expect(s.intentions).toEqual(['rappel']); expect(s.qui).toBe('chateau de Montclair'); expect(s.chantier).toBeUndefined();
    const f = a('Commander moteur Ford Ranger');
    expect(f.intentions).toEqual(['achat']); expect(f.engin?.nom).toBe('Véhicule Ford Ranger');
  });
  it('prépare un devis avec ses quantités', () => {
    const d = a("Devis pour la mairie de Valbourg, curage étang 3 000 m² sur 80 cm");
    expect(d.intentions).toEqual(['devis']); expect(d.quantites).toMatchObject({ surfaceM2: 3000, epaisseurM: 0.8 }); expect(d.type).toBe('curage_aspiration');
  });
  it('distingue facture, impayé et relance de devis', () => {
    expect(a('Faire la facture de Valbourg').intentions).toEqual(['facture']);
    expect(a('Relancer Bellona facture pas payée').intentions).toEqual(['paiement']);
    expect(a('Relancer le devis Rochefontaine').intentions).toEqual(['rappel']);
    expect(a('facture bellonna').chantier?.nom).toBe('Curage à la pelle Bellona');
  });
  it('retrouve client, réparation, congé', () => {
    expect(a('Appeler Martel vendredi')).toMatchObject({ intentions: ['rappel'], date: '2027-01-01' });
    expect(a('Appeler Martel').client?.nom).toBe('Martel');
    expect(a('fuite hydraulique sur la Komatsu')).toMatchObject({ intentions: ['reparation'] });
    expect(a('Paul en congé lundi').intentions).toEqual(['conge']);
  });
  it('ne force rien sur une note libre', () => expect(a('Idée : bâche bleue au dépôt').intentions).toEqual([]));
  it('lit les dates', () => {
    expect(dateDans('demain', today)).toBe('2026-12-31'); expect(dateDans('le 12 janvier', today)).toBe('2027-01-12'); expect(dateDans('le 05/01', today)).toBe('2027-01-05');
    expect(dateDans('dans 2 semaines', today)).toBe('2027-01-13'); expect(dateDans('rien', today)).toBeUndefined();
  });
  it('lit les quantités', () => {
    expect(quantitesDans('2,5 ha de broyage').surfaceM2).toBe(25000); expect(quantitesDans('300 m de berge').lineaireM).toBe(300);
    expect(quantitesDans('5 jours à 1 500 €')).toMatchObject({ jours: 5, montant: 1500 });
  });
});
