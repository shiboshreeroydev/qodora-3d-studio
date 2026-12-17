// Qodora 3D Studio — entry point.
// Built by Shiboshree Roy / Qodora Software Solution Service.

import './styles.css';
import { startApp } from './ui/app.js';
import { webglAvailable } from './three/viewport.js';

function showFatal(message) {
  const loading = document.getElementById('loading');
  if (!loading) return;
  loading.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'loading-card fatal-card';
  const title = document.createElement('h1');
  title.textContent = 'Qodora 3D Studio could not start';
  const body = document.createElement('p');
  body.textContent = message;
  card.append(title, body);
  loading.appendChild(card);
  loading.style.display = 'flex';
}

try {
  if (!webglAvailable()) {
    showFatal(
      'WebGL is not available in this browser, so the 3D viewport cannot run. '
      + 'Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration enabled.',
    );
  } else {
    startApp();
    const loading = document.getElementById('loading');
    if (loading) loading.remove();
  }
} catch (error) {
  console.error('Qodora 3D Studio failed to start', error);
  showFatal(
    'Something went wrong while starting the editor. '
    + 'Reload the page; if it keeps happening, try another browser. '
    + `(${error?.message || 'unknown error'})`,
  );
}
