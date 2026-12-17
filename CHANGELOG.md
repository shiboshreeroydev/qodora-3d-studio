# Changelog

All notable changes to Qodora 3D Studio are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-17

### Added
- Full browser 3D editor: Agent / Objects / Assets panels, live Three.js
  viewport (orbit/pan/zoom, grid, snap), Design inspector.
- Select / Move / Rotate / Scale transform tools with gizmos, selection box,
  undo/redo history, play/pause.
- 10 addable object types: box, sphere, cylinder, cone, torus, plane, ring,
  text, point light, directional light — plus GLB/GLTF model import.
- Materials: Matte / Glossy / Metal / Glass / Neon / Clay presets,
  roughness, metalness, opacity, emissive, wireframe, shadows, image textures.
- Per-object animation presets (spin, float, bounce, pulse, orbit) and
  Preview hover/click interaction actions.
- Rule-based Agent prompt builder with step log ("add 5 blue spheres",
  "build a minimal city", "make the background purple", …).
- Five ready scenes: Abstract Hero, Minimal City, Product Stage,
  Solar System, Low-Poly Forest.
- Multiple projects with localStorage autosave, version snapshots,
  scene JSON import/export with schema validation.
- Exports: PNG snapshot, GLB model, scene JSON, standalone interactive HTML,
  iframe embed snippet, React component (Code mode with copy/download).
- Scene settings: background color/gradient, fog, ambient/sun intensity,
  shadow quality, render quality, camera presets, FPS/object/triangle stats.
- Responsive mobile layout with drawer panels and bottom bar; toasts,
  confirm dialogs, empty states, WebGL-failure message, ARIA labels.
- Unit tests for scene serialization, Agent parser, project store,
  history and code generation; GitHub Actions CI; Netlify config.
