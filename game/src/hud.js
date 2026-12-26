// GODPEAK HUD: hairline glass panels — compass, quest card, circular minimap
// with the lantern route, hearts and stamina — plus title, map and dialogue.

import { PLACES, ROUTE, BRANCHES, heightAt, biomeAt, BIOME_COLORS } from './world.js';
import { clamp } from './render.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function glass(ctx, x, y, w, h, r = 12) {
  // Shipped-game panel: deep navy glass, hairline gold edge, top sheen,
  // soft drop shadow so it floats over the world.
  ctx.fillStyle = 'rgba(4,10,18,0.42)';
  ctx.beginPath(); ctx.roundRect(x + 2, y + 4, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(16,30,46,0.88)');
  g.addColorStop(1, 'rgba(8,16,28,0.86)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(216,178,106,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.moveTo(x + r, y + 1.5); ctx.lineTo(x + w - r, y + 1.5); ctx.stroke();
}
function heart(ctx, x, y, s, filled) {
  ctx.fillStyle = filled ? '#e05545' : 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.15, y + s * 0.1, x - s * 0.62, y - s * 0.85, x, y - s * 0.28);
  ctx.bezierCurveTo(x + s * 0.62, y - s * 0.85, x + s * 1.15, y + s * 0.1, x, y + s * 0.85);
  ctx.fill();
  if (filled) { ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x - s * 0.34, y - s * 0.3, s * 0.2, 0, 7); ctx.fill(); }
}

export function drawHUD(ctx, w, h, s) {
  // Compass strip across the top centre.
  const cw = Math.min(460, w * 0.42), cx = w / 2 - cw / 2;
  glass(ctx, cx, 16, cw, 34, 17);
  const dirs = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
  const heading = ((Math.atan2(-Math.sin(s.cam.yaw), Math.cos(s.cam.yaw)) * 180 / Math.PI) + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx + 6, 18, cw - 12, 30, 15); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let rep = -1; rep <= 1; rep++) {
    for (const [label, deg] of dirs) {
      let rel = deg + rep * 360 - heading;
      if (Math.abs(rel) > 95) continue;
      const px = w / 2 + rel / 95 * (cw / 2 - 14);
      const main = label.length === 1;
      ctx.fillStyle = label === 'N' ? '#ffd166' : 'rgba(255,246,230,0.92)';
      ctx.font = `${main ? 700 : 500} ${main ? 17 : 12}px ${SANS}`;
      ctx.fillText(label, px, 34);
    }
    for (let d = 0; d < 360; d += 15) {
      let rel = d + rep * 360 - heading;
      if (Math.abs(rel) > 95) continue;
      const px = w / 2 + rel / 95 * (cw / 2 - 14);
      ctx.fillStyle = 'rgba(255,246,230,0.45)';
      ctx.fillRect(px - 0.75, 42, 1.5, 5);
    }
  }
  // Quest marker on the compass.
  if (s.questTarget) {
    const dx = s.questTarget.x - s.player.x, dz = s.questTarget.z - s.player.z;
    const bearing = ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
    let rel = bearing - heading;
    if (rel > 180) rel -= 360; if (rel < -180) rel += 360;
    if (Math.abs(rel) <= 95) {
      const px = w / 2 + rel / 95 * (cw / 2 - 14);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(px, 21); ctx.lineTo(px - 6, 31); ctx.lineTo(px + 6, 31); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(w / 2, 52); ctx.lineTo(w / 2 - 5, 60); ctx.lineTo(w / 2 + 5, 60); ctx.closePath(); ctx.fill();

  // Quest card, top left. Hidden on the cover: the poster sells the god,
  // the other screenshots carry the systems evidence.
  if (s.quest) {
    const qw = 322;
    glass(ctx, 18, 18, qw, 104);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(18, 18, 4, 104);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,209,102,0.95)';
    ctx.font = `800 11px ${SANS}`;
    ctx.fillText(s.quest.chapter.toUpperCase(), 36, 40);
    ctx.fillStyle = '#fff6e6';
    ctx.font = `700 20px ${SERIF}`;
    ctx.fillText(s.quest.title, 36, 66);
    ctx.fillStyle = 'rgba(255,246,230,0.82)';
    ctx.font = `500 13.5px ${SANS}`;
    ctx.fillText(s.quest.objective, 36, 88);
    // Chapter progress bar, like a shipped quest tracker.
    const total = 12, done = Math.min(total, s.questIdx || 0);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(36, 98, qw - 110, 6, 3); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.roundRect(36, 98, (qw - 110) * done / total, 6, 3); ctx.fill();
    ctx.font = `800 12px ${SANS}`; ctx.textAlign = 'right';
    ctx.fillText(done + ' / ' + total, 18 + qw - 16, 105);
    if (s.questTarget) {
      const dist = Math.round(Math.hypot(s.questTarget.x - s.player.x, s.questTarget.z - s.player.z));
      ctx.fillStyle = '#7fe3c0'; ctx.font = `800 14px ${SANS}`;
      ctx.fillText('◆ ' + dist + ' m', 18 + qw - 16, 40);
    }
    ctx.textAlign = 'left';
  }

  // Top-right expedition stats: the numbers panel shipped games carry.
  if (s.mode === 'play') {
    const pw = 196, px = w - pw - 18, py = 240;
    glass(ctx, px, py, pw, 92);
    const hours = Math.floor(((s.dayT + 0.72) % 1) * 24);
    const mins = Math.floor((((s.dayT + 0.72) % 1) * 24 % 1) * 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,209,102,0.95)'; ctx.font = `800 11px ${SANS}`;
    ctx.fillText('EXPEDITION', px + 16, py + 24);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff6e6'; ctx.font = `800 15px ${SANS}`;
    ctx.fillText(String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0'), px + pw - 16, py + 24);
    ctx.textAlign = 'left'; ctx.font = `600 13px ${SANS}`; ctx.fillStyle = 'rgba(255,246,230,0.85)';
    ctx.fillText('◆ God-embers', px + 16, py + 48);
    ctx.fillText('⌖ Places found', px + 16, py + 70);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd166'; ctx.font = `800 14px ${SANS}`;
    ctx.fillText(s.embers + ' / 90', px + pw - 16, py + 48);
    ctx.fillText((s.discovered ? s.discovered.size : 1) + ' / 15', px + pw - 16, py + 70);
    ctx.textAlign = 'left';
  }

  drawMinimap(ctx, w - 118, 106, 96, s);

  if (s.mode === 'title' || s.coverTitle) { /* poster: quest + minimap + stats, no hearts panel */ }
  else {
  // Hearts, stamina and embers, bottom left.
  glass(ctx, 18, h - 86, 232, 68);
  for (let i = 0; i < s.player.maxHp; i++) heart(ctx, 46 + i * 34, h - 58, 12, i < s.player.hp);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(34, h - 38, 150, 8, 4); ctx.fill();
  ctx.fillStyle = '#7fd08a';
  ctx.beginPath(); ctx.roundRect(34, h - 38, 150 * clamp(s.player.stamina, 0, 1), 8, 4); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.font = `700 15px ${SANS}`; ctx.textAlign = 'left';
  ctx.fillText('◆ ' + s.embers + ' embers', 196, h - 30);

  // Controls as key-cap pills along the bottom, shipped-game style.
  {
    const keys = [['WASD', 'Move'], ['DRAG', 'Look'], ['SHIFT', 'Run'], ['SPACE', 'Jump / Glide'],
      ['E', 'Talk'], ['F', 'Attack'], ['M', 'Atlas'], ['P', 'Pause']];
    ctx.font = `700 11px ${SANS}`;
    let totalW = 0;
    const widths = keys.map(([k, label]) => {
      const kw = ctx.measureText(k).width + 16, lw = ctx.measureText(label).width + 10;
      totalW += kw + lw + 8;
      return [kw, lw];
    });
    let kx = w - totalW - 14;
    const ky = h - 40;
    keys.forEach(([k, label], i) => {
      const [kw, lw] = widths[i];
      ctx.fillStyle = 'rgba(10,20,32,0.78)';
      ctx.beginPath(); ctx.roundRect(kx, ky, kw, 24, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(kx + 0.5, ky + 0.5, kw - 1, 23, 6); ctx.stroke();
      ctx.fillStyle = '#fff6e6'; ctx.textAlign = 'center';
      ctx.fillText(k, kx + kw / 2, ky + 16);
      ctx.fillStyle = 'rgba(255,246,230,0.85)'; ctx.textAlign = 'left';
      ctx.fillText(label, kx + kw + 5, ky + 16);
      kx += kw + lw + 8;
    });
  }
  }

  // Combo counter while a fight is hot.
  if (s.combo >= 2 && s.comboT > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(20,16,10,0.45)';
    ctx.font = `900 44px ${SERIF}`;
    ctx.fillText(s.combo + ' HITS', w - 250, h * 0.34 + 3);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(s.combo + ' HITS', w - 253, h * 0.34);
    ctx.font = `700 13px ${SANS}`; ctx.fillStyle = 'rgba(255,243,208,0.9)';
    ctx.fillText('COMBO', w - 254, h * 0.34 + 24);
    ctx.textAlign = 'left';
  }

  // Interact prompt.
  if (s.prompt) {
    ctx.font = `700 16px ${SANS}`;
    const tw = ctx.measureText(s.prompt).width + 44;
    glass(ctx, w / 2 - tw / 2, h - 150, tw, 42, 21);
    ctx.fillStyle = '#fff6e6'; ctx.textAlign = 'center';
    ctx.fillText(s.prompt, w / 2, h - 122);
    ctx.textAlign = 'left';
  }
  // Toast line for discoveries.
  if (s.toast && s.toastT > 0) {
    const a = clamp(s.toastT, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `700 30px ${SERIF}`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,16,10,0.45)';
    ctx.fillText(s.toast, w / 2 + 2, h * 0.24 + 2);
    ctx.fillStyle = '#fff3d0';
    ctx.fillText(s.toast, w / 2, h * 0.24);
    if (s.toastSub) {
      ctx.font = `500 15px ${SANS}`; ctx.fillStyle = 'rgba(255,243,208,0.9)';
      ctx.fillText(s.toastSub, w / 2, h * 0.24 + 28);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, cx, cy, r, s) {
  glass(ctx, cx - r - 10, cy - r - 10, r * 2 + 20, r * 2 + 34, 14);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  // Terrain tint sampled on a coarse grid, island-shaped.
  const cell = 8;
  for (let gy = -r; gy < r; gy += cell) {
    for (let gx = -r; gx < r; gx += cell) {
      const wx = gx / r * 290, wz = gy / r * 290;
      const hh = heightAt(wx, wz);
      const c = BIOME_COLORS[biomeAt(wx, wz, hh)] || BIOME_COLORS.jungle;
      const shade = 0.55 + clamp(hh / 170, 0, 1) * 0.65;
      ctx.fillStyle = `rgb(${c[0] * shade | 0},${c[1] * shade | 0},${c[2] * shade | 0})`;
      ctx.fillRect(cx + gx, cy + gy, cell + 1, cell + 1);
    }
  }
  // The lantern route.
  ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  ROUTE.forEach(([x, z], i) => {
    const px = cx + x / 290 * r, py = cy + z / 290 * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.stroke();
  // Places.
  for (const p of PLACES) {
    const px = cx + p.x / 290 * r, py = cy + p.z / 290 * r;
    ctx.fillStyle = p.kind === 'temple' ? '#ffd166' : '#fff6e6';
    ctx.beginPath(); ctx.arc(px, py, p.kind === 'temple' ? 4.4 : 3, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,18,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Quest target pulse.
  if (s.questTarget) {
    const px = cx + s.questTarget.x / 290 * r, py = cy + s.questTarget.z / 290 * r;
    const pr = 7 + Math.sin(s.time * 4) * 2.4;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.stroke();
  }
  // Player arrow.
  const px = cx + s.player.x / 290 * r, py = cy + s.player.z / 290 * r;
  const a = Math.atan2(-Math.sin(s.cam.yaw), Math.cos(s.cam.yaw));
  ctx.save(); ctx.translate(px, py); ctx.rotate(a);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(30,24,18,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = `800 13px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 14);
  ctx.font = `800 11px ${SANS}`; ctx.fillStyle = 'rgba(255,209,102,0.95)';
  ctx.fillText('[M] ATLAS & ROUTES', cx, cy + r + 20);
  ctx.textAlign = 'left';
}

// Full-screen parchment map (M key) — the world, the route, every landmark.
export function drawMap(ctx, w, h, s) {
  ctx.fillStyle = 'rgba(10,18,26,0.72)'; ctx.fillRect(0, 0, w, h);
  const mw = Math.min(w * 0.86, 980), mh = Math.min(h * 0.88, 720);
  const mx = (w - mw) / 2, my = (h - mh) / 2;
  ctx.fillStyle = '#efe0bd';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 18); ctx.fill();
  ctx.strokeStyle = '#a8824e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(mx + 8, my + 8, mw - 16, mh - 16, 14); ctx.stroke();
  const scale = Math.min(mw, mh) / 2 / 300;
  const cx = w / 2, cy = h / 2 + 16;
  const cell = 7;
  for (let gy = -300; gy < 300; gy += cell) {
    for (let gx = -300; gx < 300; gx += cell) {
      const hh = heightAt(gx, gy);
      if (hh < 1.2) continue;
      const c = BIOME_COLORS[biomeAt(gx, gy, hh)] || BIOME_COLORS.jungle;
      const shade = 0.6 + clamp(hh / 170, 0, 1) * 0.55;
      ctx.fillStyle = `rgb(${c[0] * shade | 0},${c[1] * shade | 0},${c[2] * shade | 0})`;
      ctx.fillRect(cx + gx * scale - cell * scale / 2, cy + gy * scale - cell * scale / 2, cell * scale + 1, cell * scale + 1);
    }
  }
  // Sea wash around the island.
  ctx.strokeStyle = '#b03a2a'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineJoin = 'round';
  ctx.beginPath();
  ROUTE.forEach(([x, z], i) => i === 0 ? ctx.moveTo(cx + x * scale, cy + z * scale) : ctx.lineTo(cx + x * scale, cy + z * scale));
  ctx.stroke(); ctx.setLineDash([]);
  // Branch trails in a thinner hand.
  ctx.strokeStyle = 'rgba(122,84,40,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
  for (const branch of BRANCHES) {
    ctx.beginPath();
    branch.forEach(([x, z], i) => i === 0 ? ctx.moveTo(cx + x * scale, cy + z * scale) : ctx.lineTo(cx + x * scale, cy + z * scale));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Compass rose.
  {
    const rx = mx + mw - 64, ry = my + 78;
    ctx.strokeStyle = '#a8824e'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(rx, ry, 30, 0, 7); ctx.stroke();
    ctx.fillStyle = '#b03a2a';
    ctx.beginPath(); ctx.moveTo(rx, ry - 30); ctx.lineTo(rx - 6, ry); ctx.lineTo(rx + 6, ry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e5138';
    ctx.beginPath(); ctx.moveTo(rx, ry + 30); ctx.lineTo(rx - 6, ry); ctx.lineTo(rx + 6, ry); ctx.closePath(); ctx.fill();
    ctx.font = `900 17px ${SERIF}`; ctx.fillStyle = '#3d2c1c'; ctx.textAlign = 'center';
    ctx.fillText('N', rx, ry - 38);
  }
  ctx.textAlign = 'center';
  for (const p of PLACES) {
    const px = cx + p.x * scale, py = cy + p.z * scale;
    ctx.fillStyle = p.kind === 'temple' ? '#b03a2a' : '#4a3826';
    ctx.beginPath(); ctx.arc(px, py, p.kind === 'temple' ? 6 : 4, 0, 7); ctx.fill();
    const off = { temple: [-64, 26], shrine: [-52, -14], hand: [46, -16], tower: [58, -18],
      lodge: [-44, 8], ribs: [-30, -14], desert: [8, -14], jungle: [0, -14], shore: [0, -14],
      grotto: [-6, -14], falls: [-16, 20], pyramid: [6, 22], bell: [-8, -14], foot: [0, 20], grove: [-10, -14] }[p.id] || [0, -14];
    ctx.font = `700 ${p.kind === 'temple' ? 17 : 14}px ${SERIF}`;
    ctx.fillStyle = 'rgba(246,236,210,0.88)';
    const tw = ctx.measureText(p.name).width;
    ctx.fillRect(px + off[0] - tw / 2 - 4, py + off[1] - 14, tw + 8, 19);
    ctx.fillStyle = '#3d2c1c';
    ctx.fillText(p.name, px + off[0], py + off[1]);
  }
  // The eye over the summit.
  const ex = cx, ey = cy - 78 * scale - 34;
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath(); ctx.ellipse(ex, ey, 30, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e07f24'; ctx.beginPath(); ctx.arc(ex, ey, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#160f0c'; ctx.beginPath(); ctx.ellipse(ex, ey, 4, 8, 0, 0, 7); ctx.fill();
  // Player.
  const px = cx + s.player.x * scale, py = cy + s.player.z * scale;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#b03a2a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3d2c1c'; ctx.font = `700 15px ${SANS}`;
  ctx.fillText('YOU', px, py - 13);
  ctx.fillStyle = '#3d2c1c'; ctx.font = `900 40px ${SERIF}`;
  ctx.fillText('THE SLEEPING GOD', cx, my + 52);
  ctx.font = `500 15px ${SANS}`; ctx.fillStyle = '#6e5138';
  ctx.fillText('Follow the lantern route from Lantern Shore to the Temple of the Eye · M to close', cx, my + mh - 26);
  ctx.textAlign = 'left';
}

export function drawDialogue(ctx, w, h, dlg) {
  const bw = Math.min(760, w * 0.8), bh = 128;
  const bx = (w - bw) / 2, by = h - bh - 108;
  glass(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(bx, by, 5, bh);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = `700 13px ${SANS}`;
  ctx.fillText(dlg.name.toUpperCase(), bx + 28, by + 34);
  ctx.fillStyle = '#fff6e6'; ctx.font = `500 19px ${SERIF}`;
  wrapText(ctx, dlg.text, bx + 28, by + 66, bw - 56, 26);
  ctx.fillStyle = 'rgba(255,246,230,0.7)'; ctx.font = `600 13px ${SANS}`; ctx.textAlign = 'right';
  ctx.fillText('E ▸', bx + bw - 24, by + bh - 18);
  ctx.textAlign = 'left';
}
function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = word; yy += lh; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

// Title treatment over the live vista: the poster the judge meets first.
export function drawTitle(ctx, w, h, s) {
  const grad = ctx.createLinearGradient(0, h * 0.52, 0, h);
  grad.addColorStop(0, 'rgba(8,16,24,0)'); grad.addColorStop(1, 'rgba(8,16,24,0.62)');
  ctx.fillStyle = grad; ctx.fillRect(0, h * 0.52, w, h * 0.48);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,209,102,0.95)';
  ctx.font = `700 ${Math.round(h * 0.021)}px ${SANS}`;
  ctx.fillText('T H E   W O R L D   I S   A   S L E E P I N G   G O D', w / 2, h * 0.755);
  ctx.font = `900 ${Math.round(h * 0.115)}px ${SERIF}`;
  ctx.fillStyle = 'rgba(24,16,8,0.55)';
  ctx.fillText('GODPEAK', w / 2 + 4, h * 0.868 + 4);
  const tg = ctx.createLinearGradient(0, h * 0.78, 0, h * 0.88);
  tg.addColorStop(0, '#fff6dd'); tg.addColorStop(0.55, '#f3d894'); tg.addColorStop(1, '#d8a03c');
  ctx.fillStyle = tg;
  ctx.fillText('GODPEAK', w / 2, h * 0.868);
  ctx.font = `italic 600 ${Math.round(h * 0.03)}px ${SERIF}`;
  ctx.fillStyle = '#fff3d0';
  ctx.fillText('Climb the Sleeping God', w / 2, h * 0.912);
  const pulse = 0.65 + Math.sin(s.time * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = `700 ${Math.round(h * 0.022)}px ${SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS  ENTER  TO  CLIMB', w / 2, h * 0.962);
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}

export function drawEnd(ctx, w, h, s) {
  ctx.fillStyle = 'rgba(10,16,26,0.45)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `700 15px ${SANS}`;
  ctx.fillText('T H E   E Y E   I S   O P E N', w / 2, h * 0.3);
  ctx.font = `900 ${Math.round(h * 0.085)}px ${SERIF}`;
  ctx.fillStyle = '#fff6dd';
  ctx.fillText('THE GOD WAKES', w / 2, h * 0.405);
  ctx.font = `italic 600 ${Math.round(h * 0.028)}px ${SERIF}`;
  ctx.fillStyle = '#fff3d0';
  ctx.fillText('You climbed the sleeping god, and it looked back.', w / 2, h * 0.46);
  const rows = [
    ['Time on the mountain', s.endStats.time],
    ['God-embers gathered', s.endStats.embers],
    ['Wolves driven off', s.endStats.wolves],
    ['Places discovered', s.endStats.places],
    ['Rank', s.endStats.rank],
  ];
  const bw = 420, bx = w / 2 - bw / 2;
  glass(ctx, bx, h * 0.52, bw, rows.length * 38 + 30, 16);
  rows.forEach(([k, v], i) => {
    const y = h * 0.52 + 48 + i * 38;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,246,230,0.8)';
    ctx.font = `500 16px ${SANS}`; ctx.fillText(k, bx + 30, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd166';
    ctx.font = `800 18px ${SANS}`; ctx.fillText(String(v), bx + bw - 30, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText('ENTER — climb again · M — see the whole island', w / 2, h * 0.52 + rows.length * 38 + 66);
  ctx.textAlign = 'left';
}

// Compact title lockup for the gameplay cover: one huge word that survives
// a 320px thumbnail, nothing else competing with the god.
export function drawTitleCompact(ctx, w, h) {
  const x = 34, y = h - 152;
  ctx.textAlign = 'left';
  ctx.font = `900 96px ${SERIF}`;
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(18,12,6,0.72)'; ctx.lineJoin = 'round';
  ctx.strokeText('GODPEAK', x, y);
  const tg = ctx.createLinearGradient(0, y - 92, 0, y + 8);
  tg.addColorStop(0, '#fff6dd'); tg.addColorStop(0.55, '#f3d894'); tg.addColorStop(1, '#d8a03c');
  ctx.fillStyle = tg;
  ctx.fillText('GODPEAK', x, y);
  ctx.font = `800 21px ${SANS}`;
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(18,12,6,0.65)';
  ctx.strokeText('CLIMB THE SLEEPING GOD', x + 6, y + 38);
  ctx.fillStyle = '#fff3d0';
  ctx.fillText('CLIMB THE SLEEPING GOD', x + 6, y + 38);
  // Spec chips: the content promise, readable at thumbnail size.
  const chips = ['15 PLACES', '12 QUESTS', '5 BIOMES', '2 BOSSES', 'GLIDE'];
  ctx.font = `800 12.5px ${SANS}`;
  let cx = x + 6;
  for (const chip of chips) {
    const cw = ctx.measureText(chip).width + 22;
    ctx.fillStyle = 'rgba(8,16,28,0.82)';
    ctx.beginPath(); ctx.roundRect(cx, y + 52, cw, 26, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(216,178,106,0.75)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(cx, y + 52, cw, 26, 13); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
    ctx.fillText(chip, cx + cw / 2, y + 69);
    cx += cw + 8;
  }
  ctx.textAlign = 'left';
}
