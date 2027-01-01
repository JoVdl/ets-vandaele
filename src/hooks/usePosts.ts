import { useEffect, useState, useCallback } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Montage } from '../lib/reseaux/types';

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
  titre?: string;
  heure?: string;       // HH:mm
  court?: string;       // TikTok text
  proposition?: string; // ready publication it comes from
  montage?: Montage;    // kept when the patron changed it, or for his own content
  video?: string;       // MP4 address
  affiche?: string;
  sonInstagram?: string; // track of the Instagram library played instead of the sound of the video
  sonRefuse?: string;    // track Metricool refused: the post goes with its own music (written by the server)
  auto?: boolean;       // approved for automatic publication
  valideLe?: string;    // ISO, last approval
  retire?: boolean;     // removed by the patron while Metricool still holds it
  relais?: { etat: 'programme' | 'retire' | 'erreur' | 'publie'; quand?: string; message?: string; le: string }; // written by the server
}

// Firestore refuses undefined, also inside the shots of a montage
const propre = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o));
// Social posts. Only those the patron approves (auto + statut "programme") are published on their own.
export function usePosts() {
  const [items, setItems] = useState<Post[]>([]);
  useEffect(() => onSnapshot(collection(db, COL), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) })).filter(p => !p.retire));
  }, () => { /* offline — keep last known */ }), []);

  const add = useCallback(async (p: Omit<Post, 'id'>) => {
    await addDoc(collection(db, COL), propre(p));
  }, []);
  const update = useCallback(async (id: string, patch: Partial<Omit<Post, 'id'>>) => {
    await updateDoc(doc(db, COL, id), propre(patch));
  }, []);
  const remove = useCallback(async (id: string) => { await deleteDoc(doc(db, COL, id)); }, []);
  return { items, add, update, remove };
}
