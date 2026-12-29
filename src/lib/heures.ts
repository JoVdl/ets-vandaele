// Monthly time sheet of the salarié: recorded sessions + hours typed by hand, with weekly overtime
export type TypeHeures = 'chantier' | 'atelier' | 'trajet' | 'conge' | 'maladie' | 'ferie';
export const TYPES_HEURES: Record<TypeHeures, { label: string; travail: boolean }> = {
  chantier: { label: 'Chantier', travail: true }, atelier: { label: 'Atelier', travail: true }, trajet: { label: 'Trajet', travail: true },
  conge: { label: 'Congé', travail: false }, maladie: { label: 'Maladie', travail: false }, ferie: { label: 'Férié', travail: false },
};
export interface SaisieHeures { id: string; personne: string; date: string; heures: number; type: TypeHeures; note?: string }
export interface SessionCourte { dateDebut: string; dateFin?: string; dureeMinutes: number; operateur: string; chantierNom: string }

export interface JourHeures {
  date: string; semaine: string;       // Monday of the week
  sessionsH: number;                   // from the tracking tool, lunch break removed
  saisies: SaisieHeures[];
  travail: number; absence: number;
  debut?: string; fin?: string; chantiers: string[];
}
export interface SemaineHeures { semaine: string; travail: number; normales: number; sup25: number; sup50: number }

const jourLocal = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const heureLocale = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function lundiDe(date: string): string {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10);
}
const r2 = (n: number) => Math.round(n * 100) / 100;

// Days between two dates (included). The lunch break is removed once per day, only from days longer than 6 h.
export function feuille(debut: string, fin: string, sessions: SessionCourte[], saisies: SaisieHeures[], pauseMin: number): JourHeures[] {
  const jours: JourHeures[] = [];
  for (let d = debut; d <= fin;) {
    const ss = sessions.filter(s => jourLocal(s.dateDebut) === d).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut));
    const brut = ss.reduce((a, s) => a + s.dureeMinutes, 0) / 60;
    // a real gap between two sessions already counts as the break
    const trou = ss.slice(1).reduce((a, s, i) => a + (ss[i].dateFin ? Math.max(0, (Date.parse(s.dateDebut) - Date.parse(ss[i].dateFin!)) / 60000) : 0), 0);
    const pause = brut > 6 ? Math.max(0, pauseMin - trou) / 60 : 0;
    const mine = saisies.filter(x => x.date === d);
    const sessionsH = r2(Math.max(0, brut - pause));
    jours.push({
      date: d, semaine: lundiDe(d), sessionsH, saisies: mine,
      travail: r2(sessionsH + mine.filter(x => TYPES_HEURES[x.type].travail).reduce((a, x) => a + x.heures, 0)),
      absence: r2(mine.filter(x => !TYPES_HEURES[x.type].travail).reduce((a, x) => a + x.heures, 0)),
      debut: ss[0] && heureLocale(ss[0].dateDebut), fin: ss.length && ss[ss.length - 1].dateFin ? heureLocale(ss[ss.length - 1].dateFin!) : undefined,
      chantiers: [...new Set(ss.map(s => s.chantierNom))],
    });
    const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); d = x.toISOString().slice(0, 10);
  }
  return jours;
}

// French legal scale: 35 h a week, +25 % for the next 8 hours, +50 % beyond
export function parSemaine(jours: JourHeures[]): SemaineHeures[] {
  const m = new Map<string, number>();
  for (const j of jours) m.set(j.semaine, (m.get(j.semaine) ?? 0) + j.travail);
  return [...m].map(([semaine, travail]) => ({
    semaine, travail: r2(travail), normales: r2(Math.min(35, travail)), sup25: r2(Math.min(8, Math.max(0, travail - 35))), sup50: r2(Math.max(0, travail - 43)),
  }));
}

export const hhmm = (h: number) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`; };
