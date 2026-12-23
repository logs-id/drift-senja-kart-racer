// All sound is synthesized with WebAudio — no audio files, no network.
// A little two-oscillator engine whose pitch follows the speed, plus
// one-shot blips for pickups, countdown, crashes and the finish fanfare.

let ctx = null;
let engineOsc = null, engineGain = null, engineOsc2 = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; return; }
  engineOsc = ctx.createOscillator();
  engineOsc2 = ctx.createOscillator();
  engineGain = ctx.createGain();
  engineOsc.type = 'sawtooth';
  engineOsc2.type = 'square';
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  engineOsc.connect(filter); engineOsc2.connect(filter);
  filter.connect(engineGain); engineGain.connect(ctx.destination);
  engineOsc.start(); engineOsc2.start();
}

export function setEngine(speedPct, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const freq = 55 + speedPct * 165;
  engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
  engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
  engineGain.gain.setTargetAtTime(muted || !racing ? 0 : 0.028 + speedPct * 0.03, t, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.15, freq = 1200, when = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  countBeep: (go) => tone(go ? 880 : 440, go ? 0.45 : 0.18, 'square', 0.1),
  pickup: () => { tone(784, 0.1, 'triangle', 0.12); tone(1175, 0.16, 'triangle', 0.12, 0.07); },
  coin: () => { tone(1319, 0.07, 'square', 0.05); tone(1760, 0.14, 'square', 0.05, 0.05); },
  boost: () => { noise(0.5, 0.16, 700); tone(220, 0.45, 'sawtooth', 0.05, 0, 660); },
  crash: () => { noise(0.22, 0.2, 300); tone(90, 0.25, 'sine', 0.18, 0, 45); },
  slip: () => tone(900, 0.4, 'sine', 0.1, 0, 180),
  shield: () => { tone(523, 0.2, 'sine', 0.1); tone(784, 0.3, 'sine', 0.08, 0.08); },
  lap: () => { tone(659, 0.12, 'triangle', 0.12); tone(988, 0.22, 'triangle', 0.12, 0.1); },
  fanfare: () => {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      tone(f, i === 5 ? 0.7 : 0.18, 'triangle', 0.14, i * 0.16));
  },
};

export function toggleMute() {
  muted = !muted;
  if (muted && engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  return muted;
}
