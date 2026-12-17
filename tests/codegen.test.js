import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateEmbedSnippet, generateReactSnippet, generateStandaloneHtml,
} from '../src/editor/codegen.js';
import { buildTemplate } from '../src/editor/templates.js';
import { createNode, createScene } from '../src/editor/state.js';

function sampleScene() {
  const scene = createScene('My Hero Scene');
  scene.objects.push(createNode('torus', {
    name: 'Ring',
    animation: { preset: 'spin', speed: 1 },
    interaction: { hover: 'scale', click: 'color' },
  }));
  return scene;
}

test('standalone HTML is a complete page embedding the scene', () => {
  const html = generateStandaloneHtml(sampleScene());
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<title>My Hero Scene/);
  assert.match(html, /importmap/);
  assert.match(html, /three@0\.187\.0/);
  assert.match(html, /"name":"My Hero Scene"/);
  assert.match(html, /buildQodoraScene/);
  assert.match(html, /OrbitControls/);
  // No unescaped script-closing sequence inside the embedded JSON.
  const jsonPart = html.split('SCENE_DATA = ')[1].split(';\n')[0];
  assert.ok(!jsonPart.includes('</script>'));
});

test('standalone HTML escapes scene names in the title', () => {
  const scene = createScene('<script>alert(1)</script>');
  const html = generateStandaloneHtml(scene);
  assert.ok(!html.includes('<title><script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('embed snippet is an iframe with hosting instructions', () => {
  const snippet = generateEmbedSnippet(sampleScene(), 'my-hero-scene.html');
  assert.match(snippet, /<iframe/);
  assert.match(snippet, /src="my-hero-scene\.html"/);
  assert.match(snippet, /allowfullscreen/);
});

test('react snippet exports a component with embedded data', () => {
  const code = generateReactSnippet(sampleScene());
  assert.match(code, /export default function MyHeroSceneScene/);
  assert.match(code, /from 'three'/);
  assert.match(code, /useEffect/);
  assert.match(code, /"name":"My Hero Scene"/);
  assert.match(code, /npm install three/);
});

test('codegen works for every template scene', () => {
  for (const id of ['abstract-hero', 'minimal-city', 'product-stage', 'solar-system', 'low-poly-forest']) {
    const scene = buildTemplate(id);
    const html = generateStandaloneHtml(scene);
    assert.ok(html.length > 4000, `${id} html generated`);
    assert.match(generateReactSnippet(scene), /export default function/);
  }
});
