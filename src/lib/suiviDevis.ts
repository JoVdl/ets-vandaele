// Where every quote stands, whether it was made here or typed directly in Henrri
import { calculer, type Chiffrage } from './chiffrage';
import { ecartJours } from './factures';
import type { DevisHenrri } from './henrri';

export type Etape = 'finir' | 'relancer' | 'attente' | 'accepte' | 'refuse';
export const ETAPES: Record<Etape, { nom: string; court: string }> = { finir: { nom: 'À finir', court: 'À finir' }, relancer: { nom: 'À relancer', court: 'À relancer' }, attente: { nom: 'Envoyés, en attente', court: 'En attente' }, accepte: { nom: 'Acceptés', court: 'Acceptés' }, refuse: { nom: 'Refusés', court: 'Refusés' } };
export const RELANCE_JOURS = 10;
export interface SuiviDevis { cle: string; nom: string; client?: string; ttc: number; etape: Etape; jours?: number; date: string; c?: Chiffrage; h?: DevisHenrri }

export function suivreDevis(chiffrages: Chiffrage[], henrri: DevisHenrri[], today: string): SuiviDevis[] {
  const lies = new Set(chiffrages.map(c => c.henrri?.id)), numeros = new Set(chiffrages.map(c => c.numero?.trim().toLowerCase()).filter(Boolean));
  const attente = (depuis?: string): { etape: Etape; jours?: number } => { const j = depuis ? Math.max(0, ecartJours(depuis, today)) : undefined; return { etape: j !== undefined && j >= RELANCE_JOURS ? 'relancer' : 'attente', jours: j }; };
  const a = chiffrages.map((c): SuiviDevis => ({ cle: c.id, nom: c.nom || 'Sans nom', client: c.client, ttc: calculer(c).totalTTC, date: c.envoyeLe ?? c.majLe.slice(0, 10), c, h: henrri.find(h => h.id === c.henrri?.id), ...(c.statut === 'envoye' ? attente(c.relances?.at(-1) ?? c.envoyeLe) : { etape: c.statut === 'brouillon' ? 'finir' as const : c.statut }) }));
  // Typed in Henrri without passing here. Sent more than four months ago without an answer: no longer worth a reminder
  const b = henrri.filter(h => !lies.has(h.id) && !(h.numero && numeros.has(h.numero.toLowerCase()))).flatMap((h): SuiviDevis[] => { const s = h.accepte ? { etape: 'accepte' as const } : !h.finalise ? { etape: 'finir' as const } : attente(h.date ?? undefined); return !h.accepte && h.date && ecartJours(h.date, today) > 120 ? [] : [{ cle: `h${h.id}`, nom: h.titre || h.numero || 'Devis Henrri', client: h.client ?? undefined, ttc: h.ttc, date: h.date ?? '', h, ...s }]; });
  return [...a, ...b].sort((x, y) => (y.jours ?? 0) - (x.jours ?? 0) || y.date.localeCompare(x.date));
}
const fr = (d: string) => d.split('-').reverse().join('/');
export function relanceDevis(s: SuiviDevis): { objet: string; corps: string } {
  const n = s.c?.numero ?? s.h?.numero, env = s.c?.envoyeLe ?? s.h?.date, deja = (s.c?.relances?.length ?? 0) > 0;
  return { objet: `Devis${n ? ` ${n}` : ''} : ${s.nom}`, corps: `Bonjour,\n\n${deja ? 'Je reviens vers vous' : 'Je me permets de revenir vers vous'} au sujet du devis${n ? ` ${n}` : ''}${env ? ` envoyé le ${fr(env)}` : ''} (${s.nom}).\n\nAvez-vous pu en prendre connaissance ? Je reste disponible pour en parler ou l'adapter si besoin.\n\nBien cordialement,\nETS Vandaele Marcel et Fils` };
}
