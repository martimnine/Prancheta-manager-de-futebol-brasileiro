import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D>>();

export function loadTrophyTemplate(url: string): Promise<THREE.Object3D> {
  const cached = cache.get(url);
  if (cached) return cached;
  const pending = new Promise<THREE.Object3D>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (error) => {
        cache.delete(url);
        reject(error);
      },
    );
  });
  cache.set(url, pending);
  return pending;
}

function cloneMaterials(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (Array.isArray(child.material)) {
      child.material = child.material.map((mat) => mat.clone());
    } else if (child.material) {
      child.material = child.material.clone();
    }
  });
}

export async function cloneTrophyModel(url: string): Promise<THREE.Object3D> {
  const template = await loadTrophyTemplate(url);
  const cloned = SkeletonUtils.clone(template);
  cloneMaterials(cloned);
  return cloned;
}

export function tintUnearnedTrophy(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std?.isMeshStandardMaterial) continue;
      std.color = std.color.clone().lerp(new THREE.Color('#4A524E'), 0.45);
      std.metalness = Math.min(std.metalness ?? 0.4, 0.45);
      std.roughness = Math.max(std.roughness ?? 0.4, 0.55);
      std.transparent = true;
      std.opacity = 0.62;
    }
  });
}

export function applyTrophyEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  intensity = 0.85,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = intensity;
  roomEnv.dispose();
  pmrem.dispose();
  return envTarget;
}
