/** MapLibre globe used for guessing, results and the discovered map. */
import maplibregl, { type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { greatCircle, type LonLat, type Polygon } from '../game/geo';
import { buildStyle, DARK, LIGHT } from './mapStyle';

let protocolAdded = false;
function ensureProtocol(): void {
  if (protocolAdded) return;
  const protocol = new Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  protocolAdded = true;
}

export const isDark = (): boolean => document.documentElement.dataset.theme === 'dark';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

function pinElement(kind: 'guess' | 'answer'): HTMLElement {
  const el = document.createElement('div');
  el.className = `pin pin-${kind}`;
  el.innerHTML =
    '<svg viewBox="0 0 24 32" width="26" height="34" aria-hidden="true"><path d="M12 31s10-11.2 10-18.5A10 10 0 0 0 2 12.5C2 19.8 12 31 12 31z"/><circle cx="12" cy="12.5" r="3.6"/></svg>';
  return el;
}

export function polygonsToGeoJSON(polys: Polygon[]): GeoJSON.Feature<GeoJSON.MultiPolygon> {
  const coordinates = polys.map((poly) =>
    poly.map((ring) => {
      const pts: number[][] = [];
      for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
      pts.push(pts[0]);
      return pts;
    }),
  );
  return { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates } };
}

/** Shift a longitude by ±360 so that it lies closest to ``ref`` (keeps fitBounds tight). */
export function nearLon(lon: number, ref: number): number {
  while (lon - ref > 180) lon -= 360;
  while (lon - ref < -180) lon += 360;
  return lon;
}

/** Zoom at which the globe fills ~115 % of the shorter side (MapLibre globe ≈ 161 px at z0). */
export function globeZoom(el: HTMLElement): number {
  const side = Math.min(el.clientWidth || 360, el.clientHeight || 360);
  return Math.max(0, Math.log2((1.15 * side) / 161));
}

export class GameMap {
  readonly map: maplibregl.Map;
  private guessMarker: maplibregl.Marker | null = null;
  private answerMarker: maplibregl.Marker | null = null;
  private onPick: ((p: LonLat) => void) | null = null;
  private ready: Promise<void>;

  constructor(container: HTMLElement, opts: { interactive?: boolean } = {}) {
    ensureProtocol();
    this.map = new maplibregl.Map({
      container,
      style: buildStyle(isDark() ? DARK : LIGHT),
      center: [12, 22],
      zoom: globeZoom(container),
      minZoom: 0,
      maxZoom: 9,
      attributionControl: false,
      interactive: opts.interactive ?? true,
      dragRotate: false,
      pitchWithRotate: false,
      renderWorldCopies: true,
    });
    this.map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
    // ?demo exposes the map so scripts/record-demo.cjs can aim guesses at exact coordinates.
    if (new URLSearchParams(location.search).has('demo')) {
      (window as unknown as { demoMap?: maplibregl.Map }).demoMap = this.map;
    }
    this.map.touchZoomRotate.disableRotation();
    this.map.keyboard.disableRotation();
    this.ready = new Promise((resolve) =>
      this.map.once('load', () => {
        container.dataset.ready = 'true';
        resolve();
      }),
    );
    this.map.on('click', (e) => {
      if (!this.onPick || container.dataset.ready !== 'true') return;
      if (!Number.isFinite(e.lngLat.lng) || !Number.isFinite(e.lngLat.lat)) return; // off the globe
      const p: LonLat = [e.lngLat.wrap().lng, e.lngLat.lat];
      this.setGuess(p);
      this.onPick(p);
    });
    void this.ready.then(() => this.addOverlays());
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  private addOverlays(): void {
    const m = this.map;
    const accent = '#c44034'; // the district is red, as in the shape clue
    m.addSource('answer', { type: 'geojson', data: EMPTY });
    m.addSource('miss', { type: 'geojson', data: EMPTY });
    m.addLayer({ id: 'answer-fill', type: 'fill', source: 'answer', paint: { 'fill-color': accent, 'fill-opacity': 0.35 } });
    m.addLayer({ id: 'answer-line', type: 'line', source: 'answer', paint: { 'line-color': accent, 'line-width': 2 } });
    m.addLayer({
      id: 'miss-line',
      type: 'line',
      source: 'miss',
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': isDark() ? '#eceee8' : '#15191b', 'line-width': 2, 'line-dasharray': [1, 2] },
    });
  }

  setTheme(): void {
    this.map.setStyle(buildStyle(isDark() ? DARK : LIGHT));
    this.map.once('style.load', () => this.addOverlays());
  }

  /** Turn on tap-to-guess. */
  enableGuessing(cb: (p: LonLat) => void): void {
    this.onPick = cb;
    this.map.getCanvas().style.cursor = 'crosshair';
  }

  disableGuessing(): void {
    this.onPick = null;
    this.map.getCanvas().style.cursor = '';
  }

  setGuess(p: LonLat | null): void {
    if (!p) {
      this.guessMarker?.remove();
      this.guessMarker = null;
      return;
    }
    if (!this.guessMarker) {
      this.guessMarker = new maplibregl.Marker({ element: pinElement('guess'), anchor: 'bottom' });
      this.guessMarker.setLngLat(p).addTo(this.map);
    } else {
      this.guessMarker.setLngLat(p);
    }
  }

  async showResult(guess: LonLat, rings: Polygon[], bbox: [number, number, number, number], nearest: LonLat, inside: boolean, centre: LonLat): Promise<void> {
    await this.ready;
    this.disableGuessing();
    this.setGuess(guess);
    this.answerMarker?.remove();
    this.answerMarker = new maplibregl.Marker({ element: pinElement('answer'), anchor: 'bottom' }).setLngLat(centre).addTo(this.map);
    (this.map.getSource('answer') as GeoJSONSource).setData(polygonsToGeoJSON(rings));
    const line: GeoJSON.Feature = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: inside ? [] : greatCircle(guess, nearest) },
    };
    (this.map.getSource('miss') as GeoJSONSource).setData(inside ? EMPTY : line);
    const cx = (bbox[0] + bbox[2]) / 2;
    const gx = nearLon(guess[0], cx);
    const pts = inside ? [] : greatCircle(guess, nearest).map(([x, y]) => [nearLon(x, cx), y]);
    const xs = [bbox[0], bbox[2], gx, ...pts.map((p) => p[0])];
    const ys = [bbox[1], bbox[3], guess[1], ...pts.map((p) => p[1])];
    const bounds: LngLatBoundsLike = [
      [Math.min(...xs), Math.max(-80, Math.min(...ys))],
      [Math.max(...xs), Math.min(80, Math.max(...ys))],
    ];
    const pad = Math.min(60, this.map.getContainer().clientWidth / 8);
    this.map.fitBounds(bounds, { padding: pad, maxZoom: 7, duration: 1400 });
  }

  async reset(): Promise<void> {
    await this.ready;
    (this.map.getSource('answer') as GeoJSONSource).setData(EMPTY);
    (this.map.getSource('miss') as GeoJSONSource).setData(EMPTY);
    this.setGuess(null);
    this.answerMarker?.remove();
    this.answerMarker = null;
    this.map.easeTo({ zoom: globeZoom(this.map.getContainer()), duration: 800 });
  }

  resize(): void {
    this.map.resize();
  }

  destroy(): void {
    this.map.remove();
  }
}
