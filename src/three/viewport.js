// Live Three.js viewport: renderer, camera, orbit + transform controls,
// picking, per-object animation, preview interactions, stats and capture.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { applyNode, createObject3D, disposeObject } from './factory.js';

const DEFAULT_CAMERA = [7.5, 5.2, 9.5];
const DEFAULT_TARGET = [0, 1.4, 0];

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext
      && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export class Viewport {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.entries = new Map(); // id -> { node, object, base, transformKey, runtime }
    this.selectedId = null;
    this.tool = 'select';
    this.mode = 'edit'; // edit | preview
    this.playing = true;
    this.settings = null;
    this.draggingTransform = false;
    this.hoverId = null;
    this.frames = 0;
    this.statsTimer = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.classList.add('viewport-canvas');
    this.renderer.domElement.setAttribute('aria-label', '3D viewport. Drag to orbit, scroll to zoom, click an object to select it.');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    this.camera.position.fromArray(DEFAULT_CAMERA);

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.target.fromArray(DEFAULT_TARGET);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.maxPolarAngle = Math.PI * 0.55;
    this.orbit.minDistance = 2;
    this.orbit.maxDistance = 60;

    this.ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.6);
    this.sun.position.set(6, 10, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -13;
    this.sun.shadow.camera.right = 13;
    this.sun.shadow.camera.top = 13;
    this.sun.shadow.camera.bottom = -13;
    this.sun.shadow.camera.far = 40;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.001;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.grid = new THREE.GridHelper(24, 24, 0x4a5170, 0x2c3148);
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.55;
    this.scene.add(this.grid);

    this.objectsGroup = new THREE.Group();
    this.objectsGroup.name = 'QodoraScene';
    this.scene.add(this.objectsGroup);

    this.transform = new TransformControls(this.camera, this.renderer.domElement);
    this.transform.setSize(0.85);
    this.scene.add(this.transform.getHelper());
    this.transform.addEventListener('dragging-changed', (event) => {
      this.draggingTransform = event.value;
      this.orbit.enabled = !event.value;
      if (!event.value) this.#emitTransform(true);
    });
    this.transform.addEventListener('objectChange', () => this.#emitTransform(false));

    this.selectionBox = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.clock = new THREE.Clock();

    this.#bindPointer();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.renderer.setAnimationLoop(() => this.#tick());
  }

  // ------------------------------------------------------------- scene sync
  setScene(sceneState) {
    const seen = new Set();
    for (const node of sceneState.objects) {
      seen.add(node.id);
      const existing = this.entries.get(node.id);
      if (!existing || existing.node.type !== node.type) {
        if (existing) this.#removeEntry(node.id);
        const object = createObject3D(node);
        this.objectsGroup.add(object);
        this.entries.set(node.id, {
          node,
          object,
          transformKey: this.#transformKey(node),
          base: this.#baseFrom(node),
          runtime: { hover: false, spinExtra: false, bounceUntil: 0, colorShift: false, clickedScale: false },
        });
      } else {
        const key = this.#transformKey(node);
        const transformChanged = key !== existing.transformKey;
        existing.node = node;
        if (transformChanged && !this.draggingTransform) {
          existing.transformKey = key;
          existing.base = this.#baseFrom(node);
        }
        applyNode(existing.object, node, { transform: transformChanged && !this.draggingTransform });
      }
    }
    for (const id of [...this.entries.keys()]) {
      if (!seen.has(id)) this.#removeEntry(id);
    }
    if (this.selectedId && !this.entries.has(this.selectedId)) this.selectedId = null;
    this.#refreshSelectionHelpers();
  }

  #removeEntry(id) {
    const entry = this.entries.get(id);
    if (!entry) return;
    if (this.transform.object === entry.object) this.transform.detach();
    this.objectsGroup.remove(entry.object);
    disposeObject(entry.object);
    this.entries.delete(id);
  }

  #transformKey(node) {
    return [...node.position, ...node.rotation, ...node.scale].join(',');
  }

  #baseFrom(node) {
    return {
      position: new THREE.Vector3().fromArray(node.position),
      rotation: new THREE.Euler(
        THREE.MathUtils.degToRad(node.rotation[0]),
        THREE.MathUtils.degToRad(node.rotation[1]),
        THREE.MathUtils.degToRad(node.rotation[2]),
      ),
      scale: new THREE.Vector3().fromArray(node.scale),
    };
  }

  applySettings(settings) {
    this.settings = settings;
    const bg = settings.backgroundType === 'gradient'
      ? `linear-gradient(180deg, ${settings.background2} 0%, ${settings.background} 78%)`
      : settings.background;
    this.container.style.background = bg;
    this.scene.fog = settings.fogEnabled
      ? new THREE.Fog(settings.fogColor, settings.fogNear, settings.fogFar)
      : null;
    this.ambient.intensity = settings.ambientIntensity;
    this.sun.intensity = settings.sunIntensity;
    this.grid.visible = settings.grid && this.mode === 'edit';

    const shadowsOn = settings.shadows !== 'off';
    if (this.renderer.shadowMap.enabled !== shadowsOn) {
      this.renderer.shadowMap.enabled = shadowsOn;
      this.scene.traverse((obj) => {
        if (obj.material) obj.material.needsUpdate = true;
      });
    }
    this.sun.castShadow = shadowsOn;
    const mapSize = settings.shadows === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== mapSize) {
      this.sun.shadow.mapSize.set(mapSize, mapSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }

    const dpr = window.devicePixelRatio || 1;
    const ratio = {
      auto: Math.min(dpr, 2),
      high: Math.min(dpr, 2),
      medium: Math.min(dpr, 1.5),
      low: 1,
    }[settings.quality] || Math.min(dpr, 2);
    this.renderer.setPixelRatio(ratio);
    this.resize();

    const snap = settings.snap;
    this.transform.translationSnap = snap ? 0.25 : null;
    this.transform.rotationSnap = snap ? THREE.MathUtils.degToRad(15) : null;
    this.transform.scaleSnap = snap ? 0.1 : null;
  }

  // -------------------------------------------------------------- selection
  select(id) {
    this.selectedId = id;
    this.#refreshSelectionHelpers();
  }

  setTool(tool) {
    this.tool = tool;
    this.#refreshSelectionHelpers();
  }

  setMode(mode) {
    this.mode = mode;
    if (this.settings) this.grid.visible = this.settings.grid && mode === 'edit';
    this.#refreshSelectionHelpers();
  }

  setPlaying(playing) {
    this.playing = playing;
  }

  #refreshSelectionHelpers() {
    const entry = this.selectedId ? this.entries.get(this.selectedId) : null;
    const editable = this.mode === 'edit' && entry && !entry.node.locked && entry.node.visible;
    if (editable && this.tool !== 'select') {
      this.transform.setMode({ move: 'translate', rotate: 'rotate', scale: 'scale' }[this.tool]);
      if (this.transform.object !== entry.object) this.transform.attach(entry.object);
      this.transform.enabled = true;
      this.transform.getHelper().visible = true;
    } else {
      this.transform.detach();
      this.transform.getHelper().visible = false;
    }

    if (this.selectionBox) {
      this.scene.remove(this.selectionBox);
      this.selectionBox.geometry.dispose();
      this.selectionBox.material.dispose();
      this.selectionBox = null;
    }
    if (this.mode === 'edit' && entry && entry.node.visible) {
      this.selectionBox = new THREE.BoxHelper(entry.object, 0x7c8cff);
      this.selectionBox.material.depthTest = false;
      this.selectionBox.material.transparent = true;
      this.selectionBox.material.opacity = 0.9;
      this.selectionBox.renderOrder = 998;
      this.scene.add(this.selectionBox);
    }

    // Light helper spheres only show while editing.
    for (const e of this.entries.values()) {
      const helper = e.object.getObjectByName('__lightHelper');
      if (helper) helper.visible = this.mode === 'edit';
    }
  }

  #emitTransform(commit) {
    const object = this.transform.object;
    if (!object || !this.selectedId) return;
    const round = (v) => Math.round(v * 1000) / 1000;
    this.callbacks.onTransform?.(this.selectedId, {
      position: object.position.toArray().map(round),
      rotation: [
        round(THREE.MathUtils.radToDeg(object.rotation.x)),
        round(THREE.MathUtils.radToDeg(object.rotation.y)),
        round(THREE.MathUtils.radToDeg(object.rotation.z)),
      ],
      scale: object.scale.toArray().map((v) => Math.max(0.01, round(v))),
    }, commit);
    if (commit) {
      const entry = this.entries.get(this.selectedId);
      if (entry) {
        entry.transformKey = this.#transformKey(entry.node);
        entry.base = this.#baseFrom(entry.node);
      }
    }
  }

  // ---------------------------------------------------------------- picking
  #bindPointer() {
    const el = this.renderer.domElement;
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    el.addEventListener('pointerdown', (event) => {
      downX = event.clientX;
      downY = event.clientY;
      downTime = performance.now();
    });

    el.addEventListener('pointerup', (event) => {
      const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (moved > 6 || performance.now() - downTime > 600) return;
      if (this.draggingTransform) return;
      const id = this.#pick(event);
      if (this.mode === 'preview') {
        if (id) {
          const entry = this.entries.get(id);
          if (entry) this.#runClickAction(entry);
        }
      } else if (event.button === 0) {
        this.callbacks.onSelect?.(id);
      }
    });

    el.addEventListener('pointermove', (event) => {
      if (this.mode !== 'preview' || this.draggingTransform) return;
      const id = this.#pick(event);
      if (id !== this.hoverId) {
        this.hoverId = id;
        for (const entry of this.entries.values()) {
          entry.runtime.hover = entry.node.id === id;
        }
        el.style.cursor = id ? 'pointer' : '';
      }
    });

    el.addEventListener('pointerleave', () => {
      this.hoverId = null;
      for (const entry of this.entries.values()) entry.runtime.hover = false;
    });
  }

  #pick(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.objectsGroup.children, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj && !obj.userData.nodeId) obj = obj.parent;
      if (!obj) continue;
      const entry = this.entries.get(obj.userData.nodeId);
      if (entry && entry.node.visible) return entry.node.id;
    }
    return null;
  }

  #runClickAction(entry) {
    const action = entry.node.interaction?.click;
    const now = this.clock.elapsedTime;
    if (action === 'spin') entry.runtime.spinExtra = !entry.runtime.spinExtra;
    if (action === 'bounce') entry.runtime.bounceUntil = now + 0.9;
    if (action === 'color') entry.runtime.colorShift = !entry.runtime.colorShift;
    if (action === 'scale') entry.runtime.clickedScale = !entry.runtime.clickedScale;
    this.callbacks.onPreviewClick?.(entry.node.id, action);
  }

  // ------------------------------------------------------------------ loop
  #tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    if (this.playing) {
      for (const entry of this.entries.values()) {
        if (this.draggingTransform && entry.node.id === this.selectedId) continue;
        this.#animateEntry(entry, t, dt);
      }
    }
    this.orbit.update();
    if (this.selectionBox) this.selectionBox.update();
    this.renderer.render(this.scene, this.camera);

    this.frames += 1;
    this.statsTimer += dt;
    if (this.statsTimer >= 0.5) {
      const fps = Math.round(this.frames / this.statsTimer);
      this.frames = 0;
      this.statsTimer = 0;
      this.callbacks.onStats?.({
        fps,
        objects: this.entries.size,
        triangles: this.renderer.info.render.triangles,
      });
    }
  }

  #animateEntry(entry, t, dt) {
    const { node, object, base, runtime } = entry;
    const anim = node.animation || { preset: 'none', speed: 1 };
    const speed = anim.speed || 1;
    const hoverAction = node.interaction?.hover;
    const inPreview = this.mode === 'preview';

    let scaleFactor = 1;
    if (inPreview && runtime.hover && hoverAction === 'scale') scaleFactor = 1.16;
    if (runtime.clickedScale) scaleFactor *= 1.3;
    if (anim.preset === 'pulse') scaleFactor *= 1 + Math.sin(t * 2.4 * speed) * 0.12;
    object.scale.copy(base.scale).multiplyScalar(scaleFactor);

    object.position.copy(base.position);
    if (anim.preset === 'float') {
      object.position.y += Math.sin(t * 1.6 * speed + base.position.x * 1.3) * 0.22;
    }
    if (anim.preset === 'bounce' || t < runtime.bounceUntil
      || (inPreview && runtime.hover && hoverAction === 'bounce')) {
      object.position.y += Math.abs(Math.sin(t * 3.2 * speed)) * 0.55;
    }
    if (anim.preset === 'orbit') {
      const radius = Math.hypot(base.position.x, base.position.z);
      if (radius > 0.01) {
        const start = Math.atan2(base.position.z, base.position.x);
        const angle = start + t * 0.45 * speed;
        object.position.x = Math.cos(angle) * radius;
        object.position.z = Math.sin(angle) * radius;
      }
    }

    const spinning = anim.preset === 'spin' || runtime.spinExtra
      || (inPreview && runtime.hover && hoverAction === 'spin');
    if (spinning) {
      object.rotation.y += dt * 1.4 * speed;
    } else if (anim.preset !== 'spin') {
      // Ease rotation back to base when spin stops via interaction toggle.
      object.rotation.y += (base.rotation.y - object.rotation.y) * Math.min(1, dt * 6);
    }

    if (object.isMesh && object.material && object.material.emissive) {
      const glow = runtime.colorShift
        || (inPreview && runtime.hover && hoverAction === 'color');
      object.material.emissiveIntensity = glow
        ? Math.max(node.emissiveIntensity || 0, 0.85)
        : (node.emissiveIntensity || 0);
      if (glow && (!node.emissive || node.emissive === '#000000')) {
        object.material.emissive.set(node.color);
      }
    }
  }

  // ---------------------------------------------------------------- actions
  resize() {
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  setCameraView(view) {
    const views = {
      front: [0, 2.2, 12],
      top: [0, 14.5, 0.01],
      right: [12, 2.2, 0],
      reset: DEFAULT_CAMERA,
    };
    const position = views[view] || DEFAULT_CAMERA;
    this.camera.position.fromArray(position);
    this.orbit.target.fromArray(DEFAULT_TARGET);
    this.orbit.update();
  }

  /** Render one frame (with the scene background) and capture a PNG Blob. */
  snapshotPNG() {
    return new Promise((resolve, reject) => {
      // The live viewport uses a transparent canvas over a CSS gradient;
      // bake the same background into the capture.
      let backgroundTexture = null;
      if (this.settings) {
        if (this.settings.backgroundType === 'gradient') {
          const canvas = document.createElement('canvas');
          canvas.width = 2;
          canvas.height = 512;
          const ctx = canvas.getContext('2d');
          const gradient = ctx.createLinearGradient(0, 0, 0, 512);
          gradient.addColorStop(0, this.settings.background2);
          gradient.addColorStop(0.78, this.settings.background);
          gradient.addColorStop(1, this.settings.background);
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 2, 512);
          backgroundTexture = new THREE.CanvasTexture(canvas);
          backgroundTexture.colorSpace = THREE.SRGBColorSpace;
          this.scene.background = backgroundTexture;
        } else {
          this.scene.background = new THREE.Color(this.settings.background);
        }
      }
      this.renderer.render(this.scene, this.camera);
      this.renderer.domElement.toBlob((blob) => {
        this.scene.background = null;
        backgroundTexture?.dispose();
        if (blob) resolve(blob);
        else reject(new Error('PNG capture failed'));
      }, 'image/png');
    });
  }

  /** Export the user objects group as a binary GLB Blob. */
  async exportGLB() {
    const helpers = [];
    this.objectsGroup.traverse((obj) => {
      if (obj.userData.isHelper && obj.visible) {
        obj.visible = false;
        helpers.push(obj);
      }
    });
    // Reset animated transforms to base so the export matches the design.
    const saved = [];
    for (const entry of this.entries.values()) {
      saved.push({
        object: entry.object,
        position: entry.object.position.clone(),
        rotation: entry.object.rotation.clone(),
        scale: entry.object.scale.clone(),
      });
      entry.object.position.copy(entry.base.position);
      entry.object.rotation.copy(entry.base.rotation);
      entry.object.scale.copy(entry.base.scale);
    }
    try {
      const exporter = new GLTFExporter();
      const result = await exporter.parseAsync(this.objectsGroup, { binary: true });
      return new Blob([result], { type: 'model/gltf-binary' });
    } finally {
      helpers.forEach((h) => { h.visible = this.mode === 'edit'; });
      saved.forEach(({ object, position, rotation, scale }) => {
        object.position.copy(position);
        object.rotation.copy(rotation);
        object.scale.copy(scale);
      });
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.orbit.dispose();
    this.transform.dispose();
    for (const id of [...this.entries.keys()]) this.#removeEntry(id);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
