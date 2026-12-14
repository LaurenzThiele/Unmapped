/** Human-facing descriptions and legends for the seven clue types. Never place-specific. */
export interface ClueMeta {
  key: string;
  title: string;
  hint: string;
  legend?: { colour: string; label: string }[];
  ramp?: { gradient: string; low: string; high: string };
}

export const CLUES: ClueMeta[] = [
  {
    key: 'climate',
    title: 'Climate',
    hint: 'Monthly temperature (line) and rainfall (bars), January to December.',
  },
  {
    key: 'landcover',
    title: 'Land cover',
    hint: 'What covers the ground inside the district, as a mosaic of satellite land-cover classes.',
    legend: [
      { colour: 'rgb(46,110,64)', label: 'Forest' },
      { colour: 'rgb(150,160,80)', label: 'Shrubs' },
      { colour: 'rgb(190,200,110)', label: 'Grass' },
      { colour: 'rgb(232,196,90)', label: 'Cropland' },
      { colour: 'rgb(196,64,52)', label: 'Built-up' },
      { colour: 'rgb(214,196,160)', label: 'Bare' },
      { colour: 'rgb(240,244,248)', label: 'Snow/ice' },
      { colour: 'rgb(62,120,178)', label: 'Water' },
      { colour: 'rgb(84,160,150)', label: 'Wetland' },
      { colour: 'rgb(30,120,100)', label: 'Mangrove' },
    ],
  },
  {
    key: 'terrain',
    title: 'Terrain',
    hint: 'Shaded relief, coloured by height above sea level. North is up.',
    ramp: {
      gradient:
        'linear-gradient(90deg, rgb(128,160,112), rgb(168,186,124) 12%, rgb(214,204,146) 25%, rgb(200,164,112) 42%, rgb(166,124,92) 60%, rgb(150,140,134) 75%, rgb(226,224,222))',
      low: '0 m',
      high: '4,500 m+',
    },
  },
  {
    key: 'lights',
    title: 'Night lights',
    hint: 'Satellite view of light at night: towns, roads, industry, gas flares.',
    ramp: {
      gradient: 'linear-gradient(90deg, rgb(11,16,28), rgb(24,36,74) 18%, rgb(122,74,48) 38%, rgb(236,150,50) 60%, rgb(255,220,120) 82%, rgb(255,252,230))',
      low: 'dark',
      high: 'bright',
    },
  },
  {
    key: 'roads',
    title: 'Roads',
    hint: 'The road and rail network from OpenStreetMap, without names.',
    legend: [
      { colour: '#c8553d', label: 'Motorway' },
      { colour: '#1f2a2e', label: 'Main road' },
      { colour: '#5a6264', label: 'Minor road' },
      { colour: '#2e6b6b', label: 'Railway' },
    ],
  },
  {
    key: 'names',
    title: 'Place names',
    hint: 'The largest places, written as locals write them. Bigger text means a bigger place.',
  },
  {
    key: 'silhouette',
    title: 'Shape',
    hint: 'The district (red) among its neighbouring districts, with a scale bar. Shaded land is another country; blue is sea.',
  },
];
