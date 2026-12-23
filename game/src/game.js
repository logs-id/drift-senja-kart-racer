// Race state and simulation: player physics, seven AI rivals, item
// boxes, coins, boost pads, mango peels, laps, positions and the finish.

import {
  SEG_LEN, MAX_SPEED, ACCEL, BRAKE, COAST, OFFROAD_LIMIT, OFFROAD_DECEL,
  CENTRIFUGAL, TOTAL_LAPS, RACERS, ITEM_KINDS, clamp, overlap, rng,
} from './config.js';
import { segments, trackLength, findSegment, resetPickups } from './track.js';
import { keys, mouseSteer, mouseThrottle } from './input.js';
import { sfx, setEngine } from './audio.js';

export const GANTRY_Z = 18 * SEG_LEN; // start/finish line, ahead of the grid

export const G = {
  mode: 'title',            // title | countdown | race | finish
  paused: false,
  time: 0,                  // global clock for animation
  raceTime: 0,
  countdownT: 0,
  countShown: 4,
  // player
  slotZ: 600, travelled: 0, playerX: 0, speed: 0,
  lap: 1, lapStart: 0, lastLap: null, bestLap: null,
  item: null, boostT: 0, starT: 0, shieldT: 0, spinT: 0,
  drifting: false, driftCharge: 0, steerVis: 0,
  coins: 0, rank: 8, finished: false, finishRank: null,
  shake: 0, crashCooldown: 0,
  // world
  rivals: [], particles: [],
  message: '', messageUntil: 0,
  skyOffset: 0, hillOffset: 0,
  results: [],
};
const rand = rng(987654321);

export const playerZ = () => (G.slotZ + G.travelled) % trackLength;
export const cameraZ = () =>
  (playerZ() - 1150 * 0.84 + trackLength) % trackLength;
const distToGantry = (slotZ) => (GANTRY_Z - slotZ + trackLength) % trackLength;
export const raceDistance = (slotZ) => distToGantry(slotZ) + TOTAL_LAPS * trackLength;
const progressOf = (slotZ, travelled) => travelled - distToGantry(slotZ);

export function setMessage(text, dur = 2.2) {
  G.message = text;
  G.messageUntil = G.time + dur;
}

export function resetRace() {
  resetPickups();
  G.mode = 'countdown';
  G.paused = false;
  G.raceTime = 0;
  G.countdownT = 3.6;
  G.countShown = 4;
  G.travelled = 0;
  G.playerX = 0;
  G.speed = 0;
  G.lap = 1; G.lapStart = 0; G.lastLap = null; G.bestLap = null;
  G.item = null; G.boostT = 0; G.starT = 0; G.shieldT = 0; G.spinT = 0;
  G.drifting = false; G.driftCharge = 0; G.steerVis = 0;
  G.coins = 0; G.rank = 8; G.finished = false; G.finishRank = null;
  G.shake = 0; G.crashCooldown = 0;
  G.particles = [];
  G.results = [];
  // Grid: two columns ahead of the player, fastest rivals at the front.
  G.rivals = RACERS.slice(1).map((def, i) => {
    const row = Math.floor(i / 2);
    return {
      def,
      slotZ: 3400 - row * 650 - (i % 2) * 120,
      offset: i % 2 ? 0.48 : -0.48,
      travelled: 0, speed: 0,
      wobble: rand() * Math.PI * 2,
      launchDelay: 0.12 + rand() * 0.35,
      spinT: 0, finished: false, finishTime: null,
      itemTimer: 6 + rand() * 10,
    };
  });
  setMessage('Siap…', 1.2);
}

function computeRank() {
  const mine = progressOf(G.slotZ, G.travelled);
  let rank = 1;
  for (const r of G.rivals) {
    if (progressOf(r.slotZ, r.travelled) > mine) rank++;
  }
  G.rank = rank;
  return rank;
}

function grantItem() {
  // Trailing racers get stronger help, leaders mostly peels and shields.
  const rank = G.rank;
  const weights = rank >= 6
    ? { turbo: 4, star: 3, shield: 1, peel: 1 }
    : rank >= 3
      ? { turbo: 3, star: 1, shield: 2, peel: 2 }
      : { turbo: 1, star: 0.4, shield: 2, peel: 3 };
  let total = 0;
  for (const k of ITEM_KINDS) total += weights[k];
  let roll = rand() * total;
  for (const k of ITEM_KINDS) {
    roll -= weights[k];
    if (roll <= 0) { G.item = k; break; }
  }
  if (!G.item) G.item = 'turbo';
  sfx.pickup();
  setMessage(`Dapat item! Tekan SPACE untuk pakai`, 2.0);
}

export function useItem() {
  if (!G.item || G.mode !== 'race' || G.spinT > 0) return;
  const kind = G.item;
  G.item = null;
  if (kind === 'turbo') {
    G.boostT = Math.max(G.boostT, 2.6);
    sfx.boost();
    setMessage('🔥 TURBO!', 1.4);
  } else if (kind === 'star') {
    G.starT = 5;
    G.boostT = Math.max(G.boostT, 1.2);
    sfx.lap();
    setMessage('⭐ BINTANG SENJA! Tabrak saja!', 1.8);
  } else if (kind === 'shield') {
    G.shieldT = 9;
    sfx.shield();
    setMessage('🛡️ Perisai aktif', 1.4);
  } else if (kind === 'peel') {
    const seg = findSegment(playerZ() - SEG_LEN * 2 + trackLength);
    seg.peel = { offset: clamp(G.playerX, -0.9, 0.9), owner: 'player', born: G.raceTime };
    sfx.pickup();
    setMessage('🥭 Kulit mangga dijatuhkan!', 1.4);
  }
}

function spawnParticles(kind, n, color) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      kind,
      x: 640 + (rand() - 0.5) * 340,
      y: kind === 'confetti' ? -20 - rand() * 160 : 640 + rand() * 30,
      vx: (rand() - 0.5) * (kind === 'confetti' ? 90 : 320),
      vy: kind === 'confetti' ? 90 + rand() * 130 : -60 - rand() * 160,
      life: kind === 'confetti' ? 3.2 : 0.55,
      size: kind === 'confetti' ? 6 + rand() * 7 : 3 + rand() * 4,
      color: color || ['#ffd23f', '#ff5d8f', '#4cc9f0', '#06d6a0', '#ff8c42'][Math.floor(rand() * 5)],
      rot: rand() * Math.PI,
    });
  }
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') { p.vy += 60 * dt; p.vx *= (1 - 0.6 * dt); p.rot += dt * 5; }
    else p.vy += 500 * dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
}

function hitPeel(who) {
  // Returns true if the peel actually spins the victim.
  if (who === 'player') {
    if (G.starT > 0) return false;
    if (G.shieldT > 0) {
      G.shieldT = 0;
      setMessage('🛡️ Perisai menahan kulit mangga!', 1.6);
      sfx.shield();
      return false;
    }
    G.spinT = 1.15;
    G.speed *= 0.22;
    G.boostT = 0;
    sfx.slip();
    setMessage('🥭 Kena kulit mangga!', 1.6);
    return true;
  }
  return true;
}

function updatePlayer(dt) {
  const seg = findSegment(playerZ());
  const speedPct = G.speed / MAX_SPEED;
  const steerInput = (keys.left ? -1 : 0) + (keys.right ? 1 : 0) || mouseSteer(1280);
  const throttle = keys.up || mouseThrottle();
  G.steerVis += ((G.spinT > 0 ? Math.sin(G.time * 22) : steerInput) - G.steerVis) * Math.min(1, dt * 10);

  // Drift: hold Shift while steering at speed to charge a release boost.
  const wantDrift = keys.drift && steerInput !== 0 && speedPct > 0.5 && G.spinT <= 0;
  if (wantDrift) {
    G.drifting = true;
    G.driftCharge = Math.min(1.6, G.driftCharge + dt);
    if (Math.random() < 0.75) spawnParticles('spark', 2, G.driftCharge > 0.9 ? '#4cc9f0' : '#ffd23f');
  } else if (G.drifting) {
    G.drifting = false;
    if (G.driftCharge > 0.45) {
      G.boostT = Math.max(G.boostT, G.driftCharge * 1.1);
      sfx.boost();
      setMessage('💨 Drift boost!', 1.2);
    }
    G.driftCharge = 0;
  }

  const dx = dt * (G.drifting ? 3.1 : 2.15) * Math.max(0.25, speedPct);
  if (G.spinT > 0) {
    G.spinT -= dt;
  } else {
    G.playerX += dx * steerInput;
  }
  G.playerX -= dx * speedPct * seg.curve * CENTRIFUGAL;
  G.playerX = clamp(G.playerX, -2.4, 2.4);

  const boosting = G.boostT > 0 || G.starT > 0;
  const topSpeed = MAX_SPEED * (boosting ? 1.42 : 1);
  if (G.boostT > 0) G.boostT -= dt;
  if (G.starT > 0) G.starT -= dt;
  if (G.shieldT > 0) G.shieldT -= dt;
  if (G.crashCooldown > 0) G.crashCooldown -= dt;

  if (throttle && G.spinT <= 0) {
    G.speed += (boosting ? ACCEL * 1.9 : ACCEL) * dt;
  } else if (keys.down) {
    G.speed += BRAKE * dt;
  } else {
    G.speed += COAST * dt;
  }
  if (G.drifting) G.speed -= MAX_SPEED * 0.045 * dt;

  // Off-road rumble slows you right down (unless the star is shining).
  if (Math.abs(G.playerX) > 1 && G.starT <= 0) {
    if (G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt;
    if (speedPct > 0.3) G.shake = Math.max(G.shake, 2.2);
    // Roadside furniture is solid.
    for (const spr of seg.sprites) {
      if (['stand', 'lighthouse', 'billboard', 'palm', 'pine'].includes(spr.kind)
          && overlap(G.playerX, 0.55, spr.offset, 0.8) && G.crashCooldown <= 0) {
        G.speed = Math.min(G.speed, MAX_SPEED * 0.22);
        G.playerX = spr.offset > 0 ? spr.offset - 0.72 : spr.offset + 0.72;
        G.shake = 7;
        G.crashCooldown = 0.7;
        sfx.crash();
        setMessage('💥 Nabrak!', 1.1);
      }
    }
  }
  G.speed = clamp(G.speed, 0, topSpeed);
  G.travelled += G.speed * dt;
  G.shake = Math.max(0, G.shake - dt * 16);

  // Pickups on the player's segment.
  for (const box of seg.boxes) {
    if (!box.taken && !G.item && overlap(G.playerX, 0.55, box.offset, 0.55)) {
      box.taken = true;
      box.respawnAt = G.raceTime + 9;
      grantItem();
    }
  }
  for (const coin of seg.coins) {
    if (!coin.taken && overlap(G.playerX, 0.55, coin.offset, 0.5)) {
      coin.taken = true;
      G.coins++;
      sfx.coin();
      if (G.coins % 10 === 0) setMessage(`🪙 ${G.coins} koin Senja!`, 1.4);
    }
  }
  if (seg.hasPad && overlap(G.playerX, 0.55, seg.pad, 0.85) && G.boostT < 0.5) {
    G.boostT = 1.35;
    sfx.boost();
    setMessage('⚡ Pad turbo!', 1.1);
  }
  if (seg.peel && seg.peel.owner !== 'player'
      && overlap(G.playerX, 0.55, seg.peel.offset, 0.5)) {
    hitPeel('player');
    seg.peel = null;
  } else if (seg.peel && seg.peel.owner === 'player'
      && G.raceTime - seg.peel.born > 4
      && overlap(G.playerX, 0.55, seg.peel.offset, 0.5)) {
    hitPeel('player');
    seg.peel = null;
  }

  // Kart-to-kart contact.
  for (const r of G.rivals) {
    const dz = progressOf(r.slotZ, r.travelled) - progressOf(G.slotZ, G.travelled);
    if (Math.abs(dz) < SEG_LEN * 0.85 && overlap(G.playerX, 0.55, r.offset, 0.55)) {
      if (G.starT > 0 && r.spinT <= 0) {
        r.spinT = 1.3;
        r.speed *= 0.2;
        sfx.crash();
        setMessage(`⭐ ${r.def.name} terpental!`, 1.3);
      } else if (G.crashCooldown <= 0) {
        G.speed = Math.min(G.speed, Math.max(r.speed * 0.86, MAX_SPEED * 0.3));
        G.playerX += (G.playerX < r.offset ? -1 : 1) * 0.14;
        G.shake = Math.max(G.shake, 4);
        G.crashCooldown = 0.55;
        sfx.crash();
      }
    }
  }

  // Lap bookkeeping.
  const rel = progressOf(G.slotZ, G.travelled);
  const newLap = clamp(1 + Math.floor(Math.max(0, rel) / trackLength), 1, TOTAL_LAPS);
  if (newLap > G.lap) {
    G.lastLap = G.raceTime - G.lapStart;
    G.lapStart = G.raceTime;
    if (!G.bestLap || G.lastLap < G.bestLap) G.bestLap = G.lastLap;
    G.lap = newLap;
    sfx.lap();
    setMessage(newLap === TOTAL_LAPS ? '🏁 LAP TERAKHIR!' : `Lap ${newLap} / ${TOTAL_LAPS}`, 2.0);
  }
  if (!G.finished && G.travelled >= raceDistance(G.slotZ)) finishRace();
}

function updateRival(r, dt) {
  const worldZ = (r.slotZ + r.travelled) % trackLength;
  const seg = findSegment(worldZ);
  const ahead = segments[(seg.index + 9) % segments.length];

  if (r.spinT > 0) {
    r.spinT -= dt;
    r.speed = Math.max(0, r.speed - MAX_SPEED * 0.8 * dt);
  } else {
    // Rubber-banding keeps the pack honest but beatable.
    const gap = progressOf(G.slotZ, G.travelled) - progressOf(r.slotZ, r.travelled);
    const rubber = clamp(gap / (trackLength * 0.55), -0.035, 0.045);
    const curveSlow = 1 - Math.min(0.16, Math.abs(ahead.curve) * 0.028);
    const target = MAX_SPEED * (r.def.pace + rubber) * curveSlow
      * (r.finished ? 0.55 : 1);
    const rate = target > r.speed ? ACCEL * 0.82 : BRAKE * 0.55;
    r.speed = clamp(r.speed + Math.sign(target - r.speed) * Math.abs(rate) * dt, 0, MAX_SPEED * 1.05);
    // Racing line: lean into the curve, wobble a little, dodge peels.
    let targetOffset = clamp(-ahead.curve * 0.13, -0.62, 0.62)
      + Math.sin(G.raceTime * 0.7 + r.wobble) * 0.18;
    const peelSeg = segments[(seg.index + 3) % segments.length];
    if (peelSeg.peel && Math.abs(peelSeg.peel.offset - r.offset) < 0.5) {
      targetOffset = peelSeg.peel.offset > 0 ? -0.65 : 0.65;
    }
    r.offset += clamp(targetOffset - r.offset, -dt * 0.85, dt * 0.85);
    r.offset = clamp(r.offset, -0.88, 0.88);
  }
  r.travelled += r.speed * dt;

  if (seg.peel && r.spinT <= 0 && overlap(r.offset, 0.55, seg.peel.offset, 0.5)) {
    r.spinT = 1.25;
    r.speed *= 0.2;
    seg.peel = null;
    if (Math.abs(progressOf(r.slotZ, r.travelled) - progressOf(G.slotZ, G.travelled)) < trackLength * 0.2) {
      setMessage(`🥭 ${r.def.name} kena kulit mangga!`, 1.5);
    }
  }
  // Rivals occasionally drop a peel when the player is close behind.
  r.itemTimer -= dt;
  if (r.itemTimer <= 0) {
    r.itemTimer = 9 + rand() * 12;
    const behind = progressOf(r.slotZ, r.travelled) - progressOf(G.slotZ, G.travelled);
    if (behind > 0 && behind < SEG_LEN * 26 && G.mode === 'race' && !r.finished) {
      const dropSeg = findSegment(worldZ - SEG_LEN * 2 + trackLength);
      if (!dropSeg.peel) {
        dropSeg.peel = { offset: r.offset, owner: r.def.name, born: G.raceTime };
      }
    }
  }
  if (!r.finished && r.travelled >= raceDistance(r.slotZ)) {
    r.finished = true;
    r.finishTime = G.raceTime;
  }
}

function finishRace() {
  G.finished = true;
  G.mode = 'finish';
  G.finishRank = computeRank();
  const rows = [
    { name: 'Kamu', time: G.raceTime, player: true, progress: progressOf(G.slotZ, G.travelled) },
    ...G.rivals.map(r => ({
      name: r.def.name,
      time: r.finished ? r.finishTime : null,
      progress: progressOf(r.slotZ, r.travelled),
    })),
  ];
  rows.sort((a, b) => {
    if (a.time != null && b.time != null) return a.time - b.time;
    if (a.time != null) return -1;
    if (b.time != null) return 1;
    return b.progress - a.progress;
  });
  G.results = rows;
  G.finishRank = rows.findIndex(r => r.player) + 1;
  spawnParticles('confetti', G.finishRank === 1 ? 150 : 70);
  sfx.fanfare();
  setMessage(G.finishRank === 1 ? '🏆 FINISH — JUARA 1!' : `🏁 FINISH — posisi ${G.finishRank}`, 5);
}

export function update(dt) {
  G.time += dt;
  updateParticles(dt);
  if (G.paused) { setEngine(0, false); return; }

  // Item boxes respawn.
  for (const seg of segments) {
    for (const box of seg.boxes) {
      if (box.taken && G.raceTime >= box.respawnAt) box.taken = false;
    }
  }

  if (G.mode === 'title') {
    // The starting grid sits behind the title, camera swaying gently.
    G.playerX = Math.sin(G.time * 0.35) * 0.08;
    setEngine(0, false);
    return;
  }
  if (G.mode === 'countdown') {
    G.countdownT -= dt;
    const shown = Math.ceil(G.countdownT - 0.6);
    if (shown !== G.countShown && shown >= 0 && shown <= 3) {
      G.countShown = shown;
      sfx.countBeep(shown === 0);
      if (shown === 0) setMessage('GO! 🏁', 1.1);
    }
    // Revving on the grid.
    G.shake = keys.up ? 1.1 : 0;
    setEngine(keys.up ? 0.45 : 0.12, true);
    if (G.countdownT <= 0.6) {
      G.mode = 'race';
      G.lapStart = 0;
    }
    return;
  }
  if (G.mode === 'race' || G.mode === 'finish') {
    G.raceTime += dt;
    if (G.mode === 'race') {
      updatePlayer(dt);
    } else {
      // Victory cruise: ease off and roll under the gantry.
      G.speed = Math.max(MAX_SPEED * 0.24, G.speed - MAX_SPEED * 0.25 * dt);
      G.travelled += G.speed * dt;
      G.playerX += (0 - G.playerX) * dt * 0.8;
      if (Math.random() < 0.12) spawnParticles('confetti', 2);
    }
    for (const r of G.rivals) {
      if (G.raceTime > r.launchDelay) updateRival(r, dt);
    }
    computeRank();
    const seg = findSegment(playerZ());
    G.skyOffset += seg.curve * (G.speed / MAX_SPEED) * dt * 6;
    G.hillOffset += seg.curve * (G.speed / MAX_SPEED) * dt * 16;
    setEngine(clamp(G.speed / MAX_SPEED, 0, 1.2), true);
  }
}
