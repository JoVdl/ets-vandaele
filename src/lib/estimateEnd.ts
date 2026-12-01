import { addDays, format, startOfDay } from 'date-fns';
import { isWorkingDay } from './workingDays';
import type { SuiviSession } from '../types/suivi';

export interface EndEstimate {
  date: Date;          // day the planned hours are reached at the current rhythm
  ratePerDay: number;  // hours worked per working day so far
  doneH: number;
  remainingH: number;
}

const keyOf = (d: Date) => format(d, 'yyyy-MM-dd');
export { keyOf as dayKey };

// Working days (Mon–Fri, non-holiday, not marked off) since the first session, and the hours worked
// over them, give the rhythm. The remaining planned hours are spent at that rhythm from today.
export function estimateEnd(
  sessions: SuiviSession[],
  budgetH: number,
  offDays: Set<string>,
  now: Date = new Date(),
): EndEstimate | null {
  if (budgetH <= 0 || sessions.length === 0) return null;
  const grossH = sessions.reduce((a, s) => a + s.dureeMinutes, 0) / 60;
  // Rhythm uses effective hours (incident time removed); the budget is consumed in gross hours
  const netH = sessions.reduce((a, s) => a + Math.max(0, s.dureeMinutes - (s.incidents?.reduce((b, i) => b + i.dureeMinutes, 0) ?? 0)), 0) / 60;
  const doneH = grossH;
  const remainingH = budgetH - grossH;
  const first = sessions.reduce((min, s) => (new Date(s.dateDebut) < min ? new Date(s.dateDebut) : min), new Date(sessions[0].dateDebut));
  const today = startOfDay(now);
  // Days counted: available working days, plus any day that had a session (weekend work included),
  // so hours are never divided by fewer days than they were worked over.
  const sessionDays = new Set(sessions.map(s => keyOf(new Date(s.dateDebut))));
  let elapsed = 0;
  for (let d = startOfDay(first); d <= today; d = addDays(d, 1)) {
    const k = keyOf(d);
    if ((isWorkingDay(d) && !offDays.has(k)) || sessionDays.has(k)) elapsed++;
  }
  const ratePerDay = netH / Math.max(1, elapsed);
  if (ratePerDay <= 0) return null;
  if (remainingH <= 0) return { date: today, ratePerDay, doneH, remainingH: 0 };
  let left = remainingH;
  let d = today;
  for (let guard = 0; guard < 5000; guard++) {
    if (isWorkingDay(d) && !offDays.has(keyOf(d))) {
      left -= ratePerDay;
      if (left <= 0) break;
    }
    d = addDays(d, 1);
  }
  return { date: d, ratePerDay, doneH, remainingH };
}

