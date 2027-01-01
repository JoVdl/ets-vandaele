// Most lively moments of a clip: a few small images are compared, and the spots where the picture changes most are kept
export function choisirPassages(mouvements: { t: number; v: number }[], duree: number, nb: number, longueur: number): number[] {
  const max = Math.max(0, duree - longueur); if (duree <= longueur * 1.4) return [0];
  const pris: number[] = [];
  for (const { t } of [...mouvements].sort((a, b) => b.v - a.v)) { const d = Math.min(max, Math.max(0, t - longueur / 2)); if (pris.every(x => Math.abs(x - d) >= longueur)) pris.push(d); if (pris.length === nb) break; }
  return pris.sort((a, b) => a - b).map(x => Math.round(x * 10) / 10);
}
