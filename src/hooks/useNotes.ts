import { useEffect, useState, useCallback } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';

const COL = 'notes';

export interface Note { id: string; texte: string; couleur: string; ordre: number; creeLe: string }

export const COULEURS_NOTE = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fbcfe8', '#e9d5ff'];

// Quick sticky notes for the patron, ordered by drag and drop
export function useNotes() {
  const [items, setItems] = useState<Note[]>([]);
  useEffect(() => onSnapshot(collection(db, COL), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Note, 'id'>) })).sort((a, b) => a.ordre - b.ordre));
  }, () => { /* offline */ }), []);

  const add = useCallback(async (texte: string) => {
    const ordre = items.length ? Math.max(...items.map(n => n.ordre)) + 1 : 0;
    return (await addDoc(collection(db, COL), { texte, couleur: COULEURS_NOTE[ordre % COULEURS_NOTE.length], ordre, creeLe: new Date().toISOString() })).id;
  }, [items]);
  const update = useCallback(async (id: string, patch: Partial<Omit<Note, 'id'>>) => { await updateDoc(doc(db, COL, id), patch); }, []);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, COL, id)); }, []);
  // Saves the new order of all notes in one batch
  const reorder = useCallback(async (ids: string[]) => {
    const batch = writeBatch(db);
    ids.forEach((id, i) => batch.update(doc(db, COL, id), { ordre: i }));
    await batch.commit();
  }, []);

  return { items, add, update, remove, reorder };
}
