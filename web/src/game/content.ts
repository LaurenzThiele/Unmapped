import raw from '../../../content/clues.json';

export type ClueType = 'script' | 'plate' | 'sign' | 'drive' | 'road' | 'bollard';

export interface PlateStrip {
  color: string;
  label?: string;
  eu?: boolean;
  flag?: 'ua' | 'il' | 'no';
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
      /** outline colour (Denmark's red frame); black by default */
      frame?: string;
      /** thin bars along the top and bottom edge (Austria's red-white-red) */
      bars?: string;
    }
  | {
      kind: 'sign';
      shape: 'triangle' | 'diamond' | 'octagon' | 'inverted-triangle' | 'rect';
      bg: string;
      border: string;
      text?: string;
      /** a second, smaller line under text (inverted triangle) */
      text2?: string;
      /** text colour where the shape does not imply one */
      fg?: string;
      /** rect signs: lines of text, top to bottom */
      rows?: { text: string; size: number }[];
      symbol?: 'exclaim' | 'curve' | 'hand';
    }
  | {
      kind: 'road';
      side: 'left' | 'right';
      /** a line spec: "<white|yellow>-<style>" or "none"; see LineSpec */
      centre: LineSpec;
      /** both edge lines, unless edgeLeft / edgeRight say otherwise */
      edge: LineSpec;
      edgeLeft?: LineSpec;
      edgeRight?: LineSpec;
      cars?: boolean;
      /** painted kerb stones along both sides, two alternating colours */
      kerb?: [string, string];
      /** colour of the ground beside the road (grass by default) */
      ground?: string;
      /** words painted on the road, in the lane of traffic moving up the picture; "\n" stacks two lines */
      text?: string;
    }
  | {
      kind: 'bollard';
      body: string;
      cap: string | null;
      /** top of the post: rounded (default), flat, slanted towards the road, or pointed */
      shape?: 'round' | 'flat' | 'slant' | 'point';
      /** top and height are fractions of the post's height; slant tilts the band like the top */
      bands: { top: number; height: number; color: string; slant?: boolean }[];
      /** reflectors; y is the centre as a fraction of the post's height */
      reflectors?: { shape: 'rect' | 'circle' | 'dots' | 'stripe' | 'diamond'; color: string; y: number }[];
    };

/**
 * Road line styles: dashed, short (short dashes, long gaps), long (long dashes, short gaps),
 * solid, double (two solid), double-dashed, dashed-solid (dashed on the left as seen from
 * the bottom of the picture, solid on the right), solid-dashed.
 */
export type LineSpec =
  | 'none'
  | `${'white' | 'yellow'}-${'dashed' | 'short' | 'long' | 'solid' | 'double' | 'double-dashed' | 'dashed-solid' | 'solid-dashed'}`;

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
  /** clues in play */
  clues: Clue[];
  /** clues taken out of play, kept so answers saved earlier can still be shown */
  retired: (Clue & { retired: string })[];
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

/** Any clue by id, including retired ones (old saved answers may point at them). */
export function clueById(id: string): Clue | undefined {
  return CONTENT.clues.find((c) => c.id === id) ?? CONTENT.retired.find((c) => c.id === id);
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
