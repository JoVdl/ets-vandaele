import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import type { WebGLRenderer, Scene, OrthographicCamera, Object3D, Vector3 } from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Segmented from '../ui/Segmented';
import type { CurageZone } from '../../lib/curageExport';
import {
  buildModel, planSheet, composeSheet, orthoCanvas, paintDepths, viewBox, depthAt, depthCss, drawScale, drawNorth, NOTES, SHEET, type CurageModel,
} from '../../lib/curageVisual';

type Vue = '2d' | '3d';
type Exag = '1' | '5' | '10';

interface Stage {
  renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera; controls: OrbitControls; ground: Object3D;
  V: typeof Vector3; draw: () => void; fit: (w: number, h: number) => void;
}

// Screen scale of the 3D view: metres along the screen width, metres of depth, and direction of north
function readView(s: Stage, w: number, exag: number) {
  const cam = s.camera; cam.updateMatrixWorld();
  const right = new s.V(), up = new s.V(), fwd = new s.V();
  cam.matrixWorld.extractBasis(right, up, fwd);
  const px = (w * cam.zoom) / (cam.right - cam.left);
  return { px, vpx: Math.max(0.01, px * exag * Math.abs(up.y)), north: { dx: -right.z, dy: up.z } }; // north is -z; screen y goes down
}

async function save(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
  if (!blob) return;
  const file = new File([blob], name, { type: 'image/png' });
  // iPhone / iPad: the share sheet offers "Save image" and Mail
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => undefined);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function CurageVisual({ zones, chantier, lieu, onClose }: { zones: CurageZone[]; chantier: string; lieu?: string; onClose: () => void }) {
  const model = useMemo(() => buildModel(zones), [zones]);
  const [vue, setVue] = useState<Vue>('2d');
  const [exag, setExag] = useState<Exag>('5');
  const [plan, setPlan] = useState<{ url: string; sheet: HTMLCanvasElement; ok: boolean } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const exagRef = useRef(5);

  useEffect(() => {
    if (!model) return;
    let stale = false;
    planSheet(model, chantier, lieu)
      .then(p => { if (!stale) setPlan({ ...p, url: p.sheet.toDataURL('image/jpeg', 0.92) }); })
      .catch(() => { if (!stale) setErreur('Le plan n\'a pas pu être dessiné.'); });
    return () => { stale = true; };
  }, [model, chantier, lieu]);

  useEffect(() => {
    if (vue !== '3d' || !model || !host.current) return;
    const el = host.current;
    const maxDepth = model.classes[model.classes.length - 1].depth;
    let stale = false, cleanup = () => { /* nothing yet */ };
    setReady(false);
    build3d(model, el).then(s => {
      if (stale) { s.dispose(); return; }
      stage.current = s.stage;
      const overlayDraw = () => {
        const c = overlay.current; if (!c) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
        c.width = w * dpr; c.height = h * dpr;
        const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr);
        const v = readView(s.stage, w, exagRef.current);
        const k = w < 600 ? 0.72 : 1;
        drawScale(ctx, 12, h - 12, v.px, k, { px: v.vpx, exag: exagRef.current, depth: maxDepth });
        drawNorth(ctx, w - 46 * k - 8, 46 * k + 8, v.north.dx, v.north.dy, k);
      };
      s.stage.draw = () => { s.stage.renderer.render(s.stage.scene, s.stage.camera); overlayDraw(); };
      s.stage.ground.scale.y = exagRef.current;
      s.stage.controls.addEventListener('change', s.stage.draw);
      const ro = new ResizeObserver(() => { s.stage.fit(el.clientWidth, el.clientHeight); s.stage.draw(); });
      ro.observe(el);
      cleanup = () => { ro.disconnect(); s.dispose(); stage.current = null; };
      setReady(true);
    }).catch(() => { if (!stale) setErreur('La vue 3D ne peut pas s\'afficher sur cet appareil.'); });
    return () => { stale = true; cleanup(); };
  }, [vue, model]);

  useEffect(() => {
    exagRef.current = Number(exag);
    if (stage.current) { stage.current.ground.scale.y = Number(exag); stage.current.draw(); }
  }, [exag]);

  const nom = chantier.replace(/[^\p{L}\p{N}]+/gu, '-');
  const telecharger = () => {
    if (!model) return;
    if (vue === '2d') { if (plan) save(plan.sheet, `${nom}-plan-curage.png`); return; }
    const s = stage.current, el = host.current;
    if (!s || !el) return;
    const { w, h } = SHEET.map;
    s.renderer.setPixelRatio(1); s.fit(w, h);
    s.renderer.render(s.scene, s.camera);
    const pic = document.createElement('canvas'); pic.width = w; pic.height = h;
    pic.getContext('2d')!.drawImage(s.renderer.domElement, 0, 0, w, h);
    const v = readView(s, w, Number(exag));
    const sheet = composeSheet(model, pic, {
      chantier, lieu, vue: 'vue 3D du curage',
      notes: [exag === '1' ? 'Profondeurs à l\'échelle réelle.' : `Profondeurs agrandies ${exag} fois pour être visibles. L'échelle horizontale vaut dans le sens de la largeur de l'image.`, ...NOTES],
    }, (ctx, x, y, mw, mh) => {
      drawScale(ctx, x + 28, y + mh - 28, v.px, 1.6, { px: v.vpx, exag: Number(exag), depth: model.classes[model.classes.length - 1].depth });
      drawNorth(ctx, x + mw - 94, y + 94, v.north.dx, v.north.dy, 1.6);
    });
    s.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); s.fit(el.clientWidth, el.clientHeight); s.draw();
    save(sheet, `${nom}-3D-curage.png`);
  };

  return (
    <div className="fixed inset-0 z-[600] bg-[#EDF3EF] text-[#1C1C1E] flex flex-col">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2.5 bg-white border-b border-black/10">
        <button onClick={onClose} aria-label="Retour" className="p-1.5"><ArrowLeft size={20} /></button>
        <p className="font-semibold text-sm truncate flex-1 min-w-[110px]">{chantier}</p>
        <Segmented<Vue> light value={vue} onChange={setVue} options={[{ value: '2d', label: 'Plan 2D' }, { value: '3d', label: 'Vue 3D' }]} />
        <button onClick={telecharger} disabled={vue === '2d' ? !plan : !ready} className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A6CFF] text-white text-xs font-semibold disabled:opacity-40"><Download size={14} />Image</button>
      </header>
      {!model ? <p className="p-6 text-sm">Aucune zone avec une profondeur saisie sur ce chantier.</p> : erreur ? <p className="p-6 text-sm">{erreur}</p> : vue === '2d' ? (
        <div className="flex-1 overflow-auto p-3 sm:p-5">
          {plan ? <>
            {!plan.ok && <p className="text-xs mb-2">La photo aérienne n'a pas pu être chargée. Vérifiez la connexion et rouvrez le visuel.</p>}
            <img src={plan.url} alt={`Plan du curage, ${chantier}`} className="block w-[1100px] sm:w-full max-w-none sm:max-w-[1400px] mx-auto rounded-xl shadow-lg" />
          </> : <Loader2 className="animate-spin m-10" />}
        </div>
      ) : (
        <div className="flex-1 min-h-0 relative">
          <div ref={host} className="absolute inset-0 touch-none" />
          <canvas ref={overlay} className="absolute inset-0 w-full h-full pointer-events-none" />
          {!ready && <Loader2 className="animate-spin absolute left-1/2 top-1/2" />}
          <div className="absolute left-3 top-3 rounded-xl bg-white/90 p-3 text-xs space-y-1.5 shadow">
            <p className="font-semibold">Profondeur de curage</p>
            {model.classes.map(k => (
              <p key={k.depth} className="flex items-center gap-2 tabular-nums"><span className="w-6 h-4 rounded border border-black/30" style={{ background: depthCss(model, k.depth) }} />{k.depth.toFixed(2).replace('.', ',')} m</p>
            ))}
            <p className="pt-1.5 text-[#56635D]">Relief</p>
            <Segmented<Exag> light size="sm" value={exag} onChange={setExag} options={[{ value: '1', label: 'réel' }, { value: '5', label: '×5' }, { value: '10', label: '×10' }]} />
          </div>
        </div>
      )}
    </div>
  );
}

// Aerial photo sheet at the water level, sunk to the dredged depth inside the zones
async function build3d(m: CurageModel, el: HTMLElement): Promise<{ stage: Stage; dispose: () => void }> {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
  const b = viewBox(m, 1, 0.4);
  const W = b.x1 - b.x0, H = b.y1 - b.y0;
  const { canvas } = await orthoCanvas(m, b, 2048);
  paintDepths(m, b, canvas, 1, 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  // Fine mesh on the zones (one vertex per cell), four flat plates around it
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const gx1 = m.min.x + m.nx * m.cell, gy1 = m.min.y + m.ny * m.cell;
  const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  const ground = new THREE.Group();
  const plate = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, relief: boolean) => {
    const vx = nx + 1, vy = ny + 1;
    const pos = new Float32Array(vx * vy * 3), uv = new Float32Array(vx * vy * 2), idx = new Uint32Array(nx * ny * 6);
    let q = 0;
    for (let j = 0; j < vy; j++) for (let i = 0; i < vx; i++) {
      const k = j * vx + i, x = x0 + ((x1 - x0) * i) / nx, y = y0 + ((y1 - y0) * j) / ny;
      pos.set([x - cx, relief ? -depthAt(m, x, y) : 0, cy - y], k * 3); // x east, y up, -z north
      uv.set([(x - b.x0) / W, (y - b.y0) / H], k * 2);
      if (i < nx && j < ny) { idx.set([k, k + 1, k + vx + 1, k, k + vx + 1, k + vx], q); q += 6; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    ground.add(new THREE.Mesh(geo, mat));
    return geo;
  };
  const geos = [
    plate(m.min.x, m.min.y, gx1, gy1, m.nx, m.ny, true),
    plate(b.x0, b.y0, b.x1, m.min.y, 1, 1, false), plate(b.x0, gy1, b.x1, b.y1, 1, 1, false),
    plate(b.x0, m.min.y, m.min.x, gy1, 1, 1, false), plate(gx1, m.min.y, b.x1, gy1, 1, 1, false),
  ];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#EDF3EF');
  scene.add(ground, new THREE.AmbientLight('#ffffff', 1.7));
  const sun = new THREE.DirectionalLight('#ffffff', 1.7);
  sun.position.set(-0.8, 1.4, -0.6); // light from the north-west, as on relief maps
  scene.add(sun);

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
  el.appendChild(renderer.domElement);
  const R = Math.hypot(W, H);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, R * 6);
  // Look across the zones from their lake side, along the shorter dimension
  const tall = m.max.y - m.min.y > m.max.x - m.min.x;
  camera.position.set(R * (tall ? 1.3 : 0.4), R * 0.95, R * (tall ? 0.4 : 1.3));
  camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  camera.matrixWorld.extractBasis(right, up, new THREE.Vector3());
  const span = (v: InstanceType<typeof THREE.Vector3>) => Math.max(...m.polygons.flatMap(p => p.pts.map(q => Math.abs((q.x - cx) * v.x - (q.y - cy) * v.z))));
  const needW = span(right) * 1.2, needH = span(up) * 1.7;
  const fit = (w: number, h: number) => {
    const half = Math.max(needH, (needW * h) / Math.max(w, 1));
    camera.left = (-half * w) / h; camera.right = (half * w) / h; camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  };
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI * 0.47; controls.minZoom = 0.4; controls.maxZoom = 12;
  controls.target.set(0, 0, 0); controls.update();
  const stage: Stage = { renderer, scene, camera, controls, ground, V: THREE.Vector3, fit, draw: () => renderer.render(scene, camera) };
  return { stage, dispose: () => { controls.dispose(); geos.forEach(g => g.dispose()); mat.dispose(); tex.dispose(); renderer.dispose(); renderer.domElement.remove(); } };
}
