// Editor controller: owns the current scene, selection, undo history,
// autosave and project operations. UI modules subscribe to its events.

import {
  cloneScene, createNode, createScene, findNode, parseSceneJson,
  serializeScene, typeLabel, uniqueName,
} from './state.js';
import { buildTemplate } from './templates.js';
import { History } from './history.js';

export class Controller {
  constructor(store) {
    this.store = store;
    this.listeners = new Map();
    this.history = new History(80);
    this.scene = createScene();
    this.projectId = null;
    this.selectedId = null;
    this.saveTimer = null;
    this.saveStatus = 'saved';
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event).delete(fn);
  }

  emit(event, payload) {
    this.listeners.get(event)?.forEach((fn) => fn(payload));
  }

  // -------------------------------------------------------------- lifecycle
  init() {
    const projects = this.store.list();
    if (projects.length) {
      const active = this.store.get(this.store.activeId) || projects[0];
      const scene = this.store.sceneOf(active.id);
      if (scene) {
        this.#activate(active.id, scene);
        return;
      }
    }
    const scene = buildTemplate('abstract-hero');
    const project = this.store.create(scene.name, scene);
    this.#activate(project.id, scene);
  }

  #activate(projectId, scene) {
    this.projectId = projectId;
    this.scene = cloneScene(scene);
    this.selectedId = this.scene.objects[0]?.id || null;
    this.history.reset(this.#snapshot());
    this.store.setActive(projectId);
    this.#setSaveStatus('saved');
    this.emit('scene', { scene: this.scene, reason: 'load' });
    this.emit('selection', this.selectedId);
    this.emit('projects');
    this.emit('history');
  }

  #snapshot() {
    return JSON.stringify(serializeScene(this.scene));
  }

  get selected() {
    return this.selectedId ? findNode(this.scene, this.selectedId) : null;
  }

  select(id) {
    this.selectedId = id && findNode(this.scene, id) ? id : null;
    this.emit('selection', this.selectedId);
  }

  // ------------------------------------------------------------ edit commit
  /** Run a mutation, record history, autosave and notify the UI. */
  commit(mutator, reason = 'edit') {
    mutator(this.scene);
    if (this.selectedId && !findNode(this.scene, this.selectedId)) {
      this.selectedId = null;
      this.emit('selection', null);
    }
    this.history.push(this.#snapshot());
    this.emit('scene', { scene: this.scene, reason });
    this.emit('history');
    this.scheduleSave();
  }

  /** Replace the whole scene (template, import, snapshot, agent rebuild). */
  replaceScene(scene, reason = 'replace') {
    this.commit((current) => {
      current.name = scene.name;
      current.settings = cloneScene(scene).settings;
      current.objects = cloneScene(scene).objects;
    }, reason);
    this.selectedId = this.scene.objects[0]?.id || null;
    this.emit('selection', this.selectedId);
  }

  addObject(type, overrides = {}) {
    const node = createNode(type, overrides);
    node.name = uniqueName(this.scene, overrides.name || typeLabel(type));
    // Stagger new objects so repeated adds don't stack exactly.
    if (!overrides.position) {
      const offset = (this.scene.objects.length % 5) * 0.35;
      node.position = [node.position[0] + offset, node.position[1], node.position[2] + offset * 0.5];
    }
    this.commit((scene) => scene.objects.push(node), 'add');
    this.select(node.id);
    return node;
  }

  duplicateObject(id) {
    const source = findNode(this.scene, id);
    if (!source) return null;
    const copy = cloneScene({ objects: [source] }).objects[0];
    copy.id = createNode(source.type).id;
    copy.name = uniqueName(this.scene, `${source.name} Copy`);
    copy.position = [source.position[0] + 0.6, source.position[1], source.position[2] + 0.6];
    this.commit((scene) => scene.objects.push(copy), 'duplicate');
    this.select(copy.id);
    return copy;
  }

  deleteObject(id) {
    const node = findNode(this.scene, id);
    if (!node) return null;
    this.commit((scene) => {
      scene.objects = scene.objects.filter((o) => o.id !== id);
    }, 'delete');
    return node;
  }

  updateNode(id, patch, reason = 'update') {
    if (!findNode(this.scene, id)) return;
    this.commit((scene) => {
      const node = findNode(scene, id);
      Object.assign(node, patch);
    }, reason);
  }

  /** Live transform update during a drag: no history entry until commit. */
  updateNodeLive(id, patch) {
    const node = findNode(this.scene, id);
    if (!node) return;
    Object.assign(node, patch);
    this.emit('scene', { scene: this.scene, reason: 'live' });
  }

  commitLive() {
    this.history.push(this.#snapshot());
    this.emit('history');
    this.scheduleSave();
  }

  updateSettings(patch) {
    this.commit((scene) => Object.assign(scene.settings, patch), 'settings');
  }

  renameScene(name) {
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed || trimmed === this.scene.name) return;
    this.commit((scene) => { scene.name = trimmed; }, 'rename');
    this.emit('projects');
  }

  // -------------------------------------------------------------- undo/redo
  undo() {
    const snapshot = this.history.undo();
    if (snapshot) this.#restoreFromHistory(snapshot);
  }

  redo() {
    const snapshot = this.history.redo();
    if (snapshot) this.#restoreFromHistory(snapshot);
  }

  #restoreFromHistory(snapshot) {
    const { ok, scene } = parseSceneJson(snapshot);
    if (!ok) return;
    this.scene = scene;
    if (this.selectedId && !findNode(scene, this.selectedId)) this.selectedId = null;
    this.emit('scene', { scene: this.scene, reason: 'history' });
    this.emit('selection', this.selectedId);
    this.emit('history');
    this.scheduleSave();
  }

  // --------------------------------------------------------------- autosave
  #setSaveStatus(status) {
    this.saveStatus = status;
    this.emit('save-status', status);
  }

  scheduleSave() {
    this.#setSaveStatus('saving');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 450);
  }

  saveNow() {
    clearTimeout(this.saveTimer);
    if (!this.projectId) return true;
    try {
      this.store.updateScene(this.projectId, this.scene);
      this.#setSaveStatus('saved');
      this.emit('projects');
      return true;
    } catch (error) {
      // Most likely localStorage quota (large imported model/texture).
      this.#setSaveStatus('error');
      this.emit('save-error', error);
      return false;
    }
  }

  // --------------------------------------------------------------- projects
  newProject(templateId = null) {
    this.saveNow();
    const scene = templateId ? buildTemplate(templateId) : createScene('Untitled Scene');
    if (!scene.objects.length && !templateId) {
      scene.objects.push(createNode('box', { name: 'Box', position: [0, 1, 0] }));
    }
    const project = this.store.create(scene.name, scene);
    this.#activate(project.id, scene);
    return project;
  }

  openProject(id) {
    if (id === this.projectId) return true;
    this.saveNow();
    const scene = this.store.sceneOf(id);
    if (!scene) return false;
    this.#activate(id, scene);
    return true;
  }

  renameProject(id, name) {
    const project = this.store.rename(id, name);
    if (project && id === this.projectId) {
      this.scene.name = project.name;
      this.emit('scene', { scene: this.scene, reason: 'rename' });
    }
    this.emit('projects');
    return project;
  }

  duplicateProject(id) {
    this.saveNow();
    const copy = this.store.duplicate(id);
    this.emit('projects');
    return copy;
  }

  deleteProject(id) {
    const wasActive = id === this.projectId;
    const removed = this.store.remove(id);
    if (!removed) return false;
    if (wasActive) {
      const next = this.store.list()[0];
      if (next) {
        const scene = this.store.sceneOf(next.id);
        if (scene) {
          this.#activate(next.id, scene);
          return true;
        }
      }
      const scene = buildTemplate('abstract-hero');
      const project = this.store.create(scene.name, scene);
      this.#activate(project.id, scene);
      return true;
    }
    this.emit('projects');
    return true;
  }

  createSnapshot(label) {
    this.saveNow();
    const snapshot = this.store.addSnapshot(this.projectId, label);
    this.emit('projects');
    return snapshot;
  }

  restoreSnapshot(snapshotId) {
    const scene = this.store.restoreSnapshot(this.projectId, snapshotId);
    if (!scene) return false;
    this.replaceScene(scene, 'snapshot');
    this.emit('projects');
    return true;
  }

  // ----------------------------------------------------------------- import
  importSceneJson(text) {
    const result = parseSceneJson(text);
    if (!result.ok) return result;
    this.replaceScene(result.scene, 'import');
    return result;
  }
}
