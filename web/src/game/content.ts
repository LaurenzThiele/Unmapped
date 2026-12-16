import raw from '../../../content/clues.json';

export type ClueType = 'script' | 'plate' | 'sign' | 'drive' | 'road' | 'bollard';

export interface PlateStrip {
  color: string;
  label?: string;
  eu?: boolean;
  flag?: 'ua' | 'il';
}

export type Visual =
  | { kind: 'script'; lines: string[] }
  | {
      kind: 'plate';
      bg: string;
      text: string;
      textColor?: string;
      left?: PlateStrip;
      right?: PlateStrip;
      top?: PlateStrip;
      header?: string;
      kana?: string;
      shape?: 'long' | 'short';
      regionBox?: { code: string; suffix: string };
    }
  | {
      kind: 'sign';
      shape: 'triangle' | 'diamond' | 'octagon' | 'inverted-triangle';
      bg: string;
      border: string;
      text?: string;
      symbol?: 'exclaim' | 'curve' | 'hand';
    }
  | {
      kind: 'road';
      side: 'left' | 'right';
      centre: 'white-dashed' | 'yellow-dashed' | 'yellow-double';
      edge: 'white-solid' | 'yellow-solid';
      cars?: boolean;
    }
  | { kind: 'bollard'; body: string; cap: string | null; bands: { top: number; height: number; color: string }[] };

export interface Clue {
  id: string;
  type: ClueType;
  country: string;
  difficulty: 1 | 2 | 3;
  prompt: string;
  visual: Visual;
  tip: string;
  confuse: string;
  distractors: string[];
}

export interface Country {
  name: string;
  continent: string;
  plonkit: string | null;
}

export interface Content {
  version: number;
  countries: Record<string, Country>;
  clues: Clue[];
}

export const CONTENT = raw as unknown as Content;

export const CLUE_TYPE_LABEL: Record<ClueType, string> = {
  script: 'Scripts & languages',
  plate: 'Licence plates',
  sign: 'Road signs',
  drive: 'Driving side',
  road: 'Road lines',
  bollard: 'Bollards',
};

export function clueById(id: string): Clue | undefined {
  return CONTENT.clues.find((c) => c.id === id);
}

export function country(code: string): Country {
  const c = CONTENT.countries[code];
  if (!c) throw new Error(`unknown country ${code}`);
  return c;
}

/** Flag emoji from an ISO 3166-1 alpha-2 code. */
export function flag(code: string): string {
  return String.fromCodePoint(...[...code.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function plonkitUrl(code: string): string | null {
  const slug = CONTENT.countries[code]?.plonkit;
  return slug ? `https://www.plonkit.net/${slug}` : null;
}
