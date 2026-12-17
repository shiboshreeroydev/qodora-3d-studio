// Projects modal: open / rename / duplicate / delete projects, create new
// projects (blank or from a template), and manage version snapshots.

import { TEMPLATES } from '../editor/templates.js';
import {
  confirmDialog, el, formatDate, icon, iconButton, promptDialog,
  showModal, toast,
} from './dom.js';

export function openProjectsModal(controller) {
  const body = el('div', { class: 'modal-body modal-wide' });
  const modal = showModal(body);

  const render = () => {
    body.replaceChildren();
    const projects = controller.store.list();
    const active = controller.store.get(controller.projectId);

    body.append(
      el('div', { class: 'modal-head' }, [
        el('h2', { text: 'Projects' }),
        iconButton('x', 'Close projects', () => modal.close()),
      ]),
      el('p', {
        class: 'modal-message',
        text: 'Projects autosave in this browser. Export scene JSON to back up or move a project.',
      }),
    );

    const list = el('div', { class: 'project-list' });
    for (const project of projects) {
      const isActive = project.id === controller.projectId;
      list.appendChild(el('div', { class: `project-row${isActive ? ' active' : ''}` }, [
        el('span', { class: 'project-icon' }, [icon('box', 20)]),
        el('div', { class: 'project-meta' }, [
          el('span', { class: 'project-name', text: project.name }),
          el('span', {
            class: 'project-sub',
            text: `${project.scene?.objects?.length ?? 0} objects · updated ${formatDate(project.updatedAt)}${isActive ? ' · open now' : ''}`,
          }),
        ]),
        el('span', { class: 'project-actions' }, [
          isActive ? null : el('button', {
            type: 'button', class: 'btn btn-primary btn-small',
            onclick: () => {
              if (controller.openProject(project.id)) {
                toast(`Opened “${project.name}”`, 'success');
                modal.close();
              } else {
                toast('That project could not be opened (corrupt data).', 'error');
              }
            },
          }, ['Open']),
          iconButton('edit', `Rename ${project.name}`, async () => {
            const name = await promptDialog({
              title: 'Rename project', label: 'Project name', value: project.name,
            });
            if (name) {
              controller.renameProject(project.id, name);
              render();
            }
          }, 'small'),
          iconButton('copy', `Duplicate ${project.name}`, () => {
            const copy = controller.duplicateProject(project.id);
            if (copy) toast(`Duplicated as “${copy.name}”`, 'success');
            render();
          }, 'small'),
          iconButton('trash', `Delete ${project.name}`, async () => {
            const ok = await confirmDialog({
              title: 'Delete project?',
              message: `“${project.name}” and its snapshots will be permanently deleted from this browser.`,
              confirmLabel: 'Delete project',
              danger: true,
            });
            if (ok) {
              controller.deleteProject(project.id);
              toast(`Deleted “${project.name}”`);
              render();
            }
          }, 'small danger-hover'),
        ]),
      ]));
    }
    body.appendChild(list);

    body.appendChild(el('h3', { class: 'section-title', text: 'New project' }));
    const templateGrid = el('div', { class: 'template-grid' }, [
      el('button', {
        type: 'button', class: 'template-card',
        onclick: () => {
          controller.newProject(null);
          toast('New blank project created', 'success');
          modal.close();
        },
      }, [
        icon('plus', 20),
        el('span', { class: 'template-name', text: 'Blank scene' }),
        el('span', { class: 'template-desc', text: 'Start from a single box' }),
      ]),
      ...TEMPLATES.map((template) => el('button', {
        type: 'button', class: 'template-card',
        onclick: () => {
          controller.newProject(template.id);
          toast(`New project: ${template.label}`, 'success');
          modal.close();
        },
      }, [
        icon('sparkles', 20),
        el('span', { class: 'template-name', text: template.label }),
        el('span', { class: 'template-desc', text: template.description }),
      ])),
    ]);
    body.appendChild(templateGrid);

    if (active) {
      body.appendChild(el('h3', { class: 'section-title', text: `Snapshots — ${active.name}` }));
      body.appendChild(el('p', {
        class: 'modal-message',
        text: 'Snapshots keep the last 12 saved versions of this project. Restoring replaces the current scene (undo still works).',
      }));
      const snapshots = [...(active.snapshots || [])].reverse();
      if (!snapshots.length) {
        body.appendChild(el('p', { class: 'empty-hint', text: 'No snapshots yet.' }));
      } else {
        const snapList = el('div', { class: 'project-list' });
        for (const snapshot of snapshots) {
          snapList.appendChild(el('div', { class: 'project-row' }, [
            el('span', { class: 'project-icon' }, [icon('history', 18)]),
            el('div', { class: 'project-meta' }, [
              el('span', { class: 'project-name', text: snapshot.label }),
              el('span', { class: 'project-sub', text: formatDate(snapshot.createdAt) }),
            ]),
            el('button', {
              type: 'button', class: 'btn btn-ghost btn-small',
              onclick: async () => {
                const ok = await confirmDialog({
                  title: 'Restore snapshot?',
                  message: `Replace the current scene with “${snapshot.label}”? You can undo afterwards.`,
                  confirmLabel: 'Restore',
                });
                if (ok && controller.restoreSnapshot(snapshot.id)) {
                  toast(`Restored “${snapshot.label}”`, 'success');
                  modal.close();
                }
              },
            }, ['Restore']),
          ]));
        }
        body.appendChild(snapList);
      }
      body.appendChild(el('button', {
        type: 'button', class: 'btn btn-ghost',
        onclick: async () => {
          const label = await promptDialog({
            title: 'Save snapshot',
            label: 'Snapshot label',
            value: `Version ${(active.snapshots?.length || 0) + 1}`,
            confirmLabel: 'Save snapshot',
          });
          if (label) {
            controller.createSnapshot(label);
            toast(`Snapshot “${label}” saved`, 'success');
            render();
          }
        },
      }, [icon('history', 16), 'Save snapshot of current scene']));
    }
  };

  render();
  return modal;
}
