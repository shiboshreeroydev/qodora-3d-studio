import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAgentCommand } from '../src/editor/agent.js';
import { createNode, createScene, NAMED_COLORS } from '../src/editor/state.js';

function emptyScene() {
  return createScene('Test');
}

test('agent adds counted, colored shapes in a row', () => {
  const result = runAgentCommand('add 5 blue spheres', emptyScene());
  assert.equal(result.ok, true, result.message);
  assert.equal(result.scene.objects.length, 5);
  assert.ok(result.scene.objects.every((o) => o.type === 'sphere'));
  assert.ok(result.scene.objects.every((o) => o.color === NAMED_COLORS.blue));
  const xs = result.scene.objects.map((o) => o.position[0]);
  assert.equal(new Set(xs).size, 5, 'spheres are spread out, not stacked');
  assert.ok(result.selectedId);
  assert.ok(result.log.length >= 2);
});

test('agent adds a single named shape and lights', () => {
  const cube = runAgentCommand('add a gold torus', emptyScene());
  assert.equal(cube.ok, true);
  assert.equal(cube.scene.objects[0].type, 'torus');
  assert.equal(cube.scene.objects[0].color, NAMED_COLORS.gold);

  const light = runAgentCommand('add point light', emptyScene());
  assert.equal(light.scene.objects[0].type, 'pointLight');

  const words = runAgentCommand('create three red cubes', emptyScene());
  assert.equal(words.scene.objects.length, 3);
  assert.ok(words.scene.objects.every((o) => o.type === 'box'));
});

test('agent builds template scenes from prompts', () => {
  const city = runAgentCommand('build a minimal city', emptyScene());
  assert.equal(city.ok, true);
  assert.equal(city.scene.name, 'Minimal City');
  assert.ok(city.scene.objects.length > 10);

  const solar = runAgentCommand('solar system', emptyScene());
  assert.equal(solar.scene.name, 'Solar System');
  assert.ok(solar.scene.objects.some((o) => o.animation.preset === 'orbit'));

  const forest = runAgentCommand('make a low-poly forest', emptyScene());
  assert.equal(forest.scene.name, 'Low-Poly Forest');
});

test('agent sets background color and gradient', () => {
  const solid = runAgentCommand('make the background purple', emptyScene());
  assert.equal(solid.ok, true);
  assert.equal(solid.scene.settings.backgroundType, 'color');
  assert.equal(solid.scene.settings.background, NAMED_COLORS.purple);

  const hex = runAgentCommand('background #101828', emptyScene());
  assert.equal(hex.scene.settings.background, '#101828');

  const gradient = runAgentCommand('background gradient blue to pink', emptyScene());
  assert.equal(gradient.scene.settings.backgroundType, 'gradient');
  assert.equal(gradient.scene.settings.background, NAMED_COLORS.blue);
  assert.equal(gradient.scene.settings.background2, NAMED_COLORS.pink);
});

test('agent edits existing objects: color, material, animation, size, delete', () => {
  let scene = emptyScene();
  scene.objects.push(createNode('box', { name: 'Box' }));
  scene.objects.push(createNode('sphere', { name: 'Sphere' }));

  let result = runAgentCommand('make the sphere red', scene);
  assert.equal(result.ok, true);
  assert.equal(result.scene.objects.find((o) => o.type === 'sphere').color, NAMED_COLORS.red);
  scene = result.scene;

  result = runAgentCommand('make the cube glass', scene);
  assert.equal(result.scene.objects.find((o) => o.type === 'box').material, 'glass');
  scene = result.scene;

  result = runAgentCommand('make the cube spin', scene);
  assert.equal(result.scene.objects.find((o) => o.type === 'box').animation.preset, 'spin');
  scene = result.scene;

  const before = scene.objects.find((o) => o.type === 'sphere').scale[0];
  result = runAgentCommand('make the sphere bigger', scene);
  assert.ok(result.scene.objects.find((o) => o.type === 'sphere').scale[0] > before);
  scene = result.scene;

  result = runAgentCommand('delete the sphere', scene);
  assert.equal(result.scene.objects.length, 1);
  assert.equal(result.scene.objects[0].type, 'box');
});

test('agent adds text and clears the scene', () => {
  const text = runAgentCommand('add text Hello World', emptyScene());
  assert.equal(text.ok, true);
  assert.equal(text.scene.objects[0].type, 'text');
  assert.equal(text.scene.objects[0].text, 'Hello World');

  const cleared = runAgentCommand('clear the scene', text.scene);
  assert.equal(cleared.ok, true);
  assert.equal(cleared.scene.objects.length, 0);
});

test('agent fails gracefully on unknown commands without mutating', () => {
  const scene = emptyScene();
  scene.objects.push(createNode('box'));
  const result = runAgentCommand('please do a backflip', scene);
  assert.equal(result.ok, false);
  assert.equal(result.scene, null);
  assert.match(result.message, /don't understand/);
  assert.equal(scene.objects.length, 1, 'original scene untouched');

  const empty = runAgentCommand('   ', scene);
  assert.equal(empty.ok, false);

  const help = runAgentCommand('help', scene);
  assert.equal(help.ok, true);
  assert.ok(help.log.length > 3);
});
