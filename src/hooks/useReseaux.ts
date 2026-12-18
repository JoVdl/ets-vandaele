import { useEffect, useState, useCallback } from 'react';
import { collection, onSnapshot, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';

const COL = 'reseaux';

export const RESEAUX = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok' } as const;
export type Reseau = keyof typeof RESEAUX;

// type 'post': one publication (date, title, reach); type 'abonnes': follower count at a date
export interface ReseauEntree {
  id: string;
  type: 'post' | 'abonnes';
  reseau: Reseau;
  date: string;        // ISO
  titre?: string;
  portee?: number;
  nombre?: number;     // followers
}

export function useReseaux() {
  const [items, setItems] = useState<ReseauEntree[]>([]);
  useEffect(() => onSnapshot(collection(db, COL), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<ReseauEntree, 'id'>) })));
  }, () => { /* offline */ }), []);

  const add = useCallback(async (e: Omit<ReseauEntree, 'id'>) => {
    await addDoc(collection(db, COL), Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
  }, []);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, COL, id)); }, []);
  return { items, add, remove };
}
