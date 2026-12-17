// Ready-made starter scenes. Each builder returns a fresh scene object
// (plain state, no Three.js), so templates are testable and serializable.

import { createNode, createScene, MATERIAL_PRESETS } from './state.js';

function node(type, name, position, extra = {}) {
  return createNode(type, { name, position, ...extra });
}

function material(name) {
  const preset = MATERIAL_PRESETS[name];
  return {
    material: name,
    roughness: preset.roughness,
    metalness: preset.metalness,
    opacity: preset.opacity,
    emissiveIntensity: preset.emissiveIntensity,
  };
}

// Small deterministic RNG so template scenes look identical on every load.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function abstractHero() {
  const scene = createScene('Abstract Hero');
  scene.settings.background = '#10121c';
  scene.settings.background2 = '#232946';
  scene.objects = [
    node('torus', 'Hero Torus', [0, 1.9, 0], {
      color: '#6d7cff', scale: [1.5, 1.5, 1.5], rotation: [18, 24, 0],
      ...material('glossy'), animation: { preset: 'float', speed: 0.7 },
      interaction: { hover: 'scale', click: 'spin' },
    }),
    node('sphere', 'Glass Orb', [-2.6, 1.2, 0.6], {
      color: '#9fd8ff', scale: [0.85, 0.85, 0.85],
      ...material('glass'), animation: { preset: 'float', speed: 1 },
      interaction: { hover: 'scale', click: 'color' },
    }),
    node('sphere', 'Neon Core', [0, 1.9, 0], {
      color: '#ff5c8a', emissive: '#ff2e63', scale: [0.55, 0.55, 0.55],
      ...material('neon'), emissive: '#ff2e63',
      animation: { preset: 'pulse', speed: 1.2 },
    }),
    node('box', 'Metal Cube', [2.7, 0.8, 0.4], {
      color: '#c9d2e8', rotation: [12, 32, 8], scale: [1.1, 1.1, 1.1],
      ...material('metal'), animation: { preset: 'spin', speed: 0.5 },
      interaction: { hover: 'spin', click: 'bounce' },
    }),
    node('cone', 'Accent Cone', [1.8, 2.9, -1.2], {
      color: '#ffc24b', scale: [0.6, 0.9, 0.6], ...material('clay'),
      animation: { preset: 'float', speed: 1.4 },
    }),
    node('ring', 'Orbit Ring', [0, 0.04, 0], {
      color: '#39406b', scale: [3.4, 3.4, 3.4], castShadow: false,
    }),
    node('text', 'Headline', [0, 4.1, 0], {
      text: 'QODORA', color: '#ffffff', scale: [1.6, 1.6, 1.6],
      interaction: { hover: 'scale', click: 'color' },
    }),
    node('pointLight', 'Pink Glow', [-3.5, 3.4, 2.5], { color: '#ff7ab0', lightIntensity: 42 }),
    node('pointLight', 'Blue Glow', [3.5, 2.6, 2.5], { color: '#5c8aff', lightIntensity: 36 }),
  ];
  return scene;
}

function minimalCity() {
  const scene = createScene('Minimal City');
  scene.settings.background = '#0d1220';
  scene.settings.background2 = '#1d2a4a';
  scene.settings.fogEnabled = true;
  scene.settings.fogColor = '#131b30';
  scene.settings.fogNear = 22;
  scene.settings.fogFar = 70;
  const rand = seeded(42);
  const palette = ['#2c3550', '#36415f', '#232b42', '#3d4a6e', '#2a3350'];
  const objects = [
    node('plane', 'City Ground', [0, 0, 0], {
      color: '#161c2c', scale: [16, 16, 1], castShadow: false,
    }),
    node('sphere', 'Moon', [-9, 8.5, -12], {
      color: '#f5f0dc', emissive: '#f5f0dc', scale: [1.3, 1.3, 1.3],
      ...material('neon'), emissive: '#e8e2c8', emissiveIntensity: 0.7,
      castShadow: false,
    }),
  ];
  let tower = 0;
  for (let gx = -3; gx <= 3; gx += 1) {
    for (let gz = -3; gz <= 3; gz += 1) {
      if (gx === 0 && gz === 0) continue;
      if (rand() < 0.18) continue;
      tower += 1;
      const height = 1.6 + rand() * 5.2;
      const width = 0.9 + rand() * 0.7;
      objects.push(node('box', `Tower ${tower}`, [gx * 2.1, height / 2, gz * 2.1], {
        color: palette[Math.floor(rand() * palette.length)],
        scale: [width, height, width],
        ...material('matte'),
      }));
      if (rand() < 0.55) {
        objects.push(node('box', `Tower ${tower} Windows`, [gx * 2.1, height * 0.62, gz * 2.1 + width / 2 + 0.02], {
          color: '#ffd98a', emissive: '#ffb84d',
          scale: [width * 0.62, height * 0.5, 0.04],
          ...material('neon'), emissive: '#ffb84d', emissiveIntensity: 0.9,
          castShadow: false,
        }));
      }
    }
  }
  objects.push(node('pointLight', 'City Glow', [0, 6, 6], { color: '#7aa2ff', lightIntensity: 60 }));
  scene.objects = objects;
  return scene;
}

function productStage() {
  const scene = createScene('Product Stage');
  scene.settings.backgroundType = 'color';
  scene.settings.background = '#17181d';
  scene.objects = [
    node('cylinder', 'Stage Podium', [0, 0.35, 0], {
      color: '#26282f', scale: [2.4, 0.7, 2.4], ...material('glossy'),
    }),
    node('torus', 'Product Ring', [0, 2.1, 0], {
      color: '#d4af37', scale: [1.15, 1.15, 1.15], rotation: [8, 20, 0],
      ...material('metal'), animation: { preset: 'spin', speed: 0.6 },
      interaction: { hover: 'scale', click: 'spin' },
    }),
    node('sphere', 'Product Gem', [0, 2.1, 0], {
      color: '#37e0c8', emissive: '#0f766e', scale: [0.5, 0.5, 0.5],
      ...material('glass'), animation: { preset: 'float', speed: 1.1 },
    }),
    node('ring', 'Stage Halo', [0, 0.72, 0], {
      color: '#d4af37', emissive: '#d4af37', scale: [2.7, 2.7, 2.7],
      ...material('neon'), emissive: '#d4af37', emissiveIntensity: 0.8,
      castShadow: false,
    }),
    node('text', 'Product Name', [0, 4.2, 0], {
      text: 'AURUM', color: '#f3d98b', scale: [1.3, 1.3, 1.3],
    }),
    node('pointLight', 'Key Light', [3.2, 4.5, 3.5], { color: '#ffffff', lightIntensity: 55 }),
    node('pointLight', 'Rim Light', [-3.5, 3, -2.5], { color: '#7aa2ff', lightIntensity: 34 }),
  ];
  return scene;
}

function solarSystem() {
  const scene = createScene('Solar System');
  scene.settings.backgroundType = 'color';
  scene.settings.background = '#05070f';
  scene.settings.ambientIntensity = 0.25;
  scene.settings.sunIntensity = 0.4;
  const planets = [
    ['Mercury', 2.2, 0.22, '#b8a89a', 1.6],
    ['Venus', 3.1, 0.36, '#e8c07a', 1.2],
    ['Earth', 4.1, 0.38, '#3b82f6', 0.95],
    ['Mars', 5.1, 0.3, '#e0653a', 0.8],
    ['Jupiter', 6.6, 0.85, '#d9a066', 0.5],
    ['Saturn', 8.4, 0.7, '#e6cf9a', 0.38],
  ];
  const objects = [
    node('sphere', 'Sun', [0, 1.6, 0], {
      color: '#ffb340', emissive: '#ff8a00', scale: [1.25, 1.25, 1.25],
      ...material('neon'), emissive: '#ff8a00', emissiveIntensity: 2,
      animation: { preset: 'pulse', speed: 0.6 }, castShadow: false,
    }),
    node('pointLight', 'Sun Light', [0, 1.6, 0], { color: '#ffd9a0', lightIntensity: 120 }),
  ];
  planets.forEach(([name, radius, size, color, speed], i) => {
    const angle = (i / planets.length) * Math.PI * 2 + 0.6;
    objects.push(node('sphere', name, [Math.cos(angle) * radius, 1.6, Math.sin(angle) * radius], {
      color, scale: [size, size, size], ...material('matte'),
      animation: { preset: 'orbit', speed },
      interaction: { hover: 'scale', click: 'color' },
    }));
    objects.push(node('ring', `${name} Orbit`, [0, 1.58, 0], {
      color: '#2c3550', scale: [radius, radius, radius],
      castShadow: false, receiveShadow: false,
    }));
  });
  objects.push(node('torus', 'Saturn Ring', [Math.cos(0.6 + (5 / 6) * Math.PI * 2) * 8.4, 1.6, Math.sin(0.6 + (5 / 6) * Math.PI * 2) * 8.4], {
    color: '#cbb27f', scale: [1.05, 1.05, 1.05], rotation: [72, 0, 18],
    ...material('matte'), animation: { preset: 'orbit', speed: 0.38 },
  }));
  scene.objects = objects;
  return scene;
}

function lowPolyForest() {
  const scene = createScene('Low-Poly Forest');
  scene.settings.background = '#a8d8ea';
  scene.settings.background2 = '#e8f6ec';
  scene.settings.ambientIntensity = 0.8;
  scene.settings.sunIntensity = 2.2;
  const rand = seeded(7);
  const greens = ['#2f9e5f', '#37b06a', '#27854f', '#45c47c'];
  const objects = [
    node('cylinder', 'Island', [0, -0.5, 0], {
      color: '#7ec850', scale: [7.5, 1, 7.5], ...material('clay'),
    }),
    node('cone', 'Island Base', [0, -2.6, 0], {
      color: '#8a6a4a', scale: [6.4, 3.4, 6.4], rotation: [180, 0, 0],
      ...material('clay'),
    }),
    node('sphere', 'Sun', [7.5, 7, -6], {
      color: '#ffd93b', emissive: '#ffb800', scale: [1.1, 1.1, 1.1],
      ...material('neon'), emissive: '#ffb800', emissiveIntensity: 1.2,
      castShadow: false,
    }),
  ];
  for (let i = 0; i < 16; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 1.2 + rand() * 4.6;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const h = 0.9 + rand() * 1.5;
    objects.push(node('cylinder', `Trunk ${i + 1}`, [x, h * 0.3, z], {
      color: '#7a5230', scale: [0.16, h * 0.6, 0.16], ...material('clay'),
    }));
    objects.push(node('cone', `Pine ${i + 1}`, [x, h * 0.6 + h * 0.55, z], {
      color: greens[Math.floor(rand() * greens.length)],
      scale: [0.75, h * 1.1, 0.75], ...material('clay'),
      animation: { preset: 'float', speed: 0.35 + rand() * 0.4 },
      interaction: { hover: 'bounce', click: 'scale' },
    }));
  }
  for (let i = 0; i < 6; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 5.6 + rand() * 1.4;
    objects.push(node('sphere', `Cloud ${i + 1}`, [Math.cos(angle) * radius, 4.6 + rand() * 1.6, Math.sin(angle) * radius], {
      color: '#ffffff', scale: [1.1 + rand(), 0.55, 0.8], ...material('clay'),
      castShadow: false, animation: { preset: 'float', speed: 0.4 + rand() * 0.5 },
    }));
  }
  objects.push(node('box', 'Cabin', [0, 0.55, 0], {
    color: '#a9744f', scale: [1.5, 1.1, 1.3], ...material('clay'),
    interaction: { hover: 'scale', click: 'bounce' },
  }));
  objects.push(node('cone', 'Cabin Roof', [0, 1.55, 0], {
    color: '#c0392b', scale: [1.45, 0.95, 1.45], rotation: [0, 45, 0],
    ...material('clay'),
  }));
  scene.objects = objects;
  return scene;
}

export const TEMPLATES = [
  { id: 'abstract-hero', label: 'Abstract Hero', description: 'Floating shapes for a website hero section', build: abstractHero },
  { id: 'minimal-city', label: 'Minimal City', description: 'Night city towers with lit windows', build: minimalCity },
  { id: 'product-stage', label: 'Product Stage', description: 'Podium showcase for a product', build: productStage },
  { id: 'solar-system', label: 'Solar System', description: 'Orbiting planets around a glowing sun', build: solarSystem },
  { id: 'low-poly-forest', label: 'Low-Poly Forest', description: 'Floating island with pine trees and a cabin', build: lowPolyForest },
];

export function buildTemplate(id) {
  const template = TEMPLATES.find((t) => t.id === id);
  return template ? template.build() : null;
}
