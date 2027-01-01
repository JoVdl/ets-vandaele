import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './firebase';
import type { ChantierDocument } from '../types';

export async function uploadChantierDocument(
  chantierId: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<ChantierDocument> {
  const id = crypto.randomUUID();
  const storagePath = `chantiers/${chantierId}/docs/${id}-${file.name}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, { contentType: file.type });
    task.on(
      'state_changed',
      snap => onProgress?.(snap.bytesTransferred / snap.totalBytes * 100),
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({
          id,
          name: file.name,
          storagePath,
          url,
          contentType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
        });
      },
    );
  });
}

export async function deleteChantierDocument(d: ChantierDocument): Promise<void> {
  if (!d.storagePath) return; // External link (e.g. Google Drive) — nothing in Storage
  try {
    await deleteObject(ref(storage, d.storagePath));
  } catch {
    // File may already be gone — ignore
  }
}

export function uploadMaterielPhoto(
  materielId: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ url: string; path: string }> {
  const path = `materiel/${materielId}/photo-${crypto.randomUUID()}-${file.name}`;
  const storageRef = ref(storage, path);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('délai dépassé (connexion lente ou bloquée)')), 60_000);
    const task = uploadBytesResumable(storageRef, file, { contentType: file.type || 'image/jpeg' });
    task.on(
      'state_changed',
      snap => onProgress?.(snap.bytesTransferred / snap.totalBytes * 100),
      err => { clearTimeout(timer); reject(err); },
      async () => {
        clearTimeout(timer);
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({ url, path });
      },
    );
  });
}

// Picture for a social post. Stored in Storage so Metricool can fetch it by its public URL.
export async function uploadPostImage(file: File, onProgress?: (k: number) => void): Promise<{ url: string; storagePath: string }> {
  const storagePath = `posts/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
  const task = uploadBytesResumable(ref(storage, storagePath), file, { contentType: file.type });
  await new Promise<void>((resolve, reject) => task.on('state_changed', s => onProgress?.(s.bytesTransferred / s.totalBytes), reject, () => resolve()));
  return { url: await getDownloadURL(task.snapshot.ref), storagePath };
}
