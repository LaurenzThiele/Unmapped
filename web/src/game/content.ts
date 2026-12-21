import raw from '../../../content/clues.json';

export type ClueType = 'script' | 'plate' | 'sign' | 'drive' | 'road' | 'bollard' | 'car' | 'pole' | 'domain' | 'phone' | 'currency' | 'scene';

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
    }
  | {
      /** the Street View camera car, seen from its own camera: the edge of the car at the bottom of the picture */
      kind: 'car';
      body: string;
      /** looking forward over the bonnet (default) or back over the roof */
      view?: 'front' | 'back';
      /** road surface and the land beside it */
      road?: 'paved' | 'dirt';
      land?: string;
      /** roof rack bars across the car */
      rack?: boolean;
      /** a raised air intake (snorkel) at the front corner */
      snorkel?: boolean;
      /** a whip antenna */
      antenna?: boolean;
      /** a strip of tape across the bodywork */
      tape?: string;
      /** a follow car on the road behind (back view) or ahead */
      follow?: string;
      /** the camera mast's shadow or a visible mast pole */
      mast?: boolean;
    }
  | {
      kind: 'pole';
      material: 'wood' | 'concrete' | 'metal';
      /** round post, square post, H-section, two rails with rungs (ladder), or a post with a column of holes */
      section: 'round' | 'square' | 'h' | 'ladder' | 'holes';
      /** cross-arms at the top (0 to 3) */
      arms: number;
      /** insulator colour; none if omitted */
      insulators?: string;
      /** a striped sleeve at the foot of the pole, two alternating colours */
      sleeve?: [string, string];
      /** painted bands; top and height are fractions of the pole's height */
      bands?: { top: number; height: number; color: string }[];
      /** a street lamp on an arm */
      lamp?: boolean;
      /** a transformer drum hanging on the pole */
      transformer?: boolean;
      /** a small plate or tag; y is a fraction of the pole's height */
      tag?: { color: string; y: number };
    }
  /** a shop sign with a web address */
  | { kind: 'domain'; url: string }
  /** a roadside billboard with a phone number */
  | { kind: 'phone'; number: string }
  /** a price board */
  | { kind: 'currency'; price: string }
  /**
   * A photo from Wikimedia Commons, stored in public/photos. Every clue of a type is a photo
   * or none is (the build checks), so a type looks the same on every day.
   */
  | {
      kind: 'photo';
      /** path under public/, e.g. photos/bollard-at.jpg */
      src: string;
      /** author as Commons credits them */
      credit: string;
      /** e.g. "CC BY-SA 4.0" or "Public domain" */
      license: string;
      /** the Commons file page */
      source: string;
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
  /**
   * Narrows the search (a region, a currency union) without naming one country. Daily only:
   * never the first clue of a day, never in practice, where a clue must stand alone.
   */
  narrow?: boolean;
  /** The picture prints the country's name (a plate saying COSTA RICA): shown last in a day. */
  names?: boolean;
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
  car: 'Camera car',
  pole: 'Poles',
  domain: 'Web domains',
  phone: 'Phone numbers',
  currency: 'Currencies',
  scene: 'Scenery',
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
