/**
 * Dev-only page that lays out the 1200×630 social preview image (public/og.png).
 * Run `npm run dev`, open /Unmapped/og.html and screenshot #og at 1200×630.
 */
import './styles/main.css';
import { clueById } from './game/content';
import { renderVisual } from './ui/visuals';

const picks = ['plate-gb', 'script-th', 'sign-mx-alto', 'road-us'];
const root = document.querySelector<HTMLDivElement>('#og')!;
root.style.cssText = 'width:1200px;height:630px;display:grid;grid-template-columns:1fr 520px;gap:40px;padding:64px;box-sizing:border-box;background:var(--bg)';
root.innerHTML = `
  <div style="display:flex;flex-direction:column;justify-content:space-between">
    <div class="brand-name" style="font-family:var(--display);font-weight:800;font-size:44px;letter-spacing:-0.03em"><span class="un">Un</span>mapped</div>
    <h1 style="font-size:92px;line-height:0.92;letter-spacing:-0.045em;margin:0">Spot the clue.<br>Name the country.</h1>
    <p style="font-size:30px;color:var(--muted);margin:0">A daily GeoGuessr clue trainer</p>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-content:center">
    ${picks.map((id) => `<div class="clue-art" style="border-radius:18px">${renderVisual(clueById(id)!.visual, '')}</div>`).join('')}
  </div>`;
