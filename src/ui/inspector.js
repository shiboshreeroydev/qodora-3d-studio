// Right inspector: selected-object properties + scene settings.
// Sliders/color pickers update live and commit one history entry on release.

import {
  ANIMATION_PRESETS, INTERACTION_ACTIONS, MATERIAL_PRESETS,
} from '../editor/state.js';
import { el, icon, toast } from './dom.js';

function section(title, children) {
  return el('section', { class: 'inspector-section' }, [
    el('h3', { class: 'section-title', text: title }),
    ...children,
  ]);
}

function sliderRow({ label, value, min, max, step, format, onLive, onCommit }) {
  const valueLabel = el('span', {
    class: 'slider-value',
    text: format ? format(value) : String(value),
  });
  const input = el('input', {
    type: 'range', min, max, step, value,
    'aria-label': label,
  });
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    valueLabel.textContent = format ? format(v) : String(v);
    onLive(v);
  });
  input.addEventListener('change', () => onCommit(parseFloat(input.value)));
  return el('div', { class: 'field-row' }, [
    el('label', { class: 'field-label', text: label }),
    input,
    valueLabel,
  ]);
}

function vec3Row(label, values, onCommit, step = 0.1) {
  const inputs = values.map((value, axis) => {
    const input = el('input', {
      type: 'number', class: 'number-input', value: round2(value), step,
      'aria-label': `${label} ${'XYZ'[axis]}`,
    });
    input.addEventListener('change', () => {
      const next = inputs.map((i) => {
        const parsed = parseFloat(i.value);
        return Number.isFinite(parsed) ? parsed : 0;
      });
      onCommit(next);
    });
    return el('label', { class: 'vec-field' }, [
      el('span', { class: 'vec-axis', text: 'XYZ'[axis] }),
      input,
    ]);
  });
  return el('div', { class: 'field-row vec-row' }, [
    el('label', { class: 'field-label', text: label }),
    el('div', { class: 'vec-inputs' }, inputs),
  ]);
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

function toggleRow(label, checked, onChange) {
  const input = el('input', { type: 'checkbox', 'aria-label': label });
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'toggle-row' }, [
    el('span', { text: label }),
    el('span', { class: 'switch' }, [input, el('span', { class: 'switch-track' })]),
  ]);
}

function selectRow(label, value, options, onChange) {
  const select = el('select', { class: 'select-input', 'aria-label': label },
    options.map(([v, text]) => el('option', { value: v, text })));
  select.value = value;
  select.addEventListener('change', () => onChange(select.value));
  return el('div', { class: 'field-row' }, [
    el('label', { class: 'field-label', text: label }),
    select,
  ]);
}

function colorRow(label, value, onLive, onCommit) {
  const hexLabel = el('span', { class: 'slider-value mono', text: value });
  const input = el('input', { type: 'color', value, 'aria-label': label });
  input.addEventListener('input', () => {
    hexLabel.textContent = input.value;
    onLive(input.value);
  });
  input.addEventListener('change', () => onCommit(input.value));
  return el('div', { class: 'field-row' }, [
    el('label', { class: 'field-label', text: label }),
    el('span', { class: 'color-field' }, [input, hexLabel]),
  ]);
}

export function renderInspector(container, controller, actions) {
  container.replaceChildren();
  const node = controller.selected;
  const live = (patch) => controller.updateNodeLive(node.id, patch);
  const commitLive = () => controller.commitLive();
  const update = (patch, reason) => controller.updateNode(node.id, patch, reason);

  if (!node) {
    container.appendChild(el('div', { class: 'empty-state inspector-empty' }, [
      icon('cursor', 28),
      el('p', { text: 'Nothing selected.' }),
      el('p', { class: 'empty-hint', text: 'Click an object in the viewport or in the Objects list to edit it here.' }),
    ]));
  } else {
    const isLight = node.type === 'pointLight' || node.type === 'directionalLight';
    const children = [];

    const nameInput = el('input', {
      type: 'text', class: 'text-input name-input', value: node.name,
      'aria-label': 'Object name',
    });
    nameInput.addEventListener('change', () => {
      const name = nameInput.value.trim();
      if (name) update({ name: name.slice(0, 80) }, 'rename');
    });
    children.push(el('div', { class: 'inspector-head' }, [
      nameInput,
      el('span', { class: 'type-badge', text: node.type }),
    ]));

    children.push(section('Transform', [
      vec3Row('Position', node.position, (v) => update({ position: v }, 'transform')),
      vec3Row('Rotation°', node.rotation, (v) => update({ rotation: v }, 'transform'), 1),
      vec3Row('Scale', node.scale, (v) => update({
        scale: v.map((n) => Math.max(0.01, n)),
      }, 'transform'), 0.05),
    ]));

    if (node.type === 'text') {
      const textInput = el('input', {
        type: 'text', class: 'text-input', value: node.text,
        'aria-label': 'Text content', maxlength: '60',
      });
      textInput.addEventListener('change', () => update({ text: textInput.value }, 'text'));
      children.push(section('Text', [
        el('div', { class: 'field-row' }, [
          el('label', { class: 'field-label', text: 'Content' }),
          textInput,
        ]),
        colorRow('Color', node.color, (c) => live({ color: c }), commitLive),
      ]));
    }

    if (isLight) {
      children.push(section('Light', [
        colorRow('Color', node.color, (c) => live({ color: c }), commitLive),
        sliderRow({
          label: 'Intensity', value: node.lightIntensity, min: 0,
          max: node.type === 'pointLight' ? 150 : 6, step: 0.1,
          format: (v) => v.toFixed(1),
          onLive: (v) => live({ lightIntensity: v }), onCommit: commitLive,
        }),
        ...(node.type === 'pointLight' ? [sliderRow({
          label: 'Distance', value: node.lightDistance, min: 0, max: 40, step: 0.5,
          format: (v) => (v === 0 ? '∞' : v.toFixed(1)),
          onLive: (v) => live({ lightDistance: v }), onCommit: commitLive,
        })] : []),
      ]));
    }

    if (!isLight && node.type !== 'text') {
      children.push(section('Material', [
        selectRow('Preset', node.material,
          Object.entries(MATERIAL_PRESETS).map(([v, p]) => [v, p.label]),
          (presetName) => {
            const preset = MATERIAL_PRESETS[presetName];
            const patch = {
              material: presetName,
              roughness: preset.roughness,
              metalness: preset.metalness,
              opacity: preset.opacity,
              emissiveIntensity: preset.emissiveIntensity,
            };
            if (presetName === 'neon') patch.emissive = node.color;
            update(patch, 'material');
          }),
        colorRow('Color', node.color, (c) => live({
          color: c,
          ...(node.material === 'neon' ? { emissive: c } : {}),
        }), commitLive),
        sliderRow({
          label: 'Roughness', value: node.roughness, min: 0, max: 1, step: 0.01,
          format: (v) => v.toFixed(2),
          onLive: (v) => live({ roughness: v }), onCommit: commitLive,
        }),
        sliderRow({
          label: 'Metalness', value: node.metalness, min: 0, max: 1, step: 0.01,
          format: (v) => v.toFixed(2),
          onLive: (v) => live({ metalness: v }), onCommit: commitLive,
        }),
        sliderRow({
          label: 'Opacity', value: node.opacity, min: 0.05, max: 1, step: 0.01,
          format: (v) => v.toFixed(2),
          onLive: (v) => live({ opacity: v }), onCommit: commitLive,
        }),
        colorRow('Emissive', node.emissive, (c) => live({ emissive: c }), commitLive),
        sliderRow({
          label: 'Glow', value: node.emissiveIntensity, min: 0, max: 3, step: 0.05,
          format: (v) => v.toFixed(2),
          onLive: (v) => live({ emissiveIntensity: v }), onCommit: commitLive,
        }),
        toggleRow('Wireframe', node.wireframe, (v) => update({ wireframe: v }, 'material')),
        el('div', { class: 'button-row' }, [
          el('button', {
            type: 'button', class: 'btn btn-ghost btn-small',
            onclick: () => actions.importTexture(node),
          }, [icon('image', 15), node.textureDataUrl ? 'Replace texture' : 'Add texture']),
          node.textureDataUrl ? el('button', {
            type: 'button', class: 'btn btn-ghost btn-small',
            onclick: () => update({ textureDataUrl: null }, 'texture'),
          }, ['Remove texture']) : null,
        ]),
      ]));
    }

    children.push(section('Animation', [
      selectRow('Preset', node.animation.preset,
        ANIMATION_PRESETS.map((p) => [p, p[0].toUpperCase() + p.slice(1)]),
        (preset) => update({ animation: { ...node.animation, preset } }, 'animation')),
      sliderRow({
        label: 'Speed', value: node.animation.speed, min: 0.1, max: 3, step: 0.05,
        format: (v) => `${v.toFixed(2)}×`,
        onLive: (v) => live({ animation: { ...node.animation, speed: v } }),
        onCommit: commitLive,
      }),
    ]));

    children.push(section('Interaction (Preview)', [
      selectRow('On hover', node.interaction.hover,
        INTERACTION_ACTIONS.map((a) => [a, a[0].toUpperCase() + a.slice(1)]),
        (hover) => update({ interaction: { ...node.interaction, hover } }, 'interaction')),
      selectRow('On click', node.interaction.click,
        INTERACTION_ACTIONS.map((a) => [a, a[0].toUpperCase() + a.slice(1)]),
        (click) => update({ interaction: { ...node.interaction, click } }, 'interaction')),
    ]));

    children.push(section('Object', [
      toggleRow('Visible', node.visible, (v) => update({ visible: v }, 'visibility')),
      toggleRow('Locked', node.locked, (v) => update({ locked: v }, 'lock')),
      ...(!isLight ? [
        toggleRow('Cast shadow', node.castShadow, (v) => update({ castShadow: v }, 'shadow')),
        toggleRow('Receive shadow', node.receiveShadow, (v) => update({ receiveShadow: v }, 'shadow')),
      ] : []),
      el('div', { class: 'button-row' }, [
        el('button', {
          type: 'button', class: 'btn btn-ghost btn-small',
          onclick: () => controller.duplicateObject(node.id),
        }, [icon('copy', 15), 'Duplicate']),
        el('button', {
          type: 'button', class: 'btn btn-ghost btn-small btn-danger-ghost',
          onclick: () => {
            controller.deleteObject(node.id);
            toast(`Deleted “${node.name}” — Ctrl+Z to undo`);
          },
        }, [icon('trash', 15), 'Delete']),
      ]),
    ]));

    container.append(...children);
  }

  container.appendChild(renderSceneSettings(controller, actions));
}

function renderSceneSettings(controller, actions) {
  const settings = controller.scene.settings;
  const live = (patch) => {
    Object.assign(controller.scene.settings, patch);
    controller.emit('scene', { scene: controller.scene, reason: 'live' });
  };
  const commitLive = () => controller.commitLive();
  const update = (patch) => controller.updateSettings(patch);

  return section('Scene Settings', [
    selectRow('Background', settings.backgroundType,
      [['gradient', 'Gradient'], ['color', 'Solid color']],
      (v) => update({ backgroundType: v })),
    colorRow(settings.backgroundType === 'gradient' ? 'Bottom' : 'Color',
      settings.background, (c) => live({ background: c }), commitLive),
    ...(settings.backgroundType === 'gradient'
      ? [colorRow('Top', settings.background2, (c) => live({ background2: c }), commitLive)]
      : []),
    toggleRow('Fog', settings.fogEnabled, (v) => update({ fogEnabled: v })),
    ...(settings.fogEnabled ? [
      colorRow('Fog color', settings.fogColor, (c) => live({ fogColor: c }), commitLive),
      sliderRow({
        label: 'Fog near', value: settings.fogNear, min: 0, max: 60, step: 1,
        format: (v) => `${v.toFixed(0)}m`,
        onLive: (v) => live({ fogNear: v }), onCommit: commitLive,
      }),
      sliderRow({
        label: 'Fog far', value: settings.fogFar, min: 5, max: 140, step: 1,
        format: (v) => `${v.toFixed(0)}m`,
        onLive: (v) => live({ fogFar: v }), onCommit: commitLive,
      }),
    ] : []),
    sliderRow({
      label: 'Ambient light', value: settings.ambientIntensity, min: 0, max: 2, step: 0.05,
      format: (v) => v.toFixed(2),
      onLive: (v) => live({ ambientIntensity: v }), onCommit: commitLive,
    }),
    sliderRow({
      label: 'Sun light', value: settings.sunIntensity, min: 0, max: 4, step: 0.05,
      format: (v) => v.toFixed(2),
      onLive: (v) => live({ sunIntensity: v }), onCommit: commitLive,
    }),
    selectRow('Shadows', settings.shadows,
      [['high', 'High (2048)'], ['medium', 'Medium (1024)'], ['off', 'Off']],
      (v) => update({ shadows: v })),
    selectRow('Quality', settings.quality,
      [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']],
      (v) => update({ quality: v })),
    toggleRow('Grid', settings.grid, (v) => update({ grid: v })),
    toggleRow('Snap to grid', settings.snap, (v) => update({ snap: v })),
    el('div', { class: 'field-row' }, [
      el('label', { class: 'field-label', text: 'Camera' }),
      el('div', { class: 'button-row compact' }, [
        ...['front', 'top', 'right', 'reset'].map((view) => el('button', {
          type: 'button', class: 'btn btn-ghost btn-small',
          onclick: () => actions.cameraView(view),
        }, [view[0].toUpperCase() + view.slice(1)])),
      ]),
    ]),
  ]);
}
