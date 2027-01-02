// "À traiter": what needs a decision today, worked out from the data. No AI, nothing leaves the app.
import type { Chantier } from '../types';
import type { Materiel } from '../types/materiel';
import type { Relance } from '../hooks/useRelances';
import type { Post } from '../hooks/usePosts';
import type { Chiffrage } from './chiffrage';
import { calculer } from './chiffrage';
import { chantiersAFacturer, ecartJours, lignesFactures } from './factures';
import { nomClient } from './clients';
import { getEffectiveEtat } from './etat';
import { entretiensDus } from './entretien';
import { familles } from './preparation';

export type Urgence = 0 | 1 | 2; // 0 = red, 1 = orange, 2 = to plan
export interface ActionItem { id: string; urgence: Urgence; titre: string; detail: string; href: string; montant?: number; domaine: 'facture' | 'chantier' | 'materiel' | 'relance' | 'devis' | 'post' }

export interface Sources {
  chantiers: Chantier[]; materiel: Materiel[]; relances: Relance[]; posts: Post[]; chiffrages: Chiffrage[];
  today: string; facturableDe?: (c: Chantier) => number | undefined; delaiDe?: (c: Chantier) => number;
}

const e = (n: number) => `${Math.round(n).toLocaleString('fr-FR')}\u00a0€`;
const j = (n: number) => `${n} jour${n > 1 ? 's' : ''}`;
export function aTraiter(s: Sources): ActionItem[] {
  const { today } = s;
  const out: ActionItem[] = [];
  const lignes = lignesFactures(s.chantiers, today, s.delaiDe), pointer = lignes.filter(l => l.statut === 'verifier');
  if (pointer.length) {
    out.push({ id: 'pointer', domaine: 'facture', urgence: 1, montant: pointer.reduce((a, l) => a + l.reste, 0), href: '#factures', titre: pointer.length > 1 ? `Pointer ${pointer.length} factures : payées ou non ?` : `Pointer la facture ${pointer[0].chantier.nom}`, detail: `${e(pointer.reduce((a, l) => a + l.reste, 0))}, paiement jamais renseigné` });
  }
  for (const l of lignes) {
    if (l.statut !== 'retard') continue;
    const last = l.facture.relances?.at(-1);
    if (last && ecartJours(last, today) < 10) continue; // a reminder was just sent
    out.push({ id: `retard:${l.key}`, domaine: 'facture', urgence: l.joursRetard > 30 ? 0 : 1, montant: l.reste, href: '#factures',
      titre: `Relancer ${nomClient(l.chantier) ?? l.chantier.nom} : ${e(l.reste)}`, detail: `${l.chantier.nom}, en retard de ${j(l.joursRetard)}` });
  }
  for (const a of chantiersAFacturer(s.chantiers, today, s.facturableDe)) {
    out.push({ id: `facturer:${a.chantier.id}`, domaine: 'facture', urgence: a.depuis > 7 ? 0 : 1, montant: a.reste, href: '#factures',
      titre: `Facturer ${a.chantier.nom} : ${e(a.reste)}`, detail: a.depuis ? `Terminé depuis ${j(a.depuis)}` : 'Chantier terminé' });
  }
  for (const c of s.chantiers) {
    if (c.status !== 'confirme') continue;
    const etat = getEffectiveEtat(c), dans = ecartJours(today, c.dateDebut);
    if (etat === 'en_cours' && c.dateFin < today) out.push({ id: `finir:${c.id}`, domaine: 'chantier', urgence: 1, href: '#planning', titre: `${c.nom} : toujours en cours ?`, detail: `Fin prévue il y a ${j(ecartJours(c.dateFin, today))}. Prolonge les dates ou passe-le en terminé` });
    if (etat !== 'a_venir' || dans < 0 || dans > 21) continue;
    for (const f of familles(c)) {
      const ms = s.materiel.filter(m => m.famille === f);
      const ko = ms.filter(m => m.taches.some(t => !t.fait && t.bloquant) || m.etat === 'panne' || m.etat === 'non_utilisable');
      if (ms.length && ko.length === ms.length) out.push({ id: `machine:${c.id}:${f}`, domaine: 'materiel', urgence: dans <= 7 ? 0 : 1, href: '#materiel', titre: `Aucun engin prêt pour ${c.nom}`, detail: `Début dans ${j(dans)}. À remettre en état : ${ko.slice(0, 2).map(m => m.nom).join(', ')}` });
    }
    if (dans <= 14 && c.latitude == null) out.push({ id: `lieu:${c.id}`, domaine: 'chantier', urgence: 2, href: '#planning', titre: `Localiser ${c.nom}`, detail: `Début dans ${j(dans)}, sans adresse sur la carte` });
  }
  for (const m of s.materiel) for (const x of entretiensDus(m, today)) {
    if (x.etat === 'ok') continue;
    out.push({ id: `entretien:${m.id}:${x.entretien.id}`, domaine: 'materiel', urgence: x.etat === 'du' ? 1 : 2, href: `#materiel/${m.id}`, titre: `${x.entretien.libelle} : ${m.nom}`, detail: x.texte });
  }
  for (const r of s.relances) if (r.statut !== 'fait' && r.dateRappel && r.dateRappel <= today) {
    const n = ecartJours(r.dateRappel, today);
    out.push({ id: `relance:${r.id}`, domaine: 'relance', urgence: n > 7 ? 0 : 1, href: '#gestion/relances', titre: `Rappeler ${r.client}`, detail: `${r.sujet}${n ? `, prévu il y a ${j(n)}` : ', prévu aujourd\'hui'}` });
  }
  for (const c of s.chiffrages) if (c.statut === 'envoye' && c.envoyeLe && ecartJours(c.relances?.at(-1) ?? c.envoyeLe, today) >= 10) {
    out.push({ id: `devis:${c.id}`, domaine: 'devis', urgence: 2, href: `#devis/${c.id}`, montant: calculer(c).totalTTC, titre: `Devis sans réponse : ${c.nom}`, detail: `Envoyé il y a ${j(ecartJours(c.envoyeLe, today))}` });
  }
  for (const p of s.posts) {
    const auto = p.statut === 'programme' && !!p.auto, erreur = auto && p.relais?.etat === 'erreur' && (!p.valideLe || p.valideLe <= p.relais.le), rate = auto && !!p.date && p.date < today && p.relais?.etat !== 'programme', avalider = !auto && p.statut !== 'publie' && p.statut !== 'brouillon' && !!p.date && p.date <= today;
    if (erreur || rate || avalider) out.push({ id: `post:${p.id}`, domaine: 'post', urgence: 2, href: '#gestion/reseaux', titre: erreur ? 'Publication refusée par Metricool' : rate ? 'Publication qui n\'est pas partie' : 'Publication à valider', detail: (erreur && p.relais?.message) || p.titre || p.texte.slice(0, 70) });
  }
  return out.sort((a, b) => a.urgence - b.urgence || (b.montant ?? 0) - (a.montant ?? 0));
}
