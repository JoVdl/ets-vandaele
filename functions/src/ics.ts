import ICAL from 'ical.js';

export interface AgendaItem { title: string; start: string; end?: string }

// Events of an iCal feed between two dates, repeated ones included (with their moved and cancelled occurrences)
export function parseIcs(text: string, from: Date, to: Date): AgendaItem[] {
  const cal = new ICAL.Component(ICAL.parse(text));
  for (const tz of cal.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);

  const comps = cal.getAllSubcomponents('vevent').filter(c => c.getFirstPropertyValue('status') !== 'CANCELLED');
  const events = comps.map(c => new ICAL.Event(c));
  const out: AgendaItem[] = [];
  const push = (title: string, start: Date, end: Date | undefined) => {
    // still running at the start of the period counts too
    if (start <= to && (end && end > start ? end > from : start >= from)) {
      out.push({ title: title || '(sans titre)', start: start.toISOString(), end: end?.toISOString() });
    }
  };

  const masters = new Set(events.filter(e => !e.isRecurrenceException()).map(e => e.uid));
  for (const e of events) {
    try {
      if (e.isRecurrenceException()) {
        // handled with its series, unless the series is missing from the feed
        if (!masters.has(e.uid)) push(e.summary, e.startDate.toJSDate(), e.endDate?.toJSDate());
        continue;
      }
      if (!e.isRecurring()) { push(e.summary, e.startDate.toJSDate(), e.endDate?.toJSDate()); continue; }
      for (const x of events) if (x.isRecurrenceException() && x.uid === e.uid) e.relateException(x);
      const it = e.iterator();
      for (let n = 0, t = it.next(); t && n < 20000; t = it.next(), n++) {
        if (t.toJSDate() > to) break;
        const o = e.getOccurrenceDetails(t);
        push(o.item.summary, o.startDate.toJSDate(), o.endDate?.toJSDate());
      }
    } catch { /* one malformed event must not hide the others */ }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
