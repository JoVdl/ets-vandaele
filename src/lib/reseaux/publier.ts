// Hands a finished video to the networks through the phone, and keeps added content light enough to send
import { toast, toastError } from '../../components/ui/kit';

export const nomFichier = (titre: string) => `${titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'video'}.mp4`;
export const copier = (t: string) => navigator.clipboard?.writeText(t).then(() => true, () => false) ?? Promise.resolve(false);
export function telecharger(b: Blob, nom: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); }
// Must run straight from the tap: the file is already loaded, otherwise the phone refuses to open the share sheet
export async function partager(fichiers: File[], texte: string): Promise<'partage' | 'copie' | 'annule'> {
  const copie = copier(texte);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share(fichiers.length && navigator.canShare?.({ files: fichiers }) ? { files: fichiers } : { text: texte }); return 'partage'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'annule'; }
  }
  fichiers.forEach(f => telecharger(f, f.name));
  if (await copie) toast(fichiers.length ? 'Fichiers téléchargés, texte copié' : 'Texte copié'); else toastError('Copie du texte refusée');
  return 'copie';
}

export async function reduirePhoto(f: File): Promise<File> {
  const i = await createImageBitmap(f), e = Math.min(1, 2000 / Math.max(i.width, i.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(i.width * e), height: Math.round(i.height * e) });
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); i.close();
  const b = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', .86)); if (!b) throw new Error('Photo illisible');
  return new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}
// Large clips are brought down to full HD before they are sent; the original stays on the phone
export async function reduireVideo(f: File, avance?: (k: number) => void): Promise<File> {
  if (f.size < 25e6) return f;
  try {
    const { Input, Output, ALL_FORMATS, BlobSource, BufferTarget, Mp4OutputFormat, Conversion } = await import('mediabunny');
    const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS }), p = await input.getPrimaryVideoTrack(), cible = new BufferTarget(); if (!p) return f;
    const portrait = p.displayHeight >= p.displayWidth, grand = Math.max(p.displayHeight, p.displayWidth) > 1920;
    const conv = await Conversion.init({ input, output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: cible }), video: { ...(grand ? (portrait ? { height: 1920 } : { width: 1920 }) : {}), codec: 'avc', frameRate: 30, bitrate: 5_000_000 } });
    if (!conv.isValid) return f;
    conv.onProgress = avance; await conv.execute(); const b = cible.buffer!;
    return b.byteLength < f.size ? new File([b], f.name.replace(/\.\w+$/, '') + '.mp4', { type: 'video/mp4' }) : f;
  } catch (e) { console.warn(e); return f; }
}
