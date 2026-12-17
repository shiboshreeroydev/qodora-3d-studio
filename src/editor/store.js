// Project persistence over a localStorage-like adapter. Pure + testable:
// pass any { getItem, setItem, removeItem } object (localStorage in the
// browser, an in-memory map in tests).

import { createId, serializeScene, validateScene } from './state.js';

export const STORE_KEY = 'qodora-3d-studio:projects:v1';
export const MAX_SNAPSHOTS = 12;

export function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

export class ProjectStore {
  constructor(storage) {
    this.storage = storage;
    this.data = this.#load();
  }

  #load() {
    try {
      const raw = this.storage.getItem(STORE_KEY);
      if (!raw) return { projects: [], activeId: null };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.projects)) return { projects: [], activeId: null };
      return {
        projects: parsed.projects.filter((p) => p && p.id && p.scene),
        activeId: parsed.activeId || null,
      };
    } catch {
      return { projects: [], activeId: null };
    }
  }

  #save() {
    this.storage.setItem(STORE_KEY, JSON.stringify(this.data));
  }

  list() {
    return [...this.data.projects].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get(id) {
    return this.data.projects.find((p) => p.id === id) || null;
  }

  get activeId() {
    return this.data.activeId;
  }

  setActive(id) {
    this.data.activeId = id;
    this.#save();
  }

  create(name, scene) {
    const now = Date.now();
    const project = {
      id: createId('project'),
      name: name || scene.name || 'Untitled Project',
      createdAt: now,
      updatedAt: now,
      scene: serializeScene(scene),
      snapshots: [],
    };
    this.data.projects.push(project);
    this.data.activeId = project.id;
    this.#save();
    return project;
  }

  /** Autosave the scene of an existing project. Returns the project. */
  updateScene(id, scene) {
    const project = this.get(id);
    if (!project) return null;
    project.scene = serializeScene(scene);
    project.name = scene.name || project.name;
    project.updatedAt = Date.now();
    this.#save();
    return project;
  }

  rename(id, name) {
    const project = this.get(id);
    if (!project || !name.trim()) return null;
    project.name = name.trim().slice(0, 80);
    if (project.scene) project.scene.name = project.name;
    project.updatedAt = Date.now();
    this.#save();
    return project;
  }

  duplicate(id) {
    const source = this.get(id);
    if (!source) return null;
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = createId('project');
    copy.name = `${source.name} Copy`;
    if (copy.scene) copy.scene.name = copy.name;
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();
    copy.snapshots = [];
    this.data.projects.push(copy);
    this.#save();
    return copy;
  }

  remove(id) {
    const before = this.data.projects.length;
    this.data.projects = this.data.projects.filter((p) => p.id !== id);
    if (this.data.activeId === id) {
      this.data.activeId = this.data.projects[0]?.id || null;
    }
    this.#save();
    return this.data.projects.length < before;
  }

  /** Save a named snapshot of the project's current scene (keeps last N). */
  addSnapshot(id, label) {
    const project = this.get(id);
    if (!project) return null;
    const snapshot = {
      id: createId('snap'),
      label: (label || `Snapshot ${project.snapshots.length + 1}`).slice(0, 60),
      createdAt: Date.now(),
      scene: JSON.parse(JSON.stringify(project.scene)),
    };
    project.snapshots.push(snapshot);
    while (project.snapshots.length > MAX_SNAPSHOTS) project.snapshots.shift();
    this.#save();
    return snapshot;
  }

  /** Restore a snapshot into the project. Returns the validated scene or null. */
  restoreSnapshot(id, snapshotId) {
    const project = this.get(id);
    if (!project) return null;
    const snapshot = project.snapshots.find((s) => s.id === snapshotId);
    if (!snapshot) return null;
    const { ok, scene } = validateScene(snapshot.scene);
    if (!ok) return null;
    project.scene = serializeScene(scene);
    project.name = scene.name;
    project.updatedAt = Date.now();
    this.#save();
    return scene;
  }

  /** Validated scene for a project, or null when missing/corrupt. */
  sceneOf(id) {
    const project = this.get(id);
    if (!project) return null;
    const { ok, scene } = validateScene(project.scene);
    return ok ? scene : null;
  }
}
