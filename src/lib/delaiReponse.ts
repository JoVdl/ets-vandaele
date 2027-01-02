// The site promises an answer within 48 working hours: the clock stops at weekends and on public holidays
import { isWorkingDay } from './workingDays';

export const PROMESSE_H = 48;
const H = 36e5, minuit = (d: Date, plus = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus);
// Working hours between two moments
export function heuresOuvrees(de: Date, a: Date): number {
  let t = 0; for (let j = minuit(de); j < a; j = minuit(j, 1)) if (isWorkingDay(j)) t += Math.max(0, Math.min(+a, +minuit(j, 1)) - Math.max(+de, +j));
  return t / H;
}
export function limite(de: Date, h = PROMESSE_H): Date {
  let reste = h * H; for (let j = minuit(de); ; j = minuit(j, 1)) { if (!isWorkingDay(j)) continue; const debut = Math.max(+de, +j), fin = +minuit(j, 1); if (fin - debut >= reste) return new Date(debut + reste); reste -= fin - debut; }
}
export interface Delai { fin: Date; reste: number; part: number; ton: 'bon' | 'court' | 'retard'; pause: boolean }
// reste: working hours left, negative once late. part: what is left of the 48 hours, from 1 to 0
export function delaiReponse(recue: Date, now: Date): Delai {
  const fin = limite(recue), reste = now <= fin ? heuresOuvrees(now, fin) : -heuresOuvrees(fin, now);
  return { fin, reste, part: Math.max(0, Math.min(1, reste / PROMESSE_H)), ton: now > fin ? 'retard' : reste <= 12 ? 'court' : 'bon', pause: now <= fin && !isWorkingDay(now) };
}
export const dureeCourte = (h: number) => { const x = Math.abs(h); return x < 1 ? `${Math.max(1, Math.round(x * 60))} min` : x < 48.01 ? `${Math.floor(x)} h` : `${Math.floor(x / 24)} j`; };
