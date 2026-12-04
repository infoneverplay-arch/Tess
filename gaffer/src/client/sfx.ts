// Tiny synthesized sounds (no audio files). Starts after the first tap, as browsers require.
import { storage } from './ui';

let ctx: AudioContext | null = null;
let muted = storage.get('gaffer-mute') === '1';

const ac = () => {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const tone = (freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number) => {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
};

const buzz = () => {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* ignore */
  }
};

export const sfx = {
  place() {
    tone(320, 0.07, 'triangle', 0.18, 0, 180);
    buzz();
  },
  lit(i: number) {
    tone(660 * Math.pow(1.122, i), 0.18, 'sine', 0.12);
  },
  deny() {
    tone(140, 0.14, 'square', 0.06);
  },
  wrap() {
    // clapper clack then a warm chord
    tone(900, 0.04, 'square', 0.12, 0, 300);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.09, 0.12 + i * 0.07));
  },
  isMuted: () => muted,
  toggle() {
    muted = !muted;
    storage.set('gaffer-mute', muted ? '1' : '0');
    return muted;
  },
};
