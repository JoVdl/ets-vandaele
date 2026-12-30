import { describe, expect, it } from 'vitest';
import { evenement, idAgenda } from '../functions/src/agenda';

describe('ajout de rendez-vous', () => {
  it('retrouve l\'agenda dans l\'adresse privée', () => {
    expect(idAgenda(' https://calendar.google.com/calendar/ical/test%40exemple.fr/private-abc/basic.ics')).toBe('test@exemple.fr');
    expect(idAgenda('https://exemple.fr/x.ics')).toBeNull();
  });
  it('heure française, durée, passage de minuit', () => {
    expect(evenement({ titre: 'Visite', date: '2027-07-04', heure: '23:30', duree: 60 })).toMatchObject({ summary: 'Visite', start: { dateTime: '2027-07-04T23:30:00', timeZone: 'Europe/Paris' }, end: { dateTime: '2027-07-05T00:30:00' } });
  });
  it('journée entière : la fin est le lendemain', () => {
    expect(evenement({ titre: 'Foire', date: '2027-12-31' })).toMatchObject({ start: { date: '2027-12-31' }, end: { date: '2028-01-01' } });
  });
  it('refuse les saisies impossibles', () => {
    for (const b of [{ titre: '', date: '2027-01-01' }, { titre: 'x', date: '2027-02-30' }, { titre: 'x', date: '2027-01-01', heure: '25:00' }, { titre: 'x', date: '2027-01-01', heure: '10:00', duree: 9000 }]) expect(typeof evenement(b)).toBe('string');
  });
});
