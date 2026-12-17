// Import/export actions: scene JSON, GLB/GLTF models, image textures,
// PNG snapshot, GLB export, standalone HTML, embed and React snippets.

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { serializeScene } from '../editor/state.js';
import {
  generateEmbedSnippet, generateReactSnippet, generateStandaloneHtml,
} from '../editor/codegen.js';
import {
  confirmDialog, copyText, downloadBlob, downloadText,
  readFileAsDataUrl, readFileAsText, slugifyFileName, toast,
} from './dom.js';

function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files?.[0] || null));
    // If the user cancels, 'change' never fires; resolve on window focus.
    const onFocus = () => {
      setTimeout(() => {
        window.removeEventListener('focus', onFocus);
        if (!input.files?.length) resolve(null);
      }, 300);
    };
    window.addEventListener('focus', onFocus);
    input.click();
  });
}

export function createIO(controller, viewport) {
  const fileBase = () => slugifyFileName(controller.scene.name);

  async function importSceneJson() {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    let text;
    try {
      text = await readFileAsText(file);
    } catch {
      toast('Could not read that file.', 'error');
      return;
    }
    const ok = await confirmDialog({
      title: 'Import scene?',
      message: `Importing “${file.name}” replaces the current scene in this project. You can undo afterwards.`,
      confirmLabel: 'Import scene',
    });
    if (!ok) return;
    const result = controller.importSceneJson(text);
    if (!result.ok) {
      toast(`Invalid scene file: ${result.errors[0]}`, 'error', 6000);
      return;
    }
    toast(`Imported “${result.scene.name}” (${result.scene.objects.length} objects)`, 'success');
  }

  async function importModel() {
    const file = await pickFile('.glb,.gltf,model/gltf-binary,model/gltf+json');
    if (!file) return;
    toast(`Loading model “${file.name}”…`);
    try {
      const buffer = await file.arrayBuffer();
      // Validate before adding so a broken file never enters the scene.
      await new GLTFLoader().parseAsync(buffer, '');
      const dataUrl = await readFileAsDataUrl(file);
      const node = controller.addObject('model', {
        name: file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 60) || 'Model',
        position: [0, 0, 0],
        modelDataUrl: dataUrl,
        modelFileName: file.name,
      });
      toast(`Model “${node.name}” added`, 'success');
      if (file.size > 2.5 * 1024 * 1024) {
        toast('Large model: browser autosave may hit its storage limit. Export scene JSON as backup.', 'error', 7000);
      }
    } catch (error) {
      console.warn('Model import failed', error);
      toast('Could not load that model. Use a self-contained .glb (embedded textures) file.', 'error', 6000);
    }
  }

  async function importTexture(node) {
    const target = node || controller.selected;
    if (!target) {
      toast('Select an object first, then add a texture.', 'error');
      return;
    }
    if (['pointLight', 'directionalLight', 'text', 'model'].includes(target.type)) {
      toast('Textures apply to primitive shapes. Select a box, sphere, plane…', 'error');
      return;
    }
    const file = await pickFile('image/*');
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      controller.updateNode(target.id, { textureDataUrl: dataUrl }, 'texture');
      toast(`Texture applied to “${target.name}”`, 'success');
      if (file.size > 1.5 * 1024 * 1024) {
        toast('Large texture: browser autosave may hit its storage limit.', 'error', 6000);
      }
    } catch {
      toast('Could not read that image.', 'error');
    }
  }

  async function exportPNG() {
    try {
      const blob = await viewport.snapshotPNG();
      downloadBlob(blob, `${fileBase()}.png`);
      toast('PNG snapshot exported', 'success');
    } catch {
      toast('PNG export failed in this browser.', 'error');
    }
  }

  async function exportGLB() {
    try {
      toast('Exporting GLB…');
      const blob = await viewport.exportGLB();
      downloadBlob(blob, `${fileBase()}.glb`);
      toast('GLB model exported', 'success');
    } catch (error) {
      console.warn('GLB export failed', error);
      toast('GLB export failed — try removing imported models/textures and retry.', 'error', 6000);
    }
  }

  function exportSceneJson() {
    downloadText(
      JSON.stringify(serializeScene(controller.scene), null, 2),
      `${fileBase()}.qodora.json`,
      'application/json;charset=utf-8',
    );
    toast('Scene JSON exported — re-import it any time', 'success');
  }

  function exportStandaloneHtml() {
    downloadText(generateStandaloneHtml(controller.scene), `${fileBase()}.html`, 'text/html;charset=utf-8');
    toast('Standalone HTML exported (loads Three.js from CDN)', 'success');
  }

  async function copyEmbed() {
    const ok = await copyText(generateEmbedSnippet(controller.scene, `${fileBase()}.html`));
    toast(ok ? 'Embed snippet copied — host the exported HTML, then paste' : 'Copy failed — open Code mode and copy manually',
      ok ? 'success' : 'error', 5000);
  }

  async function copyReact() {
    const ok = await copyText(generateReactSnippet(controller.scene));
    toast(ok ? 'React component copied (needs: npm install three)' : 'Copy failed — open Code mode and copy manually',
      ok ? 'success' : 'error', 5000);
  }

  function codeFor(tab) {
    if (tab === 'embed') return generateEmbedSnippet(controller.scene, `${fileBase()}.html`);
    if (tab === 'react') return generateReactSnippet(controller.scene);
    return generateStandaloneHtml(controller.scene);
  }

  function downloadCode(tab) {
    if (tab === 'react') {
      downloadText(generateReactSnippet(controller.scene), `${fileBase()}-scene.jsx`, 'text/plain;charset=utf-8');
    } else if (tab === 'embed') {
      downloadText(generateEmbedSnippet(controller.scene, `${fileBase()}.html`), `${fileBase()}-embed.html`, 'text/html;charset=utf-8');
    } else {
      exportStandaloneHtml();
      return;
    }
    toast('Code downloaded', 'success');
  }

  return {
    importSceneJson, importModel, importTexture,
    exportPNG, exportGLB, exportSceneJson, exportStandaloneHtml,
    copyEmbed, copyReact, codeFor, downloadCode,
  };
}
