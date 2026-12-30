// How much the robot can dredge, with the same reasoning as the robot's own app: for each 40 cm cell it goes down, pumps
// the mud, comes back up and moves on. The pump always runs at full flow; its load is the share of the time it spends in
// the mud. Mud is counted in place, as sounded. Figures come from the sealed plan.
export type Charge = 0 | 1 | 2; // the robot app's modes: normal, maximum (one dig for 2 cells), extreme (one for 4)
export interface CalculRobot {
  cellule: number; descente: number; montee: number; placer: number; vitesse: number; marge: number; pause: number;
  lmin: number; part: number; charge: Charge; kw: { pompe: number; jets: number; malaxeur: number; divers: number }; kwh: { secteur: number; groupe: number };
  usureH: number; surveillanceJour: number; heuresJour: number; epaisseur: number; eau: number;
}
export interface PieceRobot { nom: string; prix?: number; achete: boolean }
export interface ReglagesRobot { charge?: Charge; part?: number; epaisseur?: number; eau?: number; heures?: number; prix?: number; alim?: 'secteur' | 'groupe' }

export interface Debit { m3h: number; charge: number; net: number } // charge: share of working time in the mud; net: left after pauses and margin
export function debitRobot(c: CalculRobot, mode: Charge, part: number, epaisseur: number, eau: number): Debit {
  const cases = [1, 2, 4][mode], retire = Math.max(0, epaisseur - Math.max(0.02, epaisseur * 0.05)), volume = retire * c.cellule ** 2 * cases;
  // Part of the pumping is done while crossing the mud, down then half-way up; at least 3 s at the bottom
  const croise = epaisseur / c.descente + epaisseur / c.montee / 2, vase = Math.max(croise + 3, volume / ((c.lmin / 60000) * part));
  // In clear water: up to 30 cm under the surface between two digs, or kept just above the mud in the two loaded modes.
  // Averages worked out by the robot's app on a full route, ends of rows and safety lifts included.
  const allerRetour = 1 / c.descente + 1 / c.montee, eauClaire = (mode ? 0.07 + eau * 0.307 : 0.1 + Math.max(0, eau - 0.3)) * allerRetour, avance = (c.cellule * Math.sqrt(cases)) / c.vitesse + c.placer + (mode ? 1 : 0);
  const secondes = vase + epaisseur / c.montee / 2 + eauClaire + avance, net = 1 / (c.marge * c.pause);
  return { m3h: (volume / secondes) * 3600 * net, charge: vase / secondes, net };
}
export interface CoutJour { energie: number; kwh: number; usure: number; surveillance: number; total: number }
export function coutJour(c: CalculRobot, heures: number, pompage: number, alim: 'secteur' | 'groupe'): CoutJour {
  const kwh = heures * (c.kw.pompe + c.kw.jets + c.kw.divers + c.kw.malaxeur * pompage), energie = kwh * c.kwh[alim], usure = c.usureH * heures;
  return { kwh, energie, usure, surveillance: c.surveillanceJour, total: energie + usure + c.surveillanceJour };
}
export const coutPieces = (l: PieceRobot[]) => ({ total: l.reduce((a, p) => a + (p.prix ?? 0), 0), achete: l.filter(p => p.achete).reduce((a, p) => a + (p.prix ?? 0), 0), manque: l.filter(p => !p.achete), sansPrix: l.filter(p => p.prix === undefined).length });
