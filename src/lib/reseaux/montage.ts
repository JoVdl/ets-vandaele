// Turns a montage into an MP4 on the device: nothing is sent anywhere
import { L, H, HP, peindre, peindrePhoto, type Image2D } from './dessin';
import { dureeMontage, planA, type Montage, type Plan, type Style } from './types';
import { BIBLIOTHEQUE, LOGO, racine } from './bibliotheque';
import { fichierMusique, MUSIQUES } from './musiques';

export const IMAGES_S = 30;
const adresseDe = (id: string) => { const m = BIBLIOTHEQUE[id]; return m ? racine(m.fichier) : id; };
const blobs = new Map<string, Promise<Blob>>();
const lire = (url: string) => { let b = blobs.get(url); if (!b) { b = fetch(url).then(r => { if (!r.ok) throw new Error('Fichier introuvable'); return r.blob(); }); b.catch(() => blobs.delete(url)); blobs.set(url, b); } return b; };
async function charger(url: string): Promise<HTMLImageElement> {
  const b = await lire(url), i = new Image(); i.src = URL.createObjectURL(b.type ? b : b.slice(0, b.size, url.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg'));
  await i.decode(); return i;
}
let police: Promise<unknown> | null = null;
const fonte = () => (police ??= Promise.all([800, 600].map(async g => { const f = new FontFace('ArchivoV', `url(${racine(`police-${g}.woff2`)})`, { weight: String(g) }); document.fonts.add(await f.load()); })).catch(() => { police = null; }));
const estVideo = (id: string, b: Blob) => (BIBLIOTHEQUE[id] ? BIBLIOTHEQUE[id].type === 'video' : b.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(id));

interface Lecteur { a: (t: number) => Promise<Image2D | null>; suite: (temps: number[]) => AsyncGenerator<Image2D | null>; fermer: () => void }
async function ouvrir(id: string): Promise<Lecteur> {
  const b = await lire(adresseDe(id));
  if (!estVideo(id, b)) { const i = await charger(adresseDe(id)); return { a: async () => i, async *suite(ts) { for (let n = 0; n < ts.length; n++) yield i; }, fermer: () => undefined }; }
  const { Input, ALL_FORMATS, BlobSource, CanvasSink } = await import('mediabunny');
  const input = new Input({ source: new BlobSource(b), formats: ALL_FORMATS }), piste = await input.getPrimaryVideoTrack();
  if (!piste || !(await piste.canDecode())) { input.dispose(); throw new Error('Cette vidéo ne peut pas être lue par ce navigateur'); }
  const fin = await piste.computeDuration(), prem = await piste.getFirstTimestamp(), borne = (t: number) => Math.max(prem, Math.min(fin - .05, t)), e = Math.min(1, 1920 / Math.max(piste.displayWidth, piste.displayHeight));
  const puits = new CanvasSink(piste, { width: Math.round(piste.displayWidth * e / 2) * 2, height: Math.round(piste.displayHeight * e / 2) * 2, fit: 'fill', poolSize: 2 });
  return {
    a: async t => (await puits.getCanvas(borne(t)))?.canvas ?? null,
    async *suite(ts) { let d: Image2D | null = null; for await (const x of puits.canvasesAtTimestamps(ts.map(borne))) { d = x?.canvas ?? d; yield d; } },
    fermer: () => input.dispose(),
  };
}
const media = (p: Plan) => p.ecran?.image ?? p.media;
let logo: Promise<HTMLImageElement | null> | null = null;
const lireLogo = () => (logo ??= charger(racine(LOGO)).catch(() => null));

// Still picture of a shot, used for the preview and the cover
export async function apercu(toile: HTMLCanvasElement, p: Plan, t = p.duree * .6, style?: Style) {
  const [l] = await Promise.all([lireLogo(), fonte()]), id = media(p), lect = id ? await ouvrir(id) : null, bas = p.media2 ? await ouvrir(p.media2) : null, v = p.vitesse ?? 1;
  try { const image = lect ? await lect.a((p.debut ?? 0) + t * v) : null, image2 = bas ? await bas.a((p.debut2 ?? 0) + t * v) : null; toile.width = L; toile.height = H; peindre(toile.getContext('2d')!, p, t, { image, image2, logo: l }, true, style); } finally { lect?.fermer(); bas?.fermer(); }
}

// Picture `i` of a photo post
export async function photo(toile: HTMLCanvasElement, m: Montage, i: number) {
  const p = m.plans[i], [l] = await Promise.all([lireLogo(), fonte()]), lect = p.media ? await ouvrir(p.media) : null;
  try { toile.width = L; toile.height = HP; peindrePhoto(toile.getContext('2d')!, p, { image: lect ? await lect.a(p.debut ?? 0) : null, logo: l }, i, m.plans.length); } finally { lect?.fermer(); }
}

export interface Fabrique { blob: Blob; duree: number; son: boolean }
// Sound of the clips that keep it, laid on one track
async function bandeSon(m: Montage): Promise<AudioBuffer | null> {
  const musique = m.musique && MUSIQUES[m.musique] ? m.musique : undefined; if (!musique && !m.plans.some(p => p.son && p.media)) return null;
  const { Input, ALL_FORMATS, BlobSource, AudioBufferSink } = await import('mediabunny');
  const total = dureeMontage(m), ctx = new OfflineAudioContext(2, Math.ceil(total * 48000), 48000); let t = 0, entendu = false;
  for (const p of m.plans) {
    if (p.son && p.media && (p.vitesse ?? 1) === 1) {
      const input = new Input({ source: new BlobSource(await lire(adresseDe(p.media))), formats: ALL_FORMATS }), piste = await input.getPrimaryAudioTrack().catch(() => null), d = p.debut ?? 0;
      if (piste && await piste.canDecode()) {
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .08); g.gain.setValueAtTime(1, t + p.duree - .1); g.gain.linearRampToValueAtTime(0, t + p.duree); g.connect(ctx.destination);
        for await (const { buffer, timestamp } of new AudioBufferSink(piste).buffers(d, d + p.duree)) { const s = ctx.createBufferSource(), q = t + timestamp - d; s.buffer = buffer; s.connect(g); s.start(Math.max(0, q), Math.max(0, -q)); entendu = true; }
      }
      input.dispose();
    }
    t += p.duree;
  }
  if (musique) {
    // Under the real sound of the site the music steps back; it fades out at the end
    const s = ctx.createBufferSource(), g = ctx.createGain(), fort = entendu ? .45 : .9; s.buffer = await ctx.decodeAudioData(await (await lire(fichierMusique(musique))).arrayBuffer()); s.loop = total > s.buffer.duration;
    g.gain.setValueAtTime(fort, 0); g.gain.setValueAtTime(fort, Math.max(0, total - .9)); g.gain.linearRampToValueAtTime(0, total); s.connect(g); g.connect(ctx.destination); s.start(0); entendu = true;
  }
  return entendu ? ctx.startRendering() : null;
}

export async function fabriquer(m: Montage, { avance, arret, debit = 6_000_000 }: { avance?: (k: number) => void; arret?: AbortSignal; debit?: number } = {}): Promise<Fabrique> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Ce navigateur ne sait pas fabriquer de vidéo. Mets l\'iPhone à jour, ou utilise Chrome sur l\'ordinateur.');
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, canEncodeVideo, canEncodeAudio } = await import('mediabunny');
  if (!(await canEncodeVideo('avc', { width: L, height: H, bitrate: debit }))) throw new Error('Ce navigateur ne sait pas enregistrer en MP4. Utilise Chrome ou Safari à jour.');
  const [l] = await Promise.all([lireLogo(), fonte()]), toile = Object.assign(document.createElement('canvas'), { width: L, height: H }), c = toile.getContext('2d', { alpha: false })!;
  const cible = new BufferTarget(), sortie = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: cible }), piste = new CanvasSource(toile, { codec: 'avc', bitrate: debit, keyFrameInterval: 2 });
  sortie.addVideoTrack(piste, { frameRate: IMAGES_S });
  const son = await bandeSon(m).catch(e => { console.warn(e); return null; }), reglage = { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 };
  // Some browsers cannot write this sound themselves: the encoder is then brought in
  if (son && !(await canEncodeAudio('aac', reglage))) await import('@mediabunny/aac-encoder').then(x => x.registerAacEncoder()).catch(e => console.warn(e));
  const avecSon = !!son && await canEncodeAudio('aac', reglage), audio = avecSon ? new AudioBufferSource({ codec: 'aac', bitrate: 128_000 }) : null;
  if (audio) sortie.addAudioTrack(audio);
  await sortie.start();
  const total = Math.round(dureeMontage(m) * IMAGES_S); let n = 0;
  try {
    if (audio && son) { await audio.add(son); audio.close(); }
    while (n < total) {
      const { plan, debut, i } = planA(m, (n + .5) / IMAGES_S), fin = i === m.plans.length - 1 ? total : Math.min(total, Math.round((debut + plan.duree) * IMAGES_S)), temps: number[] = [];
      for (let q = n; q < fin; q++) temps.push(q / IMAGES_S - debut);
      const id = media(plan), lect = id ? await ouvrir(id) : null, bas = plan.media2 ? await ouvrir(plan.media2) : null, de = (d = 0) => temps.map(t => d + Math.max(0, t) * (plan.vitesse ?? 1)), suite = lect?.suite(de(plan.debut)), suite2 = bas?.suite(de(plan.debut2));
      try {
        for (const t of temps) {
          if (arret?.aborted) throw new DOMException('Arrêté', 'AbortError');
          const r = suite ? await suite.next() : null, r2 = suite2 ? await suite2.next() : null; peindre(c, plan, Math.max(0, t), { image: r?.value ?? null, image2: r2?.value ?? null, logo: l }, i === 0, m.style);
          await piste.add(n / IMAGES_S, 1 / IMAGES_S); n++; if (n % 6 === 0) avance?.(n / total);
        }
      } finally { await suite?.return(undefined); await suite2?.return(undefined); lect?.fermer(); bas?.fermer(); }
      if (!temps.length) throw new Error('Le montage s\'est arrêté en route. Recommence.');
    }
    await sortie.finalize();
  } catch (e) { await sortie.cancel().catch(() => undefined); throw e; }
  return { blob: new Blob([cible.buffer!], { type: 'video/mp4' }), duree: total / IMAGES_S, son: avecSon };
}

export async function analyser(fichier: Blob): Promise<{ duree: number; largeur: number; hauteur: number; mouvements: { t: number; v: number }[]; affiche: Blob | null; lisible: boolean }> {
  const { Input, ALL_FORMATS, BlobSource, CanvasSink } = await import('mediabunny'), input = new Input({ source: new BlobSource(fichier), formats: ALL_FORMATS });
  try {
    const p = await input.getPrimaryVideoTrack(); if (!p) throw new Error('Pas d\'image dans ce fichier');
    const duree = await p.computeDuration(), base = { duree, largeur: p.displayWidth, hauteur: p.displayHeight }; if (!(await p.canDecode())) return { ...base, mouvements: [], affiche: null, lisible: false };
    const h = Math.round(320 * p.displayHeight / p.displayWidth / 2) * 2, s = new CanvasSink(p, { width: 320, height: h, fit: 'fill' }), nb = Math.min(24, Math.max(6, Math.round(duree))), mouvements: { t: number; v: number }[] = [], prem = await p.getFirstTimestamp();
    const mini = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }).getContext('2d', { willReadFrequently: true })!, garde = Object.assign(document.createElement('canvas'), { width: 320, height: h }); let avant: Uint8ClampedArray | null = null, top = -1;
    for (let i = 0; i < nb; i++) { const t = duree * (i + .5) / nb; for (const q of [t, Math.min(duree - .05, t + .25)]) { const x = await s.getCanvas(Math.max(prem, q)); if (!x) continue; mini.drawImage(x.canvas, 0, 0, 32, 32); const d = mini.getImageData(0, 0, 32, 32).data; if (q === t) { avant = d; continue; } let v = 0; if (avant) for (let j = 0; j < d.length; j += 4) v += Math.abs(d[j + 1] - avant[j + 1]); mouvements.push({ t, v: v / 1024 }); if (v > top) { top = v; garde.getContext('2d')!.drawImage(x.canvas, 0, 0); } } }
    return { ...base, mouvements, affiche: top < 0 ? null : await new Promise(r => garde.toBlob(r, 'image/jpeg', .8)), lisible: true };
  } finally { input.dispose(); }
}
