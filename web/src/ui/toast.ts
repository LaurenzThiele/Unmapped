import { h } from '../lib/dom';

export function toast(message: string, ms = 2200): void {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }, message);
  document.body.append(el);
  window.setTimeout(() => el.remove(), ms);
}
