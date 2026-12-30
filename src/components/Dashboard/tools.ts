import { Calculator, CalendarRange, Clock, Compass, Gavel, Inbox, Landmark, Radio, ReceiptEuro, Users, Wrench, type LucideIcon } from 'lucide-react';
import type { Tone } from '../ui/kit';

export const APPS: { href: string; label: string; icon: LucideIcon; tone: Tone; mots: string }[] = [
  { href: '#suivi', label: 'Suivi', icon: Radio, tone: 'green', mots: 'gps session chantier volume carte gasoil' },
  { href: '#planning', label: 'Planning', icon: CalendarRange, tone: 'blue', mots: 'plan de charge gantt calendrier dates' },
  { href: '#factures', label: 'Factures', icon: ReceiptEuro, tone: 'indigo', mots: 'paiement impaye retard relance argent' },
  { href: '#gestion', label: 'Messages', icon: Inbox, tone: 'teal', mots: 'mails gestion reseaux posts rappels' },
  { href: '#banque', label: 'Banque', icon: Landmark, tone: 'teal', mots: 'compte releve virement depense tresorerie solde compta justificatif import' },
  { href: '#plan', label: 'Plan', icon: Compass, tone: 'brand', mots: 'objectif annee cap etapes robot marche simulateur strategie vendredi' },
  { href: '#devis', label: 'Devis', icon: Calculator, tone: 'orange', mots: 'chiffrage prix estimation marge' },
  { href: '#marches', label: 'Marchés', icon: Gavel, tone: 'red', mots: 'appels offres boamp public consultation dce wateringues commune' },
  { href: '#clients', label: 'Clients', icon: Users, tone: 'purple', mots: 'contacts telephone annuaire' },
  { href: '#heures', label: 'Heures', icon: Clock, tone: 'pink', mots: 'paie salarie conge pointage' },
  { href: '#materiel', label: 'Matériel', icon: Wrench, tone: 'gray', mots: 'engins pelle entretien vidange reparation' },
];
