/**
 * Clue illustrations, drawn as SVG from the small specs in content/clues.json. Text is drawn
 * from build-time outlines (src/generated/outlines.json, made by scripts/outline-text.mjs),
 * so every script looks the same on every device.
 */
import outlines from '../generated/outlines.json';
import type { LineSpec, PlateStrip, Visual } from '../game/content';

const OUTLINES = outlines as Record<string, { d: string; w: number }>;
export const VIEW = { w: 400, h: 260 };

const INK = '#15191b';

/** Outlined text, centred on x (or left/right aligned), baseline at y; shrinks to maxW. */
export function text(
  role: 'sign' | 'plate' | 'label',
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  opts: { anchor?: 'middle' | 'start' | 'end'; maxW?: number } = {},
): string {
  const o = OUTLINES[`${role}|${s}`];
  if (!o) throw new Error(`missing outline for ${role}|${s}: run \`make content\``);
  let k = size / 1000;
  if (opts.maxW && o.w * k > opts.maxW) k = opts.maxW / o.w;
  const w = o.w * k;
  const x0 = opts.anchor === 'start' ? x : opts.anchor === 'end' ? x - w : x - w / 2;
  return `<path fill="${fill}" transform="translate(${x0.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})" d="${o.d}"/>`;
}

const svg = (body: string, label: string): string =>
  `<svg class="clue-svg" viewBox="0 0 ${VIEW.w} ${VIEW.h}" role="img" aria-label="${label}">${body}</svg>`;

// ------------------------------------------------------------------ plates

function euStars(cx: number, cy: number, r: number): string {
  let out = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    out += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="1.6" fill="#ffd617"/>`;
  }
  return out;
}

function stripFlag(kind: PlateStrip['flag'], x: number, y: number, w: number, h: number): string {
  if (kind === 'ua') return `<rect x="${x}" y="${y}" width="${w}" height="${h / 2}" fill="#0057b8"/><rect x="${x}" y="${y + h / 2}" width="${w}" height="${h / 2}" fill="#ffd700"/>`;
  if (kind === 'il')
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/><rect x="${x}" y="${y + h * 0.15}" width="${w}" height="${h * 0.12}" fill="#0038b8"/><rect x="${x}" y="${y + h * 0.73}" width="${w}" height="${h * 0.12}" fill="#0038b8"/>`;
  if (kind === 'no')
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ba0c2f"/><rect x="${x + w * 0.27}" y="${y}" width="${w * 0.25}" height="${h}" fill="#fff"/><rect x="${x}" y="${y + h * 0.37}" width="${w}" height="${h * 0.26}" fill="#fff"/><rect x="${x + w * 0.33}" y="${y}" width="${w * 0.13}" height="${h}" fill="#00205b"/><rect x="${x}" y="${y + h * 0.43}" width="${w}" height="${h * 0.14}" fill="#00205b"/>`;
  return '';
}

function sideStrip(s: PlateStrip, x: number, y: number, w: number, h: number, rounded: 'l' | 'r'): string {
  const r = 7;
  const path =
    rounded === 'l'
      ? `M${x + r},${y}H${x + w}V${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`
      : `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
  let out = `<path d="${path}" fill="${s.color}"/>`;
  if (s.eu) out += euStars(x + w / 2, y + h * 0.36, w * 0.28);
  if (s.flag) out += stripFlag(s.flag, x + w * 0.2, y + h * 0.16, w * 0.6, h * 0.34);
  if (s.label) out += text('label', s.label, x + w / 2, y + h * 0.86, 17, s.flag === 'il' || s.color === '#f2c500' ? INK : '#fff', { maxW: w - 6 });
  return out;
}

function plate(v: Extract<Visual, { kind: 'plate' }>): string {
  const fg = v.textColor ?? INK;
  if (v.shape === 'short') {
    const W = 230, H = 124, x = (VIEW.w - W) / 2, y = (VIEW.h - H) / 2;
    return (
      `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10" fill="${v.bg}" stroke="${INK}" stroke-width="3"/>` +
      (v.header ? text('plate', v.header, VIEW.w / 2, y + 36, 30, fg) : '') +
      (v.kana ? text('plate', v.kana, x + 34, y + 96, 34, fg) : '') +
      text('plate', v.text, VIEW.w / 2 + 16, y + 108, 74, fg, { maxW: W - 80 })
    );
  }
  const W = 350, H = v.top ? 96 : 80, x = (VIEW.w - W) / 2, y = (VIEW.h - H) / 2;
  let body = `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="${v.bg}"/>`;
  if (v.bars) body += `<rect x="${x + 2}" y="${y + 4}" width="${W - 4}" height="5" fill="${v.bars}"/><rect x="${x + 2}" y="${y + H - 9}" width="${W - 4}" height="5" fill="${v.bars}"/>`;
  let tx0 = x + 10, tx1 = x + W - 10;
  const top = v.top ? 20 : 0;
  if (v.top) {
    body += `<path d="M${x + 8},${y}H${x + W - 8}A8,8 0 0 1 ${x + W},${y + 8}V${y + top}H${x}V${y + 8}A8,8 0 0 1 ${x + 8},${y}Z" fill="${v.top.color}"/>`;
    if (v.top.label) body += text('label', v.top.label, VIEW.w / 2, y + 15, 14, '#fff');
  }
  if (v.left) {
    body += sideStrip(v.left, x, y, 36, H, 'l');
    tx0 = x + 44;
  }
  if (v.right) {
    body += sideStrip(v.right, x + W - 36, y, 36, H, 'r');
    tx1 = x + W - 44;
  }
  if (v.regionBox) {
    const bx = x + W - 76;
    body += `<line x1="${bx}" y1="${y + 4}" x2="${bx}" y2="${y + H - 4}" stroke="${INK}" stroke-width="2.5"/>`;
    body += text('plate', v.regionBox.code, bx + 38, y + 46, 40, fg);
    body += text('label', v.regionBox.suffix, bx + 28, y + H - 10, 15, fg);
    body += `<rect x="${bx + 50}" y="${y + H - 24}" width="18" height="15" fill="#fff" stroke="${INK}" stroke-width="0.8"/><rect x="${bx + 50}" y="${y + H - 19}" width="18" height="5" fill="#0039a6"/><rect x="${bx + 50}" y="${y + H - 14}" width="18" height="5" fill="#d52b1e"/>`;
    tx1 = bx - 6;
  }
  const mid = (tx0 + tx1) / 2;
  body += text('plate', v.text, mid, y + top + (H - top) / 2 + 22, 62, fg, { maxW: tx1 - tx0 - 8 });
  // the outline goes last so strips sit inside it
  body += `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="none" stroke="${v.frame ?? INK}" stroke-width="${v.frame ? 5 : 3}"/>`;
  return body;
}

// ------------------------------------------------------------------ signs

function signSymbol(sym: string | undefined, cx: number, cy: number, s: number, color: string): string {
  if (sym === 'exclaim') return `<rect x="${cx - 6 * s}" y="${cy - 30 * s}" width="${12 * s}" height="${40 * s}" rx="${5 * s}" fill="${color}"/><circle cx="${cx}" cy="${cy + 24 * s}" r="${7 * s}" fill="${color}"/>`;
  if (sym === 'curve')
    return `<path d="M${cx - 14 * s},${cy + 34 * s} V${cy} Q${cx - 14 * s},${cy - 18 * s} ${cx + 6 * s},${cy - 18 * s}" fill="none" stroke="${color}" stroke-width="${10 * s}" stroke-linecap="round"/><path d="M${cx + 2 * s},${cy - 34 * s} L${cx + 26 * s},${cy - 18 * s} L${cx + 2 * s},${cy - 2 * s}Z" fill="${color}"/>`;
  if (sym === 'hand') {
    let f = '';
    [-21, -7, 7, 21].forEach((dx, i) => {
      const h = [34, 42, 40, 32][i];
      f += `<rect x="${cx + dx * s - 6 * s}" y="${cy - h * s}" width="${12 * s}" height="${(h + 10) * s}" rx="${6 * s}" fill="${color}"/>`;
    });
    return f + `<rect x="${cx - 27 * s}" y="${cy - 6 * s}" width="${54 * s}" height="${46 * s}" rx="${16 * s}" fill="${color}"/><rect x="${cx + 22 * s}" y="${cy - 2 * s}" width="${12 * s}" height="${30 * s}" rx="${6 * s}" transform="rotate(-35 ${cx + 28 * s} ${cy + 13 * s})" fill="${color}"/>`;
  }
  return '';
}

function polygon(n: number, cx: number, cy: number, r: number, rot: number): string {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function sign(v: Extract<Visual, { kind: 'sign' }>): string {
  const cx = VIEW.w / 2;
  let body = `<rect x="${cx - 5}" y="120" width="10" height="140" fill="#8d9499"/>`;
  if (v.shape === 'triangle') {
    const cy = 112;
    body += `<polygon points="${polygon(3, cx, cy, 104, -Math.PI / 2)}" fill="${v.border}" stroke="${v.border}" stroke-width="14" stroke-linejoin="round"/>`;
    body += `<polygon points="${polygon(3, cx, cy, 70, -Math.PI / 2)}" fill="${v.bg}" stroke="${v.bg}" stroke-width="10" stroke-linejoin="round"/>`;
    body += signSymbol(v.symbol, cx, cy + 14, 1, INK);
  } else if (v.shape === 'inverted-triangle') {
    const cy = 100;
    body += `<polygon points="${polygon(3, cx, cy, 104, Math.PI / 2)}" fill="${v.border}" stroke="${v.border}" stroke-width="14" stroke-linejoin="round"/>`;
    body += `<polygon points="${polygon(3, cx, cy, v.text2 ? 76 : 88, Math.PI / 2)}" fill="${v.bg}" stroke="${v.bg}" stroke-width="8" stroke-linejoin="round"/>`;
    if (v.text) body += text('sign', v.text, cx, cy - (v.text2 ? 12 : 8), v.text2 ? 26 : 40, v.fg ?? '#fff', { maxW: v.text2 ? 104 : 120 });
    if (v.text2) body += text('sign', v.text2, cx, cy + 16, 22, v.fg ?? '#fff', { maxW: 64 });
  } else if (v.shape === 'rect') {
    const rows = v.rows ?? [];
    const W = 196, H = 40 + rows.reduce((t, r) => t + r.size * 1.1, 0), x = cx - W / 2, y = Math.max(8, 122 - H / 2);
    body += `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10" fill="${v.bg}"/>`;
    body += `<rect x="${x + 6}" y="${y + 6}" width="${W - 12}" height="${H - 12}" rx="6" fill="none" stroke="${v.border}" stroke-width="4"/>`;
    let by = y + 20;
    for (const r of rows) {
      by += r.size * 1.1;
      body += text('sign', r.text, cx, by - r.size * 0.22, r.size, v.fg ?? INK, { maxW: W - 36 });
    }
  } else if (v.shape === 'diamond') {
    const cy = 116;
    body += `<polygon points="${polygon(4, cx, cy, 106, 0)}" fill="${v.bg}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    body += `<polygon points="${polygon(4, cx, cy, 96, 0)}" fill="none" stroke="${v.border}" stroke-width="4" stroke-linejoin="round"/>`;
    body += signSymbol(v.symbol, cx, cy, 1.2, INK);
  } else {
    const cy = 116;
    body += `<polygon points="${polygon(8, cx, cy, 104, Math.PI / 8)}" fill="${v.border}"/>`;
    body += `<polygon points="${polygon(8, cx, cy, 94, Math.PI / 8)}" fill="${v.bg}"/>`;
    if (v.text) body += text('sign', v.text, cx, cy + 20, 58, v.border, { maxW: 150 });
    else body += signSymbol(v.symbol, cx, cy + 4, 1.25, '#fff');
  }
  return body;
}

// ------------------------------------------------------------------ roads

const LINE: Record<string, string> = { white: '#f4f4ee', yellow: '#f2c230' };

function car(x: number, y: number, up: boolean, color: string): string {
  const w = 34, h = 58;
  const front = up ? y : y + h;
  const dir = up ? 1 : -1;
  return (
    `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="9" fill="${color}"/>` +
    `<rect x="${x - w / 2 + 5}" y="${front + dir * 12 - (up ? 0 : 12)}" width="${w - 10}" height="12" rx="3" fill="#cfe3ee"/>` +
    `<circle cx="${x - 10}" cy="${front + dir * 3}" r="3" fill="#fff6c9"/><circle cx="${x + 10}" cy="${front + dir * 3}" r="3" fill="#fff6c9"/>`
  );
}

/** One painted line, centred on x, in the given style. */
function line(spec: LineSpec, x: number): string {
  if (spec === 'none') return '';
  const [col, ...rest] = spec.split('-');
  const style = rest.join('-');
  const fill = LINE[col];
  const solid = (cx: number): string => `<rect x="${cx - 3}" y="0" width="6" height="${VIEW.h}" fill="${fill}"/>`;
  const dashes = (cx: number, dash: number, gap: number): string => {
    let out = '';
    for (let y = -10; y < VIEW.h; y += dash + gap) out += `<rect x="${cx - 3}" y="${y}" width="6" height="${dash}" fill="${fill}"/>`;
    return out;
  };
  switch (style) {
    case 'solid':
      return solid(x);
    case 'short':
      return dashes(x, 14, 34);
    case 'long':
      return dashes(x, 60, 14);
    case 'double':
      return solid(x - 6) + solid(x + 6);
    case 'double-dashed':
      return dashes(x - 6, 30, 22) + dashes(x + 6, 30, 22);
    case 'dashed-solid':
      return dashes(x - 6, 30, 22) + solid(x + 6);
    case 'solid-dashed':
      return solid(x - 6) + dashes(x + 6, 30, 22);
    default:
      return dashes(x, 30, 22);
  }
}

function road(v: Extract<Visual, { kind: 'road' }>): string {
  const cx = VIEW.w / 2, rw = 220, x0 = cx - rw / 2, x1 = cx + rw / 2;
  let body = `<rect width="${VIEW.w}" height="${VIEW.h}" fill="${v.ground ?? '#b9c39a'}"/><rect x="${x0 - 12}" y="0" width="${rw + 24}" height="${VIEW.h}" fill="#6f7466"/><rect x="${x0}" y="0" width="${rw}" height="${VIEW.h}" fill="#474c50"/>`;
  if (v.kerb) {
    for (let i = 0, y = 0; y < VIEW.h; i++, y += 22) {
      const c = v.kerb[i % 2];
      body += `<rect x="${x0 - 12}" y="${y}" width="12" height="22" fill="${c}"/><rect x="${x1}" y="${y}" width="12" height="22" fill="${c}"/>`;
    }
  }
  body += line(v.edgeLeft ?? v.edge, x0 + 10) + line(v.edgeRight ?? v.edge, x1 - 10);
  body += line(v.centre, cx);
  const upLane = v.side === 'left' ? cx - rw / 4 : cx + rw / 4;
  const downLane = v.side === 'left' ? cx + rw / 4 : cx - rw / 4;
  if (v.text) {
    // one or two lines ("\n"), read from the bottom of the picture like real road paint
    const lines = v.text.split('\n');
    lines.forEach((t, i) => {
      body += text('sign', t, upLane, 236 - (lines.length - 1 - i) * 28, 22, LINE.white, { maxW: rw / 2 - 24 });
    });
  }
  if (v.cars) {
    // Traffic moving up the picture uses the lane on its own side.
    body += car(upLane, v.text ? 110 : 150, true, '#c44034') + car(downLane, 30, false, '#3e78b2');
  }
  return body;
}

// ------------------------------------------------------------------ script signs and bollards

function script(v: Extract<Visual, { kind: 'script' }>): string {
  const two = v.lines.length > 1;
  const W = 340, H = two ? 130 : 96, x = (VIEW.w - W) / 2, y = (VIEW.h - H) / 2;
  let body = `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10" fill="#fbfbf7" stroke="${INK}" stroke-width="3"/><rect x="${x + 7}" y="${y + 7}" width="${W - 14}" height="${H - 14}" rx="6" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
  body += text('sign', v.lines[0], VIEW.w / 2, y + (two ? 66 : 64), 46, INK, { maxW: W - 40 });
  if (two) body += text('sign', v.lines[1], VIEW.w / 2, y + 108, 24, '#4c555a', { maxW: W - 40 });
  return body;
}

function bollard(v: Extract<Visual, { kind: 'bollard' }>): string {
  const cx = VIEW.w / 2, w = 54, top = 40, bottom = 236, h = bottom - top;
  const l = cx - w / 2, r = cx + w / 2;
  const shape = v.shape ?? 'round';
  // the outline of the post; "slant" drops towards the left (the road side)
  const outline =
    shape === 'flat'
      ? `M${l},${bottom}V${top}H${r}V${bottom}`
      : shape === 'slant'
        ? `M${l},${bottom}V${top + 22}L${r},${top}V${bottom}`
        : shape === 'point'
          ? `M${l},${bottom}V${top + 18}L${cx},${top}L${r},${top + 18}V${bottom}`
          : `M${l},${bottom}V${top + 12}Q${l},${top} ${cx},${top}Q${r},${top} ${r},${top + 12}V${bottom}`;
  const tilt = shape === 'slant' ? 22 : 0;
  const band = (y: number, height: number, slant: boolean | undefined, fill: string): string => {
    const d = slant ? tilt || 14 : 0;
    return `<path d="M${l},${y + d}L${r},${y}V${y + height}L${l},${y + height + d}Z" fill="${fill}"/>`;
  };
  let body = `<rect y="${bottom - 6}" width="${VIEW.w}" height="${VIEW.h - bottom + 6}" fill="#b9c39a"/>`;
  body += `<clipPath id="bol"><path d="${outline}Z"/></clipPath>`;
  body += `<g clip-path="url(#bol)"><rect x="${l}" y="${top}" width="${w}" height="${h}" fill="${v.body}"/>`;
  if (v.cap) body += band(top - 2, h * 0.1 + 2 + tilt, false, v.cap);
  for (const b of v.bands) body += band(top + h * b.top, h * b.height, b.slant, b.color);
  for (const rf of v.reflectors ?? []) {
    const y = top + h * rf.y;
    if (rf.shape === 'rect') body += `<rect x="${cx - 9}" y="${y - 16}" width="18" height="32" rx="2" fill="${rf.color}"/>`;
    else if (rf.shape === 'circle') body += `<circle cx="${cx}" cy="${y}" r="10" fill="${rf.color}"/>`;
    else if (rf.shape === 'dots') body += `<circle cx="${cx}" cy="${y - 12}" r="6" fill="${rf.color}"/><circle cx="${cx}" cy="${y + 12}" r="6" fill="${rf.color}"/>`;
    else if (rf.shape === 'stripe') body += `<rect x="${cx - 4}" y="${y - 26}" width="8" height="52" rx="2" fill="${rf.color}"/>`;
    else if (rf.shape === 'diamond') body += `<path d="M${cx},${y - 14}L${cx + 11},${y}L${cx},${y + 14}L${cx - 11},${y}Z" fill="${rf.color}"/>`;
  }
  body += `<rect x="${cx + w / 6}" y="${top}" width="${w / 3}" height="${h}" fill="#000" opacity="0.08"/></g>`;
  body += `<path d="${outline}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  return body;
}

export function renderVisual(v: Visual, label: string): string {
  switch (v.kind) {
    case 'plate':
      return svg(plate(v), label);
    case 'sign':
      return svg(sign(v), label);
    case 'road':
      return svg(road(v), label);
    case 'script':
      return svg(script(v), label);
    case 'bollard':
      return svg(bollard(v), label);
  }
}
