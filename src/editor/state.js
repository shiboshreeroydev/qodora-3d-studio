// Qodora 3D Studio — scene state model, serialization and validation.
// Pure module: no DOM, no Three.js. Safe to unit-test in Node.

export const SCENE_VERSION = 1;

export const OBJECT_TYPES = [
  'box', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'ring',
  'text', 'pointLight', 'directionalLight', 'model',
];

export const MATERIAL_PRESETS = {
  matte:  { label: 'Matte',  roughness: 0.85, metalness: 0.0, opacity: 1,    emissiveIntensity: 0 },
  glossy: { label: 'Glossy', roughness: 0.18, metalness: 0.1, opacity: 1,    emissiveIntensity: 0 },
  metal:  { label: 'Metal',  roughness: 0.28, metalness: 1.0, opacity: 1,    emissiveIntensity: 0 },
  glass:  { label: 'Glass',  roughness: 0.06, metalness: 0.0, opacity: 0.32, emissiveIntensity: 0 },
  neon:   { label: 'Neon',   roughness: 0.4,  metalness: 0.0, opacity: 1,    emissiveIntensity: 1.6 },
  clay:   { label: 'Clay',   roughness: 1.0,  metalness: 0.0, opacity: 1,    emissiveIntensity: 0 },
};

export const ANIMATION_PRESETS = ['none', 'spin', 'float', 'bounce', 'pulse', 'orbit'];
export const INTERACTION_ACTIONS = ['none', 'scale', 'spin', 'color', 'bounce'];

export const NAMED_COLORS = {
  red: '#ef4444', orange: '#f97316', amber: '#f59e0b', yellow: '#eab308',
  lime: '#84cc16', green: '#22c55e', emerald: '#10b981', teal: '#14b8a6',
  cyan: '#06b6d4', sky: '#38bdf8', blue: '#3b82f6', indigo: '#6366f1',
  violet: '#8b5cf6', purple: '#a855f7', fuchsia: '#d946ef', pink: '#ec4899',
  rose: '#f43f5e', white: '#ffffff', black: '#111318', gray: '#9ca3af',
  grey: '#9ca3af', silver: '#c0c6d4', gold: '#d4af37', brown: '#92400e',
  coral: '#ff7a66', mint: '#7fe7c4', lavender: '#c4b5fd', navy: '#1e3a8a',
  peach: '#ffcfb3', cream: '#fff4e0', charcoal: '#2b2f36',
};

const TYPE_LABELS = {
  box: 'Box', sphere: 'Sphere', cylinder: 'Cylinder', cone: 'Cone',
  torus: 'Torus', plane: 'Plane', ring: 'Ring', text: 'Text',
  pointLight: 'Point Light', directionalLight: 'Directional Light',
  model: 'Model',
};

export function typeLabel(type) {
  return TYPE_LABELS[type] || type;
}

let idCounter = 0;
export function createId(prefix = 'obj') {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}${rand}`;
}

const DEFAULT_COLORS = ['#6d7cff', '#ff7a66', '#2fd4a7', '#ffc24b', '#c084fc', '#38bdf8', '#f472b6'];
let colorCursor = 0;
export function nextDefaultColor() {
  const color = DEFAULT_COLORS[colorCursor % DEFAULT_COLORS.length];
  colorCursor += 1;
  return color;
}

export function createNode(type, overrides = {}) {
  if (!OBJECT_TYPES.includes(type)) throw new Error(`Unknown object type: ${type}`);
  const isLight = type === 'pointLight' || type === 'directionalLight';
  const node = {
    id: createId(),
    type,
    name: typeLabel(type),
    position: [0, type === 'plane' || type === 'ring' ? 0.01 : 1, 0],
    rotation: type === 'plane' || type === 'ring' ? [-90, 0, 0] : [0, 0, 0],
    scale: [1, 1, 1],
    color: isLight ? '#ffffff' : nextDefaultColor(),
    material: 'matte',
    roughness: MATERIAL_PRESETS.matte.roughness,
    metalness: 0,
    opacity: 1,
    emissive: '#000000',
    emissiveIntensity: 0,
    wireframe: false,
    castShadow: !isLight && type !== 'plane',
    receiveShadow: !isLight,
    visible: true,
    locked: false,
    text: type === 'text' ? 'Qodora' : '',
    lightIntensity: type === 'pointLight' ? 30 : 2.5,
    lightDistance: 0,
    animation: { preset: 'none', speed: 1 },
    interaction: { hover: 'none', click: 'none' },
    textureDataUrl: null,
    modelDataUrl: null,
    modelFileName: null,
  };
  return mergeNode(node, overrides);
}

function mergeNode(base, overrides) {
  const out = { ...base, ...overrides };
  out.position = [...(overrides.position || base.position)];
  out.rotation = [...(overrides.rotation || base.rotation)];
  out.scale = [...(overrides.scale || base.scale)];
  out.animation = { ...base.animation, ...(overrides.animation || {}) };
  out.interaction = { ...base.interaction, ...(overrides.interaction || {}) };
  return out;
}

export function defaultSettings() {
  return {
    backgroundType: 'gradient',
    background: '#14161d',
    background2: '#2a2f45',
    fogEnabled: false,
    fogColor: '#14161d',
    fogNear: 18,
    fogFar: 60,
    ambientIntensity: 0.55,
    sunIntensity: 1.6,
    shadows: 'high', // high | medium | off
    quality: 'auto', // auto | high | medium | low
    grid: true,
    snap: false,
  };
}

export function createScene(name = 'Untitled Scene') {
  return {
    version: SCENE_VERSION,
    name,
    settings: defaultSettings(),
    objects: [],
  };
}

export function cloneScene(scene) {
  return JSON.parse(JSON.stringify(scene));
}

/** Serialize a scene to a plain JSON-safe object (deep copy). */
export function serializeScene(scene) {
  return cloneScene({
    version: SCENE_VERSION,
    name: scene.name,
    settings: { ...defaultSettings(), ...scene.settings },
    objects: scene.objects,
  });
}

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function isVec3(v) {
  return Array.isArray(v) && v.length === 3 && v.every(isFiniteNumber);
}

function isHexColor(v) {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function sanitizeNode(raw, index, errors) {
  const where = `objects[${index}]`;
  if (!raw || typeof raw !== 'object') {
    errors.push(`${where} is not an object`);
    return null;
  }
  if (!OBJECT_TYPES.includes(raw.type)) {
    errors.push(`${where} has unknown type "${raw.type}"`);
    return null;
  }
  const base = createNode(raw.type);
  const node = mergeNode(base, {});
  node.id = typeof raw.id === 'string' && raw.id ? raw.id : createId();
  node.name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 80) : base.name;
  for (const key of ['position', 'rotation', 'scale']) {
    if (raw[key] !== undefined) {
      if (!isVec3(raw[key])) {
        errors.push(`${where}.${key} must be an array of 3 numbers`);
        return null;
      }
      node[key] = [...raw[key]];
    }
  }
  if (raw.color !== undefined) {
    if (!isHexColor(raw.color)) {
      errors.push(`${where}.color must be a #rrggbb hex color`);
      return null;
    }
    node.color = raw.color.toLowerCase();
  }
  if (raw.emissive !== undefined && isHexColor(raw.emissive)) node.emissive = raw.emissive.toLowerCase();
  if (raw.material !== undefined && MATERIAL_PRESETS[raw.material]) node.material = raw.material;
  for (const key of ['roughness', 'metalness', 'opacity']) {
    if (isFiniteNumber(raw[key])) node[key] = clamp(raw[key], 0, 1);
  }
  if (isFiniteNumber(raw.emissiveIntensity)) node.emissiveIntensity = clamp(raw.emissiveIntensity, 0, 4);
  if (isFiniteNumber(raw.lightIntensity)) node.lightIntensity = clamp(raw.lightIntensity, 0, 500);
  if (isFiniteNumber(raw.lightDistance)) node.lightDistance = clamp(raw.lightDistance, 0, 200);
  for (const key of ['wireframe', 'castShadow', 'receiveShadow', 'visible', 'locked']) {
    if (typeof raw[key] === 'boolean') node[key] = raw[key];
  }
  if (typeof raw.text === 'string') node.text = raw.text.slice(0, 120);
  if (raw.animation && ANIMATION_PRESETS.includes(raw.animation.preset)) {
    node.animation.preset = raw.animation.preset;
    if (isFiniteNumber(raw.animation.speed)) node.animation.speed = clamp(raw.animation.speed, 0.05, 5);
  }
  if (raw.interaction) {
    for (const key of ['hover', 'click']) {
      if (INTERACTION_ACTIONS.includes(raw.interaction[key])) node.interaction[key] = raw.interaction[key];
    }
  }
  if (typeof raw.textureDataUrl === 'string' && raw.textureDataUrl.startsWith('data:image/')) {
    node.textureDataUrl = raw.textureDataUrl;
  }
  if (typeof raw.modelDataUrl === 'string' && raw.modelDataUrl.startsWith('data:')) {
    node.modelDataUrl = raw.modelDataUrl;
  }
  if (typeof raw.modelFileName === 'string') node.modelFileName = raw.modelFileName.slice(0, 120);
  return node;
}

function sanitizeSettings(raw, errors) {
  const settings = defaultSettings();
  if (raw === undefined) return settings;
  if (!raw || typeof raw !== 'object') {
    errors.push('settings must be an object');
    return settings;
  }
  if (['color', 'gradient'].includes(raw.backgroundType)) settings.backgroundType = raw.backgroundType;
  for (const key of ['background', 'background2', 'fogColor']) {
    if (raw[key] !== undefined) {
      if (!isHexColor(raw[key])) errors.push(`settings.${key} must be a #rrggbb hex color`);
      else settings[key] = raw[key].toLowerCase();
    }
  }
  if (typeof raw.fogEnabled === 'boolean') settings.fogEnabled = raw.fogEnabled;
  if (typeof raw.grid === 'boolean') settings.grid = raw.grid;
  if (typeof raw.snap === 'boolean') settings.snap = raw.snap;
  if (isFiniteNumber(raw.fogNear)) settings.fogNear = clamp(raw.fogNear, 0, 200);
  if (isFiniteNumber(raw.fogFar)) settings.fogFar = clamp(raw.fogFar, 1, 400);
  if (isFiniteNumber(raw.ambientIntensity)) settings.ambientIntensity = clamp(raw.ambientIntensity, 0, 3);
  if (isFiniteNumber(raw.sunIntensity)) settings.sunIntensity = clamp(raw.sunIntensity, 0, 5);
  if (['high', 'medium', 'off'].includes(raw.shadows)) settings.shadows = raw.shadows;
  if (['auto', 'high', 'medium', 'low'].includes(raw.quality)) settings.quality = raw.quality;
  return settings;
}

/**
 * Validate + normalize an unknown value into a scene.
 * Returns { ok, scene, errors }. Never throws.
 */
export function validateScene(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, scene: null, errors: ['Scene file must contain a JSON object'] };
  }
  if (raw.version !== undefined && raw.version !== SCENE_VERSION) {
    errors.push(`Unsupported scene version: ${raw.version} (expected ${SCENE_VERSION})`);
  }
  if (!Array.isArray(raw.objects)) {
    errors.push('Scene file is missing an "objects" array');
    return { ok: false, scene: null, errors };
  }
  if (raw.objects.length > 2000) {
    errors.push('Scene has too many objects (max 2000)');
    return { ok: false, scene: null, errors };
  }
  const objects = [];
  const seenIds = new Set();
  raw.objects.forEach((item, i) => {
    const node = sanitizeNode(item, i, errors);
    if (!node) return;
    if (seenIds.has(node.id)) node.id = createId();
    seenIds.add(node.id);
    objects.push(node);
  });
  const settings = sanitizeSettings(raw.settings, errors);
  if (errors.length) return { ok: false, scene: null, errors };
  return {
    ok: true,
    errors: [],
    scene: {
      version: SCENE_VERSION,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 80) : 'Imported Scene',
      settings,
      objects,
    },
  };
}

/** Parse scene JSON text. Returns { ok, scene, errors }. Never throws. */
export function parseSceneJson(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return { ok: false, scene: null, errors: [`Invalid JSON: ${err.message}`] };
  }
  return validateScene(raw);
}

export function findNode(scene, id) {
  return scene.objects.find((o) => o.id === id) || null;
}

export function uniqueName(scene, baseName) {
  const names = new Set(scene.objects.map((o) => o.name));
  if (!names.has(baseName)) return baseName;
  let i = 2;
  while (names.has(`${baseName} ${i}`)) i += 1;
  return `${baseName} ${i}`;
}
