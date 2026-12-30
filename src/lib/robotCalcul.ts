// How much the robot can dredge, with the same reasoning as the robot's own app: for each 40 cm cell it goes down, pumps
// the mud, comes back up and moves on. Mud is counted in place, as sounded. Figures come from the sealed plan.
export interface PompeRobot { id: string; nom: string; lmin: number; part: number; note: string } // part: share of mud in what is pumped
export interface CalculRobot {
  cellule: number; descente: number; montee: number; placer: number; vitesse: number; marge: number; pause: number;
  pompes: PompeRobot[]; kw: { pompe: number; jets: number; malaxeur: number; divers: number }; kwh: { secteur: number; groupe: number };
  usureH: number; surveillanceJour: number; heuresJour: number; epaisseur: number; eau: number;
}
export interface PieceRobot { nom: string; prix?: number; achete: boolean }
export interface ReglagesRobot { pompe?: string; epaisseur?: number; eau?: number; heures?: number; prix?: number; alim?: 'secteur' | 'groupe'; basse?: boolean }

export interface Debit { m3h: number; secondes: number; volume: number; pompage: number } // per cell: seconds, m³, share of the time spent pumping mud
export function debitRobot(c: CalculRobot, p: Pick<PompeRobot, 'lmin' | 'part'>, epaisseur: number, eau: number, basse = false): Debit {
  const retire = Math.max(0, epaisseur - Math.max(0.02, epaisseur * 0.05)), volume = retire * c.cellule ** 2, dansVase = volume / ((p.lmin / 60000) * p.part);
  // Part of the pumping is already done while crossing the mud, down then half-way up
  const croise = epaisseur / c.descente + epaisseur / c.montee / 2, fond = Math.max(3, dansVase - croise);
  // The pump stays 30 cm under the surface between two cells, or 20 cm above the mud when kept low
  const course = basse ? Math.min(epaisseur + 0.2, eau + epaisseur) : Math.max(epaisseur, eau + epaisseur - 0.3);
  const secondes = (course / c.descente + fond + course / c.montee + c.cellule / c.vitesse + c.placer) * c.marge * c.pause;
  return { m3h: (volume / secondes) * 3600, secondes, volume, pompage: Math.min(1, ((fond + croise) * c.marge * c.pause) / secondes) };
}
export interface CoutJour { energie: number; kwh: number; usure: number; surveillance: number; total: number }
export function coutJour(c: CalculRobot, heures: number, pompage: number, alim: 'secteur' | 'groupe'): CoutJour {
  const kwh = heures * (c.kw.pompe + c.kw.jets + c.kw.divers + c.kw.malaxeur * pompage), energie = kwh * c.kwh[alim], usure = c.usureH * heures;
  return { kwh, energie, usure, surveillance: c.surveillanceJour, total: energie + usure + c.surveillanceJour };
}
export const coutPieces = (l: PieceRobot[]) => ({ total: l.reduce((a, p) => a + (p.prix ?? 0), 0), achete: l.filter(p => p.achete).reduce((a, p) => a + (p.prix ?? 0), 0), manque: l.filter(p => !p.achete), sansPrix: l.filter(p => p.prix === undefined).length });
