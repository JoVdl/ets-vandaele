import { useEffect, useState, useCallback } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';

const COL = 'relances';

export type StatutRelance = 'a_faire' | 'en_attente' | 'fait';

export interface Relance {
  id: string;
  client: string;
  sujet: string;
  dateRappel?: string;   // yyyy-MM-dd
  statut: StatutRelance;
  note?: string;
  creeLe: string;        // ISO
}

// Client follow-ups for the patron dashboard. Each item is written only by an explicit action.
export function useRelances() {
  const [items, setItems] = useState<Relance[]>([]);
  useEffect(() => onSnapshot(collection(db, COL), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Relance, 'id'>) })));
  }, () => { /* offline — keep last known */ }), []);

  const add = useCallback(async (r: Omit<Relance, 'id'>) => {
    await addDoc(collection(db, COL), Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)));
  }, []);
  const update = useCallback(async (id: string, patch: Partial<Omit<Relance, 'id'>>) => {
    await updateDoc(doc(db, COL, id), Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
  }, []);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, COL, id)); }, []);

  return { items, add, update, remove };
}
