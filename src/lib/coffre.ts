// Sealed documents: the plan and the watch list hold private figures, so they are encrypted before they are stored.
// The key never leaves the devices that hold it; it arrives through a private link "#plan/cle=…" opened once.
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { db } from './firebase';

export type NomCoffre = 'plan' | 'veille' | 'etat' | 'banque';
interface Scelle { iv: string; data: string; maj?: string }

const CLE = 'coffre_cle';
const abonnes = new Set<() => void>();
export const cleValide = (c: string) => /^[A-Za-z0-9_-]{43}$/.test(c);
export const lireCle = (): string => { try { return localStorage.getItem(CLE) ?? ''; } catch { return ''; } };
export function poserCle(c: string): boolean {
  const propre = c.trim().replace(/^.*cle=/, '');
  if (!cleValide(propre)) return false;
  try { localStorage.setItem(CLE, propre); } catch { return false; }
  abonnes.forEach(f => f());
  return true;
}
export const lienPartage = () => `${location.origin}${location.pathname}#plan/cle=${lireCle()}`;

const enB64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const importer = (cle: string) => crypto.subtle.importKey('raw', deB64(`${cle}=`), 'AES-GCM', false, ['encrypt', 'decrypt']);
// The document's name is part of the seal: one document cannot be passed off as another
const params = (nom: string, iv: Uint8Array) => ({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: new TextEncoder().encode(nom) });

export async function sceller(cle: string, nom: string, v: unknown): Promise<Scelle> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(params(nom, iv), await importer(cle), new TextEncoder().encode(JSON.stringify(v)));
  return { iv: enB64(iv), data: enB64(new Uint8Array(data)) };
}
export async function ouvrir<T>(cle: string, nom: string, s: Scelle): Promise<T> {
  const clair = await crypto.subtle.decrypt(params(nom, deB64(s.iv)), await importer(cle), deB64(s.data));
  return JSON.parse(new TextDecoder().decode(clair)) as T;
}

export const useCle = () => useSyncExternalStore(f => { abonnes.add(f); return () => { abonnes.delete(f); }; }, lireCle);

export type EtatCoffre = 'sans_cle' | 'chargement' | 'absent' | 'hors_ligne' | 'illisible' | 'ok';
const memoire = new Map<string, unknown>(); // shown at once when coming back to a screen
let file: Promise<unknown> = Promise.resolve(); // one write at a time: quick taps never compete

export function useCoffre<T>(nom: NomCoffre): { etat: EtatCoffre; valeur: T | null; modifier: (f: (v: T | null) => T) => Promise<void> } {
  const cle = useCle();
  const [r, setR] = useState<{ pour: string; etat: EtatCoffre; valeur: T | null }>(() => {
    const m = memoire.get(cle + nom) as T | undefined;
    return { pour: cle, etat: !cle ? 'sans_cle' : m ? 'ok' : 'chargement', valeur: m ?? null };
  });
  useEffect(() => {
    if (!cle) return;
    let n = 0; // only the latest answer counts
    const montrer = async (d: Scelle, moi: number) => {
      try {
        const v = await ouvrir<T>(cle, nom, d);
        if (moi !== n) return;
        memoire.set(cle + nom, v); setR({ pour: cle, etat: 'ok', valeur: v });
      } catch { if (moi === n) setR({ pour: cle, etat: 'illisible', valeur: null }); }
    };
    // Without network: the last sealed copy kept on this device, still encrypted
    const copie = () => { try { const c = localStorage.getItem(`coffre_${nom}`); if (c) { montrer(JSON.parse(c) as Scelle, ++n); return true; } } catch { /* storage unavailable */ } return false; };
    if (!memoire.has(cle + nom)) copie();
    const off = onSnapshot(doc(db, 'coffre', nom), { includeMetadataChanges: true }, s => {
      if (!s.exists()) {
        if (!s.metadata.fromCache) { n++; setR({ pour: cle, etat: 'absent', valeur: null }); }
        else if (!memoire.has(cle + nom) && !copie()) setR({ pour: cle, etat: 'hors_ligne', valeur: null });
        return;
      }
      const d = s.data() as Scelle;
      try { localStorage.setItem(`coffre_${nom}`, JSON.stringify({ iv: d.iv, data: d.data })); } catch { /* storage unavailable */ }
      montrer(d, ++n);
    }, () => { if (!memoire.has(cle + nom) && !copie()) setR({ pour: cle, etat: 'hors_ligne', valeur: null }); });
    return () => { n = -1; off(); };
  }, [cle, nom]);
  // Reads the latest version before writing, so two devices never erase each other's ticks
  const modifier = useCallback(async (f: (v: T | null) => T) => {
    const k = lireCle();
    if (!k) throw new Error('Plan non ouvert sur cet appareil');
    const ref = doc(db, 'coffre', nom);
    const ecrire = () => runTransaction(db, async t => {
      const s = await t.get(ref);
      const v = s.exists() ? await ouvrir<T>(k, nom, s.data() as Scelle) : null;
      t.set(ref, { ...(await sceller(k, nom, f(v))), maj: new Date().toISOString() });
    });
    const moi = file.then(ecrire, ecrire);
    file = moi.catch(() => undefined);
    await moi;
  }, [nom]);
  if (!cle) return { etat: 'sans_cle', valeur: null, modifier };
  return r.pour === cle ? { etat: r.etat, valeur: r.valeur, modifier } : { etat: 'chargement', valeur: null, modifier };
}
