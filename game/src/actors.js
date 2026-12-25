// GODPEAK actors: the cloaked climber, village folk, wolves and the summit
// guardian — all painted billboards with a walk cycle from one phase value.

function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function shadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(10,24,18,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, 7); ctx.fill();
}

// The climber: rust-red cloak, hood, torch in hand, pack on the back.
// facing: -1 left, 1 right, 0 away from camera (the cover pose).
export function drawClimber(ctx, x, y, u, opts = {}) {
  const { phase = 0, facing = 0, torch = true, time = 0, glide = false, hurt = 0 } = opts;
  shadow(ctx, x, y, 1.15 * u);
  const bob = Math.abs(Math.sin(phase)) * 0.22 * u;
  const legSwing = Math.sin(phase) * 0.85 * u;
  const base = y - bob;
  ctx.lineCap = 'round';
  // Legs and boots.
  ctx.strokeStyle = '#3d2f28'; ctx.lineWidth = Math.max(1.4, 0.42 * u);
  ctx.beginPath(); ctx.moveTo(x - 0.3 * u, base - 1.9 * u);
  ctx.lineTo(x - 0.3 * u + legSwing * (facing || 0.4), base - 0.1 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 0.3 * u, base - 1.9 * u);
  ctx.lineTo(x + 0.3 * u - legSwing * (facing || 0.4), base - 0.1 * u); ctx.stroke();
  // Glider wings of stretched hide when falling.
  if (glide) {
    poly(ctx, [[x - 0.4 * u, base - 4.3 * u], [x - 4.6 * u, base - 5.6 * u], [x - 3.9 * u, base - 3.4 * u], [x - 0.5 * u, base - 3.2 * u]], '#c98a4a');
    poly(ctx, [[x + 0.4 * u, base - 4.3 * u], [x + 4.6 * u, base - 5.6 * u], [x + 3.9 * u, base - 3.4 * u], [x + 0.5 * u, base - 3.2 * u]], '#b57a3e');
  }
  // Cloak: a bell that flares with the stride.
  const flare = 1.55 * u + Math.abs(Math.sin(phase)) * 0.3 * u;
  const cloak = hurt > 0 ? '#e05545' : '#b03a2a';
  poly(ctx, [[x - 0.85 * u, base - 4.5 * u], [x + 0.85 * u, base - 4.5 * u],
    [x + flare, base - 1.35 * u], [x + flare * 0.55, base - 1.05 * u],
    [x, base - 1.45 * u], [x - flare * 0.55, base - 1.05 * u], [x - flare, base - 1.35 * u]], cloak);
  poly(ctx, [[x + 0.2 * u, base - 4.5 * u], [x + 0.85 * u, base - 4.5 * u],
    [x + flare, base - 1.35 * u], [x + flare * 0.4, base - 1.2 * u]], 'rgba(0,0,0,0.2)');
  // Pack and bedroll on the back.
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.roundRect(x - 0.72 * u, base - 4.35 * u, 1.44 * u, 1.9 * u, 0.4 * u); ctx.fill();
  ctx.fillStyle = '#d8a03c'; ctx.fillRect(x - 0.72 * u, base - 3.5 * u, 1.44 * u, 0.34 * u);
  ctx.fillStyle = '#4a7a8a';
  ctx.beginPath(); ctx.roundRect(x - 0.85 * u, base - 4.95 * u, 1.7 * u, 0.62 * u, 0.3 * u); ctx.fill();
  // Arm holding the torch out to the side.
  const handX = x + 1.75 * u, handY = base - 3.1 * u + Math.sin(phase) * 0.18 * u;
  ctx.strokeStyle = cloak; ctx.lineWidth = Math.max(1.4, 0.5 * u);
  ctx.beginPath(); ctx.moveTo(x + 0.8 * u, base - 4.2 * u);
  ctx.quadraticCurveTo(x + 1.5 * u, base - 3.7 * u, handX, handY); ctx.stroke();
  ctx.strokeStyle = '#54402c'; ctx.lineWidth = Math.max(1.2, 0.3 * u);
  ctx.beginPath(); ctx.moveTo(handX, handY + 0.5 * u); ctx.lineTo(handX + 0.22 * u, handY - 1.15 * u); ctx.stroke();
  if (torch) {
    const fx = handX + 0.3 * u, fy = handY - 1.5 * u;
    const f = 1 + Math.sin(time * 12) * 0.18;
    const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, 3.2 * u);
    glow.addColorStop(0, 'rgba(255,196,96,0.8)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fx, fy, 3.2 * u, 0, 7); ctx.fill();
    poly(ctx, [[fx - 0.42 * u, fy + 0.55 * u], [fx + 0.12 * u, fy - 1.05 * u * f], [fx + 0.48 * u, fy + 0.55 * u]], '#f07f2e');
    poly(ctx, [[fx - 0.2 * u, fy + 0.5 * u], [fx + 0.1 * u, fy - 0.5 * u * f], [fx + 0.28 * u, fy + 0.5 * u]], '#ffd166');
  }
  // Hooded head.
  ctx.fillStyle = '#8a2e20';
  ctx.beginPath(); ctx.arc(x, base - 5.15 * u, 0.88 * u, 0, 7); ctx.fill();
  poly(ctx, [[x - 0.88 * u, base - 5.3 * u], [x, base - 6.35 * u], [x + 0.88 * u, base - 5.3 * u]], '#8a2e20');
  if (facing !== 0) {
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(x + facing * 0.42 * u, base - 5.1 * u, 0.52 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#2c2018';
    ctx.beginPath(); ctx.arc(x + facing * 0.66 * u, base - 5.22 * u, 0.1 * u, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = '#d8a03c'; ctx.lineWidth = Math.max(1, 0.16 * u);
    ctx.beginPath(); ctx.arc(x, base - 5.15 * u, 0.62 * u, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  // Scarf tails streaming behind.
  const sway = Math.sin(time * 3.2 + phase * 0.4) * 0.4 * u;
  poly(ctx, [[x - 0.5 * u, base - 4.75 * u], [x - 2.1 * u, base - 4.1 * u + sway],
    [x - 1.9 * u, base - 3.55 * u + sway], [x - 0.45 * u, base - 4.25 * u]], '#d8a03c');
}

export function drawVillager(ctx, x, y, u, opts = {}) {
  const { phase = 0, color = '#4a7a8a', skin = '#e8b98a', hat = true, time = 0 } = opts;
  shadow(ctx, x, y, 0.95 * u);
  const bob = Math.abs(Math.sin(phase)) * 0.16 * u;
  const base = y - bob;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = Math.max(1.2, 0.38 * u);
  ctx.beginPath(); ctx.moveTo(x - 0.28 * u, base - 1.7 * u);
  ctx.lineTo(x - 0.28 * u + Math.sin(phase) * 0.6 * u, base); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 0.28 * u, base - 1.7 * u);
  ctx.lineTo(x + 0.28 * u - Math.sin(phase) * 0.6 * u, base); ctx.stroke();
  poly(ctx, [[x - 0.8 * u, base - 4.1 * u], [x + 0.8 * u, base - 4.1 * u],
    [x + 1.05 * u, base - 1.55 * u], [x - 1.05 * u, base - 1.55 * u]], color);
  ctx.fillStyle = '#f2e3c2'; ctx.fillRect(x - 0.95 * u, base - 2.6 * u, 1.9 * u, 0.4 * u);
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, 0.42 * u);
  ctx.beginPath(); ctx.moveTo(x - 0.75 * u, base - 3.9 * u);
  ctx.lineTo(x - 1.25 * u, base - 2.5 * u + Math.sin(phase) * 0.3 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 0.75 * u, base - 3.9 * u);
  ctx.lineTo(x + 1.25 * u, base - 2.5 * u - Math.sin(phase) * 0.3 * u); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x, base - 4.75 * u, 0.72 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c2018';
  ctx.beginPath(); ctx.arc(x - 0.26 * u, base - 4.82 * u, 0.09 * u, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 0.26 * u, base - 4.82 * u, 0.09 * u, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c2018'; ctx.lineWidth = Math.max(1, 0.1 * u);
  ctx.beginPath(); ctx.arc(x, base - 4.6 * u, 0.3 * u, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  if (hat) {
    ctx.fillStyle = '#e3c878';
    ctx.beginPath(); ctx.ellipse(x, base - 5.35 * u, 1.35 * u, 0.34 * u, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, base - 5.4 * u, 0.68 * u, Math.PI, 0); ctx.fill();
  }
  // Quest mark bobbing overhead.
  if (opts.mark) {
    const my = base - 6.9 * u + Math.sin(time * 3) * 0.22 * u;
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 ${Math.round(1.9 * u)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(opts.mark, x, my);
  }
}

export function drawWolf(ctx, x, y, u, opts = {}) {
  const { phase = 0, facing = 1, hurt = 0 } = opts;
  shadow(ctx, x, y, 1.9 * u);
  const f = facing;
  const run = Math.sin(phase) * 0.7 * u;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hurt > 0 ? '#c2543a' : '#4c4a52'; ctx.lineWidth = Math.max(1.4, 0.42 * u);
  for (const [lx, ph] of [[-1.15, 0], [-0.75, Math.PI], [1.05, Math.PI], [1.45, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + lx * f * u, y - 1.7 * u);
    ctx.lineTo(x + lx * f * u + Math.sin(phase + ph) * 0.65 * u, y); ctx.stroke();
  }
  // Body, chest ruff, tail.
  ctx.fillStyle = hurt > 0 ? '#d86a52' : '#5d5a66';
  ctx.beginPath(); ctx.ellipse(x, y - 2.25 * u, 2.05 * u, 1.05 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = hurt > 0 ? '#e88a72' : '#7a7684';
  ctx.beginPath(); ctx.ellipse(x + 1.45 * f * u, y - 2.5 * u, 0.95 * u, 1.05 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4c4a52'; ctx.lineWidth = Math.max(1.4, 0.55 * u);
  ctx.beginPath(); ctx.moveTo(x - 1.95 * f * u, y - 2.7 * u);
  ctx.quadraticCurveTo(x - 3 * f * u, y - 3.1 * u, x - 3.3 * f * u, y - 2 * u); ctx.stroke();
  // Head with ears, snout and a glowing eye.
  const hx = x + 2.35 * f * u, hy = y - 3.35 * u;
  poly(ctx, [[hx - 0.75 * u, hy - 0.5 * u], [hx - 0.55 * u, hy - 1.65 * u], [hx + 0.05 * u, hy - 0.7 * u]], '#4c4a52');
  poly(ctx, [[hx + 0.1 * u, hy - 0.65 * u], [hx + 0.5 * u, hy - 1.6 * u], [hx + 0.75 * u, hy - 0.45 * u]], '#4c4a52');
  ctx.fillStyle = hurt > 0 ? '#e88a72' : '#6b6775';
  ctx.beginPath(); ctx.arc(hx, hy, 0.92 * u, 0, 7); ctx.fill();
  poly(ctx, [[hx + 0.4 * f * u, hy - 0.25 * u], [hx + 1.85 * f * u, hy + 0.28 * u], [hx + 0.45 * f * u, hy + 0.72 * u]], '#57545f');
  ctx.fillStyle = '#241f22';
  ctx.beginPath(); ctx.arc(hx + 1.78 * f * u, hy + 0.24 * u, 0.2 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) poly(ctx, [[hx + (0.95 + i * 0.32) * f * u, hy + 0.52 * u],
    [hx + (1.08 + i * 0.32) * f * u, hy + 0.52 * u], [hx + (1.01 + i * 0.32) * f * u, hy + 0.92 * u]], '#fff');
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath(); ctx.arc(hx + 0.38 * f * u, hy - 0.28 * u, 0.17 * u, 0, 7); ctx.fill();
}

// Miso, the shore dog who adopts the climber and follows the whole route.
export function drawDog(ctx, x, y, u, opts = {}) {
  const { phase = 0, facing = 1, time = 0 } = opts;
  shadow(ctx, x, y, 1.25 * u);
  const f = facing || 1;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = Math.max(1.2, 0.34 * u);
  for (const [lx, ph] of [[-0.8, 0], [-0.45, Math.PI], [0.7, Math.PI], [1.0, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + lx * f * u, y - 1.15 * u);
    ctx.lineTo(x + lx * f * u + Math.sin(phase + ph) * 0.45 * u, y); ctx.stroke();
  }
  ctx.fillStyle = '#a8703e';
  ctx.beginPath(); ctx.ellipse(x, y - 1.55 * u, 1.45 * u, 0.78 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c98a4a';
  ctx.beginPath(); ctx.ellipse(x + 0.35 * f * u, y - 1.35 * u, 1.05 * u, 0.55 * u, 0, 0, 7); ctx.fill();
  // Wagging tail.
  const wag = Math.sin(time * 11) * 0.5 * u;
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = Math.max(1.2, 0.4 * u);
  ctx.beginPath(); ctx.moveTo(x - 1.35 * f * u, y - 1.9 * u);
  ctx.quadraticCurveTo(x - 2.1 * f * u, y - 2.6 * u + wag, x - 2.3 * f * u, y - 1.9 * u + wag); ctx.stroke();
  // Head, floppy ear, red bandana.
  const hx = x + 1.65 * f * u, hy = y - 2.25 * u;
  ctx.fillStyle = '#b57a3e';
  ctx.beginPath(); ctx.arc(hx, hy, 0.72 * u, 0, 7); ctx.fill();
  poly(ctx, [[hx + 0.3 * f * u, hy - 0.2 * u], [hx + 1.35 * f * u, hy + 0.22 * u], [hx + 0.35 * f * u, hy + 0.55 * u]], '#a8703e');
  ctx.fillStyle = '#241f22';
  ctx.beginPath(); ctx.arc(hx + 1.3 * f * u, hy + 0.18 * u, 0.16 * u, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 0.3 * f * u, hy - 0.22 * u, 0.13 * u, 0, 7); ctx.fill();
  poly(ctx, [[hx - 0.55 * u, hy - 0.55 * u], [hx - 0.15 * u, hy - 1.35 * u], [hx + 0.35 * u, hy - 0.5 * u]], '#7a4a26');
  poly(ctx, [[hx - 0.75 * u, hy + 0.55 * u], [hx + 0.55 * u, hy + 0.55 * u], [hx - 0.1 * u, hy + 1.35 * u]], '#b03a2a');
}

// A pine-dark bear: the miniboss between the lodge and the snowline.
export function drawBear(ctx, x, y, u, opts = {}) {
  const { phase = 0, facing = 1, hurt = 0, time = 0 } = opts;
  shadow(ctx, x, y, 2.9 * u);
  const f = facing || 1;
  const rear = opts.rear ? Math.sin(Math.min(1, opts.rear) * Math.PI) : 0;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hurt > 0 ? '#a85a42' : '#4a3626'; ctx.lineWidth = Math.max(2, 0.85 * u);
  for (const [lx, ph] of [[-1.7, 0], [-1.0, Math.PI], [1.5, Math.PI], [2.1, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + lx * f * u, y - 2.4 * u);
    ctx.lineTo(x + lx * f * u + Math.sin(phase + ph) * 0.7 * u, y); ctx.stroke();
  }
  const lift = rear * 2.6 * u;
  ctx.fillStyle = hurt > 0 ? '#c47a58' : '#5d4430';
  ctx.beginPath(); ctx.ellipse(x, y - 3.6 * u - lift * 0.5, 3.1 * u, 1.9 * u, -rear * 0.35 * f, 0, 7); ctx.fill();
  ctx.fillStyle = hurt > 0 ? '#d89a78' : '#75573c';
  ctx.beginPath(); ctx.ellipse(x + 1.9 * f * u, y - 4.1 * u - lift, 1.5 * u, 1.6 * u, 0, 0, 7); ctx.fill();
  // Shoulder hump and scar.
  ctx.fillStyle = '#4a3626';
  ctx.beginPath(); ctx.ellipse(x + 1.2 * f * u, y - 5.4 * u - lift, 1.5 * u, 0.9 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,220,200,0.75)'; ctx.lineWidth = Math.max(1, 0.22 * u);
  ctx.beginPath(); ctx.moveTo(x + 0.4 * f * u, y - 4.9 * u - lift);
  ctx.lineTo(x + 1.3 * f * u, y - 3.9 * u - lift); ctx.stroke();
  // Head with ears, muzzle, teeth.
  const hx = x + 3.4 * f * u, hy = y - 4.9 * u - lift * 1.25;
  ctx.fillStyle = hurt > 0 ? '#c47a58' : '#5d4430';
  ctx.beginPath(); ctx.arc(hx, hy, 1.25 * u, 0, 7); ctx.fill();
  for (const ex of [-0.75, 0.55]) {
    ctx.beginPath(); ctx.arc(hx + ex * u, hy - 1.15 * u, 0.42 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath(); ctx.arc(hx + ex * u, hy - 1.15 * u, 0.2 * u, 0, 7); ctx.fill();
    ctx.fillStyle = hurt > 0 ? '#c47a58' : '#5d4430';
  }
  ctx.fillStyle = '#c9a878';
  ctx.beginPath(); ctx.ellipse(hx + 0.95 * f * u, hy + 0.45 * u, 0.85 * u, 0.6 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#241f22';
  ctx.beginPath(); ctx.arc(hx + 1.6 * f * u, hy + 0.25 * u, 0.3 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath(); ctx.arc(hx + 0.45 * f * u, hy - 0.4 * u, 0.2 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) poly(ctx, [[hx + (0.75 + i * 0.4) * f * u, hy + 0.85 * u],
    [hx + (0.92 + i * 0.4) * f * u, hy + 0.85 * u], [hx + (0.83 + i * 0.4) * f * u, hy + 1.35 * u]], '#fff');
  // Raised claws when rearing.
  if (rear > 0.15) {
    ctx.strokeStyle = '#4a3626'; ctx.lineWidth = Math.max(2, 0.95 * u);
    ctx.beginPath(); ctx.moveTo(x + 2.3 * f * u, y - 4.4 * u - lift);
    ctx.quadraticCurveTo(x + 4.4 * f * u, y - 6.4 * u - lift, x + 4.9 * f * u, y - 4.6 * u - lift); ctx.stroke();
    ctx.strokeStyle = '#e9e2d0'; ctx.lineWidth = Math.max(1.2, 0.3 * u);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(x + (4.9 + i * 0.28) * f * u, y - (4.6 - i * 0.3) * u - lift);
      ctx.lineTo(x + (5.6 + i * 0.28) * f * u, y - (4.1 - i * 0.3) * u - lift); ctx.stroke();
    }
  }
}

// The summit guardian: a stone sentinel with the god's eye for a heart.
export function drawGuardian(ctx, x, y, u, opts = {}) {
  const { phase = 0, hurt = 0, time = 0 } = opts;
  shadow(ctx, x, y, 3.4 * u);
  const sway = Math.sin(time * 1.1) * 0.25 * u;
  const stone = hurt > 0 ? '#c98a72' : '#7d7468';
  const dark = hurt > 0 ? '#a86a52' : '#5f574c';
  ctx.lineCap = 'round';
  // Legs like broken columns.
  poly(ctx, [[x - 2.2 * u, y], [x - 1.7 * u, y - 5.6 * u], [x - 0.3 * u, y - 5.6 * u], [x - 0.5 * u, y]], dark);
  poly(ctx, [[x + 0.5 * u, y], [x + 0.4 * u, y - 5.6 * u], [x + 1.9 * u, y - 5.6 * u], [x + 2.4 * u, y]], stone);
  // Torso slab with carved ribs.
  poly(ctx, [[x - 3.1 * u + sway, y - 5.4 * u], [x - 2.6 * u + sway, y - 12.6 * u],
    [x + 2.6 * u + sway, y - 12.6 * u], [x + 3.1 * u + sway, y - 5.4 * u]], stone);
  ctx.strokeStyle = 'rgba(40,34,28,0.5)'; ctx.lineWidth = Math.max(1.2, 0.3 * u);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(x - 2.2 * u + sway, y - (7 + i * 1.7) * u);
    ctx.quadraticCurveTo(x + sway, y - (7.9 + i * 1.7) * u, x + 2.2 * u + sway, y - (7 + i * 1.7) * u); ctx.stroke();
  }
  // The eye-heart, glowing brighter as it weakens.
  const hx = x + sway, hy = y - 10.6 * u;
  const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 3.4 * u);
  glow.addColorStop(0, 'rgba(255,190,80,0.85)'); glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(hx, hy, 3.4 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath(); ctx.ellipse(hx, hy, 1.55 * u, 0.95 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e07f24';
  ctx.beginPath(); ctx.arc(hx, hy, 0.72 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#160f0c';
  ctx.beginPath(); ctx.ellipse(hx, hy, 0.26 * u, 0.52 * u, 0, 0, 7); ctx.fill();
  // Arms: one raised to slam, one dragging knuckles.
  const raise = opts.slam ? -4.5 * u : Math.sin(phase) * 0.8 * u;
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, 1.5 * u);
  ctx.beginPath(); ctx.moveTo(x - 2.9 * u + sway, y - 11.8 * u);
  ctx.quadraticCurveTo(x - 5.4 * u, y - 9 * u + raise, x - 5.8 * u, y - 5.4 * u + raise); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 2.9 * u + sway, y - 11.8 * u);
  ctx.quadraticCurveTo(x + 5.2 * u, y - 8 * u, x + 5.5 * u, y - 3.6 * u); ctx.stroke();
  ctx.fillStyle = stone;
  ctx.beginPath(); ctx.arc(x - 5.8 * u, y - 5 * u + raise, 1.35 * u, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 5.5 * u, y - 3.2 * u, 1.35 * u, 0, 7); ctx.fill();
  // Head: a cracked mask with one lit eye.
  poly(ctx, [[x - 1.7 * u + sway, y - 12.6 * u], [x - 1.45 * u + sway, y - 16.4 * u],
    [x + 1.45 * u + sway, y - 16.4 * u], [x + 1.7 * u + sway, y - 12.6 * u]], stone);
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath(); ctx.arc(x - 0.62 * u + sway, y - 14.7 * u, 0.3 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#33291f';
  ctx.beginPath(); ctx.arc(x + 0.62 * u + sway, y - 14.7 * u, 0.3 * u, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,34,28,0.7)'; ctx.lineWidth = Math.max(1, 0.2 * u);
  ctx.beginPath(); ctx.moveTo(x - 0.8 * u + sway, y - 13.3 * u);
  ctx.lineTo(x + 0.85 * u + sway, y - 13.3 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 0.2 * u + sway, y - 16.4 * u);
  ctx.lineTo(x - 0.25 * u + sway, y - 15.2 * u); ctx.lineTo(x + 0.35 * u + sway, y - 14.2 * u); ctx.stroke();
}
