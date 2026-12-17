// Objects / layers panel: search, select, rename, hide/show, lock, delete.

import { el, icon, iconButton, promptDialog, toast } from './dom.js';

const TYPE_ICONS = {
  box: 'box', sphere: 'sphere', cylinder: 'cylinder', cone: 'cone',
  torus: 'torus', plane: 'plane', ring: 'ring', text: 'text',
  pointLight: 'lightbulb', directionalLight: 'sun', model: 'box',
};

let searchTerm = '';

export function renderLayers(container, controller) {
  container.replaceChildren();

  const searchInput = el('input', {
    type: 'search',
    class: 'text-input search-input',
    placeholder: 'Search objects…',
    value: searchTerm,
    'aria-label': 'Search objects',
  });
  const list = el('div', { class: 'layer-list', role: 'listbox', 'aria-label': 'Scene objects' });

  const renderList = () => {
    list.replaceChildren();
    const term = searchTerm.trim().toLowerCase();
    const objects = [...controller.scene.objects].reverse()
      .filter((o) => !term || o.name.toLowerCase().includes(term) || o.type.includes(term));

    if (!controller.scene.objects.length) {
      list.appendChild(el('div', { class: 'empty-state' }, [
        icon('layers', 28),
        el('p', { text: 'No objects yet.' }),
        el('p', { class: 'empty-hint', text: 'Add one from Assets, or ask the Agent: “add 5 blue spheres”.' }),
      ]));
      return;
    }
    if (!objects.length) {
      list.appendChild(el('div', { class: 'empty-state' }, [
        el('p', { text: `No objects match “${searchTerm}”.` }),
      ]));
      return;
    }

    for (const node of objects) {
      const selected = node.id === controller.selectedId;
      const row = el('div', {
        class: `layer-row${selected ? ' selected' : ''}${node.visible ? '' : ' hidden-object'}`,
        role: 'option',
        'aria-selected': selected ? 'true' : 'false',
        tabindex: '0',
        onclick: () => controller.select(node.id),
        onkeydown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            controller.select(node.id);
          }
        },
      }, [
        el('span', { class: 'layer-type-icon' }, [icon(TYPE_ICONS[node.type] || 'box', 16)]),
        el('span', { class: 'layer-name', text: node.name, title: node.name }),
        el('span', { class: 'layer-actions' }, [
          iconButton('edit', `Rename ${node.name}`, async (event) => {
            event.stopPropagation();
            const name = await promptDialog({
              title: 'Rename object', label: 'Object name', value: node.name,
            });
            if (name) controller.updateNode(node.id, { name: name.slice(0, 80) }, 'rename');
          }, 'small'),
          iconButton(node.visible ? 'eye' : 'eyeOff',
            node.visible ? `Hide ${node.name}` : `Show ${node.name}`,
            (event) => {
              event.stopPropagation();
              controller.updateNode(node.id, { visible: !node.visible }, 'visibility');
            }, 'small'),
          iconButton(node.locked ? 'lock' : 'unlock',
            node.locked ? `Unlock ${node.name}` : `Lock ${node.name}`,
            (event) => {
              event.stopPropagation();
              controller.updateNode(node.id, { locked: !node.locked }, 'lock');
            }, 'small'),
          iconButton('trash', `Delete ${node.name}`, (event) => {
            event.stopPropagation();
            controller.deleteObject(node.id);
            toast(`Deleted “${node.name}” — Ctrl+Z to undo`);
          }, 'small danger-hover'),
        ]),
      ]);
      list.appendChild(row);
    }
  };

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    renderList();
  });

  container.append(
    el('div', { class: 'panel-search' }, [icon('search', 16), searchInput]),
    list,
  );
  renderList();
}
