import * as THREE from 'three';
import { isWebGLAvailable } from './PressConference3DStage';
import { applyTrophyEnvironment, cloneTrophyModel, tintUnearnedTrophy } from './trophyGltf';

const WIDTH = 144;
const HEIGHT = 168;
const cache = new Map<string, Promise<string>>();

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let envTarget: THREE.WebGLRenderTarget | null = null;
let queue: Promise<void> = Promise.resolve();

function ensureRenderer(): boolean {
  if (renderer && scene && camera) return true;
  if (!isWebGLAvailable()) return false;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return false;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  scene = new THREE.Scene();
  envTarget = applyTrophyEnvironment(renderer, scene, 0.95);
  camera = new THREE.PerspectiveCamera(30, WIDTH / HEIGHT, 0.05, 8);
  camera.position.set(0.22, 0.52, 1.55);
  camera.lookAt(0, 0.34, 0);

  scene.add(new THREE.HemisphereLight('#F4F7FF', '#2A2218', 0.7));
  const key = new THREE.DirectionalLight('#FFE7B8', 2.1);
  key.position.set(1.2, 2.2, 1.6);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#93C5FD', 0.55);
  fill.position.set(-1.4, 0.8, 1.1);
  scene.add(fill);
  return true;
}

async function renderOnce(url: string, earned: boolean): Promise<string> {
  if (!ensureRenderer() || !renderer || !scene || !camera) {
    throw new Error('webgl-unavailable');
  }
  const model = await cloneTrophyModel(url);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = 0.58 / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  const scaled = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaled.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaled.min.y;
  model.rotation.y = 0.45;
  if (!earned) tintUnearnedTrophy(model);
  scene.add(model);
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL('image/png');
  scene.remove(model);
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) mat?.dispose();
  });
  return dataUrl;
}

export function renderTrophyPreview(url: string, earned: boolean): Promise<string> {
  const key = `${url}|${earned ? '1' : '0'}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const pending = queue.then(() => renderOnce(url, earned));
  queue = pending.then(
    () => undefined,
    () => undefined,
  );
  cache.set(key, pending);
  pending.catch(() => cache.delete(key));
  return pending;
}
