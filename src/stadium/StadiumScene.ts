import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BROADCAST_CAMERA,
  DEFAULT_CAMERA,
  EXTERIOR_CAMERA,
  MAQUETTE_CAMERA,
  type CameraPreset,
  type StadiumViewMode,
} from './dimensions';
import { SERIE_A_STADIUMS, type ClubStadiumProfile } from './clubs';
import { buildPitchGroup } from './buildPitch';
import { buildStandsGroup } from './buildStands';
import { buildExteriorGroup } from './buildExterior';
import { buildMaquetteStage, type MaquetteHandle } from './buildMaquette';
import { DEFAULT_MAQUETTE_STAGE, type MaquetteStageId } from './maquetteStages';
import { createStadiumTextures, type StadiumTextures } from './textures';

function detectSoftwareWebGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      geometries.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) materials.add(m);
    } else if (obj instanceof THREE.Sprite) {
      materials.add(obj.material);
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export interface StadiumSceneOptions {
  initialProfile?: ClubStadiumProfile;
  initialViewMode?: StadiumViewMode;
  initialMaquetteStage?: MaquetteStageId;
  initialNamingRightsLabel?: string;
  onReady?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class StadiumScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly dynamicOverlayGroup: THREE.Group;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly isSoftwareGl: boolean;
  private readonly resizeObserver: ResizeObserver;
  private readonly envTarget: THREE.WebGLRenderTarget;
  private readonly maxAniso: number;

  private activeProfile: ClubStadiumProfile;
  private activeViewMode: StadiumViewMode;
  private activeMaquetteStage: MaquetteStageId;
  private activeNamingRightsLabel?: string;
  private activeTextures: StadiumTextures | null = null;
  private stadiumRoot: THREE.Group | null = null;
  private maquetteHandle: MaquetteHandle | null = null;
  private maquetteStartMs = performance.now();

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private poolLights: THREE.PointLight[] = [];

  private rafId = 0;
  private timeoutId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;

  private isResetting = false;
  private userDragging = false;
  private lastTickMs = 0;
  private readonly desiredPos = new THREE.Vector3(...MAQUETTE_CAMERA.position);
  private readonly desiredTarget = new THREE.Vector3(...MAQUETTE_CAMERA.target);
  private desiredFov = MAQUETTE_CAMERA.fov;

  private readonly onDblClickBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;

  constructor(container: HTMLElement, options: StadiumSceneOptions = {}) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGl();
    this.activeProfile = options.initialProfile ?? SERIE_A_STADIUMS[0];
    this.activeViewMode = options.initialViewMode ?? 'maquette';
    this.activeMaquetteStage = options.initialMaquetteStage ?? DEFAULT_MAQUETTE_STAGE;
    this.activeNamingRightsLabel = options.initialNamingRightsLabel;
    const initialCam = this.getCameraPresetForMode(this.activeViewMode);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.activeProfile.atmosphere.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || 640);
    const height = Math.max(1, container.clientHeight || 380);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('aria-label', 'Maquete 3D e estádio de futebol');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.dynamicOverlayGroup = new THREE.Group();
    this.dynamicOverlayGroup.name = 'dynamic_match_overlay';
    this.scene.add(this.dynamicOverlayGroup);
    const bgHex = new THREE.Color(this.activeProfile.atmosphere.skyHex);
    this.scene.background = bgHex;
    this.scene.fog = new THREE.FogExp2(bgHex.getHex(), this.getFogDensityForMode(this.activeProfile));

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.34;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(initialCam.fov, width / height, 0.8, 1800);
    this.camera.position.set(...initialCam.position);
    this.desiredPos.set(...initialCam.position);
    this.desiredTarget.set(...initialCam.target);
    this.desiredFov = initialCam.fov;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initialCam.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.applyControlLimits(this.activeViewMode);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isResetting = false;
      this.userDragging = true;
    });
    this.controls.addEventListener('end', () => {
      this.userDragging = false;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.setupLighting();
    this.mountStadium(this.activeProfile);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onDblClickBound = () => this.resetCamera();
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const isEditable = (el: EventTarget | null): boolean => {
        if (!(el instanceof HTMLElement)) return false;
        return (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement ||
          el.isContentEditable
        );
      };
      if (isEditable(e.target) || isEditable(document.activeElement)) return;
      if (e.key === 'r' || e.key === 'R') this.resetCamera();
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      options.onContextLost?.();
    };
    this.onContextRestoredBound = () => {
      options.onContextRestored?.();
      this.requestRender();
    };

    this.renderer.domElement.addEventListener('dblclick', this.onDblClickBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.requestRender();
    options.onReady?.();
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0x6382b0, 0x101c13, 0.56);
    this.hemiLight.position.set(0, 90, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffedd2, 1.55);
    this.keyLight.position.set(-105, 112, 85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 25;
    this.keyLight.shadow.camera.far = 420;
    this.keyLight.shadow.camera.left = -180;
    this.keyLight.shadow.camera.right = 180;
    this.keyLight.shadow.camera.top = 150;
    this.keyLight.shadow.camera.bottom = -150;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.keyLight.shadow.radius = 4.0;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x88aad9, 0.56);
    this.rimLight.position.set(125, 78, -110);
    this.scene.add(this.rimLight);

    const poolPositions: Array<[number, number, number]> = [
      [-36, 30, -24],
      [36, 30, -24],
      [-36, 30, 24],
      [36, 30, 24],
    ];
    this.poolLights = poolPositions.map(([px, py, pz]) => {
      const pLight = new THREE.PointLight(0xdce8ff, 85, 130, 1.35);
      pLight.position.set(px, py, pz);
      this.scene.add(pLight);
      return pLight;
    });
  }

  private getCameraPresetForMode(mode: StadiumViewMode): CameraPreset {
    if (mode === 'maquette') return MAQUETTE_CAMERA;
    if (mode === 'broadcast') return BROADCAST_CAMERA;
    if (mode === 'interior') return DEFAULT_CAMERA;
    return EXTERIOR_CAMERA;
  }

  private getFogDensityForMode(profile: ClubStadiumProfile): number {
    if (this.activeViewMode === 'maquette') return 0.0011;
    return this.activeViewMode === 'interior' || this.activeViewMode === 'broadcast'
      ? profile.atmosphere.fogDensity * (this.activeViewMode === 'broadcast' ? 0.65 : 1.0)
      : profile.atmosphere.fogDensity * 0.48;
  }

  private applyControlLimits(mode: StadiumViewMode): void {
    const preset = this.getCameraPresetForMode(mode);
    this.controls.minDistance = preset.minDistance;
    this.controls.maxDistance = preset.maxDistance;
    this.controls.minPolarAngle = preset.minPolarAngle;
    this.controls.maxPolarAngle = preset.maxPolarAngle;
    if (mode === 'interior' || mode === 'broadcast') {
      this.controls.minAzimuthAngle = -preset.maxAzimuthAngle;
      this.controls.maxAzimuthAngle = preset.maxAzimuthAngle;
    } else {
      this.controls.minAzimuthAngle = -Infinity;
      this.controls.maxAzimuthAngle = Infinity;
    }
  }

  private applyVisibilityForMode(): void {
    const isMaquette = this.activeViewMode === 'maquette';
    if (this.stadiumRoot) {
      this.stadiumRoot.visible = !isMaquette;
    }
    if (this.maquetteHandle) {
      this.maquetteHandle.group.visible = isMaquette;
    }
    const playSurface = this.scene.getObjectByName('pitch_play_surface');
    if (playSurface) {
      playSurface.visible = this.activeViewMode !== 'shell';
    }
    this.dynamicOverlayGroup.visible =
      this.activeViewMode !== 'maquette' && this.activeViewMode !== 'shell';
  }

  private applyAtmosphere(profile: ClubStadiumProfile): void {
    if (this.activeViewMode === 'maquette') {
      // Deep dark studio backdrop with strong cool rim light separating stadium silhouette cleanly
      const bg = new THREE.Color(0x070b11);
      this.scene.background = bg;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(bg);
        this.scene.fog.density = 0.00095;
      }
      this.renderer.toneMappingExposure = 1.18;
      this.hemiLight.color.set(0x7ca0cf);
      this.hemiLight.groundColor.set(0x141923);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set(0xffe9cc);
      this.keyLight.intensity = 2.25;
      this.keyLight.position.set(118, 122, 96);
      this.rimLight.color.set(0x9ed0ff);
      this.rimLight.intensity = 1.55;
      this.rimLight.position.set(-132, 68, -116);
      for (const pLight of this.poolLights) {
        pLight.visible = false;
      }
      return;
    }

    const atm = profile.atmosphere;
    const bg = new THREE.Color(atm.skyHex);
    this.scene.background = bg;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(bg);
      this.scene.fog.density = this.getFogDensityForMode(profile);
    }
    this.renderer.toneMappingExposure = atm.exposure;
    this.hemiLight.color.set(atm.hemiSkyHex);
    this.hemiLight.groundColor.set(0x101c13);
    this.hemiLight.intensity = atm.hemiIntensity;
    this.keyLight.color.set(atm.keyHex);
    this.keyLight.intensity = atm.keyIntensity;
    this.keyLight.position.set(-105, 112, 85);
    this.rimLight.color.set(0x88aad9);
    this.rimLight.intensity = 0.56;
    this.rimLight.position.set(125, 78, -110);
    for (const pLight of this.poolLights) {
      pLight.visible = true;
      pLight.color.set(atm.poolHex);
    }
  }

  private mountMaquette(stageId: MaquetteStageId): void {
    if (!this.activeTextures) return;
    if (this.maquetteHandle) {
      this.scene.remove(this.maquetteHandle.group);
      this.maquetteHandle.dispose();
      this.maquetteHandle = null;
    }
    this.activeMaquetteStage = stageId;
    this.maquetteHandle = buildMaquetteStage(stageId, this.activeTextures, this.activeNamingRightsLabel);
    this.scene.add(this.maquetteHandle.group);
    this.applyVisibilityForMode();
  }

  private mountStadium(profile: ClubStadiumProfile): void {
    if (this.stadiumRoot) {
      this.scene.remove(this.stadiumRoot);
      disposeObjectSubtree(this.stadiumRoot);
      this.stadiumRoot = null;
    }
    if (this.maquetteHandle) {
      this.scene.remove(this.maquetteHandle.group);
      this.maquetteHandle.dispose();
      this.maquetteHandle = null;
    }
    if (this.activeTextures) {
      this.activeTextures.dispose();
      this.activeTextures = null;
    }

    this.activeProfile = profile;
    this.applyAtmosphere(profile);

    const textures = createStadiumTextures(this.maxAniso, profile);
    const root = new THREE.Group();
    root.name = `stadium_${profile.id}`;
    root.add(buildPitchGroup(textures, profile));
    root.add(buildStandsGroup(textures, profile));
    root.add(buildExteriorGroup(textures, profile));

    this.activeTextures = textures;
    this.stadiumRoot = root;
    this.scene.add(root);

    this.mountMaquette(this.activeMaquetteStage);
  }

  public loadStadium(profile: ClubStadiumProfile): void {
    if (this.disposed || profile.id === this.activeProfile.id) return;
    this.mountStadium(profile);
    this.requestRender();
  }

  public setMaquetteStage(stageId: MaquetteStageId): void {
    if (this.disposed || stageId === this.activeMaquetteStage) return;
    this.mountMaquette(stageId);
    this.requestRender();
  }

  public setNamingRightsLabel(label?: string): void {
    const normalized = label?.trim() || undefined;
    if (this.disposed || normalized === this.activeNamingRightsLabel) return;
    this.activeNamingRightsLabel = normalized;
    if (this.activeTextures) {
      this.mountMaquette(this.activeMaquetteStage);
      this.requestRender();
    }
  }

  public getMaquetteStage(): MaquetteStageId {
    return this.activeMaquetteStage;
  }

  public setViewMode(mode: StadiumViewMode): void {
    if (this.disposed) return;
    const changed = mode !== this.activeViewMode;
    this.activeViewMode = mode;
    this.applyControlLimits(mode);
    this.applyAtmosphere(this.activeProfile);
    this.applyVisibilityForMode();
    const preset = this.getCameraPresetForMode(mode);
    this.desiredPos.set(...preset.position);
    this.desiredTarget.set(...preset.target);
    this.desiredFov = preset.fov;

    if (changed) {
      if (this.isSoftwareGl) {
        this.camera.position.copy(this.desiredPos);
        this.controls.target.copy(this.desiredTarget);
        this.camera.fov = this.desiredFov;
        this.camera.updateProjectionMatrix();
        this.controls.update();
        this.isResetting = false;
      } else {
        this.isResetting = true;
        this.lastTickMs = performance.now();
      }
      this.requestRender();
    }
  }

  public getViewMode(): StadiumViewMode {
    return this.activeViewMode;
  }

  public getActiveProfile(): ClubStadiumProfile {
    return this.activeProfile;
  }

  public resetCamera(): void {
    const preset = this.getCameraPresetForMode(this.activeViewMode);
    this.desiredPos.set(...preset.position);
    this.desiredTarget.set(...preset.target);
    this.desiredFov = preset.fov;
    this.isResetting = true;
    this.lastTickMs = performance.now();
    this.requestRender();
  }

  /**
   * Gentle TV-broadcast pan in 'interior' mode that tracks play horizontally without fighting
   * user mouse drags or camera resets.
   */
  public panMatchCamera(focusX: number, focusZ: number, dt: number): void {
    const isMatchCam = this.activeViewMode === 'interior' || this.activeViewMode === 'broadcast';
    if (
      this.disposed ||
      this.isSoftwareGl ||
      !isMatchCam ||
      this.userDragging ||
      this.isResetting
    ) {
      return;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const isBroadcast = this.activeViewMode === 'broadcast';
    const baseTargetZ = isBroadcast ? BROADCAST_CAMERA.target[2] : DEFAULT_CAMERA.target[2];
    const targetX = isBroadcast
      ? THREE.MathUtils.clamp(focusX * 0.56, -30, 30)
      : THREE.MathUtils.clamp(focusX * 0.36, -19, 19);
    const targetZ = isBroadcast
      ? THREE.MathUtils.clamp(baseTargetZ + focusZ * 0.24, -14, 6)
      : THREE.MathUtils.clamp(baseTargetZ + focusZ * 0.1, -9.5, 0.5);
    const camX = isBroadcast
      ? THREE.MathUtils.clamp(focusX * 0.48, -26, 26)
      : THREE.MathUtils.clamp(focusX * 0.42, -22, 22);

    const prevTargetX = this.controls.target.x;
    const prevTargetZ = this.controls.target.z;
    const prevCamX = this.camera.position.x;

    this.controls.target.x = THREE.MathUtils.damp(prevTargetX, targetX, 2.6, safeDt);
    this.controls.target.z = THREE.MathUtils.damp(prevTargetZ, targetZ, 2.2, safeDt);
    this.camera.position.x = THREE.MathUtils.damp(prevCamX, camX, 2.6, safeDt);

    if (
      Math.abs(this.controls.target.x - prevTargetX) > 0.0015 ||
      Math.abs(this.controls.target.z - prevTargetZ) > 0.0015 ||
      Math.abs(this.camera.position.x - prevCamX) > 0.0015
    ) {
      this.requestRender();
    }
  }

  public getCameraState(): { position: number[]; target: number[] } {
    return {
      position: [
        Number(this.camera.position.x.toFixed(2)),
        Number(this.camera.position.y.toFixed(2)),
        Number(this.camera.position.z.toFixed(2)),
      ],
      target: [
        Number(this.controls.target.x.toFixed(2)),
        Number(this.controls.target.y.toFixed(2)),
        Number(this.controls.target.z.toFixed(2)),
      ],
    };
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getDynamicOverlayGroup(): THREE.Group {
    return this.dynamicOverlayGroup;
  }

  public getTextures(): StadiumTextures {
    if (!this.activeTextures) {
      throw new Error('Active stadium textures are not ready');
    }
    return this.activeTextures;
  }

  public getSpectatorCount(): number {
    const crowd = this.scene.getObjectByName('crowd_torsos');
    if (crowd instanceof THREE.InstancedMesh) {
      return crowd.count;
    }
    return 0;
  }

  public capturePngBlob(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (this.disposed) {
        reject(new Error('Stadium scene is disposed'));
        return;
      }
      this.renderer.render(this.scene, this.camera);
      this.renderer.domElement.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to capture WebGL canvas PNG'));
      }, 'image/png');
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    if (width <= 1 || height <= 1) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.rafId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;

      if (this.isResetting) {
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickMs) * 0.001));
        this.lastTickMs = now;
        const lambda = this.isSoftwareGl ? 18 : 6.5;

        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredPos.x,
          lambda,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredPos.y,
          lambda,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredPos.z,
          lambda,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredTarget.x,
          lambda,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredTarget.y,
          lambda,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredTarget.z,
          lambda,
          dt,
        );

        if (Math.abs(this.camera.fov - this.desiredFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.desiredFov, lambda, dt);
          this.camera.updateProjectionMatrix();
        }
        const posDist = this.camera.position.distanceTo(this.desiredPos);
        const tgtDist = this.controls.target.distanceTo(this.desiredTarget);
        if (posDist < 0.08 && tgtDist < 0.08 && Math.abs(this.camera.fov - this.desiredFov) <= 0.05) {
          this.camera.position.copy(this.desiredPos);
          this.controls.target.copy(this.desiredTarget);
          this.camera.fov = this.desiredFov;
          this.camera.updateProjectionMatrix();
          this.isResetting = false;
        } else {
          this.renderDirty = true;
        }
      }

      if (this.activeViewMode === 'maquette' && this.maquetteHandle) {
        const elapsed = (performance.now() - this.maquetteStartMs) * 0.001;
        this.maquetteHandle.update(elapsed);
        if (!this.isSoftwareGl) {
          this.renderDirty = true;
        }
      }

      const dampingChanged = this.controls.update();
      if (dampingChanged && !this.isSoftwareGl) {
        this.renderDirty = true;
      }

      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('dblclick', this.onDblClickBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (this.dynamicOverlayGroup.children.length > 0) {
      disposeObjectSubtree(this.dynamicOverlayGroup);
      this.dynamicOverlayGroup.clear();
    }
    this.scene.remove(this.dynamicOverlayGroup);
    if (this.stadiumRoot) {
      this.scene.remove(this.stadiumRoot);
      disposeObjectSubtree(this.stadiumRoot);
      this.stadiumRoot = null;
    }
    if (this.maquetteHandle) {
      this.scene.remove(this.maquetteHandle.group);
      this.maquetteHandle.dispose();
      this.maquetteHandle = null;
    }
    if (this.activeTextures) {
      this.activeTextures.dispose();
      this.activeTextures = null;
    }

    this.controls.dispose();
    this.envTarget.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
