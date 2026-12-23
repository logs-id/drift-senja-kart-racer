// Drift Senja — shared constants and the starting grid of racers.
// Everything the other modules need to agree on lives here so tuning the
// race (laps, speeds, colours) is a one-file job.

export const W = 1280;
export const H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per red/white rumble stripe
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // focal depth of the projection
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 110;        // segments drawn ahead of the player
export const FOG_DENSITY = 4.2;

export const MAX_SPEED = SEG_LEN * 60;        // 12_000 units/s at full tilt
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED / 1.1;
export const COAST = -MAX_SPEED / 6;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const OFFROAD_DECEL = -MAX_SPEED / 1.4;
export const CENTRIFUGAL = 0.31;
export const TOTAL_LAPS = 3;

// Item kinds the glowing boxes can hand out, with HUD labels and colours.
export const ITEMS = {
  turbo:  { label: 'TURBO',        icon: '🔥', color: '#ff7a1a', hint: 'SPACE: semburan api!' },
  star:   { label: 'BINTANG',      icon: '⭐', color: '#ffd23f', hint: 'SPACE: tak terkalahkan!' },
  shield: { label: 'PERISAI',      icon: '🛡️', color: '#38b6ff', hint: 'SPACE: tameng aktif' },
  peel:   { label: 'KULIT MANGGA', icon: '🥭', color: '#ffb703', hint: 'SPACE: jatuhkan di belakang' },
};
export const ITEM_KINDS = Object.keys(ITEMS);

// The eight racers. The player is "Kamu" in sunset orange; the seven rivals
// each get a body colour, a helmet colour and a base pace (fraction of the
// player's top speed) that the AI then wobbles around.
export const RACERS = [
  { name: 'Kamu',  body: '#ff6b1a', helmet: '#fff3e0', pace: 1.0,   player: true },
  { name: 'Raka',  body: '#e63946', helmet: '#ffe8ec', pace: 0.984 },
  { name: 'Sinta', body: '#8338ec', helmet: '#f3e8ff', pace: 0.974 },
  { name: 'Bimo',  body: '#118ab2', helmet: '#e0f7ff', pace: 0.964 },
  { name: 'Dewi',  body: '#06d6a0', helmet: '#e6fff7', pace: 0.954 },
  { name: 'Agus',  body: '#ffd23f', helmet: '#5a4300', pace: 0.944 },
  { name: 'Maya',  body: '#ff5d8f', helmet: '#fff0f5', pace: 0.934 },
  { name: 'Joko',  body: '#4cc9f0', helmet: '#e8fbff', pace: 0.924 },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (pct / 2);
  const min1 = x1 - (w1 * half), max1 = x1 + (w1 * half);
  const min2 = x2 - (w2 * half), max2 = x2 + (w2 * half);
  return !(max1 < min2 || min1 > max2);
};
// Exponential fog factor for a segment n steps ahead.
export const fogFactor = (n, density = FOG_DENSITY) =>
  1 / Math.pow(Math.E, (n / DRAW_DIST) * (n / DRAW_DIST) * density);
// Deterministic little RNG so scenery and shot scenes are stable.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const fmtTime = (t) => {
  if (!isFinite(t) || t == null) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
};
