// The circuit: a loop of road segments ("Sirkuit Pantai Senja") built from
// straights, curves and hills, dressed with palms, lanterns, signs and
// grandstands, and seeded with item boxes, coin lines and boost pads.

import { SEG_LEN, RUMBLE, rng } from './config.js';

export const segments = [];
export let trackLength = 0;
export let minimap = []; // normalised outline points for the HUD map

const lastY = () => (segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y);

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],   // roadside scenery {kind, offset}
    boxes: [],     // item boxes {offset, taken, respawnAt}
    coins: [],     // senja coins {offset, taken}
    pad: 0,        // boost-pad centre offset, or 0 for none (see hasPad)
    hasPad: false,
    peel: null,    // dropped mango peel {offset, owner}
    fog: 0, clip: 0, looped: false,
    color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
  });
}

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

function addRoad(enter, hold, leave, curve, height = 0) {
  const startY = lastY();
  const endY = startY + height * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}
const straight = (n = 25) => addRoad(n, n, n, 0);
const curveRoad = (n, curve, height = 0) => addRoad(n, n, n, curve, height);
const hill = (n, height) => addRoad(n, n, n, 0, height);

function buildRoad() {
  segments.length = 0;
  straight(18);                 // start/finish straight (grid sits here)
  curveRoad(28, 2.2, 6);        // sweeping right up the headland
  hill(22, -8);                 // dip toward the beach
  curveRoad(24, -3.4);          // tight left past the lanterns
  straight(14);
  curveRoad(30, 4.2, 10);       // long climbing right-hander
  curveRoad(20, -2.0, -6);      // S-bend down
  curveRoad(20, 2.6, -4);
  straight(16);                 // harbour straight, item boxes galore
  curveRoad(26, -4.6, 8);       // hairpin left up to the lighthouse
  hill(18, -12);                // plunge back to sea level
  curveRoad(24, 3.0);
  straight(12);
  curveRoad(22, -2.8, 5);
  curveRoad(18, 1.6, -5);       // final kink onto the home straight
  // Close the loop: ease the height back to the start line's level.
  const tail = 24;
  const y0 = lastY();
  for (let n = 0; n < tail; n++) addSegment(0, easeInOut(y0, 0, (n + 1) / tail));
}

function dressScenery() {
  const rand = rng(20261223);
  const kinds = ['palm', 'palm', 'pine', 'lantern', 'rock', 'umbrella', 'sign'];
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    // Grandstands + gantry crowd the start straight.
    if (n < 16 || n > segments.length - 10) {
      if (n % 3 === 0) seg.sprites.push({ kind: 'stand', offset: -3.1 });
      if (n % 3 === 1) seg.sprites.push({ kind: 'stand', offset: 3.1 });
      if (n % 2 === 0) seg.sprites.push({ kind: 'lantern', offset: n % 4 ? -1.45 : 1.45 });
      continue;
    }
    if (n % 4 === 0) seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: -(1.5 + rand() * 2.4) });
    if (n % 4 === 2) seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: 1.5 + rand() * 2.4 });
    if (n % 53 === 0) seg.sprites.push({ kind: 'billboard', offset: rand() < 0.5 ? -2.7 : 2.7 });
  }
  // The lighthouse watches over the hairpin.
  const lightAt = Math.floor(segments.length * 0.62);
  segments[lightAt].sprites.push({ kind: 'lighthouse', offset: -3.4 });
}

function seedPickups() {
  const total = segments.length;
  // Item-box rows: three glowing boxes across the road, roughly every
  // 55 segments, never on the start straight.
  for (let n = 60; n < total - 20; n += 55) {
    for (const offset of [-0.55, 0, 0.55]) {
      segments[n].boxes.push({ offset, taken: false, respawnAt: 0 });
    }
  }
  // Coin lines of five, arcing across the racing line.
  for (let n = 42; n < total - 30; n += 71) {
    for (let i = 0; i < 5; i++) {
      segments[n + i * 2].coins.push({ offset: Math.sin(i / 4 * Math.PI) * 0.7 - 0.35, taken: false });
    }
  }
  // Boost pads on corner exits.
  for (let n = 95; n < total - 20; n += 118) {
    segments[n].hasPad = true;
    segments[n].pad = (n % 3 - 1) * 0.45;
  }
}

// Integrate heading from segment curves to get a top-down outline; the
// loop rarely closes perfectly, so blend the error out along the lap.
function buildMinimap() {
  let heading = 0, x = 0, y = 0;
  const pts = [];
  for (const seg of segments) {
    // Curve steering plus a constant drift so the outline closes into
    // one full loop, the way the circuit itself does.
    heading += seg.curve * 0.004 + (Math.PI * 2) / segments.length;
    x += Math.sin(heading); y -= Math.cos(heading);
    pts.push({ x, y });
  }
  const ex = pts[pts.length - 1].x, ey = pts[pts.length - 1].y;
  pts.forEach((p, i) => {
    const t = i / pts.length;
    p.x -= ex * t; p.y -= ey * t;
  });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  // Normalise each axis on its own so the outline fills the HUD box.
  minimap = pts.map(p => ({
    x: (p.x - minX) / ((maxX - minX) || 1),
    y: (p.y - minY) / ((maxY - minY) || 1),
  }));
}

export function buildTrack() {
  buildRoad();
  dressScenery();
  seedPickups();
  trackLength = segments.length * SEG_LEN;
  buildMinimap();
  return segments;
}

export const findSegment = (z) =>
  segments[Math.floor(z / SEG_LEN) % segments.length];

// Fresh pickups for a new race (boxes/coins back, peels cleared).
export function resetPickups() {
  for (const seg of segments) {
    for (const b of seg.boxes) { b.taken = false; b.respawnAt = 0; }
    for (const c of seg.coins) c.taken = false;
    seg.peel = null;
  }
}
