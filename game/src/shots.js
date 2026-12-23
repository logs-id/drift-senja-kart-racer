// Deterministic screenshot scenes (?shot=grid|race|items|finish).
// Each one puts the real game state into a moment worth photographing —
// the starting grid, a lap-2 chase, an item-box approach and the finish —
// and freezes the simulation so the render is stable.

import { SEG_LEN, MAX_SPEED } from './config.js';
import { trackLength } from './track.js';
import { G, GANTRY_Z, resetRace, raceDistance } from './game.js';

const distToGantry = (slotZ) => (GANTRY_Z - slotZ + trackLength) % trackLength;

// Place the player at a given segment on a given lap, then arrange the
// rivals by progress delta (world units ahead of / behind the player).
function place(segmentIndex, lap, rivalDeltas) {
  const worldZ = segmentIndex * SEG_LEN;
  G.travelled = (lap - 1) * trackLength
    + ((worldZ - G.slotZ + trackLength) % trackLength);
  const myProgress = G.travelled - distToGantry(G.slotZ);
  G.rivals.forEach((r, i) => {
    const delta = rivalDeltas[i] ?? -4000 - i * 900;
    r.travelled = myProgress + delta + distToGantry(r.slotZ);
    r.speed = MAX_SPEED * r.def.pace;
    r.offset = [-0.42, 0.38, -0.15, 0.55, -0.55, 0.12, -0.3][i];
  });
  G.lap = lap;
}

export function applyShot(name) {
  resetRace();
  G.message = '';
  if (name === 'grid') {
    G.mode = 'countdown';
    G.countdownT = 3.35; // first red light lit, "3" on screen
    G.raceTime = 0;
    G.speed = 0;
    G.rank = 8;
    G.lap = 1;
  } else if (name === 'race') {
    G.mode = 'race';
    place(150, 2, [1500, 720, -1100, -2100, -3300, -4600, -6000]);
    G.speed = MAX_SPEED * 0.94;
    G.boostT = 1.6;
    G.item = 'turbo';
    G.coins = 17;
    G.raceTime = 31.4;
    G.bestLap = 18.9;
    G.rank = 3;
    G.playerX = -0.08;
    G.steerVis = 0.55;
    G.message = 'Lap 2/3 — kejar Raka & Sinta!';
    G.messageUntil = G.time + 999;
  } else if (name === 'items') {
    G.mode = 'race';
    place(104, 2, [1250, -900, -1900, -2900, -4100, -5400, -6800]);
    G.speed = MAX_SPEED * 0.86;
    G.item = 'star';
    G.coins = 12;
    G.raceTime = 27.8;
    G.bestLap = 19.4;
    G.rank = 2;
    G.playerX = 0.05;
    G.steerVis = -0.3;
    G.message = 'Kotak item di depan — ambil! 🎁';
    G.messageUntil = G.time + 999;
  } else if (name === 'finish') {
    G.mode = 'finish';
    G.travelled = raceDistance(G.slotZ) + 2400;
    G.speed = MAX_SPEED * 0.42;
    G.lap = 3;
    G.rank = 1;
    G.finishRank = 1;
    G.finished = true;
    G.coins = 23;
    G.raceTime = 54.8;
    G.bestLap = 17.6;
    G.item = null;
    G.playerX = 0;
    const names = ['Kamu', 'Raka', 'Sinta', 'Bimo', 'Dewi', 'Agus', 'Maya', 'Joko'];
    const times = [54.8, 56.1, 57.4, 58.9, null, null, null, null];
    G.results = names.map((n, i) => ({
      name: n, time: times[i], player: i === 0, progress: 0,
    }));
    const myProgress = G.travelled - distToGantry(G.slotZ);
    G.rivals.forEach((r, i) => {
      r.travelled = myProgress - 1600 - i * 1300 + distToGantry(r.slotZ);
      r.speed = MAX_SPEED * 0.6;
      r.offset = [-0.45, 0.4, -0.1, 0.55, -0.55, 0.15, -0.3][i];
    });
    // Confetti already in the air for the photo.
    const colors = ['#ffd23f', '#ff5d8f', '#4cc9f0', '#06d6a0', '#ff8c42'];
    for (let i = 0; i < 130; i++) {
      G.particles.push({
        kind: 'confetti',
        x: 90 + Math.random() * 1100,
        y: Math.random() * 560,
        vx: 0, vy: 0, life: 99,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
      });
    }
  }
  return G.mode;
}
