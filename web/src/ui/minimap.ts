/** A small world map that highlights the answer (and a wrong pick) on the tip card. */
import { h } from '../lib/dom';

export interface World {
  w: number;
  h: number;
  countries: Record<string, { d: string; c: [number, number] }>;
}

let world: Promise<World> | null = null;

export function loadWorld(): Promise<World> {
  world ??= fetch(`${import.meta.env.BASE_URL}world.json`).then((r) => {
    if (!r.ok) throw new Error(`world.json: HTTP ${r.status}`);
    return r.json() as Promise<World>;
  });
  world.catch(() => (world = null));
  return world;
}

/**
 * A 2:1 window on the region: wide enough to show the answer, the wrong pick and some
 * neighbours, so the player sees where the country sits, not a dot on a world map.
 */
export function frame(wd: Pick<World, 'w' | 'h' | 'countries'>, codes: (string | null)[]): [number, number, number, number] {
  const pts = codes.map((c) => (c ? wd.countries[c]?.c : undefined)).filter((p): p is [number, number] => !!p);
  if (!pts.length) return [0, 0, wd.w, wd.h];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), 2 * (Math.max(...ys) - Math.min(...ys)));
  const w = Math.min(wd.w, Math.max(360, span * 1.5));
  const hgt = Math.min(wd.h, w / 2);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const x = Math.max(0, Math.min(wd.w - w, cx - w / 2));
  const y = Math.max(0, Math.min(wd.h - hgt, cy - hgt / 2));
  return [Math.round(x), Math.round(y), Math.round(w), Math.round(hgt)];
}

const NS = 'http://www.w3.org/2000/svg';

/** Returns a placeholder at once and fills it when the map has loaded. */
export function miniMap(answer: string, wrong: string | null, label: string): HTMLElement {
  const box = h('div', { class: 'minimap', role: 'img', 'aria-label': label });
  loadWorld()
    .then((wd) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', frame(wd, [answer, wrong]).join(' '));
      svg.setAttribute('aria-hidden', 'true');
      for (const [code, c] of Object.entries(wd.countries)) {
        if (code === answer || code === wrong) continue;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        p.setAttribute('class', 'mm-land');
        svg.append(p);
      }
      const mark = (code: string, cls: string): void => {
        const c = wd.countries[code];
        if (!c) return;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        p.setAttribute('class', cls);
        svg.append(p);
        // Small countries vanish at this scale: a ring keeps them findable.
        const ring = document.createElementNS(NS, 'circle');
        ring.setAttribute('cx', String(c.c[0]));
        ring.setAttribute('cy', String(c.c[1]));
        ring.setAttribute('r', String(ringR));
        ring.setAttribute('class', `${cls}-ring`);
        svg.append(ring);
      };
      const ringR = frame(wd, [answer, wrong])[2] / 45;
      if (wrong) mark(wrong, 'mm-wrong');
      mark(answer, 'mm-answer');
      box.append(svg);
    })
    .catch((err) => {
      console.warn('unmapped: world map failed to load', err);
      box.remove();
    });
  return box;
}
