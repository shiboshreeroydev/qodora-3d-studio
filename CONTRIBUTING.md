# Contributing to Qodora 3D Studio

Thanks for your interest! This project is built by Shiboshree Roy /
Qodora Software Solution Service and welcomes issues and pull requests.

## Development setup

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (node:test)
npm run build      # production bundle in dist/
npm run preview    # preview the production build
```

Requirements: Node.js 18+ and a WebGL-capable browser.

## Project layout

- `src/editor/` — pure logic (scene state, Agent parser, templates, store,
  history, code generation). No DOM, no Three.js — keep it that way so it
  stays unit-testable in Node.
- `src/three/` — Three.js viewport and object factory.
- `src/ui/` — DOM panels, inspector, dialogs, import/export wiring.
- `tests/` — `node:test` suites for the pure modules.

## Guidelines

- **No dead buttons.** Every control must work, or be removed.
- **No binary assets** in the repo (images, fonts). Use inline SVG/CSS.
- New Agent commands, scene fields or store behavior need unit tests.
- Scene JSON changes must stay backward compatible or bump `SCENE_VERSION`
  in `src/editor/state.js` with a migration note.
- Match the existing code style: ES modules, semicolons, single quotes,
  two-space indent, small focused modules.

## Pull requests

1. Fork and create a feature branch.
2. Make your change with tests where applicable.
3. Run `npm test` and `npm run build` — both must pass.
4. Open the PR with a clear description and screenshots for UI changes.

## Reporting bugs

Please include your browser/OS, steps to reproduce, and — for scene-related
bugs — an exported scene JSON file if possible.
