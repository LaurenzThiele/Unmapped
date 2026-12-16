// Dev-only page (npm run dev, then /Unmapped/gallery.html): every clue visual on one page,
// for reviewing content. Not part of the production build.
import { CONTENT, flag } from './game/content';
import { renderVisual } from './ui/visuals';

const root = document.getElementById('gallery')!;
root.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;padding:12px;font:13px system-ui;background:#eee';
for (const c of CONTENT.clues) {
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:8px;padding:8px';
  card.innerHTML = `${renderVisual(c.visual, c.id)}<div><b>${flag(c.country)} ${c.id}</b> · d${c.difficulty}</div>`;
  root.append(card);
}
