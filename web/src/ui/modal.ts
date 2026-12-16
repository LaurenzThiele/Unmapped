import { h } from '../lib/dom';
import { ICONS } from './icons';

/** Accessible modal built on <dialog> (focus trap, Esc to close, backdrop click). */
export function openModal(title: string, body: Node, onClose?: () => void): HTMLDialogElement {
  document.querySelectorAll('dialog.modal').forEach((d) => (d as HTMLDialogElement).close());
  const closeBtn = h('button', { class: 'icon-btn', 'aria-label': 'Close', html: ICONS.close });
  const dlg = h(
    'dialog',
    { class: 'modal', 'aria-label': title },
    h('div', { class: 'modal-inner' }, h('div', { class: 'modal-head' }, h('h2', {}, title), closeBtn), body),
  );
  closeBtn.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => {
    dlg.remove();
    onClose?.();
  });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
