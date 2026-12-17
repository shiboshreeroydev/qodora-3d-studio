// Small DOM helpers: element builder, inline SVG icons, toasts,
// confirm/prompt dialogs, dropdown menus and file download/copy helpers.

const ICON_PATHS = {
  cursor: 'M4 3l7 18 2.5-7.5L21 11z',
  move: 'M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3M22 12l-3-3m3 3-3 3',
  rotate: 'M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6',
  scale: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  play: 'M6 4l14 8-14 8z',
  pause: 'M7 4h4v16H7zM13 4h4v16h-4z',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.2A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.9C3.6 8.6 2 12 2 12s3.5 7 10 7c1.5 0 2.9-.4 4.1-1',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 16v2',
  unlock: 'M6 11V8a6 6 0 0 1 11.5-2M5 11h14v10H5zM12 16v2',
  search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM20 20l-3.8-3.8',
  download: 'M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 19h16',
  upload: 'M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M4 19h16',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  sliders: 'M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1M16 5v4M10 10v4M18 15v4',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  sphere: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.5 9h17M3.5 15h17M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18',
  cylinder: 'M6 4h12v16H6zM6 4a6 2.5 0 0 0 12 0 6 2.5 0 0 0-12 0z',
  cone: 'M12 3l8 16H4zM4 19a8 2.5 0 0 0 16 0',
  torus: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  plane: 'M4 18L9 6h11l-5 12zM4 18h11',
  ring: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  text: 'M5 6V4h14v2M12 4v16M9 20h6',
  lightbulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M2 12h2M20 12h2M4.5 4.5l1.5 1.5M18 18l1.5 1.5M19.5 4.5L18 6M6 18l-1.5 1.5',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5 5L20 6.5',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
  sparkles: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16',
  magnet: 'M6 4h4v7a2 2 0 0 0 4 0V4h4v7a6 6 0 0 1-12 0zM6 4v3M14 4v3',
  image: 'M4 5h16v14H4zM4 16l5-5 3 3 3-3 5 5M9 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  file: 'M7 3h7l4 4v14H7zM14 3v4h4',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5A2.5 2.5 0 1 1 12 12v1M12 17h.01',
  history: 'M4 12a8 8 0 1 1 2.3 5.6M4 12H2m2 0V7m8 5V8l3 2',
  edit: 'M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17zM13.5 6.5l3 3',
  share: 'M12 3v12m0-12L8 7m4-4 4 4M5 13v7h14v-7',
};

export function icon(name, size = 18) {
  const path = ICON_PATHS[name] || ICON_PATHS.box;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', path);
  svg.appendChild(p);
  return svg;
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.assign(node.dataset, value);
    } else {
      node.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function iconButton(iconName, label, onClick, extraClass = '') {
  return el('button', {
    type: 'button',
    class: `icon-btn ${extraClass}`.trim(),
    title: label,
    'aria-label': label,
    onclick: onClick,
  }, [icon(iconName)]);
}

// ------------------------------------------------------------------- toasts
export function toast(message, type = 'info', timeout = 3600) {
  const root = document.getElementById('toasts');
  if (!root) return;
  const node = el('div', { class: `toast toast-${type}`, role: 'status' }, [
    icon(type === 'error' ? 'x' : type === 'success' ? 'check' : 'sparkles', 16),
    el('span', { text: message }),
  ]);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 250);
  }, timeout);
}

// ------------------------------------------------------------------ dialogs
function openModal(content, { labelledBy, onClose } = {}) {
  const root = document.getElementById('modal-root');
  const overlay = el('div', { class: 'modal-overlay' });
  const dialog = el('div', {
    class: 'modal', role: 'dialog', 'aria-modal': 'true',
    'aria-labelledby': labelledBy || undefined,
  }, [content]);
  overlay.appendChild(dialog);
  root.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('show'));
  const close = () => {
    overlay.classList.remove('show');
    setTimeout(() => overlay.remove(), 180);
    document.removeEventListener('keydown', onKey);
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) close();
  });
  const firstFocusable = dialog.querySelector('input, button:not([data-close])');
  firstFocusable?.focus();
  if (firstFocusable?.tagName === 'INPUT') firstFocusable.select();
  return { dialog, close };
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      modal.close();
      resolve(value);
    };
    const content = el('div', { class: 'modal-body' }, [
      el('h2', { id: 'confirm-title', text: title }),
      el('p', { class: 'modal-message', text: message }),
      el('div', { class: 'modal-actions' }, [
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => finish(false) }, ['Cancel']),
        el('button', {
          type: 'button',
          class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
          onclick: () => finish(true),
        }, [confirmLabel]),
      ]),
    ]);
    const modal = openModal(content, {
      labelledBy: 'confirm-title',
      onClose: () => finish(false),
    });
  });
}

export function promptDialog({ title, label, value = '', confirmLabel = 'Save' }) {
  return new Promise((resolve) => {
    let settled = false;
    const input = el('input', {
      type: 'text', class: 'text-input', value, 'aria-label': label,
    });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      modal.close();
      resolve(result);
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') finish(input.value.trim() || null);
    });
    const content = el('div', { class: 'modal-body' }, [
      el('h2', { id: 'prompt-title', text: title }),
      el('label', { class: 'field-label', text: label }),
      input,
      el('div', { class: 'modal-actions' }, [
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => finish(null) }, ['Cancel']),
        el('button', {
          type: 'button', class: 'btn btn-primary',
          onclick: () => finish(input.value.trim() || null),
        }, [confirmLabel]),
      ]),
    ]);
    const modal = openModal(content, {
      labelledBy: 'prompt-title',
      onClose: () => finish(null),
    });
  });
}

export function showModal(content) {
  return openModal(content);
}

// -------------------------------------------------------------------- menus
let openMenuEl = null;
export function closeMenus() {
  openMenuEl?.remove();
  openMenuEl = null;
}

export function dropdownMenu(anchor, items) {
  closeMenus();
  const menu = el('div', { class: 'dropdown', role: 'menu' });
  for (const item of items) {
    if (item.separator) {
      menu.appendChild(el('div', { class: 'dropdown-separator' }));
      continue;
    }
    const btn = el('button', {
      type: 'button', class: 'dropdown-item', role: 'menuitem',
      disabled: item.disabled || undefined,
      onclick: () => {
        closeMenus();
        item.onClick?.();
      },
    }, [
      item.icon ? icon(item.icon, 16) : null,
      el('span', { class: 'dropdown-label', text: item.label }),
      item.hint ? el('span', { class: 'dropdown-hint', text: item.hint }) : null,
    ]);
    menu.appendChild(btn);
  }
  document.body.appendChild(menu);
  const rect = anchor.getBoundingClientRect();
  const menuWidth = 260;
  menu.style.top = `${rect.bottom + 6}px`;
  menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8))}px`;
  if (rect.left + menuWidth > window.innerWidth) {
    menu.style.left = `${window.innerWidth - menuWidth - 8}px`;
  }
  openMenuEl = menu;
  const onDocPointer = (event) => {
    if (!menu.contains(event.target) && event.target !== anchor) {
      closeMenus();
      document.removeEventListener('pointerdown', onDocPointer);
    }
  };
  setTimeout(() => document.addEventListener('pointerdown', onDocPointer), 0);
  menu.querySelector('button')?.focus();
  return menu;
}

// -------------------------------------------------------------------- files
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text, fileName, type = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type }), fileName);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = el('textarea', { class: 'clipboard-fallback' });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

export function slugifyFileName(name, fallback = 'scene') {
  const slug = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}

export function readFileAsText(file) {
  return file.text();
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
