import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createNode, createScene, parseSceneJson, serializeScene, uniqueName,
  validateScene,
} from '../src/editor/state.js';
import { buildTemplate, TEMPLATES } from '../src/editor/templates.js';

test('createNode applies sensible defaults per type', () => {
  const box = createNode('box');
  assert.equal(box.type, 'box');
  assert.deepEqual(box.scale, [1, 1, 1]);
  assert.equal(box.visible, true);
  assert.equal(box.animation.preset, 'none');

  const plane = createNode('plane');
  assert.deepEqual(plane.rotation, [-90, 0, 0]);

  const light = createNode('pointLight');
  assert.ok(light.lightIntensity > 0);
  assert.equal(light.castShadow, false);

  assert.throws(() => createNode('spaceship'), /Unknown object type/);
});

test('scene serialization round-trips through JSON', () => {
  const scene = createScene('Round Trip');
  scene.objects.push(createNode('sphere', {
    name: 'Hero Sphere',
    position: [1, 2, 3],
    color: '#ff0000',
    material: 'neon',
    emissive: '#ff0000',
    emissiveIntensity: 1.6,
    animation: { preset: 'spin', speed: 2 },
    interaction: { hover: 'scale', click: 'bounce' },
  }));
  scene.objects.push(createNode('text', { text: 'Hello Qodora' }));
  scene.settings.background = '#101828';
  scene.settings.fogEnabled = true;

  const json = JSON.stringify(serializeScene(scene));
  const result = parseSceneJson(json);
  assert.equal(result.ok, true, result.errors.join(', '));
  assert.equal(result.scene.name, 'Round Trip');
  assert.equal(result.scene.objects.length, 2);
  const sphere = result.scene.objects[0];
  assert.equal(sphere.name, 'Hero Sphere');
  assert.deepEqual(sphere.position, [1, 2, 3]);
  assert.equal(sphere.color, '#ff0000');
  assert.equal(sphere.animation.preset, 'spin');
  assert.equal(sphere.interaction.click, 'bounce');
  assert.equal(result.scene.objects[1].text, 'Hello Qodora');
  assert.equal(result.scene.settings.fogEnabled, true);

  // Serializing the parsed scene again is stable (idempotent).
  const again = parseSceneJson(JSON.stringify(serializeScene(result.scene)));
  assert.equal(again.ok, true);
  assert.deepEqual(
    again.scene.objects.map((o) => o.id),
    result.scene.objects.map((o) => o.id),
  );
});

test('validateScene rejects malformed input with clear errors', () => {
  assert.equal(parseSceneJson('not json').ok, false);
  assert.equal(parseSceneJson('[]').ok, false);
  assert.equal(parseSceneJson('{}').ok, false); // missing objects

  const badType = validateScene({ version: 1, objects: [{ type: 'ufo' }] });
  assert.equal(badType.ok, false);
  assert.match(badType.errors[0], /unknown type/);

  const badVec = validateScene({
    version: 1,
    objects: [{ type: 'box', position: [0, 'up', 0] }],
  });
  assert.equal(badVec.ok, false);
  assert.match(badVec.errors[0], /position/);

  const badColor = validateScene({
    version: 1,
    objects: [{ type: 'box', color: 'red-ish' }],
  });
  assert.equal(badColor.ok, false);

  const badVersion = validateScene({ version: 99, objects: [] });
  assert.equal(badVersion.ok, false);
});

test('validateScene fills defaults and de-duplicates ids', () => {
  const result = validateScene({
    version: 1,
    name: 'Sparse',
    objects: [
      { id: 'same', type: 'box' },
      { id: 'same', type: 'sphere' },
    ],
  });
  assert.equal(result.ok, true, result.errors.join(', '));
  assert.notEqual(result.scene.objects[0].id, result.scene.objects[1].id);
  assert.equal(result.scene.settings.backgroundType, 'gradient');
  assert.equal(result.scene.objects[0].material, 'matte');
});

test('uniqueName avoids collisions', () => {
  const scene = createScene();
  scene.objects.push(createNode('box', { name: 'Box' }));
  scene.objects.push(createNode('box', { name: 'Box 2' }));
  assert.equal(uniqueName(scene, 'Box'), 'Box 3');
  assert.equal(uniqueName(scene, 'Sphere'), 'Sphere');
});

test('all five templates build valid, non-empty scenes', () => {
  assert.equal(TEMPLATES.length, 5);
  for (const template of TEMPLATES) {
    const scene = buildTemplate(template.id);
    assert.ok(scene, template.id);
    assert.ok(scene.objects.length >= 5, `${template.id} has objects`);
    const result = validateScene(serializeScene(scene));
    assert.equal(result.ok, true, `${template.id}: ${result.errors.join(', ')}`);
    const ids = new Set(scene.objects.map((o) => o.id));
    assert.equal(ids.size, scene.objects.length, `${template.id} ids unique`);
  }
  assert.equal(buildTemplate('does-not-exist'), null);
});
