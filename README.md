# Qodora 3D Studio

**A production-ready, browser-based 3D design editor for interactive web scenes.**
Describe a scene to the Agent, refine it by hand with real modeling tools, then
export a PNG, a GLB model, a standalone interactive web page, an embed snippet,
or a React component.

Built by **Shiboshree Roy** · **Qodora Software Solution Service**.
Original code and assets; the workflow is inspired by modern browser 3D editors
such as Spline (no Spline code, assets, or branding are used).

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Three.js](https://img.shields.io/badge/Three.js-0.187-black.svg)
![Vite](https://img.shields.io/badge/Vite-8-646cff.svg)

**Live demo:** https://qodora-3d-studio.netlify.app/

---

## Features

### Editor
- Dark, professional three-panel editor: **Agent / Objects / Assets** (left),
  live **Three.js viewport** (center), **Design inspector** (right)
- Orbit / pan / zoom camera, ground grid, snap-to-grid toggle
- **Select / Move / Rotate / Scale** tools with real transform gizmos
- Undo / redo history (80 steps), play / pause animation
- **Preview / Edit / Code** modes — Preview runs hover & click interactions,
  Code shows generated HTML / embed / React with copy & download
- FPS, object-count and triangle stats; camera presets (Front / Top / Right / Reset)
- Fully responsive: drawer panels + bottom bar on phones, ARIA labels and
  keyboard focus states throughout

### Objects & materials
- Add **box, sphere, cylinder, cone, torus, plane, ring, 3D text,
  point light, directional light** — plus imported **GLB/GLTF models**
- Layers panel: search, select, rename, hide/show, lock, delete
- Inspector: name, position / rotation / scale, color, material presets
  (**Matte, Glossy, Metal, Glass, Neon, Clay**), roughness, metalness,
  opacity, emissive glow, wireframe, cast/receive shadows, image textures
- Scene settings: solid/gradient background, fog, ambient & sun intensity,
  shadow quality, render quality, grid & snap

### Animation & interaction
- Per-object animation presets: **spin, float, bounce, pulse, orbit** + speed
- Per-object **hover** and **click** actions in Preview:
  scale up, spin, color glow, bounce — configured in the inspector, no code

### Agent (prompt-to-scene)
A rule-based scene builder that really edits the scene from text, with a step log:

```text
build a minimal city
add 5 blue spheres
add a gold torus
make the background purple
make the cube spin
make the sphere glass
add text Qodora
solar system
clear the scene
help
```

Every object the Agent creates is a normal editable object. Unknown commands
fail gracefully with suggestions — nothing is faked.

### Ready scenes
Abstract Hero · Minimal City · Product Stage · Solar System · Low-Poly Forest

### Projects & persistence
- Multiple named projects, **autosaved** to `localStorage` with a saved indicator
- Project list: open, rename, duplicate, delete
- **Version snapshots** (last 12 per project) with restore
- Import/export **scene JSON** with schema validation and clear error messages

### Import / export
| Format | Direction | Notes |
| --- | --- | --- |
| Scene JSON (`.qodora.json`) | Import + Export | Full fidelity, re-importable |
| GLB / GLTF model | Import + Export (`.glb`) | Self-contained files with embedded textures |
| Image texture | Import | Applied to the selected primitive |
| PNG snapshot | Export | Current camera view |
| Standalone HTML | Export | Interactive page; loads Three.js from CDN |
| Embed snippet | Copy | `<iframe>` for the hosted HTML export |
| React component | Copy / Download | Needs `npm install three` in the host app |

---

## Quick start

Requirements: **Node.js 18+** (20 recommended) and a WebGL-capable browser.

```bash
git clone https://github.com/shiboshreeroydev/qodora-3d-studio.git
cd qodora-3d-studio
npm install
npm run dev        # http://localhost:5173
```

Production build and preview:

```bash
npm test           # unit tests (node:test)
npm run build      # outputs dist/
npm run preview    # http://localhost:4173
```

Deploy anywhere static — a `netlify.toml` is included (build `npm run build`,
publish `dist`, SPA redirect). Vercel / GitHub Pages / any static host work too.

---

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `V` / `G` / `R` / `S` | Select · Move · Rotate · Scale |
| `Delete` | Delete selected object |
| `Ctrl/⌘ + D` | Duplicate selected object |
| `Ctrl/⌘ + Z` / `Ctrl/⌘ + Y` | Undo / Redo |
| `Ctrl/⌘ + S` | Save now (autosave is always on) |
| `Space` | Play / pause animation |
| `P` | Toggle Preview mode |
| `Esc` | Back to Edit / deselect |
| Drag / Scroll / Right-drag | Orbit / zoom / pan camera |

---

## Architecture

Vanilla JavaScript (ES modules) + [Three.js](https://threejs.org) + [Vite](https://vitejs.dev).
No framework, no binary assets — icons are inline SVG, the favicon is a data URI.

```text
src/
  main.js               entry point + WebGL capability check
  styles.css            editor theme, layout, responsive drawers
  editor/
    state.js            scene model, serialization, schema validation (pure)
    agent.js            prompt-to-scene command parser (pure)
    templates.js        five ready-made scenes (pure)
    store.js            projects + snapshots over localStorage (pure)
    history.js          undo/redo stack (pure)
    controller.js       editor state, autosave, project operations
    codegen.js          standalone HTML / embed / React generation (pure)
  three/
    factory.js          state node -> Three.js object, materials, text, models
    viewport.js         renderer, orbit + transform controls, picking,
                        animation, preview interactions, stats, capture
  ui/
    app.js              layout, toolbar, Agent/Assets panels, modes, shortcuts
    layers.js           objects/layers panel
    inspector.js        object inspector + scene settings
    projects.js         projects & snapshots modal
    io.js               import/export actions
    dom.js              DOM helpers, icons, toasts, dialogs, menus
tests/                  node:test unit tests for the pure modules
```

The pure `editor/` modules have no DOM or Three.js dependencies, so scene
serialization, the Agent parser, the project store and code generation are all
unit-tested in Node (`npm test`).

---

## Honest limits

- **Local-first:** projects live in your browser's `localStorage` (about 5 MB).
  Very large imported models/textures can exceed that — the editor warns you and
  scene JSON export is the backup path. There is no cloud account or
  real-time collaboration.
- **Standalone HTML** loads Three.js from the jsDelivr CDN, so exported pages
  need an internet connection. The **React** export needs `three` installed in
  the host app.
- **GLTF import** expects self-contained files (`.glb`, or `.gltf` with embedded
  resources); models referencing external texture files will not load.
- Text objects are crisp canvas-texture planes, not extruded 3D type.
- No boolean modeling, sculpting, physics, or native iOS/Android export —
  this is a focused web-scene editor, not a full DCC suite.

## Roadmap ideas

- Cloud projects + share links
- GLTF/USDZ export options, video (WebM) export
- Boolean operations and path extrusion
- More Agent grammar (arrange in circle, duplicate N times, group transforms)

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
Please run `npm test` and `npm run build` before submitting.

## License

[MIT](LICENSE) © 2026 Shiboshree Roy (Qodora Software Solution Service)
