// Drift Senja — bootstrap and main loop. Wires input to the simulation,
// handles title/pause/restart keys and mouse buttons, and renders.

import { W, H } from './config.js';
import { buildTrack } from './track.js';
import { initInput, pressed, pointer } from './input.js';
import { G, resetRace, update, useItem } from './game.js';
import { render, BUTTONS } from './render.js';
import { applyShot } from './shots.js';
import { initAudio, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

buildTrack();
resetRace();
G.mode = 'title';
G.message = '';
initInput(canvas);

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);

const inButton = (p, b) => p && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

function startRace() {
  initAudio();
  resetRace();
}

function handleActions() {
  if (shot) { pressed.clear(); pointer.clicked = null; return; }
  for (const code of pressed) {
    if (code === 'KeyM') toggleMute();
    if (G.mode === 'title' && (code === 'Enter' || code === 'Space')) startRace();
    else if (G.mode === 'finish' && (code === 'Enter' || code === 'KeyR')) startRace();
    else if (code === 'Space' && G.mode === 'race' && !G.paused) { initAudio(); useItem(); }
    else if ((code === 'KeyP' || code === 'Escape')
        && (G.mode === 'race' || G.mode === 'countdown')) G.paused = !G.paused;
    else if (code === 'KeyR' && G.mode !== 'title') startRace();
  }
  pressed.clear();

  if (pointer.clicked) {
    initAudio();
    if (G.mode === 'title' && inButton(pointer.clicked, BUTTONS.start)) startRace();
    else if (G.mode === 'finish' && inButton(pointer.clicked, BUTTONS.again)) startRace();
    else if (G.mode === 'race' && !G.paused && pointer.clicked.y > H - 170 && pointer.clicked.x < 240) {
      useItem(); // tapping the item slot uses the item
    }
    pointer.clicked = null;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleActions();
  if (shot) {
    G.time += dt; // animate boxes/coins/confetti, freeze the race itself
  } else {
    update(dt);
  }
  render(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small read-only handle for automated playtests.
window.DRIFT = {
  G,
  get state() {
    return {
      mode: G.mode,
      paused: G.paused,
      lap: G.lap,
      position: G.rank,
      speedPct: +(G.speed / 12000).toFixed(3),
      playerX: +G.playerX.toFixed(3),
      item: G.item,
      coins: G.coins,
      raceTime: +G.raceTime.toFixed(1),
      travelled: Math.round(G.travelled),
      finished: G.finished,
      finishRank: G.finishRank,
    };
  },
};
