import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

export interface MapPalette {
  ocean: string;
  land: string;
  forest: string;
  grass: string;
  barren: string;
  ice: string;
  border: string;
  region: string;
  label: string;
  labelHalo: string;
  city: string;
}

export const LIGHT: MapPalette = {
  ocean: '#d3e1ea',
  land: '#f1f0e9',
  forest: '#e1e8d7',
  grass: '#eaece0',
  barren: '#efebe0',
  ice: '#fbfbf9',
  border: '#8d918c',
  region: '#d3d5cd',
  label: '#3a4246',
  labelHalo: '#f1f0e9',
  city: '#5b6266',
};

export const DARK: MapPalette = {
  ocean: '#0f1416',
  land: '#272d30',
  forest: '#25322a',
  grass: '#2a3131',
  barren: '#303437',
  ice: '#3d4548',
  border: '#8f989c',
  region: '#3a4246',
  label: '#d5dadb',
  labelHalo: '#141819',
  city: '#a3abaf',
};

const BASE = import.meta.env.BASE_URL;

export function basemapUrl(): string {
  return `pmtiles://${location.origin}${BASE}basemap/world.pmtiles`;
}

const nameEn: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name']];

export function buildStyle(p: MapPalette): StyleSpecification {
  return {
    version: 8,
    projection: { type: 'globe' },
    glyphs: `${location.origin}${BASE}fonts/{fontstack}/{range}.pbf`,
    sources: {
      base: {
        type: 'vector',
        url: basemapUrl(),
        attribution:
          '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>',
      },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': p.ocean } },
      { id: 'earth', type: 'fill', source: 'base', 'source-layer': 'earth', paint: { 'fill-color': p.land } },
      {
        id: 'landcover',
        type: 'fill',
        source: 'base',
        'source-layer': 'landcover',
        paint: {
          'fill-color': [
            'match',
            ['get', 'kind'],
            ['forest', 'wood'],
            p.forest,
            ['grassland', 'scrub', 'farmland'],
            p.grass,
            ['barren', 'sand'],
            p.barren,
            'glacier',
            p.ice,
            p.land,
          ],
          'fill-opacity': 0.9,
        },
      },
      { id: 'water', type: 'fill', source: 'base', 'source-layer': 'water', paint: { 'fill-color': p.ocean } },
      {
        id: 'regions',
        type: 'line',
        source: 'base',
        'source-layer': 'boundaries',
        minzoom: 3,
        filter: ['==', ['get', 'kind'], 'region'],
        paint: { 'line-color': p.region, 'line-width': 0.6 },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'base',
        'source-layer': 'boundaries',
        filter: ['==', ['get', 'kind'], 'country'],
        paint: {
          'line-color': p.border,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 5, 1.2],
          'line-dasharray': ['case', ['==', ['get', 'disputed'], 1], ['literal', [2, 2]], ['literal', [1, 0]]],
        },
      },
      {
        id: 'cities',
        type: 'symbol',
        source: 'base',
        'source-layer': 'places',
        minzoom: 3,
        filter: ['all', ['==', ['get', 'kind'], 'locality'], ['<=', ['get', 'min_zoom'], ['+', ['zoom'], 0.5]]],
        layout: {
          'text-field': nameEn,
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-max-width': 8,
        },
        paint: { 'text-color': p.city, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.2 },
      },
      {
        id: 'countries',
        type: 'symbol',
        source: 'base',
        'source-layer': 'places',
        minzoom: 1.5,
        filter: ['==', ['get', 'kind'], 'country'],
        layout: {
          'text-field': nameEn,
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 5, 14],
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.08,
          'text-max-width': 7,
        },
        paint: { 'text-color': p.label, 'text-halo-color': p.labelHalo, 'text-halo-width': 1.4 },
      },
    ],
  };
}
