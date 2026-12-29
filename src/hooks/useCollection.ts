import { useCallback, useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc, deleteField } from 'firebase/firestore';
import { db } from '../lib/firebase';

// Live list of a small collection, with plain add / update / remove. In an update, undefined clears the field.
export function useCollection<T extends { id: string }>(name: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onSnapshot(collection(db, name), snap => {
    setItems(snap.docs.map(d => ({ ...(d.data() as object), id: d.id }) as T));
    setLoaded(true);
  }, () => { /* offline — keep last known */ }), [name]);
  const add = useCallback(async (v: Omit<T, 'id'>) => (await addDoc(collection(db, name), v)).id, [name]);
  const update = useCallback(async (id: string, patch: Partial<Omit<T, 'id'>>) => {
    await updateDoc(doc(db, name, id), Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === undefined ? deleteField() : v])));
  }, [name]);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, name, id)); }, [name]);
  return { items, loaded, add, update, remove };
}
