// Rule-based Agent: turns plain-English prompts into real scene edits.
// Pure module — takes a scene, returns a new scene plus a step log.
// No network, no fake AI: every command below maps to a real operation.

import {
  NAMED_COLORS, MATERIAL_PRESETS, cloneScene, createNode, findNode,
  typeLabel, uniqueName,
} from './state.js';
import { buildTemplate, TEMPLATES } from './templates.js';

const SHAPE_WORDS = {
  cube: 'box', box: 'box', block: 'box',
  sphere: 'sphere', ball: 'sphere', orb: 'sphere', globe: 'sphere',
  cylinder: 'cylinder', pillar: 'cylinder', tube: 'cylinder',
  cone: 'cone', pyramid: 'cone',
  torus: 'torus', donut: 'torus', doughnut: 'torus',
  plane: 'plane', floor: 'plane', ground: 'plane',
  ring: 'ring', circle: 'ring',
  text: 'text',
};

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12,
};

const TEMPLATE_INTENTS = [
  { id: 'minimal-city', words: ['city', 'skyline', 'towers'] },
  { id: 'solar-system', words: ['solar', 'planet', 'planets', 'orbit system'] },
  { id: 'low-poly-forest', words: ['forest', 'island', 'trees', 'nature'] },
  { id: 'product-stage', words: ['product stage', 'podium', 'showcase', 'product'] },
  { id: 'abstract-hero', words: ['abstract', 'hero'] },
];

export const AGENT_EXAMPLES = [
  'Build a minimal city',
  'Add 5 blue spheres',
  'Add a gold torus',
  'Make the background purple',
  'Make the cube spin',
  'Make the sphere glass',
  'Add text Qodora',
  'Solar system',
  'Clear the scene',
];

function findColor(text) {
  const hex = text.match(/#[0-9a-fA-F]{6}\b/);
  if (hex) return { name: hex[0], hex: hex[0].toLowerCase() };
  for (const [name, value] of Object.entries(NAMED_COLORS)) {
    if (new RegExp(`\\b${name}\\b`).test(text)) return { name, hex: value };
  }
  return null;
}

function findAllColors(text) {
  const found = [];
  for (const [name, value] of Object.entries(NAMED_COLORS)) {
    const idx = text.search(new RegExp(`\\b${name}\\b`));
    if (idx >= 0) found.push({ name, hex: value, idx });
  }
  return found.sort((a, b) => a.idx - b.idx);
}

function findShape(text) {
  if (/\bpoint light\b/.test(text)) return 'pointLight';
  if (/\b(directional|sun) light\b/.test(text)) return 'directionalLight';
  if (/\blight\b/.test(text)) return 'pointLight';
  for (const [word, type] of Object.entries(SHAPE_WORDS)) {
    if (new RegExp(`\\b${word}s?\\b`).test(text)) return type;
  }
  return null;
}

function findCount(text) {
  const digit = text.match(/\b(\d{1,3})\b/);
  if (digit) return Math.min(50, Math.max(1, parseInt(digit[1], 10)));
  for (const [word, value] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return value;
  }
  return 1;
}

function findTarget(scene, text, selectedId) {
  // Prefer an explicit object name mentioned in the prompt.
  const byName = scene.objects.find(
    (o) => o.name.length > 2 && text.includes(o.name.toLowerCase()),
  );
  if (byName) return byName;
  const shape = findShape(text);
  if (shape) {
    const byType = [...scene.objects].reverse().find((o) => o.type === shape);
    if (byType) return byType;
  }
  if (selectedId) return findNode(scene, selectedId);
  return scene.objects[scene.objects.length - 1] || null;
}

function placeRow(nodes, type) {
  const n = nodes.length;
  const perRow = Math.min(n, 8);
  const spacing = 1.7;
  nodes.forEach((node, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = (col - (perRow - 1) / 2) * spacing;
    const y = type === 'plane' || type === 'ring' ? 0.02 : 1 + row * 0.0;
    node.position = [x, y, 1.6 - row * spacing];
  });
}

function fail(log, message) {
  return { ok: false, scene: null, log, message, selectedId: null };
}

function succeed(scene, log, selectedId = null) {
  return { ok: true, scene, log, message: log[log.length - 1] || 'Done', selectedId };
}

/**
 * Run one Agent command.
 * @returns {{ok:boolean, scene:object|null, log:string[], message:string, selectedId:string|null}}
 * On failure `scene` is null and the caller keeps the current scene.
 */
export function runAgentCommand(rawText, scene, context = {}) {
  const text = String(rawText || '').trim().toLowerCase();
  const log = [];
  if (!text) return fail(log, 'Type a command first — for example "add 5 blue spheres".');

  if (text === 'help' || text === '?') {
    log.push('I can build scenes and edit objects. Try:');
    AGENT_EXAMPLES.forEach((ex) => log.push(`• ${ex}`));
    return { ok: true, scene: cloneScene(scene), log, message: 'Here is what I can do', selectedId: context.selectedId || null };
  }

  // 1) Whole-scene templates ("build a minimal city", "solar system", ...)
  const buildVerb = /\b(build|create|make|generate|show|load|start)\b/.test(text);
  for (const intent of TEMPLATE_INTENTS) {
    if (intent.words.some((w) => text.includes(w)) && (buildVerb || text.split(' ').length <= 4)) {
      const built = buildTemplate(intent.id);
      const label = TEMPLATES.find((t) => t.id === intent.id).label;
      log.push(`Planning the ${label} scene…`);
      log.push(`Placed ${built.objects.length} objects with materials, lights and animation.`);
      log.push(`${label} is ready — select any object to refine it.`);
      return succeed(built, log, built.objects[0]?.id || null);
    }
  }

  const next = cloneScene(scene);

  // 2) Clear scene
  if (/\b(clear|delete all|remove all|empty)\b/.test(text) && !findShape(text)) {
    const count = next.objects.length;
    next.objects = [];
    log.push(`Removed ${count} object${count === 1 ? '' : 's'}. Scene is empty.`);
    return succeed(next, log, null);
  }

  // 3) Background color / gradient
  if (/\b(background|bg|backdrop|sky)\b/.test(text)) {
    const colors = findAllColors(text);
    const hex = text.match(/#[0-9a-fA-F]{6}\b/);
    if (hex) colors.unshift({ name: hex[0], hex: hex[0].toLowerCase(), idx: -1 });
    if (!colors.length) {
      return fail(log, 'Which color? Try "make the background purple" or "background #101828".');
    }
    if (colors.length >= 2 || text.includes('gradient')) {
      next.settings.backgroundType = 'gradient';
      next.settings.background = colors[0].hex;
      next.settings.background2 = (colors[1] || colors[0]).hex;
      log.push(`Background gradient set: ${colors[0].name} → ${(colors[1] || colors[0]).name}.`);
    } else {
      next.settings.backgroundType = 'color';
      next.settings.background = colors[0].hex;
      log.push(`Background color set to ${colors[0].name} (${colors[0].hex}).`);
    }
    return succeed(next, log, context.selectedId || null);
  }

  // 4) Add objects ("add 5 blue spheres", "add text hello", "add point light")
  if (/\b(add|create|place|insert|spawn)\b/.test(text)) {
    const shape = findShape(text);
    if (!shape) {
      return fail(log, 'Add what? I know box, sphere, cylinder, cone, torus, plane, ring, text and lights.');
    }
    const count = shape === 'text' ? 1 : findCount(text);
    const color = findColor(text);
    const added = [];
    for (let i = 0; i < count; i += 1) {
      const overrides = {};
      if (color && shape !== 'pointLight' && shape !== 'directionalLight') overrides.color = color.hex;
      if (color && (shape === 'pointLight' || shape === 'directionalLight')) overrides.color = color.hex;
      if (shape === 'text') {
        const m = rawText.match(/text\s+(.+)$/i);
        overrides.text = m ? m[1].trim().slice(0, 60) : 'Qodora';
        overrides.position = [0, 2.2, 0];
      }
      const node = createNode(shape, overrides);
      node.name = uniqueName(next, count > 1 ? `${typeLabel(shape)} ${i + 1}` : typeLabel(shape));
      next.objects.push(node);
      added.push(node);
    }
    if (shape !== 'text') placeRow(added, shape);
    log.push(`Parsed: add ${count} × ${typeLabel(shape)}${color ? ` (${color.name})` : ''}.`);
    log.push(count > 1
      ? `Placed ${count} ${typeLabel(shape).toLowerCase()}s in a row.`
      : `Added "${added[0].name}" to the scene.`);
    return succeed(next, log, added[added.length - 1].id);
  }

  // 5) Delete one object
  if (/\b(delete|remove)\b/.test(text)) {
    const target = findTarget(next, text, context.selectedId);
    if (!target) return fail(log, 'Nothing to delete — the scene is empty.');
    next.objects = next.objects.filter((o) => o.id !== target.id);
    log.push(`Deleted "${target.name}".`);
    return succeed(next, log, null);
  }

  // 6) Animation ("make the cube spin", "stop animation")
  const animMatch = text.match(/\b(spin|rotate|float|bounce|pulse|orbit)\b/);
  if (animMatch || /\bstop (the )?animation\b/.test(text)) {
    const target = findTarget(next, text, context.selectedId);
    if (!target) return fail(log, 'Add an object first, then ask me to animate it.');
    const preset = animMatch
      ? (animMatch[1] === 'rotate' ? 'spin' : animMatch[1])
      : 'none';
    target.animation.preset = preset;
    log.push(preset === 'none'
      ? `Stopped animation on "${target.name}".`
      : `"${target.name}" now animates: ${preset}.`);
    return succeed(next, log, target.id);
  }

  // 7) Material ("make the sphere glass / metal / neon …")
  const materialName = Object.keys(MATERIAL_PRESETS).find(
    (name) => new RegExp(`\\b${name}\\b`).test(text),
  );
  if (materialName) {
    const target = findTarget(next, text, context.selectedId);
    if (!target) return fail(log, 'Add an object first, then ask me to restyle it.');
    const preset = MATERIAL_PRESETS[materialName];
    target.material = materialName;
    target.roughness = preset.roughness;
    target.metalness = preset.metalness;
    target.opacity = preset.opacity;
    target.emissiveIntensity = preset.emissiveIntensity;
    if (materialName === 'neon') target.emissive = target.color;
    log.push(`"${target.name}" material set to ${preset.label}.`);
    return succeed(next, log, target.id);
  }

  // 8) Resize ("make the sphere bigger / smaller")
  if (/\b(bigger|larger|smaller|scale up|scale down)\b/.test(text)) {
    const target = findTarget(next, text, context.selectedId);
    if (!target) return fail(log, 'Add an object first, then ask me to resize it.');
    const factor = /\b(smaller|scale down)\b/.test(text) ? 0.75 : 1.35;
    target.scale = target.scale.map((v) => Math.round(v * factor * 100) / 100);
    log.push(`"${target.name}" scaled ${factor > 1 ? 'up' : 'down'} to ${target.scale[0]}×.`);
    return succeed(next, log, target.id);
  }

  // 9) Recolor ("make the sphere red", "make it blue")
  const color = findColor(text);
  if (color && /\b(make|change|color|colour|paint|turn)\b/.test(text)) {
    const target = findTarget(next, text, context.selectedId);
    if (!target) return fail(log, 'Add an object first, then ask me to color it.');
    target.color = color.hex;
    if (target.material === 'neon') target.emissive = color.hex;
    log.push(`"${target.name}" is now ${color.name} (${color.hex}).`);
    return succeed(next, log, target.id);
  }

  return fail(
    log,
    `I don't understand "${rawText.trim()}" yet. Try "add 5 blue spheres", "build a minimal city" or "help".`,
  );
}
