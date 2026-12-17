// App orchestration: layout wiring, toolbar, Agent panel, Assets panel,
// Preview/Edit/Code modes, keyboard shortcuts and mobile drawers.

import { Controller } from '../editor/controller.js';
import { ProjectStore, memoryStorage } from '../editor/store.js';
import { AGENT_EXAMPLES, runAgentCommand } from '../editor/agent.js';
import { TEMPLATES } from '../editor/templates.js';
import { typeLabel } from '../editor/state.js';
import { Viewport } from '../three/viewport.js';
import {
  closeMenus, confirmDialog, copyText, dropdownMenu, el, icon,
  iconButton, showModal, toast,
} from './dom.js';
import { renderLayers } from './layers.js';
import { renderInspector } from './inspector.js';
import { openProjectsModal } from './projects.js';
import { createIO } from './io.js';

const ADDABLE = [
  ['box', 'Box'], ['sphere', 'Sphere'], ['cylinder', 'Cylinder'],
  ['cone', 'Cone'], ['torus', 'Torus'], ['plane', 'Plane'],
  ['ring', 'Ring'], ['text', 'Text'],
  ['pointLight', 'Point Light'], ['directionalLight', 'Sun Light'],
];
const TYPE_ICONS = {
  box: 'box', sphere: 'sphere', cylinder: 'cylinder', cone: 'cone',
  torus: 'torus', plane: 'plane', ring: 'ring', text: 'text',
  pointLight: 'lightbulb', directionalLight: 'sun',
};
const TOOLS = [
  ['select', 'cursor', 'Select (V)'],
  ['move', 'move', 'Move (G)'],
  ['rotate', 'rotate', 'Rotate (R)'],
  ['scale', 'scale', 'Scale (S)'],
];

function safeStorage() {
  try {
    const testKey = 'qodora-3d-studio:test';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

function logoSvg() {
  const wrap = el('span', { class: 'brand-logo', 'aria-hidden': 'true' });
  wrap.innerHTML = `<svg viewBox="0 0 32 32" width="30" height="30" fill="none">
    <defs><linearGradient id="qg" x1="0" y1="0" x2="32" y2="32">
      <stop offset="0" stop-color="#6d7cff"/><stop offset="1" stop-color="#c084fc"/>
    </linearGradient></defs>
    <path d="M16 3 27 9.5v13L16 29 5 22.5v-13z" fill="url(#qg)" opacity=".92"/>
    <path d="M16 16 27 9.5M16 16v13M16 16 5 9.5" stroke="#14161d" stroke-width="1.6"/>
    <circle cx="16" cy="16" r="2.6" fill="#fff"/>
  </svg>`;
  return wrap;
}

export function startApp() {
  const storage = safeStorage();
  const store = new ProjectStore(storage || memoryStorage());
  const controller = new Controller(store);

  const state = {
    mode: 'edit', // edit | preview | code
    tool: 'select',
    playing: true,
    leftTab: 'agent',
    codeTab: 'html',
  };

  const viewportWrap = document.getElementById('viewport-wrap');
  const viewport = new Viewport(viewportWrap, {
    onSelect: (id) => controller.select(id),
    onTransform: (id, patch, commit) => {
      controller.updateNodeLive(id, patch);
      if (commit) {
        controller.commitLive();
        renderInspectorPanel();
      }
    },
    onStats: ({ fps, objects, triangles }) => {
      statsEl.textContent = `${fps} FPS · ${objects} objects · ${triangles.toLocaleString()} tris`;
    },
  });
  const io = createIO(controller, viewport);

  // --------------------------------------------------------------- top bar
  const nameInput = el('input', {
    type: 'text', class: 'scene-name-input', 'aria-label': 'Scene name',
    maxlength: '80',
  });
  nameInput.addEventListener('change', () => controller.renameScene(nameInput.value));
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') nameInput.blur();
  });

  const saveStatusEl = el('span', { class: 'save-status', role: 'status' }, ['Saved']);

  const modeTabs = el('div', { class: 'mode-tabs', role: 'tablist', 'aria-label': 'Editor mode' },
    [['preview', 'Preview'], ['edit', 'Edit'], ['code', 'Code']].map(([mode, label]) =>
      el('button', {
        type: 'button', class: 'mode-tab', role: 'tab',
        dataset: { mode },
        'aria-selected': mode === state.mode ? 'true' : 'false',
        onclick: () => setMode(mode),
      }, [label])));

  const undoBtn = iconButton('undo', 'Undo (Ctrl+Z)', () => controller.undo());
  const redoBtn = iconButton('redo', 'Redo (Ctrl+Y)', () => controller.redo());
  const playBtn = iconButton('pause', 'Pause animation (Space)', () => setPlaying(!state.playing));

  const importBtn = el('button', {
    type: 'button', class: 'btn btn-ghost top-action top-import',
    onclick: () => dropdownMenu(importBtn, [
      { icon: 'file', label: 'Scene JSON…', hint: '.json', onClick: io.importSceneJson },
      { icon: 'box', label: '3D model…', hint: '.glb / .gltf', onClick: io.importModel },
      { icon: 'image', label: 'Texture on selected…', hint: 'image', onClick: () => io.importTexture() },
    ]),
  }, [icon('upload', 16), el('span', { class: 'top-action-label', text: 'Import' })]);

  const exportBtn = el('button', {
    type: 'button', class: 'btn btn-primary top-action',
    onclick: () => dropdownMenu(exportBtn, [
      { icon: 'image', label: 'PNG snapshot', hint: '.png', onClick: io.exportPNG },
      { icon: 'box', label: '3D model', hint: '.glb', onClick: io.exportGLB },
      { icon: 'file', label: 'Scene file', hint: '.json', onClick: io.exportSceneJson },
      { separator: true },
      { icon: 'code', label: 'Standalone web page', hint: '.html', onClick: io.exportStandaloneHtml },
      { icon: 'share', label: 'Copy embed snippet', hint: 'iframe', onClick: io.copyEmbed },
      { icon: 'code', label: 'Copy React component', hint: '.jsx', onClick: io.copyReact },
    ]),
  }, [icon('download', 16), el('span', { class: 'top-action-label', text: 'Export' })]);

  document.getElementById('topbar').append(
    el('div', { class: 'brand' }, [
      logoSvg(),
      el('div', { class: 'brand-text' }, [
        el('span', { class: 'brand-name', text: 'Qodora 3D Studio' }),
        el('span', { class: 'brand-sub', text: 'by Shiboshree Roy' }),
      ]),
    ]),
    el('div', { class: 'scene-name-wrap' }, [nameInput, saveStatusEl]),
    modeTabs,
    el('div', { class: 'top-actions' }, [
      undoBtn, redoBtn, playBtn,
      iconButton('folder', 'Projects & snapshots', () => openProjectsModal(controller)),
      importBtn, exportBtn,
      iconButton('help', 'Help & keyboard shortcuts', openHelp, 'top-help'),
    ]),
  );

  // ------------------------------------------------------------ left panel
  const leftTabs = el('div', { class: 'panel-tabs', role: 'tablist', 'aria-label': 'Left panel' },
    [['agent', 'sparkles', 'Agent'], ['objects', 'layers', 'Objects'], ['assets', 'plus', 'Assets']]
      .map(([tab, iconName, label]) => el('button', {
        type: 'button', class: 'panel-tab', role: 'tab', dataset: { tab },
        'aria-selected': tab === state.leftTab ? 'true' : 'false',
        onclick: () => setLeftTab(tab),
      }, [icon(iconName, 15), label])));

  const agentPanel = el('div', { class: 'tab-panel agent-panel' });
  const objectsPanel = el('div', { class: 'tab-panel objects-panel' });
  const assetsPanel = el('div', { class: 'tab-panel assets-panel' });
  document.getElementById('left-panel').append(leftTabs, agentPanel, objectsPanel, assetsPanel);

  // Agent panel
  const agentLog = el('div', { class: 'agent-log', 'aria-live': 'polite' });
  const agentInput = el('input', {
    type: 'text', class: 'text-input agent-input',
    placeholder: 'Describe a scene… “build a minimal city”',
    'aria-label': 'Agent prompt',
  });
  const agentForm = el('form', { class: 'agent-form' }, [
    agentInput,
    el('button', { type: 'submit', class: 'btn btn-primary', 'aria-label': 'Send prompt' },
      [icon('sparkles', 16)]),
  ]);
  agentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const prompt = agentInput.value.trim();
    if (!prompt) return;
    agentInput.value = '';
    runAgent(prompt);
  });
  agentPanel.append(
    el('p', {
      class: 'panel-intro',
      text: 'Tell the Agent what to build. It edits the real scene — every object stays fully editable.',
    }),
    agentLog,
    el('div', { class: 'chip-row' },
      AGENT_EXAMPLES.slice(0, 6).map((example) => el('button', {
        type: 'button', class: 'chip', onclick: () => runAgent(example),
      }, [example]))),
    agentForm,
  );
  logAgent('agent', [
    'Hi Devil — I build 3D scenes from text.',
    'Try “build a minimal city”, “add 5 blue spheres” or “make the background purple”.',
  ]);

  function logAgent(who, lines) {
    const bubble = el('div', { class: `agent-msg agent-${who}` },
      lines.map((line) => el('p', { text: line })));
    agentLog.appendChild(bubble);
    agentLog.scrollTop = agentLog.scrollHeight;
  }

  function runAgent(prompt) {
    logAgent('user', [prompt]);
    const result = runAgentCommand(prompt, controller.scene, {
      selectedId: controller.selectedId,
    });
    if (!result.ok) {
      logAgent('agent', [result.message]);
      toast(result.message, 'error', 5000);
      return;
    }
    controller.replaceScene(result.scene, 'agent');
    if (result.selectedId) controller.select(result.selectedId);
    logAgent('agent', result.log);
  }

  // Assets panel
  assetsPanel.append(
    el('h3', { class: 'section-title', text: 'Add object' }),
    el('div', { class: 'add-grid' }, ADDABLE.map(([type, label]) => el('button', {
      type: 'button', class: 'add-card',
      onclick: () => {
        const node = controller.addObject(type);
        toast(`Added ${label} — edit it in the inspector`);
        if (window.innerWidth <= 900) closeDrawers();
        void node;
      },
    }, [icon(TYPE_ICONS[type], 22), el('span', { text: label })]))),
    el('h3', { class: 'section-title', text: 'Ready scenes' }),
    el('div', { class: 'template-list' }, TEMPLATES.map((template) => el('button', {
      type: 'button', class: 'template-row',
      onclick: async () => {
        const ok = await confirmDialog({
          title: `Load “${template.label}”?`,
          message: 'This replaces the current scene in this project. You can undo afterwards, or create a separate project from the Projects menu.',
          confirmLabel: 'Load scene',
        });
        if (!ok) return;
        const scene = template.build();
        controller.replaceScene(scene, 'template');
        toast(`${template.label} loaded`, 'success');
        closeDrawers();
      },
    }, [
      icon('sparkles', 18),
      el('span', { class: 'template-meta' }, [
        el('span', { class: 'template-name', text: template.label }),
        el('span', { class: 'template-desc', text: template.description }),
      ]),
    ]))),
    el('h3', { class: 'section-title', text: 'Import' }),
    el('div', { class: 'button-col' }, [
      el('button', { type: 'button', class: 'btn btn-ghost', onclick: io.importModel },
        [icon('box', 16), 'Import GLB / GLTF model']),
      el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => io.importTexture() },
        [icon('image', 16), 'Texture on selected object']),
      el('button', { type: 'button', class: 'btn btn-ghost', onclick: io.importSceneJson },
        [icon('file', 16), 'Import scene JSON']),
    ]),
  );

  // ------------------------------------------------------- stage overlays
  const toolbar = el('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Transform tools' },
    TOOLS.map(([tool, iconName, label]) => {
      const btn = iconButton(iconName, label, () => setTool(tool), 'tool-btn');
      btn.dataset.tool = tool;
      return btn;
    }));
  const gridBtn = iconButton('grid', 'Toggle grid', () => {
    controller.updateSettings({ grid: !controller.scene.settings.grid });
  }, 'tool-btn');
  const snapBtn = iconButton('magnet', 'Toggle snap to grid', () => {
    controller.updateSettings({ snap: !controller.scene.settings.snap });
  }, 'tool-btn');
  toolbar.append(el('div', { class: 'toolbar-separator' }), gridBtn, snapBtn);

  const statsEl = el('div', { class: 'stats-bar', text: '— FPS' });
  const previewBadge = el('div', {
    class: 'preview-badge',
    text: 'Preview — drag to orbit · hover & click objects',
  });

  // Code panel
  const codeArea = el('textarea', {
    class: 'code-area', readonly: true, 'aria-label': 'Generated code',
    spellcheck: 'false',
  });
  const codeTabs = el('div', { class: 'code-tabs', role: 'tablist', 'aria-label': 'Code format' },
    [['html', 'Standalone HTML'], ['embed', 'Embed'], ['react', 'React']].map(([tab, label]) =>
      el('button', {
        type: 'button', class: 'code-tab', role: 'tab', dataset: { tab },
        'aria-selected': tab === state.codeTab ? 'true' : 'false',
        onclick: () => setCodeTab(tab),
      }, [label])));
  const codePanel = el('section', { class: 'code-panel', 'aria-label': 'Generated code' }, [
    el('div', { class: 'code-head' }, [
      codeTabs,
      el('div', { class: 'button-row compact' }, [
        el('button', {
          type: 'button', class: 'btn btn-ghost btn-small',
          onclick: async () => {
            const ok = await copyText(codeArea.value);
            toast(ok ? 'Code copied to clipboard' : 'Copy failed — select the code and copy manually',
              ok ? 'success' : 'error');
          },
        }, [icon('copy', 15), 'Copy']),
        el('button', {
          type: 'button', class: 'btn btn-ghost btn-small',
          onclick: () => io.downloadCode(state.codeTab),
        }, [icon('download', 15), 'Download']),
        iconButton('x', 'Close code panel', () => setMode('edit'), 'small'),
      ]),
    ]),
    codeArea,
  ]);

  document.getElementById('stage').append(toolbar, statsEl, previewBadge, codePanel);

  // ----------------------------------------------------------- right panel
  const inspectorPanel = el('div', { class: 'inspector-panel' });
  document.getElementById('right-panel').append(
    el('div', { class: 'panel-head' }, [
      icon('sliders', 16),
      el('span', { text: 'Design' }),
    ]),
    inspectorPanel,
  );

  function renderInspectorPanel() {
    renderInspector(inspectorPanel, controller, {
      importTexture: (node) => io.importTexture(node),
      cameraView: (view) => viewport.setCameraView(view),
    });
  }

  // ------------------------------------------------------------ mobile bar
  const mobileBar = document.getElementById('mobile-bar');
  const mobileButtons = [
    ['agent', 'sparkles', 'Agent', () => { setLeftTab('agent'); toggleDrawer('left'); }],
    ['objects', 'layers', 'Objects', () => { setLeftTab('objects'); toggleDrawer('left'); }],
    ['assets', 'plus', 'Add', () => { setLeftTab('assets'); toggleDrawer('left'); }],
    ['design', 'sliders', 'Design', () => toggleDrawer('right')],
  ];
  for (const [, iconName, label, onClick] of mobileButtons) {
    mobileBar.appendChild(el('button', {
      type: 'button', class: 'mobile-bar-btn', onclick: onClick,
    }, [icon(iconName, 20), el('span', { text: label })]));
  }

  function toggleDrawer(side) {
    const app = document.getElementById('app');
    const cls = side === 'left' ? 'drawer-left-open' : 'drawer-right-open';
    const wasOpen = app.classList.contains(cls);
    closeDrawers();
    if (!wasOpen) app.classList.add(cls);
  }
  function closeDrawers() {
    document.getElementById('app').classList.remove('drawer-left-open', 'drawer-right-open');
  }

  // ------------------------------------------------------------ mode/tools
  function setMode(mode) {
    state.mode = mode;
    document.body.dataset.mode = mode;
    modeTabs.querySelectorAll('.mode-tab').forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    viewport.setMode(mode === 'preview' ? 'preview' : 'edit');
    codePanel.classList.toggle('open', mode === 'code');
    if (mode === 'code') refreshCode();
    closeDrawers();
  }

  function setCodeTab(tab) {
    state.codeTab = tab;
    codeTabs.querySelectorAll('.code-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    refreshCode();
  }

  function refreshCode() {
    codeArea.value = io.codeFor(state.codeTab);
  }

  function setTool(tool) {
    state.tool = tool;
    viewport.setTool(tool);
    toolbar.querySelectorAll('.tool-btn[data-tool]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  function setPlaying(playing) {
    state.playing = playing;
    viewport.setPlaying(playing);
    playBtn.replaceChildren(icon(playing ? 'pause' : 'play'));
    playBtn.title = playing ? 'Pause animation (Space)' : 'Play animation (Space)';
    playBtn.setAttribute('aria-label', playBtn.title);
  }

  function setLeftTab(tab) {
    state.leftTab = tab;
    leftTabs.querySelectorAll('.panel-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    agentPanel.style.display = tab === 'agent' ? '' : 'none';
    objectsPanel.style.display = tab === 'objects' ? '' : 'none';
    assetsPanel.style.display = tab === 'assets' ? '' : 'none';
    if (tab === 'objects') renderLayers(objectsPanel, controller);
  }

  function openHelp() {
    const rows = [
      ['V / G / R / S', 'Select · Move · Rotate · Scale tools'],
      ['Delete', 'Delete selected object'],
      ['Ctrl/⌘ + D', 'Duplicate selected object'],
      ['Ctrl/⌘ + Z / Y', 'Undo / Redo'],
      ['Ctrl/⌘ + S', 'Save now (autosave is always on)'],
      ['Space', 'Play / pause animation'],
      ['P', 'Toggle Preview mode'],
      ['Esc', 'Back to Edit / deselect'],
      ['Drag / Scroll', 'Orbit camera / zoom'],
      ['Right-drag', 'Pan camera'],
    ];
    const content = el('div', { class: 'modal-body modal-wide' }, [
      el('div', { class: 'modal-head' }, [
        el('h2', { text: 'Qodora 3D Studio — Help' }),
        iconButton('x', 'Close help', () => modal.close()),
      ]),
      el('p', {
        class: 'modal-message',
        text: 'A production 3D design editor for interactive web scenes. Build with the Agent, refine by hand, then export PNG, GLB, standalone HTML, an embed snippet or a React component.',
      }),
      el('h3', { class: 'section-title', text: 'Keyboard shortcuts' }),
      el('table', { class: 'shortcut-table' },
        rows.map(([key, desc]) => el('tr', {}, [
          el('td', {}, [el('kbd', { text: key })]),
          el('td', { text: desc }),
        ]))),
      el('h3', { class: 'section-title', text: 'Agent examples' }),
      el('div', { class: 'chip-row' }, AGENT_EXAMPLES.map((example) => el('button', {
        type: 'button', class: 'chip',
        onclick: () => {
          modal.close();
          setLeftTab('agent');
          runAgent(example);
        },
      }, [example]))),
      el('p', {
        class: 'modal-message',
        text: 'Built by Shiboshree Roy · Qodora Software Solution Service. Original code and assets; workflow inspired by modern browser 3D editors.',
      }),
    ]);
    const modal = showModal(content);
  }

  // ------------------------------------------------------------- keyboard
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement
      && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT' || target.isContentEditable);
    const mod = event.ctrlKey || event.metaKey;

    if (mod && event.key.toLowerCase() === 's') {
      event.preventDefault();
      controller.saveNow();
      toast('Project saved', 'success');
      return;
    }
    if (typing) return;

    if (mod && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) controller.redo();
      else controller.undo();
    } else if (mod && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      controller.redo();
    } else if (mod && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      if (controller.selectedId) controller.duplicateObject(controller.selectedId);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (controller.selectedId) {
        const node = controller.selected;
        controller.deleteObject(controller.selectedId);
        toast(`Deleted “${node.name}” — Ctrl+Z to undo`);
      }
    } else if (event.key === ' ') {
      event.preventDefault();
      setPlaying(!state.playing);
    } else if (event.key === 'Escape') {
      closeMenus();
      if (state.mode !== 'edit') setMode('edit');
      else controller.select(null);
      closeDrawers();
    } else if (!mod) {
      const key = event.key.toLowerCase();
      if (key === 'v') setTool('select');
      else if (key === 'g') setTool('move');
      else if (key === 'r') setTool('rotate');
      else if (key === 's') setTool('scale');
      else if (key === 'p') setMode(state.mode === 'preview' ? 'edit' : 'preview');
    }
  });

  window.addEventListener('beforeunload', () => controller.saveNow());

  // -------------------------------------------------------- controller sync
  let lastSaveErrorAt = 0;
  controller.on('scene', ({ scene, reason }) => {
    viewport.setScene(scene);
    viewport.applySettings(scene.settings);
    gridBtn.classList.toggle('active', scene.settings.grid);
    snapBtn.classList.toggle('active', scene.settings.snap);
    if (document.activeElement !== nameInput) nameInput.value = scene.name;
    if (reason !== 'live') {
      if (state.leftTab === 'objects') renderLayers(objectsPanel, controller);
      renderInspectorPanel();
      if (state.mode === 'code') refreshCode();
    }
  });
  controller.on('selection', () => {
    viewport.select(controller.selectedId);
    if (state.leftTab === 'objects') renderLayers(objectsPanel, controller);
    renderInspectorPanel();
  });
  controller.on('history', () => {
    undoBtn.disabled = !controller.history.canUndo;
    redoBtn.disabled = !controller.history.canRedo;
  });
  controller.on('save-status', (status) => {
    saveStatusEl.textContent = {
      saving: 'Saving…', saved: 'Saved ✓', error: 'Save failed — storage full',
    }[status] || status;
    saveStatusEl.classList.toggle('save-error', status === 'error');
  });
  controller.on('save-error', () => {
    const now = Date.now();
    if (now - lastSaveErrorAt < 15000) return;
    lastSaveErrorAt = now;
    toast('Autosave failed: browser storage is full (large model/texture?). Export scene JSON as a backup.', 'error', 8000);
  });

  // ------------------------------------------------------------------ init
  setLeftTab('agent');
  setTool('select');
  setMode('edit');
  setCodeTab('html');
  controller.init();
  undoBtn.disabled = !controller.history.canUndo;
  redoBtn.disabled = !controller.history.canRedo;

  if (!storage) {
    toast('Browser storage is unavailable — projects will not persist after reload.', 'error', 7000);
  }

  return { controller, viewport, io };
}
