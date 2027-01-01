import { useCallback, useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import type { Essai, Lot, Rythme } from '../lib/reseaux/programme';

const propre = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));
// Photos and clips added for the social posts, grouped by job
export function useMedias() {
  const [lots, setLots] = useState<Lot[]>([]);
  useEffect(() => onSnapshot(collection(db, 'medias'), s => setLots(s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Lot, 'id'>) })).sort((a, b) => b.creeLe.localeCompare(a.creeLe))), () => { /* offline */ }), []);
  const ajouter = useCallback(async (l: Omit<Lot, 'id'>) => (await addDoc(collection(db, 'medias'), propre(l))).id, []);
  const modifier = useCallback((id: string, l: Partial<Omit<Lot, 'id'>>) => updateDoc(doc(db, 'medias', id), propre(l)), []);
  const supprimer = useCallback(async (l: Lot) => { await deleteDoc(doc(db, 'medias', l.id)); await Promise.all(l.fichiers.map(f => deleteObject(ref(storage, f.chemin)).catch(() => undefined))); }, []);
  return { lots, ajouter, modifier, supprimer };
}

export interface Reglages { rythme: Rythme; ecartees: string[]; passage?: string; essai?: Essai | null; testSon: boolean; quota: number | null }
const DEFAUT: Reglages = { rythme: 3, ecartees: [], testSon: true, quota: 20 };
export function useReglagesReseaux() {
  const [r, setR] = useState<Reglages>(DEFAUT);
  useEffect(() => onSnapshot(doc(db, 'config', 'reseaux'), s => setR({ ...DEFAUT, ...(s.data() as Partial<Reglages> | undefined) }), () => { /* offline */ }), []);
  const regler = useCallback((p: Partial<Reglages>) => setDoc(doc(db, 'config', 'reseaux'), p, { merge: true }), []);
  return { ...r, regler };
}
