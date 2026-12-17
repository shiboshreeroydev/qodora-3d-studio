import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProjectStore, memoryStorage, MAX_SNAPSHOTS } from '../src/editor/store.js';
import { History } from '../src/editor/history.js';
import { createNode, createScene } from '../src/editor/state.js';

function sceneNamed(name, objects = 1) {
  const scene = createScene(name);
  for (let i = 0; i < objects; i += 1) {
    scene.objects.push(createNode('box', { name: `Box ${i + 1}` }));
  }
  return scene;
}

test('project store creates, lists, updates and persists projects', () => {
  const storage = memoryStorage();
  const store = new ProjectStore(storage);
  const a = store.create('Alpha', sceneNamed('Alpha', 2));
  const b = store.create('Beta', sceneNamed('Beta', 1));
  assert.equal(store.list().length, 2);
  assert.equal(store.activeId, b.id);

  store.updateScene(a.id, sceneNamed('Alpha', 5));
  assert.equal(store.sceneOf(a.id).objects.length, 5);

  // A fresh store over the same storage sees the same data (persistence).
  const reopened = new ProjectStore(storage);
  assert.equal(reopened.list().length, 2);
  assert.equal(reopened.sceneOf(a.id).objects.length, 5);
  assert.equal(reopened.activeId, b.id);
});

test('project store rename, duplicate and delete', () => {
  const store = new ProjectStore(memoryStorage());
  const a = store.create('Alpha', sceneNamed('Alpha'));
  store.rename(a.id, 'Alpha Prime');
  assert.equal(store.get(a.id).name, 'Alpha Prime');
  assert.equal(store.sceneOf(a.id).name, 'Alpha Prime');

  const copy = store.duplicate(a.id);
  assert.equal(copy.name, 'Alpha Prime Copy');
  assert.notEqual(copy.id, a.id);
  assert.equal(store.list().length, 2);

  assert.equal(store.remove(copy.id), true);
  assert.equal(store.remove('missing-id'), false);
  assert.equal(store.list().length, 1);
});

test('snapshots are kept to the last N and restore correctly', () => {
  const store = new ProjectStore(memoryStorage());
  const project = store.create('Snap', sceneNamed('Snap', 1));

  for (let i = 0; i < MAX_SNAPSHOTS + 3; i += 1) {
    store.updateScene(project.id, sceneNamed('Snap', i + 1));
    store.addSnapshot(project.id, `Version ${i + 1}`);
  }
  const snapshots = store.get(project.id).snapshots;
  assert.equal(snapshots.length, MAX_SNAPSHOTS);
  assert.equal(snapshots[0].label, 'Version 4', 'oldest snapshots are dropped');

  const target = snapshots[snapshots.length - 1];
  store.updateScene(project.id, sceneNamed('Snap', 99));
  const restored = store.restoreSnapshot(project.id, target.id);
  assert.ok(restored);
  assert.equal(restored.objects.length, MAX_SNAPSHOTS + 3);
  assert.equal(store.sceneOf(project.id).objects.length, MAX_SNAPSHOTS + 3);
  assert.equal(store.restoreSnapshot(project.id, 'nope'), null);
});

test('corrupt stored data falls back to an empty store', () => {
  const storage = memoryStorage();
  storage.setItem('qodora-3d-studio:projects:v1', '{broken json');
  const store = new ProjectStore(storage);
  assert.deepEqual(store.list(), []);
  assert.equal(store.activeId, null);
});

test('history undo/redo walks snapshots and clears redo on new edit', () => {
  const history = new History(3);
  history.reset('s0');
  assert.equal(history.canUndo, false);
  history.push('s1');
  history.push('s2');
  assert.equal(history.undo(), 's1');
  assert.equal(history.undo(), 's0');
  assert.equal(history.undo(), null);
  assert.equal(history.redo(), 's1');
  history.push('s3');
  assert.equal(history.canRedo, false, 'new edit clears redo stack');
  assert.equal(history.undo(), 's1');
});

test('history respects its limit', () => {
  const history = new History(2);
  history.reset('s0');
  history.push('s1');
  history.push('s2');
  history.push('s3');
  assert.equal(history.undo(), 's2');
  assert.equal(history.undo(), 's1');
  assert.equal(history.undo(), null, 's0 fell off the limit');
});
