// Code generation for exports: standalone HTML page, iframe embed snippet
// and a React component. Pure string builders — unit-testable in Node.
//
// The generated viewer loads Three.js from a CDN (standalone HTML) or from
// the host app's installed `three` package (React), so exported scenes need
// internet / a bundler at runtime. That limit is documented in the README
// and in a comment inside every generated file.

import { serializeScene } from './state.js';

export const THREE_CDN_VERSION = '0.187.0';

// Shared runtime builder embedded into generated code. Written without
// template literals so it can be inlined safely.
const BUILDER_SOURCE = `
function buildQodoraScene(THREE, data, GLTFLoader) {
  var group = new THREE.Group();
  var entries = [];
  function geometryFor(node) {
    switch (node.type) {
      case 'sphere': return new THREE.SphereGeometry(0.62, 48, 32);
      case 'cylinder': return new THREE.CylinderGeometry(0.55, 0.55, 1.15, 40);
      case 'cone': return new THREE.ConeGeometry(0.65, 1.25, 40);
      case 'torus': return new THREE.TorusGeometry(0.62, 0.24, 24, 64);
      case 'plane': return new THREE.PlaneGeometry(2.4, 2.4);
      case 'ring': return new THREE.RingGeometry(0.72, 0.95, 64);
      default: return new THREE.BoxGeometry(1.1, 1.1, 1.1);
    }
  }
  function materialFor(node) {
    var params = {
      color: new THREE.Color(node.color),
      roughness: node.roughness, metalness: node.metalness,
      transparent: node.opacity < 1, opacity: node.opacity,
      emissive: new THREE.Color(node.emissive || '#000000'),
      emissiveIntensity: node.emissiveIntensity || 0,
      wireframe: !!node.wireframe,
      side: (node.type === 'plane' || node.type === 'ring' || node.type === 'text')
        ? THREE.DoubleSide : THREE.FrontSide
    };
    var mat = node.material === 'glass'
      ? new THREE.MeshPhysicalMaterial(Object.assign(params, { transmission: 0.55, thickness: 0.6 }))
      : new THREE.MeshStandardMaterial(params);
    if (node.textureDataUrl) {
      new THREE.TextureLoader().load(node.textureDataUrl, function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        mat.map = tex; mat.needsUpdate = true;
      });
    }
    return mat;
  }
  function textMesh(node) {
    var canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 256;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 256);
    ctx.font = '700 150px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = node.color;
    ctx.fillText(node.text || 'Text', 512, 134, 980);
    var tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
  }
  data.objects.forEach(function (node) {
    var obj;
    if (node.type === 'pointLight') {
      obj = new THREE.PointLight(node.color, node.lightIntensity, node.lightDistance || 0, 1.6);
    } else if (node.type === 'directionalLight') {
      obj = new THREE.DirectionalLight(node.color, node.lightIntensity);
      obj.castShadow = true;
    } else if (node.type === 'text') {
      obj = textMesh(node);
    } else if (node.type === 'model') {
      obj = new THREE.Group();
      if (node.modelDataUrl && GLTFLoader) {
        new GLTFLoader().load(node.modelDataUrl, function (gltf) { obj.add(gltf.scene); });
      } else {
        obj.add(new THREE.Mesh(geometryFor(node), materialFor(node)));
      }
    } else {
      obj = new THREE.Mesh(geometryFor(node), materialFor(node));
      obj.castShadow = !!node.castShadow;
      obj.receiveShadow = !!node.receiveShadow;
    }
    obj.name = node.name;
    obj.visible = node.visible !== false;
    obj.position.fromArray(node.position);
    obj.rotation.set(
      node.rotation[0] * Math.PI / 180,
      node.rotation[1] * Math.PI / 180,
      node.rotation[2] * Math.PI / 180
    );
    obj.scale.fromArray(node.scale);
    obj.userData.qodoraId = node.id;
    group.add(obj);
    entries.push({
      node: node, object: obj,
      base: {
        position: obj.position.clone(),
        rotationY: obj.rotation.y,
        scale: obj.scale.clone()
      },
      hover: false, spinExtra: false, bounceUntil: 0, colorShift: false
    });
  });
  function entryById(id) {
    for (var i = 0; i < entries.length; i++) if (entries[i].node.id === id) return entries[i];
    return null;
  }
  return {
    group: group,
    entries: entries,
    setHover: function (id) {
      entries.forEach(function (e) { e.hover = e.node.id === id; });
    },
    click: function (id, now) {
      var e = entryById(id);
      if (!e) return;
      var action = e.node.interaction && e.node.interaction.click;
      if (action === 'spin') e.spinExtra = !e.spinExtra;
      if (action === 'bounce') e.bounceUntil = now + 0.9;
      if (action === 'color') e.colorShift = !e.colorShift;
      if (action === 'scale') e.clickedScale = !e.clickedScale;
    },
    tick: function (t, dt) {
      entries.forEach(function (e) {
        var node = e.node, obj = e.object, base = e.base;
        var anim = node.animation || { preset: 'none', speed: 1 };
        var speed = anim.speed || 1;
        var hoverAction = node.interaction && node.interaction.hover;
        var scaleFactor = 1;
        if (e.hover && hoverAction === 'scale') scaleFactor = 1.16;
        if (e.clickedScale) scaleFactor *= 1.3;
        if (anim.preset === 'pulse') scaleFactor *= 1 + Math.sin(t * 2.4 * speed) * 0.12;
        obj.scale.copy(base.scale).multiplyScalar(scaleFactor);
        obj.position.copy(base.position);
        if (anim.preset === 'float') obj.position.y += Math.sin(t * 1.6 * speed + base.position.x) * 0.22;
        if (anim.preset === 'bounce' || t < e.bounceUntil) {
          obj.position.y += Math.abs(Math.sin(t * 3.2 * speed)) * 0.55;
        }
        if (anim.preset === 'orbit') {
          var radius = Math.hypot(base.position.x, base.position.z);
          var start = Math.atan2(base.position.z, base.position.x);
          var angle = start + t * 0.45 * speed;
          obj.position.x = Math.cos(angle) * radius;
          obj.position.z = Math.sin(angle) * radius;
        }
        if (anim.preset === 'spin' || e.spinExtra || (e.hover && hoverAction === 'spin')) {
          obj.rotation.y += dt * 1.4 * speed;
        }
        if (obj.material && obj.material.emissive) {
          var glow = e.colorShift || (e.hover && hoverAction === 'color');
          obj.material.emissiveIntensity = glow
            ? Math.max(node.emissiveIntensity || 0, 0.85)
            : (node.emissiveIntensity || 0);
          if (glow && (!node.emissive || node.emissive === '#000000')) {
            obj.material.emissive.set(node.color);
          }
        }
      });
    }
  };
}
`.trim();

function sceneJson(scene) {
  return JSON.stringify(serializeScene(scene)).replace(/</g, '\\u003c');
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** A complete, self-contained interactive HTML page for the scene. */
export function generateStandaloneHtml(scene) {
  const data = serializeScene(scene);
  const s = data.settings;
  const backgroundCss = s.backgroundType === 'gradient'
    ? `linear-gradient(180deg, ${s.background2}, ${s.background})`
    : s.background;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(data.name)} — Qodora 3D Studio</title>
<!--
  Exported from Qodora 3D Studio by Shiboshree Roy / Qodora Software Solution Service.
  This page loads Three.js ${THREE_CDN_VERSION} from the jsDelivr CDN, so it needs
  an internet connection. Drag to orbit, scroll to zoom, hover/click objects.
-->
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: ${backgroundCss}; }
  #app { position: fixed; inset: 0; }
  canvas { display: block; }
  .credit {
    position: fixed; right: 14px; bottom: 12px; z-index: 2;
    font: 500 12px/1.4 Inter, system-ui, sans-serif; color: rgba(255,255,255,.55);
  }
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@${THREE_CDN_VERSION}/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@${THREE_CDN_VERSION}/examples/jsm/"
  }
}
</script>
</head>
<body>
<div id="app"></div>
<div class="credit">Made with Qodora 3D Studio</div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SCENE_DATA = ${sceneJson(scene)};

${BUILDER_SOURCE}

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const settings = SCENE_DATA.settings;
if (settings.fogEnabled) {
  scene.fog = new THREE.Fog(settings.fogColor, settings.fogNear, settings.fogFar);
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 300);
camera.position.set(7.5, 5.2, 9.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.4, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.52;

scene.add(new THREE.AmbientLight(0xffffff, settings.ambientIntensity));
const sun = new THREE.DirectionalLight(0xffffff, settings.sunIntensity);
sun.position.set(6, 10, 4);
sun.castShadow = settings.shadows !== 'off';
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const built = buildQodoraScene(THREE, SCENE_DATA, GLTFLoader);
scene.add(built.group);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pick(event) {
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(built.group.children, true);
  for (const hit of hits) {
    let obj = hit.object;
    while (obj && !obj.userData.qodoraId) obj = obj.parent;
    if (obj) return obj.userData.qodoraId;
  }
  return null;
}
renderer.domElement.addEventListener('pointermove', (e) => built.setHover(pick(e)));
renderer.domElement.addEventListener('click', (e) => {
  const id = pick(e);
  if (id) built.click(id, clock.elapsedTime);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  built.tick(clock.elapsedTime, dt);
  controls.update();
  renderer.render(scene, camera);
});
</script>
</body>
</html>
`;
}

/** Iframe embed snippet. Host the exported HTML file, then paste this. */
export function generateEmbedSnippet(scene, fileName = 'scene.html') {
  const name = escapeHtml(serializeScene(scene).name);
  return `<!-- ${name} — exported from Qodora 3D Studio.
     1. Export "Standalone HTML" and host the file (Netlify, Vercel, your server).
     2. Replace ${fileName} below with its public URL. -->
<iframe
  src="${fileName}"
  title="${name} (interactive 3D)"
  width="100%"
  height="560"
  style="border:0;border-radius:16px;overflow:hidden"
  loading="lazy"
  allowfullscreen
></iframe>`;
}

/** React component that renders the scene with the host app's three package. */
export function generateReactSnippet(scene) {
  const data = serializeScene(scene);
  const componentName = (data.name.replace(/[^a-zA-Z0-9 ]/g, '').trim() || 'QodoraScene')
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('') + 'Scene';
  return `// ${data.name} — exported from Qodora 3D Studio by Shiboshree Roy.
// Requires: npm install three
// Usage: import ${componentName} from './${componentName}';  then  <${componentName} />
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SCENE_DATA = ${sceneJson(scene)};

${BUILDER_SOURCE}

export default function ${componentName}({ height = 560 }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    const settings = SCENE_DATA.settings;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    if (settings.fogEnabled) {
      scene.fog = new THREE.Fog(settings.fogColor, settings.fogNear, settings.fogFar);
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;

    const camera = new THREE.PerspectiveCamera(
      45, mount.clientWidth / mount.clientHeight, 0.1, 300
    );
    camera.position.set(7.5, 5.2, 9.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.52;

    scene.add(new THREE.AmbientLight(0xffffff, settings.ambientIntensity));
    const sun = new THREE.DirectionalLight(0xffffff, settings.sunIntensity);
    sun.position.set(6, 10, 4);
    sun.castShadow = settings.shadows !== 'off';
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.ShadowMaterial({ opacity: 0.28 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const built = buildQodoraScene(THREE, SCENE_DATA, GLTFLoader);
    scene.add(built.group);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pick = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(built.group.children, true);
      for (const hit of hits) {
        let obj = hit.object;
        while (obj && !obj.userData.qodoraId) obj = obj.parent;
        if (obj) return obj.userData.qodoraId;
      }
      return null;
    };
    const onMove = (e) => built.setHover(pick(e));
    const clock = new THREE.Clock();
    const onClick = (e) => {
      const id = pick(e);
      if (id) built.click(id, clock.elapsedTime);
    };
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      built.tick(clock.elapsedTime, dt);
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      window.removeEventListener('resize', onResize);
      renderer.setAnimationLoop(null);
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  const s = SCENE_DATA.settings;
  const background = s.backgroundType === 'gradient'
    ? 'linear-gradient(180deg, ' + s.background2 + ', ' + s.background + ')'
    : s.background;
  return <div ref={mountRef} style={{ width: '100%', height, background }} />;
}
`;
}
