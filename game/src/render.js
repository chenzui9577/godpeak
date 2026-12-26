// GODPEAK renderer: a hand-written software 3D view. Heightfield terrain as
// shaded polygons, everything living or built as a painted billboard, and the
// god's eye watching from the summit face. No libraries, no assets.

import { heightAt, biomeAt, BIOME_COLORS, PEAK, noise2 } from './world.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
function css(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }

// Day cycle palette stops: dawn, noon, dusk, night (t in 0..1, 0.3 = morning).
const SKY = [
  { t: 0.00, top: [16, 24, 54],  hor: [64, 62, 96],   sun: [255, 190, 140], fog: [52, 58, 88],   amb: 0.42 },
  { t: 0.22, top: [44, 96, 150], hor: [252, 196, 138],sun: [255, 214, 160], fog: [196, 178, 160], amb: 0.82 },
  { t: 0.42, top: [52, 138, 205],hor: [196, 232, 240],sun: [255, 244, 214], fog: [178, 214, 226], amb: 1.0 },
  { t: 0.68, top: [58, 92, 160], hor: [250, 170, 110],sun: [255, 186, 120], fog: [204, 168, 150], amb: 0.86 },
  { t: 0.82, top: [30, 36, 84],  hor: [196, 104, 96], sun: [255, 150, 100], fog: [110, 88, 104],  amb: 0.55 },
  { t: 1.00, top: [16, 24, 54],  hor: [64, 62, 96],   sun: [255, 190, 140], fog: [52, 58, 88],   amb: 0.42 },
];
export function skyAt(t) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i], b = SKY[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = (t - a.t) / (b.t - a.t);
      return { top: mix(a.top, b.top, k), hor: mix(a.hor, b.hor, k), sun: mix(a.sun, b.sun, k),
               fog: mix(a.fog, b.fog, k), amb: lerp(a.amb, b.amb, k) };
    }
  }
  return SKY[2];
}

export class Camera {
  constructor() { this.x = 0; this.y = 30; this.z = 210; this.yaw = Math.PI; this.pitch = 0.16; this.fov = 1.05; }
  // Project a world point. Returns {x, y, d} in pixels/depth, or null behind.
  project(wx, wy, wz, w, h) {
    const dx = wx - this.x, dy = wy - this.y, dz = wz - this.z;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // Camera space: forward is -z rotated by yaw (yaw PI looks toward -z world).
    const fx = -sy, fz = -cy;
    const rx = -fz, rz = fx;
    const camX = dx * rx + dz * rz;
    const camZ = dx * fx + dz * fz;
    if (camZ < 0.6) return null;
    const sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const camY = dy * cp - camZ * sp;
    const depth = dy * sp + camZ * cp;
    if (depth < 0.6) return null;
    const f = (h * 0.5) / Math.tan(this.fov * 0.5);
    return { x: w / 2 + (camX / depth) * f, y: h / 2 - (camY / depth) * f, d: depth, f };
  }
}

export function drawSky(ctx, w, h, cam, sky, time, dayT) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  g.addColorStop(0, css(sky.top)); g.addColorStop(0.62, css(mix(sky.top, sky.hor, 0.55)));
  g.addColorStop(1, css(sky.hor));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Sun travelling east to west; moon opposite.
  const sunA = (dayT - 0.18) * Math.PI * 1.55;
  const sunDir = { x: Math.sin(sunA) * 0.8, y: Math.sin((dayT - 0.16) * Math.PI * 1.3) * 0.85 + 0.12, z: -0.55 };
  const sp = cam.project(cam.x + sunDir.x * 900, cam.y + sunDir.y * 900, cam.z + sunDir.z * 900, w, h);
  if (sp && sunDir.y > -0.08) {
    const r = h * 0.055;
    const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r * 6);
    glow.addColorStop(0, css(sky.sun, 0.85)); glow.addColorStop(0.25, css(sky.sun, 0.32)); glow.addColorStop(1, css(sky.sun, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sp.x, sp.y, r * 6, 0, 7); ctx.fill();
    ctx.fillStyle = css(mix(sky.sun, [255, 255, 255], 0.55));
    ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, 7); ctx.fill();
  }
  // Stars when the ambient light drops.
  if (sky.amb < 0.72) {
    ctx.fillStyle = `rgba(255,255,255,${(0.72 - sky.amb) * 1.6})`;
    for (let i = 0; i < 130; i++) {
      const sx = ((i * 7919) % 1000) / 1000 * w, sy2 = ((i * 104729) % 1000) / 1000 * h * 0.55;
      ctx.fillRect(sx, sy2, i % 7 === 0 ? 2.2 : 1.3, i % 7 === 0 ? 2.2 : 1.3);
    }
  }
  // God rays fanning from the sun when it is low.
  if (sp && sunDir.y > -0.05 && sunDir.y < 0.62) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + time * 0.008;
      const len = h * 1.15, spread = 0.055 + (i % 3) * 0.02;
      const g2 = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      g2.addColorStop(0, css(sky.sun, 0.16)); g2.addColorStop(1, css(sky.sun, 0));
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
      ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Distant isles on the horizon, other sleeping gods.
  ctx.fillStyle = css(mix(sky.fog, sky.top, 0.35), 0.55);
  for (const [ix, iw, ih] of [[0.06, 0.16, 0.075], [0.82, 0.2, 0.095], [0.62, 0.1, 0.05]]) {
    const bx = ((ix * w - cam.yaw * w * 0.24) % (w * 1.3) + w * 1.3) % (w * 1.3) - w * 0.15;
    const by = h * 0.685;
    ctx.beginPath();
    ctx.moveTo(bx - iw * w / 2, by);
    ctx.quadraticCurveTo(bx - iw * w * 0.18, by - ih * h, bx, by - ih * h);
    ctx.quadraticCurveTo(bx + iw * w * 0.22, by - ih * h * 0.8, bx + iw * w / 2, by);
    ctx.closePath(); ctx.fill();
  }
  // Bird flocks crossing the light.
  if (sky.amb > 0.5) {
    ctx.strokeStyle = 'rgba(30,36,48,0.75)'; ctx.lineCap = 'round';
    for (let flock = 0; flock < 2; flock++) {
      const fx0 = ((time * (14 + flock * 6) + flock * 620) % (w + 360)) - 180;
      const fy0 = h * (0.16 + flock * 0.11) + Math.sin(time * 0.7 + flock * 3) * 12;
      for (let i = 0; i < 7; i++) {
        const bx = fx0 + (i % 4) * 26 - Math.floor(i / 4) * 14;
        const by = fy0 + Math.abs(i - 3) * 7;
        const flap = Math.sin(time * 9 + i * 1.7) * 4.5;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by + flap);
        ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 3, bx + 8, by + flap);
        ctx.stroke();
      }
    }
  }
  // Layered cloud bands drifting with the wind.
  ctx.fillStyle = css(mix(sky.hor, [255, 255, 255], 0.35), 0.34);
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 337 + time * (4 + i)) % (w + 420)) - 210;
    const cy = h * (0.05 + (i % 4) * 0.06);
    const cw = 105 + (i % 3) * 60;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.1, 0.24], [0.36, 0.08, 0.26], [0.05, -0.16, 0.22]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * cw, cy + oy * cw * 0.3, cw * r, cw * r * 0.34, 0, 0, 7); ctx.fill();
    }
  }
}

// Terrain: a grid of quads around the camera, painter-sorted, biome coloured,
// slope-shaded, fogged toward the horizon. Water is a translucent sheet.
export function drawTerrain(ctx, w, h, cam, sky, time) {
  const step = 9, range = 330;
  const x0 = Math.floor((cam.x - range) / step) * step, x1 = cam.x + range;
  const z0 = Math.floor((cam.z - range) / step) * step, z1 = cam.z + range;
  const quads = [];
  for (let x = x0; x < x1; x += step) {
    for (let z = z0; z < z1; z += step) {
      const cx = x + step / 2, cz = z + step / 2;
      const dc = Math.hypot(cx - cam.x, cz - cam.z);
      if (dc > range) continue;
      const hs = [heightAt(x, z), heightAt(x + step, z), heightAt(x + step, z + step), heightAt(x, z + step)];
      const hc = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
      const pts = [
        cam.project(x, hs[0], z, w, h), cam.project(x + step, hs[1], z, w, h),
        cam.project(x + step, hs[2], z + step, w, h), cam.project(x, hs[3], z + step, w, h),
      ];
      if (pts.some(p => !p)) continue;
      if (pts.every(p => p.x < -80 || p.x > w + 80 || p.y < -120 || p.y > h + 80)) continue;
      quads.push({ pts, hc, cx, cz, d: (pts[0].d + pts[2].d) / 2, hs });
    }
  }
  quads.sort((a, b) => b.d - a.d);
  for (const q of quads) {
    const b = biomeAt(q.cx, q.cz, q.hc);
    let col = BIOME_COLORS[b] || BIOME_COLORS.jungle;
    const steep = Math.max(...q.hs) - Math.min(...q.hs);
    if (steep > 7.5 && q.hc > 18 && b !== 'snow') col = mix(col, BIOME_COLORS.rock, clamp((steep - 7.5) / 9, 0, 0.8));
    // Patchwork variation so fields of colour do not read flat.
    const v = 0.88 + noise2(q.cx * 0.06, q.cz * 0.06) * 0.26;
    // Directional sun shading + valley ambient occlusion + contour bands:
    // the ground reads sculpted, not painted flat.
    const sunShade = clamp(0.78 + (q.hs[3] - q.hs[1]) * 0.034 + (q.hs[0] - q.hs[2]) * 0.012, 0.48, 1.28);
    const ao = clamp(0.82 + q.hc / 220, 0.82, 1.06);
    const contour = (Math.floor(q.hc / 7) % 2 === 0) ? 1.0 : 0.965;
    const shade = sunShade * sky.amb * v * ao * contour;
    col = [col[0] * shade, col[1] * shade, col[2] * shade];
    // Saturation lift away from grey, shipped-game colour grade.
    const lum = (col[0] + col[1] + col[2]) / 3;
    col = col.map(c => clamp(lum + (c - lum) * 1.22, 0, 255));
    const fogK = clamp((q.d - 130) / 320, 0, 0.8);
    col = mix(col, sky.fog, fogK);
    // Low-poly facet split: two triangles, two shades, hard edge between.
    const facet = clamp(1 + ((q.hs[0] + q.hs[2]) - (q.hs[1] + q.hs[3])) * 0.02, 0.88, 1.12);
    ctx.fillStyle = css(col.map(c => clamp(c * facet, 0, 255)));
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    ctx.lineTo(q.pts[1].x, q.pts[1].y);
    ctx.lineTo(q.pts[2].x, q.pts[2].y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = css(col.map(c => clamp(c / facet, 0, 255)));
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    ctx.lineTo(q.pts[2].x, q.pts[2].y);
    ctx.lineTo(q.pts[3].x, q.pts[3].y);
    ctx.closePath(); ctx.fill();
    // Ground texture speckle near the camera: grit, tufts, snow glints.
    if (q.d < 190 && b !== 'sea') {
      const n = noise2(q.cx * 1.7, q.cz * 1.7);
      if (n > 0.42) {
        const mx = (q.pts[0].x + q.pts[2].x) / 2 + (n - 0.5) * 14;
        const my = (q.pts[0].y + q.pts[2].y) / 2 + (noise2(q.cz, q.cx) - 0.5) * 8;
        const sz = clamp(90 / q.d, 0.8, 3.2);
        ctx.fillStyle = b === 'snow' ? 'rgba(255,255,255,0.9)'
          : b === 'desert' || b === 'beach' ? 'rgba(140,96,52,0.4)'
          : 'rgba(18,60,30,0.42)';
        ctx.fillRect(mx, my, sz * 2.2, sz);
        if (n > 0.78) ctx.fillRect(mx + sz * 3, my + sz, sz * 1.6, sz * 0.8);
      }
    }
    // Sunlit water sparkle on the sea cells.
    if (b === 'sea' && noise2(q.cx * 0.4 + time * 0.7, q.cz * 0.4) > 0.86) {
      ctx.fillStyle = css(sky.sun, 0.35);
      const mx = (q.pts[0].x + q.pts[2].x) / 2, my = (q.pts[0].y + q.pts[2].y) / 2;
      ctx.fillRect(mx - 5, my, 10, 1.6);
    }
  }
}

// ---- Billboards -----------------------------------------------------------
// Every prop is painted in a local box: origin at ground centre, unit = 1
// world metre scaled by perspective. `u` is pixels per metre at that depth.

function shadow(ctx, x, y, r, a = 0.24) {
  ctx.fillStyle = `rgba(10,24,18,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, 7); ctx.fill();
}
function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}

const PAINTERS = {
  broadleaf(ctx, x, y, u, p, sky) {
    shadow(ctx, x, y, 2.6 * u);
    ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 0.32 * u, y - 3.4 * u, 0.64 * u, 3.4 * u);
    const greens = ['#2e7d46', '#3a9a54', '#57b368'];
    for (let i = 0; i < 5; i++) {
      const ox = Math.sin(p.seed * 20 + i * 2.4) * 1.9 * u, oy = -4.6 * u - (i % 3) * 1.1 * u;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath(); ctx.arc(x + ox, y + oy, (2.5 - (i % 3) * 0.4) * u, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,190,0.35)';
    ctx.beginPath(); ctx.arc(x - 1.2 * u, y - 6.4 * u, 1.5 * u, 0, 7); ctx.fill();
  },
  palm(ctx, x, y, u, p) {
    shadow(ctx, x, y, 2 * u);
    ctx.strokeStyle = '#7a5a3c'; ctx.lineWidth = Math.max(1, 0.42 * u); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.7 * u, y - 3.4 * u, x + 1.7 * u, y - 6.2 * u); ctx.stroke();
    ctx.strokeStyle = '#2f9e5f'; ctx.lineWidth = Math.max(1, 0.3 * u);
    for (let i = 0; i < 7; i++) {
      const a = -0.3 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(x + 1.7 * u, y - 6.2 * u);
      ctx.quadraticCurveTo(x + 1.7 * u + Math.cos(a) * 2.6 * u, y - 6.2 * u + Math.sin(a) * 2.2 * u - 0.8 * u,
        x + 1.7 * u + Math.cos(a) * 4.1 * u, y - 6.2 * u + Math.sin(a) * 3.4 * u + 0.9 * u);
      ctx.stroke();
    }
  },
  pine(ctx, x, y, u, p) { pineTree(ctx, x, y, u, '#1f5c40', '#2a7a52'); },
  snowPine(ctx, x, y, u, p) { pineTree(ctx, x, y, u, '#27584c', '#e8f2f4'); },
  cactus(ctx, x, y, u) {
    shadow(ctx, x, y, 1.1 * u);
    ctx.fillStyle = '#3d8a52';
    const r = 0.55 * u;
    ctx.beginPath(); ctx.roundRect(x - r, y - 4.6 * u, r * 2, 4.6 * u, r); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x + r * 0.8, y - 3.4 * u, r * 1.5, r * 1.1, r * 0.6); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x + r * 1.7, y - 4.4 * u, r * 1.1, 2.1 * u, r * 0.55); ctx.fill();
    ctx.fillStyle = '#e86a8a'; ctx.beginPath(); ctx.arc(x, y - 4.8 * u, 0.34 * u, 0, 7); ctx.fill();
  },
  deadTree(ctx, x, y, u, p) {
    ctx.strokeStyle = '#6e5138'; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, 0.5 * u);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.4 * u, y - 4.4 * u); ctx.stroke();
    ctx.lineWidth = Math.max(1, 0.3 * u);
    for (const [dx, dy] of [[-2.2, -6], [2.4, -6.4], [0.2, -7.2]]) {
      ctx.beginPath(); ctx.moveTo(x + 0.4 * u, y - 4 * u);
      ctx.quadraticCurveTo(x + dx * 0.6 * u, y - 5.4 * u, x + dx * u, y + dy * u); ctx.stroke();
    }
  },
  rock(ctx, x, y, u, p) {
    shadow(ctx, x, y, 1.6 * u, 0.18);
    const s = p.seed;
    poly(ctx, [[x - 1.7 * u, y], [x - 1 * u, y - (1.6 + s) * u], [x + 0.5 * u, y - (2.3 + s * 0.7) * u],
      [x + 1.8 * u, y - 0.9 * u], [x + 1.5 * u, y]], '#7d7a80');
    poly(ctx, [[x - 1 * u, y - (1.6 + s) * u], [x + 0.5 * u, y - (2.3 + s * 0.7) * u], [x + 0.3 * u, y], [x - 0.9 * u, y]], '#97939b');
  },
  house(ctx, x, y, u, p) {
    shadow(ctx, x, y, 4.4 * u);
    const wall = ['#f2e3c2', '#eedaC0', '#f6ead2'][Math.floor(p.seed * 3) % 3];
    const roof = ['#c2543a', '#a8432f', '#cf6a3e', '#8a5a34'][Math.floor(p.seed * 7) % 4];
    ctx.fillStyle = wall; ctx.fillRect(x - 3.1 * u, y - 3.6 * u, 6.2 * u, 3.6 * u);
    ctx.fillStyle = 'rgba(120,80,50,0.25)'; ctx.fillRect(x + 1.4 * u, y - 3.6 * u, 1.7 * u, 3.6 * u);
    poly(ctx, [[x - 3.9 * u, y - 3.5 * u], [x, y - 6.3 * u], [x + 3.9 * u, y - 3.5 * u]], roof);
    poly(ctx, [[x, y - 6.3 * u], [x + 3.9 * u, y - 3.5 * u], [x + 2.9 * u, y - 3.5 * u]], 'rgba(0,0,0,0.16)');
    ctx.fillStyle = '#6b4630'; ctx.fillRect(x - 0.75 * u, y - 2.5 * u, 1.5 * u, 2.5 * u);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 2.5 * u, y - 2.9 * u, 1.15 * u, 1.15 * u);
    ctx.fillRect(x + 1.5 * u, y - 2.9 * u, 1.15 * u, 1.15 * u);
    ctx.strokeStyle = 'rgba(90,60,40,0.7)'; ctx.lineWidth = Math.max(1, 0.12 * u);
    ctx.strokeRect(x - 2.5 * u, y - 2.9 * u, 1.15 * u, 1.15 * u);
    ctx.strokeRect(x + 1.5 * u, y - 2.9 * u, 1.15 * u, 1.15 * u);
  },
  lantern(ctx, x, y, u, p, sky, time) {
    ctx.fillStyle = '#4a3826'; ctx.fillRect(x - 0.14 * u, y - 3.1 * u, 0.28 * u, 3.1 * u);
    ctx.fillRect(x - 0.8 * u, y - 3.25 * u, 1.6 * u, 0.22 * u);
    const flick = 0.85 + Math.sin(time * 7 + p.seed * 40) * 0.15;
    const glow = ctx.createRadialGradient(x, y - 2.6 * u, 0, x, y - 2.6 * u, 2.6 * u * flick);
    glow.addColorStop(0, 'rgba(255,196,96,0.75)'); glow.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 2.6 * u, 2.6 * u * flick, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath(); ctx.roundRect(x - 0.42 * u, y - 3.05 * u, 0.84 * u, 1.0 * u, 0.3 * u); ctx.fill();
    ctx.fillStyle = '#c2543a'; ctx.fillRect(x - 0.55 * u, y - 3.22 * u, 1.1 * u, 0.24 * u);
  },
  banner(ctx, x, y, u, p, sky, time) {
    ctx.fillStyle = '#54402c'; ctx.fillRect(x - 0.16 * u, y - 7.6 * u, 0.32 * u, 7.6 * u);
    const wave = Math.sin(time * 2.4 + p.seed * 9) * 0.35 * u;
    poly(ctx, [[x, y - 7.6 * u], [x + 3.4 * u, y - 7.1 * u + wave], [x + 2.7 * u, y - 5.7 * u + wave], [x, y - 5.9 * u]], '#d8a03c');
    ctx.fillStyle = '#7a2e22';
    ctx.beginPath(); ctx.arc(x + 1.35 * u, y - 6.65 * u + wave * 0.5, 0.62 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#f6e3ae';
    ctx.beginPath(); ctx.arc(x + 1.35 * u, y - 6.65 * u + wave * 0.5, 0.3 * u, 0, 7); ctx.fill();
  },
  fire(ctx, x, y, u, p, sky, time) {
    shadow(ctx, x, y, 1.8 * u, 0.2);
    ctx.fillStyle = '#6e5138';
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(x, y - 0.2 * u); ctx.rotate(i * 1.05);
      ctx.fillRect(-1.3 * u, -0.18 * u, 2.6 * u, 0.36 * u); ctx.restore(); }
    const f = 1 + Math.sin(time * 11 + p.seed * 30) * 0.16;
    const glow = ctx.createRadialGradient(x, y - 1 * u, 0, x, y - 1 * u, 3.4 * u);
    glow.addColorStop(0, 'rgba(255,180,80,0.65)'); glow.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 1 * u, 3.4 * u, 0, 7); ctx.fill();
    poly(ctx, [[x - 0.75 * u, y - 0.2 * u], [x, y - 2.3 * u * f], [x + 0.75 * u, y - 0.2 * u]], '#f07f2e');
    poly(ctx, [[x - 0.42 * u, y - 0.2 * u], [x + 0.1 * u, y - 1.55 * u * f], [x + 0.45 * u, y - 0.2 * u]], '#ffd166');
  },
  rib(ctx, x, y, u, p) {
    ctx.strokeStyle = '#e9e2d0'; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, 0.85 * u);
    ctx.beginPath(); ctx.moveTo(x - 4.6 * u, y);
    ctx.quadraticCurveTo(x - 4.4 * u, y - 9.5 * u, x + 1.6 * u, y - 11.5 * u); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,148,128,0.8)'; ctx.lineWidth = Math.max(1, 0.3 * u);
    ctx.beginPath(); ctx.moveTo(x - 3.9 * u, y - 0.4 * u);
    ctx.quadraticCurveTo(x - 3.8 * u, y - 8.6 * u, x + 1.2 * u, y - 10.6 * u); ctx.stroke();
  },
  tower(ctx, x, y, u, p) {
    shadow(ctx, x, y, 4.6 * u);
    poly(ctx, [[x - 3.2 * u, y], [x - 2.4 * u, y - 13 * u], [x + 0.6 * u, y - 15.5 * u],
      [x + 2.8 * u, y - 12.4 * u], [x + 3.4 * u, y]], '#8d8578');
    poly(ctx, [[x + 0.6 * u, y - 15.5 * u], [x + 2.8 * u, y - 12.4 * u], [x + 3.4 * u, y], [x + 0.9 * u, y]], '#756d60');
    ctx.fillStyle = '#3a342c';
    ctx.fillRect(x - 0.8 * u, y - 11.6 * u, 1.5 * u, 2.6 * u);
    ctx.fillRect(x - 0.5 * u, y - 7.6 * u, 1.1 * u, 1.9 * u);
    ctx.fillRect(x - 0.95 * u, y - 3.4 * u, 1.9 * u, 3.4 * u);
    ctx.fillStyle = 'rgba(70,130,80,0.75)';
    for (let i = 0; i < 6; i++) { ctx.beginPath();
      ctx.arc(x + Math.sin(p.seed * 30 + i * 2.2) * 2.2 * u, y - (2 + i * 1.9) * u, 0.85 * u, 0, 7); ctx.fill(); }
  },
  finger(ctx, x, y, u, p) {
    poly(ctx, [[x - 1.9 * u, y], [x - 1.5 * u, y - 9 * u], [x - 0.5 * u, y - 12.6 * u],
      [x + 0.9 * u, y - 12.2 * u], [x + 1.7 * u, y - 8 * u], [x + 2 * u, y]], '#8a7f74');
    poly(ctx, [[x - 0.5 * u, y - 12.6 * u], [x + 0.9 * u, y - 12.2 * u], [x + 1.1 * u, y - 9.4 * u], [x - 0.2 * u, y - 9.8 * u]], '#a89a8a');
    ctx.strokeStyle = 'rgba(60,50,44,0.55)'; ctx.lineWidth = Math.max(1, 0.22 * u);
    for (const yy of [-4.2, -7.4]) { ctx.beginPath(); ctx.moveTo(x - 1.6 * u, y + yy * u);
      ctx.quadraticCurveTo(x, y + (yy - 0.7) * u, x + 1.8 * u, y + yy * u); ctx.stroke(); }
  },
  gate(ctx, x, y, u) {
    shadow(ctx, x, y, 4.4 * u, 0.2);
    ctx.fillStyle = '#b03a2a';
    ctx.fillRect(x - 3.6 * u, y - 8.6 * u, 0.85 * u, 8.6 * u);
    ctx.fillRect(x + 2.75 * u, y - 8.6 * u, 0.85 * u, 8.6 * u);
    ctx.fillRect(x - 4.9 * u, y - 9.6 * u, 9.8 * u, 0.95 * u);
    ctx.fillRect(x - 4.1 * u, y - 7.5 * u, 8.2 * u, 0.7 * u);
    ctx.fillRect(x - 0.4 * u, y - 8.65 * u, 0.8 * u, 1.15 * u);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 2.75 * u, y - 8.6 * u, 0.85 * u, 8.6 * u);
  },
  temple(ctx, x, y, u) {
    shadow(ctx, x, y, 11 * u, 0.22);
    ctx.fillStyle = '#ddd3bc'; ctx.fillRect(x - 8.6 * u, y - 1.6 * u, 17.2 * u, 1.6 * u);
    ctx.fillStyle = '#cfc2a6'; ctx.fillRect(x - 7.2 * u, y - 3 * u, 14.4 * u, 1.5 * u);
    for (let i = 0; i < 6; i++) {
      const cx = x - 6.2 * u + i * 2.5 * u;
      ctx.fillStyle = '#efe6cf'; ctx.fillRect(cx - 0.55 * u, y - 10.6 * u, 1.1 * u, 7.7 * u);
      ctx.fillStyle = 'rgba(140,120,90,0.4)'; ctx.fillRect(cx + 0.22 * u, y - 10.6 * u, 0.33 * u, 7.7 * u);
    }
    poly(ctx, [[x - 8.8 * u, y - 10.6 * u], [x, y - 15.8 * u], [x + 8.8 * u, y - 10.6 * u]], '#b03a2a');
    poly(ctx, [[x, y - 15.8 * u], [x + 8.8 * u, y - 10.6 * u], [x + 6.4 * u, y - 10.6 * u]], 'rgba(0,0,0,0.2)');
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(x, y - 12.3 * u, 1.15 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a2e22'; ctx.beginPath(); ctx.arc(x, y - 12.3 * u, 0.55 * u, 0, 7); ctx.fill();
  },
  crystal(ctx, x, y, u, p, sky, time) {
    const pulse = 0.75 + Math.sin(time * 2.2 + p.seed * 30) * 0.25;
    const glow = ctx.createRadialGradient(x, y - 2.6 * u, 0, x, y - 2.6 * u, 4.4 * u);
    glow.addColorStop(0, `rgba(120,220,255,${0.5 * pulse})`); glow.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 2.6 * u, 4.4 * u, 0, 7); ctx.fill();
    for (const [ox, hh, ww, col] of [[-1.1, 3.6, 0.85, '#5fb8d8'], [0.15, 5.6, 1.05, '#8fe3ff'], [1.25, 2.9, 0.7, '#4a9ec4']]) {
      poly(ctx, [[x + (ox - ww) * u, y], [x + ox * u, y - hh * u], [x + (ox + ww) * u, y]], col);
      poly(ctx, [[x + ox * u, y - hh * u], [x + (ox + ww) * u, y], [x + (ox + ww * 0.25) * u, y]], 'rgba(255,255,255,0.45)');
    }
  },
  waterfall(ctx, x, y, u, p, sky, time) {
    poly(ctx, [[x - 6.5 * u, y + 0.4 * u], [x - 3.4 * u, y - 15 * u], [x - 1.4 * u, y - 15.8 * u], [x - 2.2 * u, y + 0.4 * u]], '#6e6258');
    poly(ctx, [[x + 6.5 * u, y + 0.4 * u], [x + 3.4 * u, y - 15 * u], [x + 1.4 * u, y - 15.8 * u], [x + 2.2 * u, y + 0.4 * u]], '#7d7062');
    const g = ctx.createLinearGradient(0, y - 15 * u, 0, y);
    g.addColorStop(0, 'rgba(190,235,255,0.95)'); g.addColorStop(1, 'rgba(120,200,240,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 1.9 * u, y - 15.4 * u); ctx.lineTo(x + 1.9 * u, y - 15.4 * u);
    ctx.lineTo(x + 2.6 * u, y + 0.3 * u); ctx.lineTo(x - 2.6 * u, y + 0.3 * u);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      ctx.lineWidth = Math.max(1, 0.34 * u);
      const lx = x + (i - 2) * 1.05 * u;
      const off = ((time * 6 + i * 2.7 + p.seed * 9) % 3);
      ctx.beginPath(); ctx.moveTo(lx, y - (14 - off) * u); ctx.lineTo(lx, y - (11.5 - off) * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx, y - (8 - off) * u); ctx.lineTo(lx, y - (5.5 - off) * u); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(230,248,255,0.8)';
    for (let i = 0; i < 6; i++) {
      const mx = x + Math.sin(i * 2.4 + time * 1.6) * 3.4 * u;
      ctx.beginPath(); ctx.ellipse(mx, y + 0.25 * u, (1.5 + (i % 3) * 0.5) * u, 0.55 * u, 0, 0, 7); ctx.fill();
    }
    // Rainbow in the spray.
    ctx.globalAlpha = 0.4;
    for (const [r, col] of [[7.5, '#e05545'], [6.7, '#f2a03c'], [5.9, '#ffd166'], [5.1, '#57b368'], [4.3, '#4a9ec4']]) {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.55 * u);
      ctx.beginPath(); ctx.arc(x, y - 0.5 * u, r * u, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },
  pyramid(ctx, x, y, u, p) {
    shadow(ctx, x, y, 12 * u, 0.2);
    poly(ctx, [[x - 12 * u, y], [x, y - 13.5 * u], [x + 12 * u, y]], '#d8a860');
    poly(ctx, [[x, y - 13.5 * u], [x + 12 * u, y], [x + 3.5 * u, y]], '#b9863f');
    ctx.strokeStyle = 'rgba(120,84,40,0.55)'; ctx.lineWidth = Math.max(1, 0.22 * u);
    for (let i = 1; i < 6; i++) {
      const yy = y - i * 2.2 * u, ww = 12 * u * (1 - i * 2.2 / 13.5);
      ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x + ww, yy); ctx.stroke();
    }
    poly(ctx, [[x - 1.7 * u, y], [x, y - 4.6 * u], [x + 1.7 * u, y]], '#3a2c1c');
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(x, y - 13.9 * u, 0.85 * u, 0, 7); ctx.fill();
  },
  bellTower(ctx, x, y, u, p, sky, time) {
    const bob = Math.sin(time * 0.9 + p.seed * 8) * 0.18 * u;
    y += bob;
    poly(ctx, [[x - 3.4 * u, y + 1 * u], [x - 2.7 * u, y - 11 * u], [x + 2.7 * u, y - 11 * u], [x + 3.4 * u, y + 1 * u]], '#8d8578');
    poly(ctx, [[x + 0.4 * u, y - 11 * u], [x + 2.7 * u, y - 11 * u], [x + 3.4 * u, y + 1 * u], [x + 0.9 * u, y + 1 * u]], '#756d60');
    ctx.fillStyle = '#3a342c';
    ctx.beginPath(); ctx.roundRect(x - 1.5 * u, y - 10.2 * u, 3 * u, 4.6 * u, 1.4 * u); ctx.fill();
    ctx.fillStyle = '#c9a13c';
    ctx.beginPath(); ctx.moveTo(x - 1.15 * u, y - 6.2 * u);
    ctx.quadraticCurveTo(x - 1.2 * u, y - 9.6 * u, x, y - 9.8 * u);
    ctx.quadraticCurveTo(x + 1.2 * u, y - 9.6 * u, x + 1.15 * u, y - 6.2 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6a24'; ctx.fillRect(x - 1.35 * u, y - 6.35 * u, 2.7 * u, 0.5 * u);
    ctx.fillStyle = 'rgba(70,130,80,0.8)';
    for (let i = 0; i < 5; i++) { ctx.beginPath();
      ctx.arc(x + Math.sin(p.seed * 24 + i * 2.6) * 2.4 * u, y - (1 + i * 1.8) * u, 0.8 * u, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, 0.28 * u);
    ctx.beginPath(); ctx.ellipse(x, y + 1.1 * u, (5 + Math.sin(time * 1.8) * 0.7) * u, 1 * u, 0, 0, 7); ctx.stroke();
  },
  toe(ctx, x, y, u, p) {
    shadow(ctx, x, y, 3.6 * u, 0.2);
    ctx.fillStyle = '#9a8a76';
    ctx.beginPath(); ctx.ellipse(x, y - 2.6 * u, 3.1 * u, 2.9 * u, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 3.1 * u, y - 2.6 * u, 6.2 * u, 2.6 * u);
    ctx.fillStyle = '#e9e2d0';
    ctx.beginPath(); ctx.ellipse(x, y - 4.6 * u, 1.9 * u, 1.15 * u, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,76,60,0.6)'; ctx.lineWidth = Math.max(1, 0.26 * u);
    ctx.beginPath(); ctx.moveTo(x - 2.9 * u, y - 1.7 * u);
    ctx.quadraticCurveTo(x, y - 2.5 * u, x + 2.9 * u, y - 1.7 * u); ctx.stroke();
  },
  mushroom(ctx, x, y, u, p, sky, time) {
    const pulse = 0.7 + Math.sin(time * 2.6 + p.seed * 26) * 0.3;
    ctx.fillStyle = '#e8dcc2'; ctx.fillRect(x - 0.42 * u, y - 2.2 * u, 0.84 * u, 2.2 * u);
    const glow = ctx.createRadialGradient(x, y - 2.6 * u, 0, x, y - 2.6 * u, 2.6 * u);
    glow.addColorStop(0, `rgba(255,150,80,${0.55 * pulse})`); glow.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 2.6 * u, 2.6 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8542e';
    ctx.beginPath(); ctx.ellipse(x, y - 2.3 * u, 1.9 * u, 1.15 * u, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    for (const [ox, oy] of [[-0.9, -2.9], [0.2, -3.25], [1.0, -2.75]]) {
      ctx.beginPath(); ctx.arc(x + ox * u, y + oy * u, 0.3 * u, 0, 7); ctx.fill();
    }
  },
  flowers(ctx, x, y, u, p, sky, time) {
    const cols = ['#e86a8a', '#ffd166', '#f6f0ff', '#f28a4a'];
    ctx.strokeStyle = '#2e7d46'; ctx.lineWidth = Math.max(1, 0.16 * u); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const ox = Math.sin(p.seed * 40 + i * 2.5) * 1.3 * u;
      const sway = Math.sin(time * 2 + p.seed * 20 + i) * 0.22 * u;
      ctx.beginPath(); ctx.moveTo(x + ox, y);
      ctx.quadraticCurveTo(x + ox + sway * 0.5, y - 0.9 * u, x + ox + sway, y - 1.5 * u); ctx.stroke();
      ctx.fillStyle = cols[(i + Math.floor(p.seed * 9)) % 4];
      ctx.beginPath(); ctx.arc(x + ox + sway, y - 1.65 * u, 0.42 * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath(); ctx.arc(x + ox + sway, y - 1.65 * u, 0.17 * u, 0, 7); ctx.fill();
    }
  },
  grass(ctx, x, y, u, p, sky, time) {
    ctx.strokeStyle = 'rgba(58,140,74,0.9)'; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ox = (i - 2.5) * 0.42 * u;
      const sway = Math.sin(time * 2.4 + p.seed * 24 + i * 1.3) * 0.3 * u;
      ctx.lineWidth = Math.max(1, 0.2 * u);
      ctx.beginPath(); ctx.moveTo(x + ox, y);
      ctx.quadraticCurveTo(x + ox + sway * 0.4, y - 1 * u, x + ox + sway + (i - 2.5) * 0.22 * u, y - (1.6 + (i % 3) * 0.35) * u);
      ctx.stroke();
    }
  },
  eyeStone(ctx, x, y, u) { /* the eye itself is drawn by drawGodEye */ },
  ember(ctx, x, y, u, p, sky, time) {
    if (p.taken) return;
    const bob = Math.sin(time * 2.6 + p.seed * 20) * 0.35 * u;
    const cy = y - 2.1 * u + bob;
    const glow = ctx.createRadialGradient(x, cy, 0, x, cy, 2.2 * u);
    glow.addColorStop(0, 'rgba(255,205,110,0.9)'); glow.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, cy, 2.2 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    poly(ctx, [[x, cy - 0.85 * u], [x + 0.55 * u, cy], [x, cy + 0.85 * u], [x - 0.55 * u, cy]], '#ffe9b0');
  },
  boat(ctx, x, y, u, p, sky, time) {
    const bob = Math.sin(time * 1.3 + p.seed * 12) * 0.22 * u;
    y += bob;
    poly(ctx, [[x - 4.6 * u, y - 0.6 * u], [x + 4.6 * u, y - 0.6 * u], [x + 3.2 * u, y + 1.1 * u], [x - 3 * u, y + 1.1 * u]], '#7a4a2e');
    ctx.fillStyle = '#5d3822'; ctx.fillRect(x - 0.18 * u, y - 8.6 * u, 0.36 * u, 8.2 * u);
    poly(ctx, [[x + 0.3 * u, y - 8.4 * u], [x + 0.3 * u, y - 1.6 * u], [x + 4.1 * u, y - 1.6 * u]], '#f6ecd8');
    poly(ctx, [[x - 0.3 * u, y - 7.6 * u], [x - 0.3 * u, y - 1.6 * u], [x - 3.1 * u, y - 1.6 * u]], '#e8d9ba');
    poly(ctx, [[x, y - 8.6 * u], [x + 1.9 * u, y - 8.15 * u], [x, y - 7.7 * u]], '#d8a03c');
  },
};
function pineTree(ctx, x, y, u, dark, light) {
  shadow(ctx, x, y, 1.9 * u);
  ctx.fillStyle = '#54402c'; ctx.fillRect(x - 0.3 * u, y - 2.2 * u, 0.6 * u, 2.2 * u);
  for (let i = 0; i < 3; i++) {
    const wdt = (3.1 - i * 0.75) * u, base = y - (1.7 + i * 2.1) * u, top = base - 3.1 * u;
    poly(ctx, [[x - wdt, base], [x, top], [x + wdt, base]], i % 2 ? light : dark);
    if (light === '#e8f2f4') poly(ctx, [[x - wdt * 0.55, base - 1.5 * u], [x, top], [x + wdt * 0.55, base - 1.5 * u]], '#ffffff');
  }
}

export function drawProps(ctx, w, h, cam, sky, time, props, maxDist = 340) {
  const items = [];
  for (const p of props) {
    const d = Math.hypot(p.x - cam.x, p.z - cam.z);
    if (d > maxDist) continue;
    const pr = cam.project(p.x, p.y, p.z, w, h);
    if (!pr || pr.x < -260 || pr.x > w + 260) continue;
    items.push({ p, pr, d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { p, pr, d } of items) {
    const u = (pr.f / pr.d) * p.s;
    if (u < 0.35) continue;
    const fogK = clamp((d - 190) / 220, 0, 0.55);
    if (fogK > 0.03) ctx.globalAlpha = 1 - fogK * 0.75;
    PAINTERS[p.type]?.(ctx, pr.x, pr.y, u, p, sky, time);
    ctx.globalAlpha = 1;
  }
}

// The god's eye set into the summit face. `open` 0..1: it wakes as you climb.
export function drawGodEye(ctx, w, h, cam, sky, time, open, lookX = 0, lookY = 0) {
  const ex = PEAK.x, ez = PEAK.z + 24, ey = heightAt(ex, ez) + 25;
  const pr = cam.project(ex, ey, ez, w, h);
  if (!pr) return null;
  const u = pr.f / pr.d;
  const W = 82 * u, H = 44 * u;
  if (W < 6) return pr;
  // Halo ring and a shaft of waking light behind the summit.
  ctx.save(); ctx.translate(pr.x, pr.y - H * 0.32);
  const halo = ctx.createRadialGradient(0, 0, W * 0.3, 0, 0, W * 0.95);
  halo.addColorStop(0, 'rgba(255,214,130,0)');
  halo.addColorStop(0.72, `rgba(255,214,130,${0.16 + open * 0.2})`);
  halo.addColorStop(0.8, `rgba(255,230,170,${0.3 + open * 0.35})`);
  halo.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, W * 0.95, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(255,226,160,${0.35 + open * 0.4})`;
  ctx.lineWidth = Math.max(1.2, H * 0.035);
  ctx.beginPath(); ctx.arc(0, 0, W * 0.74, 0, 7); ctx.stroke();
  ctx.restore();
  // A shaft of waking light from the eye down the lantern route.
  if (open > 0.35) {
    const foot = cam.project(PEAK.x - 18, heightAt(PEAK.x - 18, PEAK.z + 86), PEAK.z + 86, w, h);
    if (foot) {
      const bg = ctx.createLinearGradient(pr.x, pr.y, foot.x, foot.y);
      bg.addColorStop(0, `rgba(255,226,160,${0.34 * open})`);
      bg.addColorStop(1, 'rgba(255,226,160,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(pr.x - W * 0.13, pr.y);
      ctx.lineTo(pr.x + W * 0.13, pr.y);
      ctx.lineTo(foot.x + W * 0.3, foot.y);
      ctx.lineTo(foot.x - W * 0.3, foot.y);
      ctx.closePath(); ctx.fill();
    }
  }
  const blink = Math.pow(Math.max(0, Math.sin(time * 0.45)), 24) * 0.85;
  const lid = clamp(open, 0.06, 1) * (1 - blink);
  ctx.save();
  ctx.translate(pr.x, pr.y);
  // The eye is set into the mountain's face: a brow ridge of rock above,
  // cheek ridges below, veins and vines running down into the slope.
  ctx.fillStyle = '#6e6258';
  ctx.beginPath();
  ctx.moveTo(-W * 0.62, -H * 0.18);
  ctx.quadraticCurveTo(-W * 0.3, -H * 0.95, 0, -H * 0.92);
  ctx.quadraticCurveTo(W * 0.34, -H * 0.95, W * 0.62, -H * 0.18);
  ctx.quadraticCurveTo(W * 0.3, -H * 0.52, 0, -H * 0.5);
  ctx.quadraticCurveTo(-W * 0.3, -H * 0.52, -W * 0.62, -H * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(-W * 0.4, -H * 0.62);
  ctx.quadraticCurveTo(0, -H * 0.98, W * 0.42, -H * 0.6);
  ctx.quadraticCurveTo(W * 0.2, -H * 0.72, 0, -H * 0.7);
  ctx.quadraticCurveTo(-W * 0.2, -H * 0.74, -W * 0.4, -H * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7d7062';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * W * 0.52, H * 0.02);
    ctx.quadraticCurveTo(side * W * 0.56, H * 0.6, side * W * 0.38, H * 1.0);
    ctx.quadraticCurveTo(side * W * 0.16, H * 0.8, side * W * 0.2, H * 0.34);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(122,46,34,0.55)'; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const sx = (i - 3) / 3 * W * 0.42;
    ctx.lineWidth = Math.max(1, H * 0.028);
    ctx.beginPath(); ctx.moveTo(sx, H * 0.3);
    ctx.quadraticCurveTo(sx * 1.2, H * 0.8, sx * 1.35 + Math.sin(i * 7) * W * 0.04, H * 1.3);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(58,110,66,0.6)';
  for (let i = 0; i < 5; i++) {
    const sx = (i - 2) / 2 * W * 0.5;
    ctx.lineWidth = Math.max(1, H * 0.035);
    ctx.beginPath(); ctx.moveTo(sx, -H * 0.55);
    ctx.quadraticCurveTo(sx * 1.1, -H * 0.1, sx * 0.92, H * 0.42);
    ctx.stroke();
  }
  // Soft socket shadow only — the eye itself is the silhouette.
  ctx.fillStyle = 'rgba(38,34,40,0.16)';
  ctx.beginPath(); ctx.ellipse(0, H * 0.04, W * 0.52, H * 0.42, 0, 0, 7); ctx.fill();
  // Almond of the eye.
  ctx.beginPath();
  ctx.moveTo(-W / 2, 0);
  ctx.quadraticCurveTo(0, -H * lid, W / 2, 0);
  ctx.quadraticCurveTo(0, H * 0.72 * lid, -W / 2, 0);
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.5);
  g.addColorStop(0, '#fff6dd'); g.addColorStop(0.7, '#f3dfae'); g.addColorStop(1, '#c9a86a');
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // Iris, tracking the climber.
  const ix = lookX * W * 0.16, iy = lookY * H * 0.2;
  const ig = ctx.createRadialGradient(ix, iy, 0, ix, iy, H * 0.52);
  ig.addColorStop(0, '#ffcf5e'); ig.addColorStop(0.55, '#e07f24'); ig.addColorStop(1, '#8a3c14');
  ctx.fillStyle = ig;
  ctx.beginPath(); ctx.arc(ix, iy, H * 0.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.6)'; ctx.lineWidth = Math.max(1, H * 0.03);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * H * 0.2, iy + Math.sin(a) * H * 0.2);
    ctx.lineTo(ix + Math.cos(a) * H * 0.48, iy + Math.sin(a) * H * 0.48); ctx.stroke();
  }
  ctx.fillStyle = '#160f0c';
  ctx.beginPath(); ctx.ellipse(ix, iy, H * 0.17, H * 0.34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(ix - H * 0.13, iy - H * 0.17, H * 0.07, 0, 7); ctx.fill();
  ctx.restore();
  // Heavy stone lid line.
  ctx.save(); ctx.translate(pr.x, pr.y);
  ctx.strokeStyle = 'rgba(30,26,32,0.85)'; ctx.lineWidth = Math.max(1.5, H * 0.055); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W / 2, 0);
  ctx.quadraticCurveTo(0, -H * lid, W / 2, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,26,32,0.4)'; ctx.lineWidth = Math.max(1, H * 0.03);
  ctx.beginPath(); ctx.moveTo(-W / 2, 0);
  ctx.quadraticCurveTo(0, H * 0.72 * lid, W / 2, 0); ctx.stroke();
  ctx.restore();
  return pr;
}

// The lantern route drawn as a worn, warm-lit path hugging the terrain, so
// the way up reads from the shore in a single glance.
export function drawRoute(ctx, w, h, cam, sky, time, points) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [widthK, style] of [[2.6, 'rgba(240,214,160,0.5)'], [1.15, 'rgba(255,226,170,0.75)']]) {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1];
      const pa = cam.project(ax, heightAt(ax, az) + 0.55, az, w, h);
      const pb = cam.project(bx, heightAt(bx, bz) + 0.55, bz, w, h);
      if (!pa || !pb) continue;
      const u = pa.f / pa.d;
      if (u < 0.12) continue;
      ctx.strokeStyle = style;
      ctx.lineWidth = Math.min(26, Math.max(1, widthK * u));
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
  }
  // Warm pools of light at each lantern, breathing gently.
  for (let i = 0; i < points.length; i += 1) {
    const [x, z] = points[i];
    const pr = cam.project(x, heightAt(x, z) + 2.6, z, w, h);
    if (!pr) continue;
    const u = pr.f / pr.d;
    if (u < 0.15) continue;
    const r = Math.min(44, (3.4 + Math.sin(time * 5 + i * 1.7) * 0.5) * u);
    const g = ctx.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, r);
    g.addColorStop(0, 'rgba(255,205,110,0.55)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, 7); ctx.fill();
  }
}
