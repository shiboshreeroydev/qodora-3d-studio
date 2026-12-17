// Builds and updates Three.js objects from scene-state nodes.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const geometryCache = new Map();

export function geometryFor(type) {
  if (geometryCache.has(type)) return geometryCache.get(type);
  let geometry;
  switch (type) {
    case 'sphere': geometry = new THREE.SphereGeometry(0.62, 48, 32); break;
    case 'cylinder': geometry = new THREE.CylinderGeometry(0.55, 0.55, 1.15, 40); break;
    case 'cone': geometry = new THREE.ConeGeometry(0.65, 1.25, 40); break;
    case 'torus': geometry = new THREE.TorusGeometry(0.62, 0.24, 24, 64); break;
    case 'plane': geometry = new THREE.PlaneGeometry(2.4, 2.4); break;
    case 'ring': geometry = new THREE.RingGeometry(0.72, 0.95, 64); break;
    default: geometry = new THREE.BoxGeometry(1.1, 1.1, 1.1);
  }
  geometryCache.set(type, geometry);
  return geometry;
}

function isDoubleSided(node) {
  return node.type === 'plane' || node.type === 'ring' || node.type === 'text';
}

function makeMaterial(node) {
  const params = {
    color: new THREE.Color(node.color),
    roughness: node.roughness,
    metalness: node.metalness,
    transparent: node.opacity < 1,
    opacity: node.opacity,
    emissive: new THREE.Color(node.emissive || '#000000'),
    emissiveIntensity: node.emissiveIntensity || 0,
    wireframe: !!node.wireframe,
    side: isDoubleSided(node) ? THREE.DoubleSide : THREE.FrontSide,
  };
  if (node.material === 'glass') {
    return new THREE.MeshPhysicalMaterial({
      ...params, transmission: 0.55, thickness: 0.6, ior: 1.45,
    });
  }
  return new THREE.MeshStandardMaterial(params);
}

function drawTextTexture(node) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 150px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = node.color;
  ctx.fillText(node.text || 'Text', 512, 134, 980);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function lightHelper(color) {
  const helper = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 20, 14),
    new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 }),
  );
  helper.name = '__lightHelper';
  helper.renderOrder = 999;
  helper.userData.isHelper = true;
  return helper;
}

/** Create a Three.js object for a state node. */
export function createObject3D(node) {
  let object;
  if (node.type === 'pointLight') {
    object = new THREE.PointLight(node.color, node.lightIntensity, node.lightDistance || 0, 1.6);
    object.add(lightHelper(node.color));
  } else if (node.type === 'directionalLight') {
    object = new THREE.DirectionalLight(node.color, node.lightIntensity);
    object.castShadow = true;
    object.shadow.mapSize.set(1024, 1024);
    object.add(lightHelper(node.color));
    // Target stays at the world origin (three.js default), so the light
    // shines from its position toward the scene center.
  } else if (node.type === 'text') {
    object = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({
        map: drawTextTexture(node), transparent: true,
        side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    object.userData.textKey = `${node.text}|${node.color}`;
  } else if (node.type === 'model') {
    object = new THREE.Group();
    const placeholder = new THREE.Mesh(geometryFor('box'), makeMaterial(node));
    placeholder.name = '__modelPlaceholder';
    placeholder.castShadow = true;
    placeholder.receiveShadow = true;
    object.add(placeholder);
    object.userData.modelLoadedFor = null;
  } else {
    object = new THREE.Mesh(geometryFor(node.type), makeMaterial(node));
  }
  object.name = node.name;
  object.userData.nodeId = node.id;
  applyNode(object, node, { transform: true });
  return object;
}

function loadModelInto(object, node) {
  if (!node.modelDataUrl || object.userData.modelLoadedFor === node.modelDataUrl) return;
  object.userData.modelLoadedFor = node.modelDataUrl;
  new GLTFLoader().load(
    node.modelDataUrl,
    (gltf) => {
      // Ignore stale loads if the node changed while loading.
      if (object.userData.modelLoadedFor !== node.modelDataUrl) return;
      object.clear();
      gltf.scene.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = node.castShadow;
          child.receiveShadow = node.receiveShadow;
        }
      });
      object.add(gltf.scene);
    },
    undefined,
    (error) => {
      console.warn(`Qodora 3D Studio: could not load model "${node.name}"`, error);
    },
  );
}

function applyTexture(object, node) {
  if (!object.isMesh || node.type === 'text') return;
  const current = object.userData.textureUrl || null;
  if (current === node.textureDataUrl) return;
  object.userData.textureUrl = node.textureDataUrl;
  if (!node.textureDataUrl) {
    object.material.map = null;
    object.material.needsUpdate = true;
    return;
  }
  new THREE.TextureLoader().load(node.textureDataUrl, (texture) => {
    if (object.userData.textureUrl !== node.textureDataUrl) return;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    object.material.map = texture;
    object.material.needsUpdate = true;
  });
}

/**
 * Apply node state onto an existing object.
 * options.transform=false skips position/rotation/scale (used while the
 * animation system owns the transform).
 */
export function applyNode(object, node, options = {}) {
  object.name = node.name;
  object.visible = node.visible !== false;
  if (options.transform !== false) {
    object.position.fromArray(node.position);
    object.rotation.set(
      THREE.MathUtils.degToRad(node.rotation[0]),
      THREE.MathUtils.degToRad(node.rotation[1]),
      THREE.MathUtils.degToRad(node.rotation[2]),
    );
    object.scale.fromArray(node.scale);
  }

  if (object.isPointLight || object.isDirectionalLight) {
    object.color.set(node.color);
    object.intensity = node.lightIntensity;
    if (object.isPointLight) object.distance = node.lightDistance || 0;
    const helper = object.getObjectByName('__lightHelper');
    if (helper) helper.material.color.set(node.color);
    return;
  }

  if (node.type === 'text' && object.isMesh) {
    const key = `${node.text}|${node.color}`;
    if (object.userData.textKey !== key) {
      object.userData.textKey = key;
      const old = object.material.map;
      object.material.map = drawTextTexture(node);
      object.material.needsUpdate = true;
      if (old) old.dispose();
    }
    object.material.opacity = node.opacity;
    object.material.transparent = true;
    return;
  }

  if (node.type === 'model') {
    loadModelInto(object, node);
    object.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = node.castShadow;
        child.receiveShadow = node.receiveShadow;
      }
    });
    return;
  }

  if (object.isMesh) {
    const needsGlass = node.material === 'glass';
    const isGlass = object.material.isMeshPhysicalMaterial === true;
    if (needsGlass !== isGlass) {
      const old = object.material;
      object.material = makeMaterial(node);
      object.userData.textureUrl = undefined; // force texture re-apply
      old.dispose();
    } else {
      const mat = object.material;
      mat.color.set(node.color);
      mat.roughness = node.roughness;
      mat.metalness = node.metalness;
      mat.opacity = node.opacity;
      mat.transparent = node.opacity < 1;
      mat.emissive.set(node.emissive || '#000000');
      mat.emissiveIntensity = node.emissiveIntensity || 0;
      mat.wireframe = !!node.wireframe;
    }
    object.castShadow = !!node.castShadow;
    object.receiveShadow = !!node.receiveShadow;
    applyTexture(object, node);
  }
}

export function disposeObject(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      // Shared primitive geometries are cached; only dispose unique ones.
      if (child.geometry && ![...geometryCache.values()].includes(child.geometry)) {
        child.geometry.dispose();
      }
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
    }
  });
}
