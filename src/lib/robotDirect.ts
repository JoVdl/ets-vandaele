// Live state of the robot, read only. The address comes from the sealed plan, never from this code.
export type Brut = Record<string, unknown>;
type V = Record<string, unknown>;
// Values as the database service writes them: { doubleValue: 1.2 }, { mapValue: { fields } }…
export function deplier(x: V): unknown {
  const [k, y] = Object.entries(x)[0] ?? [];
  if (k === 'mapValue') return champs((y as { fields?: Record<string, V> }).fields);
  if (k === 'arrayValue') return ((y as { values?: V[] }).values ?? []).map(deplier);
  return k === 'integerValue' || k === 'doubleValue' ? Number(y) : k === 'nullValue' ? null : y;
}
export const champs = (f: Record<string, V> = {}): Brut => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, deplier(v)]));
export const adresseValide = (u?: string): u is string => !!u && /^https:\/\/firestore\.googleapis\.com\/v1\/projects\/[a-z0-9-]+\/databases\/\(default\)\/documents$/.test(u);

export interface Direct { vu: string; enLigne: boolean; titre: string; travail?: { quoi: string; fait: number; total: number }; alertes: string[]; gps: { t: string; ok: boolean; cm?: number }; t: Brut }
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0), s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const FRAIS_MS = 30000;
export function interpreter(t: Brut, vu: string, maintenant: number): Direct {
  const enLigne = maintenant - Date.parse(vu) < FRAIS_MS, etat = s(t.robotState), sonde = s(t.bathyState), releve = !['', 'idle', 'done'].includes(sonde), alertes: string[] = [];
  const precis = n(t.carrierType) === 2, gps = !t.gpsDetected ? { t: 'GPS non détecté', ok: false } : precis ? { t: 'GPS au centimètre', ok: true, cm: Math.max(1, Math.round(n(t.accuracy) * 100)) } : n(t.carrierType) === 1 ? { t: 'GPS presque prêt', ok: false } : n(t.fixType) >= 3 ? { t: 'GPS sans correction', ok: false } : { t: 'Pas de position', ok: false };
  // Warnings describe a moment: they mean nothing once the robot is switched off
  if (enLigne) {
    for (const x of [s(t.navAlert), s(t.bathyAlert)]) if (x) alertes.push(x);
    if (t.hoseAlarm) alertes.push('Tuyau trop vrillé : le robot s\'est mis en pause'); if (t.winchBlocked) alertes.push('Treuil bloqué'); if (t.lotWait) alertes.push('Il attend la connexion pour continuer');
    if (n(t.espTemp) >= 80) alertes.push(`Carte électronique très chaude : ${Math.round(n(t.espTemp))} °C`); if (!t.gpsDetected) alertes.push('GPS non détecté : vérifie le câblage');
  }
  const total = releve ? n(t.bathyTotal) : n(t.pathTotal), fait = Math.min(total, releve ? n(t.bathyCellIdx) : n(t.currentCellIdx)), actif = releve || ['moving', 'pumping', 'paused'].includes(etat);
  const titre = !enLigne ? 'Éteint' : alertes.length ? 'Il a besoin de toi' : t.cooling ? 'Pause de refroidissement' : releve ? 'Il sonde le fond' : etat === 'pumping' ? 'Il cure' : etat === 'moving' ? 'Il se déplace' : etat === 'paused' ? 'En pause' : etat === 'manual' ? 'En manuel' : 'Allumé, à l\'arrêt';
  return { vu, enLigne, titre, travail: enLigne && actif && total > 0 ? { quoi: releve ? 'Relevé du fond' : t.testMode ? 'Test de déplacement' : 'Curage', fait, total } : undefined, alertes, gps, t };
}

export interface EtangRobot { id: string; nom: string; surface: number; sondages: number; cures: number }
export function lireEtangs(docs: { name: string; fields?: Record<string, V> }[]): EtangRobot[] {
  return docs.filter(d => !d.name.endsWith('/demo')).map(d => { const f = champs(d.fields), l = (Array.isArray(f.cellLog) ? f.cellLog : []) as Brut[]; return { id: d.name.split('/').pop()!, nom: s(f.name) || 'Sans nom', surface: Math.round(n(f.area)), sondages: l.filter(e => e.k === 'bathy').length, cures: l.filter(e => e.k === 'curage').length }; }).sort((a, b) => b.sondages - a.sondages || b.surface - a.surface);
}
