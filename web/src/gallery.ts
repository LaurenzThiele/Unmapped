// Dev-only page (npm run dev, then /Unmapped/gallery.html): every clue visual on one page,
// for reviewing content. Not part of the production build.
import { CONTENT, flag } from './game/content';
import type { Visual } from './game/content';
import { renderVisual } from './ui/visuals';

const root = document.getElementById('gallery')!;
root.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;padding:12px;font:13px system-ui;background:#eee';
for (const c of CONTENT.clues) {
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:8px;padding:8px';
  card.innerHTML = `${renderVisual(c.visual, c.id)}<div><b>${flag(c.country)} ${c.id}</b> · d${c.difficulty}</div>`;
  root.append(card);
}

// ?samples: the drawing vocabulary for roads and bollards, for writing new clues.
if (new URLSearchParams(location.search).has('samples')) {
  root.innerHTML = '';
  const samples: [string, Visual][] = [
    ['road yellow-double', { kind: 'road', side: 'right', centre: 'yellow-double', edge: 'white-solid', cars: true }],
    ['road dashed-solid, kerb', { kind: 'road', side: 'right', centre: 'white-dashed-solid', edge: 'white-solid', kerb: ['#111', '#eee'], cars: true }],
    ['road short, edge yellow left', { kind: 'road', side: 'left', centre: 'white-short', edge: 'white-solid', edgeLeft: 'yellow-solid', ground: '#c9a46a' }],
    ['road text, none edge', { kind: 'road', side: 'right', centre: 'white-long', edge: 'none', text: 'STOP', cars: true }],
    ['road double-dashed', { kind: 'road', side: 'right', centre: 'yellow-double-dashed', edge: 'white-dashed' }],
    ['bollard round', { kind: 'bollard', body: '#fff', cap: '#111', bands: [], reflectors: [{ shape: 'rect', color: '#e8a21c', y: 0.25 }] }],
    ['bollard slant', { kind: 'bollard', body: '#fff', cap: null, shape: 'slant', bands: [{ top: 0.05, height: 0.15, color: '#c22', slant: true }], reflectors: [{ shape: 'stripe', color: '#eee', y: 0.15 }] }],
    ['bollard point', { kind: 'bollard', body: '#fff', cap: null, shape: 'point', bands: [{ top: 0.3, height: 0.1, color: '#111' }], reflectors: [{ shape: 'diamond', color: '#d33', y: 0.15 }] }],
    ['bollard flat', { kind: 'bollard', body: '#e9e4d6', cap: null, shape: 'flat', bands: [], reflectors: [{ shape: 'dots', color: '#e8a21c', y: 0.2 }] }],
    ['bollard circle', { kind: 'bollard', body: '#222', cap: null, bands: [{ top: 0.08, height: 0.12, color: '#fff' }], reflectors: [{ shape: 'circle', color: '#eee', y: 0.14 }] }],
  ];
  for (const [label, v] of samples) {
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;border-radius:8px;padding:8px';
    card.innerHTML = `${renderVisual(v, label)}<div><b>${label}</b></div>`;
    root.append(card);
  }
}
