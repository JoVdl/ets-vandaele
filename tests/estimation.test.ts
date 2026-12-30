import { describe, expect, it } from 'vitest';
import { bornes, categoriesDe, court, dureeTotale, estimer, parAn } from '../src/lib/estimation';
const d = (x: object) => ({ textes: [], lots: [], ...x });
describe('estimation d\'un marché', () => {
  it('durée avec les reconductions', () => { expect(dureeTotale(12, 'reconductible tacitement trois fois')).toBe(48); expect(dureeTotale(24, 'pour 4 ans maximum')).toBe(48); expect(dureeTotale(48, 'reconduit 3 fois')).toBe(48); expect(dureeTotale(undefined, '')).toBeUndefined(); });
  it('minimum et maximum écrits dans le texte', () => {
    expect(bornes('lot n°1 : Montant minimum 200 000 euro(s) HT pour 4 ans / montant maximum : 800 000 euro(s) HT lot n°2 : Montant minimum 50 000 euros / montant maximum : 200 000 euros')).toEqual([{ min: 200000, max: 800000, parAn: false }, { min: 50000, max: 200000, parAn: false }]);
    expect(bornes('Pour chaque période de l\'accord-cadre, le montant maximum est fixé à : Montant maximum HT 35 000,00 €')).toEqual([{ max: 35000, parAn: true }]);
    expect(bornes('Le maximum des pénalités est de 1 000 €')).toEqual([]);
  });
  it('plafond par an sur toute la durée', () => { const e = estimer(d({ textes: ['montant maximum annuel de 150 000 € HT, reconductible 3 fois'], mois: 12 }))!; expect(e).toMatchObject({ base: 'plafond', mois: 48 }); expect(e.lots[0].max).toBe(600000); expect(parAn(e).haut).toBe(150000); });
  it('lots, fourchette, et rien plutôt qu\'un chiffre inventé', () => {
    expect(parAn(estimer(d({ lots: [{ nom: 'A', montant: 80000 }, { nom: 'B', montant: 40000 }], mois: 24 }))!)).toEqual({ bas: 20000, haut: 40000, lots: 2 });
    expect(estimer(d({ bas: 80000, haut: 300000, mois: 24 }))).toMatchObject({ base: 'fourchette', lots: [{ min: 80000, max: 300000 }] }); expect(estimer(d({ textes: ['Travaux de curage'] }))).toBeUndefined();
  });
  it('métiers', () => { expect(categoriesDe('Curage de fossés')).toEqual(['curage']); expect(categoriesDe('Faucardage des roseaux de l\'étang')).toEqual(['faucardage', 'riviere']); expect(court(1500000)).toBe('1,5 M€'); expect(court(35000)).toBe('35 000 €'); });
});
