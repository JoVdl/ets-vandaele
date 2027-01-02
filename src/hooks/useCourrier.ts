import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth } from '../lib/connexion';
import { db } from '../lib/firebase';
import type { Activite, Echange, Envoi, Suivi } from '../lib/filClient';
import { useCollection } from './useCollection';

const ADRESSE = import.meta.env.VITE_EMULATOR ? 'http://127.0.0.1:5001/ets-vandaele/europe-west1/courrier' : 'https://europe-west1-ets-vandaele.cloudfunctions.net/courrier';
export async function appelerCourrier<T>(corps: Record<string, unknown>): Promise<T> {
  let r: Response; try { r = await fetch(ADRESSE, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` }, body: JSON.stringify(corps) }); } catch { throw new Error('Connexion impossible. Vérifie le réseau.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error ?? 'Messagerie indisponible'); return d as T;
}
export const useSuivis = () => useCollection<Suivi>('suivis');
export const useEnvois = () => useCollection<Envoi>('courrier_envois');
export interface Boites { pro: string | null; gmail: string | null }

// The boxes linked, and how the letters are signed
const SIGNATURE = 'ETS Vandaele Marcel et Fils';
let boitesLues: Boites | null = null;
export function useBoites() {
  const [boites, setBoites] = useState(boitesLues), [err, setErr] = useState(''), [r, setR] = useState<{ signature?: string; nom?: string }>({});
  useEffect(() => { let fini = false; if (!boitesLues) appelerCourrier<Boites>({ action: 'etat' }).then(b => { boitesLues = b; if (!fini) setBoites(b); }).catch(e => { if (!fini) setErr(e.message); }); return () => { fini = true; }; }, []);
  useEffect(() => onSnapshot(doc(db, 'config', 'courrier'), s => setR((s.data() as object | undefined) ?? {}), () => undefined), []);
  return {
    boites, err, signature: r.signature ?? SIGNATURE, nom: r.nom ?? SIGNATURE, regler: (x: { signature?: string; nom?: string }) => setDoc(doc(db, 'config', 'courrier'), x, { merge: true }),
    relier: async (adresse: string, secret: string) => { const { pro } = await appelerCourrier<{ pro: string }>({ action: 'relier', adresse, secret }); boitesLues = { gmail: boitesLues?.gmail === pro ? null : boitesLues?.gmail ?? null, pro }; setBoites(boitesLues); },
    oublier: async () => { await appelerCourrier({ action: 'oublier' }); boitesLues = null; setBoites(await appelerCourrier<Boites>({ action: 'etat' })); },
  };
}

// Who wrote last, for a whole list. Read again after five minutes
let act: { cle: string; le: number; v: Activite } = { cle: '', le: 0, v: {} };
export const oublierActivite = () => { act = { ...act, le: 0 }; };
export function useActivite(mails: string[]): Activite {
  const cle = useMemo(() => [...new Set(mails)].slice(0, 60).sort().join(' '), [mails]), [v, setV] = useState<Activite>(act.v);
  useEffect(() => { let fini = false; if (!cle || (act.cle === cle && Date.now() - act.le < 300000)) return; appelerCourrier<{ activite: Activite }>({ action: 'activite', adresses: cle.split(' ') }).then(r => { act = { cle, le: Date.now(), v: r.activite }; if (!fini) setV(r.activite); }).catch(() => undefined); return () => { fini = true; }; }, [cle]);
  return v;
}
export function useEchanges(mail?: string) {
  const [x, setX] = useState<{ de: string; items: Echange[]; manque: string[]; err?: string } | null>(null), [n, setN] = useState(0);
  useEffect(() => { if (!mail) return; let fini = false; appelerCourrier<{ items: Echange[]; manque: string[] }>({ action: 'echanges', adresse: mail }).then(r => { if (!fini) setX({ de: mail, ...r }); }).catch(e => { if (!fini) setX({ de: mail, items: [], manque: [], err: e.message }); }); return () => { fini = true; }; }, [mail, n]);
  const bon = x?.de === mail ? x : null; return { mails: bon?.items ?? VIDE, manque: bon?.manque ?? [], err: bon?.err, enCours: !!mail && !bon, relire: () => setN(k => k + 1) };
}
const VIDE: Echange[] = [];
