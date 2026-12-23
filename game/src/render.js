// Rendering: sunset sky, pseudo-3D projected road, sprites, karts and
// the full HUD (lap counter, position, item slot, minimap, speedometer,
// title / countdown / finish panels).

import {
  W, H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST,
  MAX_SPEED, TOTAL_LAPS, ITEMS, clamp, lerp, fogFactor, fmtTime,
} from './config.js';
import { segments, trackLength, minimap } from './track.js';
import { G, GANTRY_Z, playerZ, cameraZ } from './game.js';
import { drawKart, drawItemBox, drawCoin, drawPeel, drawScenery, drawGantry } from './sprites.js';
import { muted } from './audio.js';

export const BUTTONS = {
  start: { x: W / 2 - 190, y: 492, w: 380, h: 76 },
  again: { x: W / 2 - 170, y: 586, w: 340, h: 64 },
};

const COLORS = {
  light: { road: '#5b5470', grass: '#2e7d6b', rumble: '#f4f1de', lane: '#ffe9b8' },
  dark:  { road: '#524b66', grass: '#27755f', rumble: '#d64550', lane: null },
  fog: 'rgba(255,150,90,',
};

const polygon = (ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
};

function project(p, cameraX, cameraY, cameraZPos) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZPos;
  p.screen.scale = CAM_DEPTH / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function drawSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, '#2b1055');
  grad.addColorStop(0.38, '#7597de');
  grad.addColorStop(0.62, '#ff7e5f');
  grad.addColorStop(0.85, '#feb47b');
  grad.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Low sun with a warm halo, drifting slowly against the curves.
  const sunX = W * 0.68 - (G.skyOffset % 240) * 0.35;
  const sunY = H * 0.4;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,220,150,0.95)');
  halo.addColorStop(0.35, 'rgba(255,170,90,0.45)');
  halo.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = '#fff2c9';
  ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();

  // Early stars up top.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 173.3) % W + W - (G.skyOffset * 0.4 % W)) % W;
    const sy = (i * 67.7) % (H * 0.26);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(G.time * 1.4 + i));
    ctx.fillRect(sx, sy, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;

  // Clouds: soft rounded banks tinted pink.
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 331 + 90) - G.skyOffset * (0.7 + i * 0.08)) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = 52 + (i * 47) % 190;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.fillStyle = i % 2 ? 'rgba(255,190,180,0.75)' : 'rgba(255,215,200,0.85)';
    for (const [ox, oy, r] of [[0, 0, 46], [42, 6, 34], [-44, 8, 32], [14, -16, 30]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * s, cy + oy * s, r * s, r * 0.42 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Two mountain ridges + a sea glitter band on the horizon.
  ridge(ctx, H * 0.46, 74, '#5b4a8a', G.hillOffset * 0.5, 0.008);
  ridge(ctx, H * 0.5, 52, '#3d3468', G.hillOffset, 0.013);
  const sea = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.56);
  sea.addColorStop(0, '#ffb47e');
  sea.addColorStop(1, '#2e7d6b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, H * 0.5, W, H * 0.06);
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 30; i++) {
    const gx = ((i * 97.3 - G.hillOffset * 2) % W + W) % W;
    ctx.fillRect(gx, H * 0.505 + (i % 5) * 7, 16 + (i % 3) * 12, 2);
  }
}

function ridge(ctx, baseY, amp, color, offset, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY
      - Math.abs(Math.sin((x + offset) * freq)) * amp
      - Math.sin((x + offset) * freq * 2.7) * amp * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY + amp);
  ctx.closePath(); ctx.fill();
}

function renderSegment(ctx, seg) {
  const c = COLORS[seg.color];
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  // Grass / beach ground.
  ctx.fillStyle = c.grass;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // Sandy shoulder.
  polygon(ctx, p1.x - p1.w * 1.22, p1.y, p1.x + p1.w * 1.22, p1.y,
    p2.x + p2.w * 1.22, p2.y, p2.x - p2.w * 1.22, p2.y, '#e8c98a');
  // Rumble strips.
  const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y,
    p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
  // Asphalt, or the checkered start/finish line.
  if (seg.index === GANTRY_Z / SEG_LEN) {
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const t0 = i / cols, t1 = (i + 1) / cols;
      polygon(ctx,
        lerp(p1.x - p1.w, p1.x + p1.w, t0), p1.y,
        lerp(p1.x - p1.w, p1.x + p1.w, t1), p1.y,
        lerp(p2.x - p2.w, p2.x + p2.w, t1), p2.y,
        lerp(p2.x - p2.w, p2.x + p2.w, t0), p2.y,
        i % 2 ? '#16161f' : '#fff8ec');
    }
  } else {
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
    if (c.lane) {
      const l1 = p1.w * 0.018, l2 = p2.w * 0.018;
      for (const laneX of [-0.36, 0.36]) {
        polygon(ctx,
          p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
          p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y, c.lane);
      }
    }
  }
  // Boost pad: glowing chevrons.
  if (seg.hasPad) {
    const cx1 = p1.x + p1.w * seg.pad, cx2 = p2.x + p2.w * seg.pad;
    const w1 = p1.w * 0.42, w2 = p2.w * 0.42;
    polygon(ctx, cx1 - w1, p1.y, cx1 + w1, p1.y, cx2 + w2, p2.y, cx2 - w2, p2.y,
      'rgba(56,182,255,0.75)');
    ctx.fillStyle = '#e8fbff';
    const midY = (p1.y + p2.y) / 2, midX = (cx1 + cx2) / 2;
    const cw = (w1 + w2) / 2 * 0.55, ch = Math.max(2, (p1.y - p2.y) * 0.34);
    ctx.beginPath();
    ctx.moveTo(midX - cw, midY + ch * 0.5);
    ctx.lineTo(midX, midY - ch * 0.6);
    ctx.lineTo(midX + cw, midY + ch * 0.5);
    ctx.lineTo(midX + cw * 0.55, midY + ch * 0.5);
    ctx.lineTo(midX, midY - ch * 0.05);
    ctx.lineTo(midX - cw * 0.55, midY + ch * 0.5);
    ctx.closePath(); ctx.fill();
  }
}

const SCENERY_H = {
  palm: 2500, pine: 2700, lantern: 1550, rock: 720, umbrella: 1150,
  sign: 1250, billboard: 1950, stand: 2050, lighthouse: 5400,
};

function drawWorld(ctx) {
  const baseSeg = segments[Math.floor(cameraZ() / SEG_LEN) % segments.length];
  const basePct = (cameraZ() % SEG_LEN) / SEG_LEN;
  const playerSeg = segments[Math.floor(playerZ() / SEG_LEN) % segments.length];
  const playerPct = (playerZ() % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = fogFactor(n);
    seg.clip = maxY;
    const camZPos = cameraZ() - (seg.looped ? trackLength : 0);
    project(seg.p1, G.playerX * ROAD_W - x, playerY + CAM_H, camZPos);
    project(seg.p2, G.playerX * ROAD_W - x - dx, playerY + CAM_H, camZPos);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH
        || seg.p2.screen.y >= seg.p1.screen.y
        || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, seg);
    maxY = seg.p1.screen.y;
  }

  // Rivals grouped by the segment they sit in, drawn far-to-near with
  // the scenery so hills and karts occlude each other correctly.
  const kartsBySeg = new Map();
  for (const r of G.rivals) {
    const wz = (r.slotZ + r.travelled) % trackLength;
    const idx = Math.floor(wz / SEG_LEN) % segments.length;
    if (!kartsBySeg.has(idx)) kartsBySeg.set(idx, []);
    kartsBySeg.get(idx).push({ r, pct: (wz % SEG_LEN) / SEG_LEN });
  }

  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    if (seg.p1.camera.z <= 620) continue; // at/behind the camera plane
    ctx.save();
    if (seg.clip < H) {
      ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
    }
    const scaleAt = (pct) => lerp(p1.scale, p2.scale, pct);
    const xAt = (pct, offset) =>
      lerp(p1.x, p2.x, pct) + scaleAt(pct) * offset * ROAD_W * W / 2;
    const yAt = (pct) => lerp(p1.y, p2.y, pct);

    for (const spr of seg.sprites) {
      const s = scaleAt(0) * SCENERY_H[spr.kind] * W / 2;
      if (s < 4) continue;
      drawScenery(ctx, spr.kind, xAt(0, spr.offset), p1.y, s, G.time);
    }
    if (seg.index === GANTRY_Z / SEG_LEN) {
      drawGantry(ctx, p1.x - p1.w * 1.08, p1.x + p1.w * 1.08, p1.y,
        Math.max(8, p1.w / 5.4), G.time);
    }
    for (const box of seg.boxes) {
      if (box.taken) continue;
      const w = scaleAt(0.5) * 780 * W / 2;
      if (w > 5) drawItemBox(ctx, xAt(0.5, box.offset), yAt(0.5), w, G.time);
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const w = scaleAt(0.5) * 460 * W / 2;
      if (w > 4) drawCoin(ctx, xAt(0.5, coin.offset), yAt(0.5), w, G.time);
    }
    if (seg.peel) {
      const w = scaleAt(0.5) * 560 * W / 2;
      if (w > 4) drawPeel(ctx, xAt(0.5, seg.peel.offset), yAt(0.5), w);
    }
    const karts = kartsBySeg.get(seg.index);
    if (karts) {
      for (const { r, pct } of karts) {
        const w = scaleAt(pct) * 560 * W / 2;
        if (w < 6) continue;
        drawKart(ctx, xAt(pct, r.offset), yAt(pct), w, r.def, {
          tilt: r.spinT > 0 ? Math.sin(G.time * 20) * 2.4 : clamp(-seg.curve * 0.12, -0.7, 0.7),
          label: r.def.name,
        });
      }
    }
    ctx.restore();

    // Sunset haze over distant segments.
    if (seg.fog < 0.98 && p1.y > p2.y) {
      ctx.fillStyle = `${COLORS.fog}${(1 - seg.fog) * 0.85})`;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    }
  }
}

function drawPlayer(ctx) {
  const speedPct = G.speed / MAX_SPEED;
  const bounce = Math.sin(G.time * (6 + speedPct * 22)) * (1 + speedPct * 2.4)
    + (Math.abs(G.playerX) > 1 && speedPct > 0.25 ? Math.sin(G.time * 47) * 3 : 0);
  const kartW = 318;
  const kx = W / 2 + G.steerVis * 26;
  const ky = H - 26 + bounce;
  if (G.drifting || G.boostT > 0) {
    // Speed streaks at the screen edges.
    ctx.strokeStyle = 'rgba(255,240,210,0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const sy = (i * 173 + G.time * 1400) % H;
      const sx = side > 0 ? W - 30 - (i * 37) % 150 : 30 + (i * 37) % 150;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - side * 46, sy + 66);
      ctx.stroke();
    }
  }
  drawKart(ctx, kx, ky, kartW, { body: '#ff6b1a', helmet: '#fff3e0' }, {
    tilt: G.spinT > 0 ? Math.sin(G.time * 20) * 2.6 : G.steerVis * (G.drifting ? 1.7 : 1),
    flame: G.boostT > 0 || G.starT > 0,
    star: G.starT > 0,
    shield: G.shieldT > 0,
  });
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(24,12,44,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,140,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHUD(ctx) {
  ctx.save();
  // Lap + position, top-left — the counters the race is judged by.
  panel(ctx, 22, 20, 252, 118);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 42, 52);
  ctx.fillStyle = '#fff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`${Math.min(G.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 104, 64);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('POSISI', 42, 104);
  ctx.fillStyle = G.rank === 1 ? '#ffd23f' : '#fff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(`${G.rank}`, 150, 112);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('/ 8', 188, 112);

  // Race clock + coins, top-centre.
  panel(ctx, W / 2 - 150, 20, 300, 64, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText(fmtTime(G.raceTime), W / 2 - 52, 64);
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`🪙 ${G.coins}`, W / 2 + 92, 62);
  if (G.bestLap) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`lap terbaik ${fmtTime(G.bestLap)}`, W / 2, 106);
  }

  // Speedometer, top-right.
  const kmh = Math.round(G.speed / MAX_SPEED * 148);
  panel(ctx, W - 274, 20, 252, 118);
  ctx.textAlign = 'right';
  ctx.fillStyle = G.boostT > 0 ? '#ffb703' : '#fff';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, W - 96, 82);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('km/j', W - 42, 82);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(W - 252, 100, 208, 16, 8); ctx.fill();
  const grad = ctx.createLinearGradient(W - 252, 0, W - 44, 0);
  grad.addColorStop(0, '#06d6a0'); grad.addColorStop(0.7, '#ffd23f'); grad.addColorStop(1, '#ff5d5d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(W - 252, 100, 208 * clamp(G.speed / (MAX_SPEED * 1.42), 0, 1), 16, 8);
  ctx.fill();

  // Item slot, bottom-left.
  panel(ctx, 22, H - 158, 196, 136, 0.68);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('ITEM', 120, H - 128);
  if (G.item) {
    const item = ITEMS[G.item];
    const pulse = 1 + Math.sin(G.time * 6) * 0.05;
    ctx.save();
    ctx.translate(120, H - 84);
    ctx.scale(pulse, pulse);
    ctx.font = '58px system-ui, sans-serif';
    ctx.fillText(item.icon, 0, 20);
    ctx.restore();
    ctx.fillStyle = item.color;
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(item.label, 120, H - 36);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('?', 120, H - 66);
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('ambil kotak ? di trek', 120, H - 38);
  }
  if (G.shieldT > 0 || G.starT > 0) {
    ctx.fillStyle = G.starT > 0 ? '#ffd23f' : '#7dd7ff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(G.starT > 0 ? `⭐ ${G.starT.toFixed(0)} dtk` : `🛡️ ${G.shieldT.toFixed(0)} dtk`, 120, H - 168);
  }

  // Drift charge meter above the kart.
  if (G.drifting || G.driftCharge > 0) {
    const wBar = 240;
    ctx.fillStyle = 'rgba(24,12,44,0.6)';
    ctx.beginPath(); ctx.roundRect(W / 2 - wBar / 2, H - 196, wBar, 20, 10); ctx.fill();
    ctx.fillStyle = G.driftCharge > 0.9 ? '#4cc9f0' : '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(W / 2 - wBar / 2 + 3, H - 193, (wBar - 6) * clamp(G.driftCharge / 1.6, 0, 1), 14, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('DRIFT — lepas untuk boost!', W / 2, H - 204);
  }

  drawMinimap(ctx);

  // Centre message.
  if (G.message && G.time < G.messageUntil && G.mode !== 'title') {
    ctx.font = '900 40px system-ui, sans-serif';
    const tw = ctx.measureText(G.message).width;
    panel(ctx, W / 2 - tw / 2 - 30, 138, tw + 60, 66, 0.55);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(G.message, W / 2, 184);
  }
  ctx.restore();
}

function drawMinimap(ctx) {
  const mw = 196, mh = 196;
  const mx = W - mw - 26, my = H - mh - 26;
  panel(ctx, mx, my, mw, mh, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 18); ctx.clip();
  ctx.strokeStyle = 'rgba(255,243,214,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  minimap.forEach((p, i) => {
    const px = mx + 18 + p.x * (mw - 36);
    const py = my + 18 + p.y * (mh - 36);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  const dot = (worldZ, color, r) => {
    const idx = Math.floor(worldZ / SEG_LEN) % minimap.length;
    const p = minimap[idx];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + 18 + p.x * (mw - 36), my + 18 + p.y * (mh - 36), r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,40,0.7)';
    ctx.lineWidth = 1.6; ctx.stroke();
  };
  for (const r of G.rivals) dot((r.slotZ + r.travelled) % trackLength, r.def.body, 5);
  dot(playerZ(), '#ffffff', 7.5);
  ctx.restore();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SIRKUIT PANTAI SENJA', mx + mw / 2, my - 8);
}

function drawTitle(ctx) {
  ctx.save();
  const shadeGrad = ctx.createLinearGradient(0, 0, 0, H);
  shadeGrad.addColorStop(0, 'rgba(24,8,48,0.42)');
  shadeGrad.addColorStop(0.55, 'rgba(24,8,48,0.08)');
  shadeGrad.addColorStop(1, 'rgba(24,8,48,0.5)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,8,40,0.55)';
  ctx.font = '900 118px system-ui, sans-serif';
  ctx.fillText('DRIFT SENJA', W / 2 + 5, 176);
  const titleGrad = ctx.createLinearGradient(0, 70, 0, 180);
  titleGrad.addColorStop(0, '#fff3d6');
  titleGrad.addColorStop(0.55, '#ffb703');
  titleGrad.addColorStop(1, '#ff6b1a');
  ctx.fillStyle = titleGrad;
  ctx.fillText('DRIFT SENJA', W / 2, 170);
  ctx.fillStyle = '#fff8ec';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('🏁 Balapan kart di Sirkuit Pantai Senja — 3 lap, 8 pembalap, 1 juara 🏁', W / 2, 222);

  panel(ctx, W / 2 - 430, 252, 860, 208, 0.66);
  ctx.fillStyle = '#fff';
  ctx.font = '700 25px system-ui, sans-serif';
  const lines = [
    '⬆ / W gas · ⬇ / S rem · ⬅➡ / A D belok · tahan mouse untuk gas + belok',
    'SHIFT + belok = drift, lepas untuk boost 💨',
    'Ambil kotak ? untuk item: 🔥 Turbo · ⭐ Bintang · 🛡️ Perisai · 🥭 Kulit Mangga',
    'SPACE pakai item · kumpulkan 🪙 koin · injak pad ⚡ untuk turbo',
    'P jeda · R ulang · M suara ' + (muted ? '(mati)' : '(nyala)'),
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 300 + i * 40));

  const b = BUTTONS.start;
  const pulse = 1 + Math.sin(G.time * 4) * 0.02;
  ctx.save();
  ctx.translate(W / 2, b.y + b.h / 2);
  ctx.scale(pulse, pulse);
  const btnGrad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
  btnGrad.addColorStop(0, '#ffb703');
  btnGrad.addColorStop(1, '#fb8500');
  ctx.fillStyle = btnGrad;
  ctx.beginPath(); ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 20); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#4a2400';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('▶  MULAI BALAPAN', 0, 14);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,248,236,0.85)';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('atau tekan ENTER — kamu mulai dari posisi 8, salip semua!', W / 2, b.y + b.h + 38);
  ctx.restore();
}

function drawCountdown(ctx) {
  if (G.mode !== 'countdown') return;
  const shown = Math.ceil(G.countdownT - 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  // Start lights.
  panel(ctx, W / 2 - 150, 108, 300, 92, 0.7);
  for (let i = 0; i < 3; i++) {
    const lit = shown <= 3 - i && shown >= 1;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(W / 2 - 84 + i * 84, 154, 30, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,90,80,0.35)';
      ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 154, 44, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (shown >= 1 && shown <= 3) {
    ctx.fillStyle = 'rgba(20,8,40,0.5)';
    ctx.font = '900 190px system-ui, sans-serif';
    ctx.fillText(`${shown}`, W / 2 + 6, 430);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(`${shown}`, W / 2, 424);
  }
  ctx.fillStyle = '#fff8ec';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('Tahan ⬆ untuk gas begitu lampu hijau!', W / 2, 486);
  ctx.restore();
}

function drawFinish(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(24,8,48,0.38)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 74, 660, 492, 0.82);
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = G.finishRank === 1 ? '#ffd23f' : '#fff3d6';
  ctx.fillText(G.finishRank === 1 ? '🏆 JUARA 1!' : `🏁 FINISH — #${G.finishRank}`, W / 2, 152);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(
    `Waktu ${fmtTime(G.raceTime)} · lap terbaik ${fmtTime(G.bestLap)} · 🪙 ${G.coins} koin`,
    W / 2, 194);
  // Results table.
  G.results.forEach((row, i) => {
    const y = 244 + i * 40;
    if (row.player) {
      ctx.fillStyle = 'rgba(255,183,3,0.28)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 292, y - 30, 584, 38, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#fff';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.`, W / 2 - 268, y);
    ctx.fillText(row.player ? 'Kamu ⭐' : row.name, W / 2 - 208, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.fillText(row.time != null ? fmtTime(row.time) : 'belum finish', W / 2 + 268, y);
    ctx.textAlign = 'center';
  });
  const b = BUTTONS.again;
  const btnGrad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  btnGrad.addColorStop(0, '#ffb703');
  btnGrad.addColorStop(1, '#fb8500');
  ctx.fillStyle = btnGrad;
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 18); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#4a2400';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('↻  BALAPAN LAGI', W / 2, b.y + 43);
  ctx.restore();
}

function drawParticles(ctx) {
  for (const p of G.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.translate(p.x, p.y);
    if (p.kind === 'confetti') {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function render(ctx) {
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawSky(ctx);
  drawWorld(ctx);
  drawPlayer(ctx);
  ctx.restore();

  // Warm vignette to seat the scene.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(30,10,50,0)');
  vig.addColorStop(1, 'rgba(30,10,50,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (G.mode !== 'title') drawHUD(ctx);
  drawCountdown(ctx);
  if (G.mode === 'title') drawTitle(ctx);
  if (G.mode === 'finish') drawFinish(ctx);
  drawParticles(ctx);

  if (G.paused) {
    ctx.fillStyle = 'rgba(24,8,48,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillText('⏸ JEDA', W / 2, H / 2 - 10);
    ctx.font = '700 27px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('P / Esc lanjut · R ulang balapan · M suara', W / 2, H / 2 + 44);
  }
}
