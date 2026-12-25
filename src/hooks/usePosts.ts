import { useEffect, useState, useCallback } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';

const COL = 'posts';

export type StatutPost = 'brouillon' | 'a_valider' | 'programme' | 'publie';
export const PLATEFORMES = ['Facebook', 'Instagram', 'TikTok', 'LinkedIn'] as const;

export interface Post {
  id: string;
  texte: string;
  plateformes: string[];
  date?: string;        // yyyy-MM-dd, date prévue
  media?: string[];     // public image URLs (required for Instagram and TikTok)
  metricoolId?: string; // id returned by Metricool once the post is sent
  statut: StatutPost;
  creeLe: string;       // ISO
}

// Social posts prepared by hand. Nothing is published automatically: the statut is changed by the patron.
export function usePosts() {
  const [items, setItems] = useState<Post[]>([]);
  useEffect(() => onSnapshot(collection(db, COL), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) })));
  }, () => { /* offline — keep last known */ }), []);

  const add = useCallback(async (p: Omit<Post, 'id'>) => {
    await addDoc(collection(db, COL), Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)));
  }, []);
  const update = useCallback(async (id: string, patch: Partial<Omit<Post, 'id'>>) => {
    await updateDoc(doc(db, COL, id), Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
  }, []);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, COL, id)); }, []);
  return { items, add, update, remove };
}
