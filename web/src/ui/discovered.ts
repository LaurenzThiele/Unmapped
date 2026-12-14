/** "Fog of war": the world is greyed out except around every district you have played. */
import maplibregl from 'maplibre-gl';
import { clear, h } from '../lib/dom';
import type { Discovery } from '../state/storage';
import type { Ctx } from './context';
import { GameMap, isDark } from './map';

const REVEAL_KM = 450;

function circle(lon: number, lat: number, km: number, steps = 48): number[][] {
  const out: number[][] = [];
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.max(0.15, Math.cos((lat * Math.PI) / 180)));
  for (let i = steps; i >= 0; i--) {
    const a = (i / steps) * 2 * Math.PI;
    out.push([lon + dLon * Math.cos(a), Math.max(-85, Math.min(85, lat + dLat * Math.sin(a)))]);
  }
  return out;
}

export function fogGeoJSON(found: Discovery[]): GeoJSON.FeatureCollection {
  const world = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [world, ...found.map((d) => circle(d.centre[0], d.centre[1], REVEAL_KM))] },
      },
    ],
  };
}

export function renderDiscovered(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const found = Object.values(ctx.store.state.discovered);
  const countries = new Set(found.map((d) => d.country));
  const box = h('div', { class: 'disc-map' });
  root.append(
    h(
      'div',
      { class: 'page' },
      h('h1', {}, 'Your discovered world'),
      h('p', {}, found.length ? `${found.length} district${found.length > 1 ? 's' : ''} in ${countries.size} countr${countries.size > 1 ? 'ies' : 'y'} uncovered. Every place you play clears a little more of the fog.` : 'The world is still covered in fog. Play a puzzle to start uncovering it.'),
      box,
      h('p', { class: 'fineprint' }, 'Stored only in this browser.'),
    ),
  );
  const gm = new GameMap(box);
  void gm.whenReady().then(() => {
    const m = gm.map;
    m.addSource('fog', { type: 'geojson', data: fogGeoJSON(found) });
    m.addLayer({ id: 'fog', type: 'fill', source: 'fog', paint: { 'fill-color': isDark() ? '#000000' : '#15191b', 'fill-opacity': isDark() ? 0.6 : 0.45 } });
    const points: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: found.map((d) => ({ type: 'Feature', properties: { base: d.base, name: d.name }, geometry: { type: 'Point', coordinates: d.centre } })),
    };
    m.addSource('found', { type: 'geojson', data: points });
    m.addLayer({
      id: 'found',
      type: 'circle',
      source: 'found',
      paint: {
        'circle-radius': 6,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#fff',
        'circle-color': ['step', ['get', 'base'], '#c44034', 20, '#e08a3c', 50, '#e8c45a', 80, '#2e8a4a'],
      },
    });
    const latest = [...found].sort((a, b) => b.when.localeCompare(a.when))[0];
    if (latest) m.jumpTo({ center: latest.centre });
    m.on('click', 'found', (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const box2 = h('div', {}, String(f.properties?.name ?? ''));
      new maplibregl.Popup({ closeButton: false }).setLngLat(e.lngLat).setDOMContent(box2).addTo(m);
    });
  });
  return () => gm.destroy();
}
