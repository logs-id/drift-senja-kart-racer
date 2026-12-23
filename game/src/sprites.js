// Every sprite is drawn in code on the canvas: karts with drivers, item
// boxes, coins, mango peels and the seaside scenery. No image files.

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

// A kart seen from behind-above: fat rear wheels, body shell, spoiler,
// seat and a helmeted driver. (x, y) is the ground point under the kart,
// w its on-screen width. opts: tilt (steering lean), flame (boost),
// star (rainbow invincibility), shield (bubble), label (name tag).
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.78;
  const tilt = opts.tilt || 0;
  const body = opts.star
    ? `hsl(${(performance.now() / 6) % 360},95%,58%)` : racer.body;

  ctx.save();
  ctx.translate(x, y);
  // Soft shadow first, unrotated so it stays glued to the road.
  ctx.fillStyle = 'rgba(20,8,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(tilt * 0.06);
  ctx.translate(tilt * w * 0.03, 0);

  // Exhaust flames when boosting.
  if (opts.flame) {
    for (const sx of [-0.22, 0.22]) {
      const fl = h * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      grad.addColorStop(0, '#fff7ae');
      grad.addColorStop(0.4, '#ffb703');
      grad.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx * w - w * 0.07, -h * 0.18);
      ctx.lineTo(sx * w + w * 0.07, -h * 0.18);
      ctx.lineTo(sx * w, -h * 0.18 + fl);
      ctx.closePath(); ctx.fill();
    }
  }

  // Rear wheels (big) and front wheels peeking out.
  ctx.fillStyle = '#1b1b22';
  for (const sx of [-1, 1]) {
    rr(ctx, sx * w * 0.5 - w * 0.11, -h * 0.42, w * 0.22, h * 0.42, w * 0.07); ctx.fill();
    rr(ctx, sx * w * 0.42 - w * 0.08, -h * 0.78, w * 0.16, h * 0.3, w * 0.05); ctx.fill();
  }
  ctx.fillStyle = '#cfd6e4';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sx * w * 0.5, -h * 0.2, w * 0.055, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body shell with a darker skirt and a lighter deck.
  ctx.fillStyle = shade(body.startsWith('#') ? body : '#ff6b1a', -45);
  if (opts.star) ctx.fillStyle = body;
  rr(ctx, -w * 0.44, -h * 0.52, w * 0.88, h * 0.46, w * 0.14); ctx.fill();
  ctx.fillStyle = body;
  rr(ctx, -w * 0.42, -h * 0.66, w * 0.84, h * 0.42, w * 0.15); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  rr(ctx, -w * 0.42, -h * 0.66, w * 0.84, h * 0.13, w * 0.06); ctx.fill();
  // Nose cone.
  ctx.fillStyle = shade(body.startsWith('#') ? body : '#ff6b1a', -18);
  if (opts.star) ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, -h * 0.66);
  ctx.lineTo(w * 0.2, -h * 0.66);
  ctx.lineTo(w * 0.1, -h * 0.92);
  ctx.lineTo(-w * 0.1, -h * 0.92);
  ctx.closePath(); ctx.fill();
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, -w * 0.055, -h * 0.94, w * 0.11, h * 0.34, w * 0.03); ctx.fill();

  // Spoiler on two struts.
  ctx.fillStyle = '#23232e';
  ctx.fillRect(-w * 0.3, -h * 0.78, w * 0.06, h * 0.2);
  ctx.fillRect(w * 0.24, -h * 0.78, w * 0.06, h * 0.2);
  ctx.fillStyle = shade(body.startsWith('#') ? body : '#ff6b1a', -30);
  if (opts.star) ctx.fillStyle = body;
  rr(ctx, -w * 0.46, -h * 0.88, w * 0.92, h * 0.12, w * 0.04); ctx.fill();

  // Seat, driver torso, arms to the wheel, helmet with stripe + visor.
  ctx.fillStyle = '#2b2b38';
  rr(ctx, -w * 0.24, -h * 0.72, w * 0.48, h * 0.34, w * 0.08); ctx.fill();
  ctx.fillStyle = shade(body.startsWith('#') ? body : '#ff6b1a', 25);
  if (opts.star) ctx.fillStyle = '#ffffff';
  rr(ctx, -w * 0.19, -h * 0.86, w * 0.38, h * 0.34, w * 0.1); ctx.fill();
  ctx.strokeStyle = '#8a5a3b';
  ctx.lineWidth = Math.max(2, w * 0.055);
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * w * 0.17, -h * 0.8);
    ctx.lineTo(sx * w * 0.13, -h * 0.98);
    ctx.stroke();
  }
  const hr = w * 0.21;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, -h * 0.98, hr, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineTo(0, -h * 0.98); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(15,20,40,0.85)';
  rr(ctx, -hr * 0.78, -h * 0.98 - hr * 0.12, hr * 1.56, hr * 0.42, hr * 0.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-hr * 0.4, -h * 0.98 - hr * 0.5, hr * 0.3, hr * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Exhaust pipes.
  ctx.fillStyle = '#9aa3b5';
  for (const sx of [-0.22, 0.22]) {
    ctx.beginPath();
    ctx.ellipse(sx * w, -h * 0.17, w * 0.055, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3f4d';
    ctx.beginPath();
    ctx.ellipse(sx * w, -h * 0.17, w * 0.032, h * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa3b5';
  }
  ctx.restore();

  if (opts.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(90,200,255,0.9)';
    ctx.fillStyle = 'rgba(90,200,255,0.16)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.52, w * 0.62, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (opts.label && w > 46) {
    ctx.save();
    ctx.font = `700 ${Math.max(11, w * 0.13)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.label).width;
    ctx.fillStyle = 'rgba(18,10,36,0.55)';
    rr(ctx, x - tw / 2 - 7, y - h * 1.32 - w * 0.13, tw + 14, w * 0.19, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(opts.label, x, y - h * 1.32);
    ctx.restore();
  }
}

// A floating, spinning item box with a glowing "?" — impossible to miss.
export function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3 + x * 0.01) * w * 0.08;
  const cy = y - w * 0.75 + bob;
  ctx.save();
  ctx.fillStyle = 'rgba(20,8,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.42, w * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(x, cy, w * 0.1, x, cy, w * 0.95);
  glow.addColorStop(0, 'rgba(255,190,60,0.55)');
  glow.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, cy, w * 0.95, 0, Math.PI * 2); ctx.fill();

  const squash = 0.72 + Math.abs(Math.sin(time * 2.2 + x * 0.005)) * 0.28;
  ctx.translate(x, cy);
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, '#ffe29a');
  grad.addColorStop(0.5, '#ffb703');
  grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16); ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = Math.max(2, w * 0.045);
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, -w / 2, -w / 2, w, w * 0.32, w * 0.16); ctx.fill();
  ctx.fillStyle = '#7a3b00';
  ctx.font = `900 ${w * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.04);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

export function drawCoin(ctx, x, y, w, time) {
  const spin = Math.abs(Math.cos(time * 4 + x * 0.02));
  const cy = y - w * 0.62 + Math.sin(time * 3 + x * 0.01) * w * 0.06;
  ctx.save();
  ctx.fillStyle = 'rgba(20,8,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.3, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, cy);
  ctx.scale(Math.max(0.18, spin), 1);
  const grad = ctx.createRadialGradient(-w * 0.15, -w * 0.15, w * 0.05, 0, 0, w * 0.5);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.7, '#ffd23f');
  grad.addColorStop(1, '#e09f00');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b97e00';
  ctx.lineWidth = Math.max(1.5, w * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, w * 0.38, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#b97e00';
  ctx.font = `900 ${w * 0.55}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S', 0, w * 0.03);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

export function drawPeel(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,8,30,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.4, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  for (const a of [-0.9, -0.35, 0.25, 0.85]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w * 0.1, -w * 0.5, w * 0.3, -w * 0.62);
    ctx.quadraticCurveTo(w * 0.12, -w * 0.3, w * 0.14, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#fb8500';
  ctx.beginPath(); ctx.ellipse(0, -w * 0.06, w * 0.16, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Roadside scenery. (x, y) ground point, s = sprite height in px.
export function drawScenery(ctx, kind, x, y, s, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,8,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.3, s * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  switch (kind) {
    case 'palm': {
      ctx.strokeStyle = '#7a4a2b';
      ctx.lineWidth = s * 0.055;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.1, -s * 0.55, s * 0.24, -s * 0.92);
      ctx.stroke();
      ctx.strokeStyle = '#1e9e6a';
      ctx.lineWidth = s * 0.045;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.05 + i * 0.15);
        ctx.beginPath();
        ctx.moveTo(s * 0.24, -s * 0.92);
        ctx.quadraticCurveTo(
          s * 0.24 + Math.cos(a) * s * 0.34, -s * 0.92 - Math.sin(a) * s * 0.22,
          s * 0.24 + Math.cos(a) * s * 0.52, -s * 0.92 - Math.sin(a) * s * 0.3 + s * 0.24);
        ctx.stroke();
      }
      ctx.fillStyle = '#5a3a1e';
      ctx.beginPath(); ctx.arc(s * 0.2, -s * 0.88, s * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.86, s * 0.045, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(-s * 0.04, -s * 0.22, s * 0.08, s * 0.22);
      ctx.fillStyle = '#14663f';
      for (let i = 0; i < 3; i++) {
        const wTier = s * (0.62 - i * 0.16);
        const yTier = -s * (0.18 + i * 0.26);
        ctx.beginPath();
        ctx.moveTo(-wTier / 2, yTier);
        ctx.lineTo(wTier / 2, yTier);
        ctx.lineTo(0, yTier - s * 0.42);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'lantern': {
      ctx.fillStyle = '#2b2b38';
      ctx.fillRect(-s * 0.025, -s * 0.95, s * 0.05, s * 0.95);
      const flicker = 0.85 + Math.sin(time * 7 + x) * 0.15;
      const glow = ctx.createRadialGradient(0, -s, 2, 0, -s, s * 0.34);
      glow.addColorStop(0, `rgba(255,200,90,${0.75 * flicker})`);
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -s, s * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      rr(ctx, -s * 0.09, -s * 1.1, s * 0.18, s * 0.22, s * 0.04); ctx.fill();
      ctx.fillStyle = '#2b2b38';
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, -s * 1.1); ctx.lineTo(s * 0.14, -s * 1.1); ctx.lineTo(0, -s * 1.24);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#6d6875';
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, 0); ctx.lineTo(-s * 0.2, -s * 0.34);
      ctx.lineTo(s * 0.08, -s * 0.46); ctx.lineTo(s * 0.34, -s * 0.18);
      ctx.lineTo(s * 0.3, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8d8798';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.34); ctx.lineTo(s * 0.08, -s * 0.46);
      ctx.lineTo(s * 0.1, -s * 0.1); ctx.lineTo(-s * 0.12, -s * 0.08);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#e8e3d8';
      ctx.lineWidth = s * 0.035;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.08, -s * 0.72); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ff5d8f' : '#fff3e0';
        ctx.beginPath();
        ctx.moveTo(s * 0.08, -s * 0.78);
        ctx.arc(s * 0.08, -s * 0.72, s * 0.46, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(-s * 0.03, -s * 0.6, s * 0.06, s * 0.6);
      ctx.fillStyle = '#ff8c42';
      rr(ctx, -s * 0.3, -s * 0.95, s * 0.6, s * 0.38, s * 0.05); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${s * 0.24}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('»»', 0, -s * 0.66);
      break;
    }
    case 'billboard': {
      ctx.fillStyle = '#3a3f4d';
      ctx.fillRect(-s * 0.3, -s * 0.55, s * 0.07, s * 0.55);
      ctx.fillRect(s * 0.23, -s * 0.55, s * 0.07, s * 0.55);
      const grad = ctx.createLinearGradient(0, -s * 1.25, 0, -s * 0.5);
      grad.addColorStop(0, '#8338ec'); grad.addColorStop(1, '#ff6b1a');
      ctx.fillStyle = grad;
      rr(ctx, -s * 0.62, -s * 1.28, s * 1.24, s * 0.78, s * 0.06); ctx.fill();
      ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = s * 0.03;
      rr(ctx, -s * 0.62, -s * 1.28, s * 1.24, s * 0.78, s * 0.06); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${s * 0.3}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('DRIFT', 0, -s * 0.94);
      ctx.fillText('SENJA', 0, -s * 0.62);
      break;
    }
    case 'stand': {
      // Grandstand: tiered benches with a dotted crowd and a roof.
      ctx.fillStyle = '#4a4360';
      rr(ctx, -s * 0.75, -s * 0.72, s * 1.5, s * 0.72, s * 0.04); ctx.fill();
      const crowd = ['#ffd23f', '#ff5d8f', '#4cc9f0', '#06d6a0', '#fff3e0', '#ff8c42'];
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = crowd[(row * 7 + i * 3) % crowd.length];
          const bounce = Math.sin(time * 5 + i * 1.7 + row) * s * 0.012;
          ctx.beginPath();
          ctx.arc(-s * 0.66 + i * s * 0.102, -s * (0.14 + row * 0.15) + bounce, s * 0.038, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.72); ctx.lineTo(s * 0.85, -s * 0.72);
      ctx.lineTo(s * 0.7, -s * 0.92); ctx.lineTo(-s * 0.7, -s * 0.92);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 5; i++) ctx.fillRect(-s * 0.7 + i * s * 0.3, -s * 0.9, s * 0.15, s * 0.16);
      break;
    }
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#fff3e0' : '#e63946';
        const wTier = s * (0.34 - i * 0.028);
        ctx.fillRect(-wTier / 2, -s * (0.22 + i * 0.22), wTier, s * 0.22);
      }
      ctx.fillStyle = '#2b2b38';
      rr(ctx, -s * 0.14, -s * 1.42, s * 0.28, s * 0.2, s * 0.03); ctx.fill();
      const beam = ctx.createRadialGradient(0, -s * 1.32, 2, 0, -s * 1.32, s * 0.5);
      beam.addColorStop(0, 'rgba(255,240,170,0.9)');
      beam.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.arc(0, -s * 1.32, s * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(0, -s * 1.32, s * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2b38';
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 1.42); ctx.lineTo(s * 0.18, -s * 1.42); ctx.lineTo(0, -s * 1.62);
      ctx.closePath(); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// The start/finish gantry: two posts, a checkered banner, hanging lights.
// x1/x2 are the road edges on screen, y the road surface, s a scale unit.
export function drawGantry(ctx, x1, x2, y, s, time) {
  const top = y - s * 2.1;
  ctx.save();
  ctx.fillStyle = '#2b2b38';
  ctx.fillRect(x1 - s * 0.09, top, s * 0.18, y - top);
  ctx.fillRect(x2 - s * 0.09, top, s * 0.18, y - top);
  // Checkered banner.
  const bw = x2 - x1, bh = s * 0.52;
  const cols = 16, rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16161f' : '#fff8ec';
      ctx.fillRect(x1 + (bw / cols) * c, top + (bh / rows) * r, bw / cols + 1, bh / rows + 1);
    }
  }
  ctx.fillStyle = 'rgba(22,10,40,0.82)';
  const labelW = Math.min(bw * 0.62, s * 4.4);
  rr(ctx, (x1 + x2) / 2 - labelW / 2, top + bh * 0.14, labelW, bh * 0.72, s * 0.08); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 ${Math.max(10, bh * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏁 DRIFT SENJA 🏁', (x1 + x2) / 2, top + bh / 2 + 1);
  // String of warm bulbs under the banner.
  for (let i = 0; i <= 12; i++) {
    const bx = x1 + (bw / 12) * i;
    const by = top + bh + Math.sin(i / 12 * Math.PI) * s * 0.12 + s * 0.06;
    const glow = ctx.createRadialGradient(bx, by, 1, bx, by, s * 0.16);
    glow.addColorStop(0, 'rgba(255,205,100,0.9)');
    glow.addColorStop(1, 'rgba(255,205,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(bx, by, s * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe3a3';
    ctx.beginPath(); ctx.arc(bx, by, Math.max(1.5, s * 0.035), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}
