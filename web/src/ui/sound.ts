/** Small synthesized sound effects (WebAudio). Off by default; no audio files to download. */
let ctx: AudioContext | null = null;
let enabled = false;

export function setSound(on: boolean): void {
  enabled = on;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.08): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = ctx.currentTime + start;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export type Sfx = 'reveal' | 'pin' | 'good' | 'ok' | 'bad' | 'finish';

export function play(sfx: Sfx): void {
  if (!enabled) return;
  try {
    ctx ??= new AudioContext();
  } catch (err) {
    console.warn('unmapped: audio unavailable', err);
    enabled = false;
    return;
  }
  switch (sfx) {
    case 'reveal':
      tone(520, 0, 0.12, 'triangle');
      tone(780, 0.06, 0.14, 'triangle', 0.05);
      break;
    case 'pin':
      tone(300, 0, 0.09, 'square', 0.04);
      break;
    case 'good':
      [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.25));
      break;
    case 'ok':
      [523, 659].forEach((f, i) => tone(f, i * 0.1, 0.22));
      break;
    case 'bad':
      tone(330, 0, 0.18, 'sine');
      tone(262, 0.14, 0.3, 'sine');
      break;
    case 'finish':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35));
      break;
  }
}
