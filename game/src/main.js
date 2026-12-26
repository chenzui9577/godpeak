// GODPEAK — Climb the Sleeping God.
// An open-world climb: one island, five stacked biomes, a lantern route from
// the shore village to the summit temple, and an eye that opens as you rise.
// WASD move, drag mouse to look, Shift run, Space jump/glide, E talk,
// F attack, M map. Hand-written canvas 3D, zero dependencies, no assets.

import { heightAt, slopeAt, biomeAt, buildProps, PLACES, PEAK, mulberry, routePoints, BRANCHES } from './world.js';
import { Camera, drawSky, drawTerrain, drawProps, drawGodEye, drawRoute, skyAt, clamp, lerp } from './render.js';
import { drawClimber, drawVillager, drawWolf, drawGuardian, drawDog, drawBear } from './actors.js';
import { drawHUD, drawMap, drawDialogue, drawTitle, drawTitleCompact, drawEnd } from './hud.js';
import { initAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 800;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const place = id => PLACES.find(p => p.id === id);
const props = buildProps();
const ROUTE_PTS = routePoints(7);
const rnd = mulberry(777);

// Villagers who live at each settlement and carry the story uphill.
const NPC_DEFS = [
  { name: 'Elder Mara', place: 'shore', color: '#8a4a6a', dx: 2, dz: 2,
    lines: ['You came by boat, so the god let you land. Nobody climbs by accident, child.',
      'See the lanterns? They mark the old route — jungle, desert, pine, snow, then the temple.',
      'Follow them to Rootfall Village. And mind the eye. It is only sleeping.'] },
  { name: 'Sef the Rootkeeper', place: 'jungle', color: '#3a7a4a', dx: -3, dz: 3,
    lines: ['Rootfall. The god\'s hair grows thick here, eh? Mind the roots, they move at night.',
      'Gather god-embers on your way — the golden sparks. Five will light your pack like a star.',
      'Then east, to the Ochre Oasis. The water keeper owes me a song.'] },
  { name: 'Ila, Water Keeper', place: 'desert', color: '#c98a3a', dx: 3, dz: -2,
    lines: ['The oasis is the god\'s tear, traveller. Drink, but do not thank the mountain. It listens.',
      'Wolves have come down from the pine dark. Drive them off and the route north is yours.'] },
  { name: 'Bram of Pinewatch', place: 'lodge', color: '#4a5a7a', dx: -2, dz: -3,
    lines: ['Pinewatch. Last warm roof before the snowline. The wind up there has teeth.',
      'Light the shrine brazier on your way. The guardian respects a climber who arrives announced.'] },
  { name: 'The Shrine Keeper', place: 'shrine', color: '#7a8a9a', dx: 4, dz: 2,
    lines: ['You lit the brazier. Good. Above here the god dreams louder.',
      'The temple guardian is stone that remembers being a hand. Strike its eye-heart, then step back.'] },
  { name: 'Nix of the Grotto', place: 'grotto', color: '#4a8ab0', dx: 3, dz: 3,
    lines: ['Careful — the crystals sing when the eye blinks. You can hear the whole mountain think.',
      'Take a shard-light with you. The pine dark is darker than it looks from here.'] },
  { name: 'Old Tam, Bell Warden', place: 'bell', color: '#6a7a8a', dx: -4, dz: 2,
    lines: ['Sixty years I have kept this bell above the tide. It rings itself when the god stirs.',
      'It rang last night, climber. Whatever you are doing up there — keep doing it.'] },
];

// The quest chain walks the whole island, shore to summit.
const QUESTS = [
  { chapter: 'Chapter I · The Shore', title: 'Speak with Elder Mara', objective: 'Find Elder Mara by the fire', target: 'shore', npc: 'Elder Mara' },
  { chapter: 'Chapter I · The Shore', title: 'The Lantern Route', objective: 'Follow the lanterns to Rootfall Village', target: 'jungle', reach: 26 },
  { chapter: 'Chapter II · The Jungle', title: 'Sparks of the God', objective: 'Gather god-embers in the jungle', target: 'jungle', embers: 5 },
  { chapter: 'Chapter III · The Desert', title: 'The God\'s Tear', objective: 'Cross the ochre desert to the oasis', target: 'desert', reach: 26 },
  { chapter: 'Chapter III · The Desert', title: 'Wolves at the Water', objective: 'Drive off the wolves at the oasis', target: 'desert', wolves: 3 },
  { chapter: 'Chapter IV · The Pine Dark', title: 'Last Warm Roof', objective: 'Climb to Pinewatch Lodge', target: 'lodge', reach: 26 },
  { chapter: 'Chapter IV · The Pine Dark', title: 'The Bear of Pinewatch', objective: 'Drive off the great bear (F to strike)', target: 'lodge', bear: true },
  { chapter: 'Chapter V · The Wide Island', title: 'Where Crystals Sing', objective: 'Follow the west branch to the Crystal Grotto', target: 'grotto', reach: 30 },
  { chapter: 'Chapter V · The Wide Island', title: 'The Drowned Bell', objective: 'Cross the shore to the bell in the sea', target: 'bell', reach: 30 },
  { chapter: 'Chapter VI · The Snowline', title: 'Announce Yourself', objective: 'Light the shrine brazier (E)', target: 'shrine', shrine: true },
  { chapter: 'Chapter VII · The Summit', title: 'Temple of the Eye', objective: 'Face the guardian at the summit', target: 'temple', guardian: true },
  { chapter: 'Chapter VII · The Summit', title: 'The God Wakes', objective: 'Stand before the open eye', target: 'temple', wake: true },
];

const S = {
  mode: 'title', // title | play | map | end
  time: 0, dayT: 0.30, playTime: 0,
  cam: new Camera(),
  player: { x: 6, z: 184, y: 0, vy: 0, hp: 5, maxHp: 5, stamina: 1, phase: 0, facing: 0, hurt: 0, glide: false, grounded: true },
  questIdx: 0, embers: 0, embersAtQuestStart: 0, wolvesDown: 0, wolvesAtQuestStart: 0,
  discovered: new Set(['shore']), toast: '', toastSub: '', toastT: 0,
  prompt: '', dialogue: null, paused: false, shrineLit: false,
  endStats: null, shake: 0, swingT: 0, eyeOpen: 0.14,
  combo: 0, comboT: 0, bestCombo: 0, bearsDown: 0,
};
S.player.y = heightAt(S.player.x, S.player.z);
S.quest = QUESTS[0];
S.questTarget = place('shore');

const npcs = NPC_DEFS.map((d, i) => {
  const p = place(d.place);
  return { ...d, x: p.x + d.dx, z: p.z + d.dz, homeX: p.x + d.dx, homeZ: p.z + d.dz,
    phase: rnd() * 9, wanderT: rnd() * 4, tx: p.x + d.dx, tz: p.z + d.dz, seed: i };
});
// Wolf packs roam the desert, pine dark and snowline.
const wolves = [];
for (const [cx, cz, n] of [[104, 8, 3], [-70, -20, 3], [30, -88, 2], [128, 66, 2], [-120, 40, 2]]) {
  for (let i = 0; i < n; i++) {
    const x = cx + (rnd() - 0.5) * 36, z = cz + (rnd() - 0.5) * 36;
    wolves.push({ x, z, homeX: x, homeZ: z, hp: 3, phase: rnd() * 9, facing: 1, hurt: 0,
      state: 'roam', tx: x, tz: z, wanderT: rnd() * 3, biteT: 0, dead: false, respawnT: 0 });
  }
}
const guardian = { x: 0, z: -70, hp: 16, maxHp: 16, phase: 0, hurt: 0, slamT: 0, slamCd: 3, dead: false, active: false };
// Miso the shore dog adopts you at Lantern Shore and climbs the whole route.
const dog = { x: 10, z: 188, phase: 0, facing: 1 };
// The great bear of the pine dark, miniboss of Chapter IV.
const bear = { x: -58, z: -48, homeX: -58, homeZ: -48, hp: 9, maxHp: 9, phase: 0, facing: 1,
  hurt: 0, state: 'roam', tx: -58, tz: -48, wanderT: 0, biteT: 0, rearT: 0, dead: false, respawnT: 0 };

// ---- Input ----------------------------------------------------------------
const keys = {};
let dragging = false, lastMX = 0, lastMY = 0;
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  initAudio();
  if (e.code === 'Enter') {
    if (S.mode === 'title') startPlay();
    else if (S.mode === 'end') location.reload();
  }
  if (e.code === 'KeyM' && (S.mode === 'play' || S.mode === 'map' || S.mode === 'end'))
    S.mode = S.mode === 'map' ? (S.endStats ? 'end' : 'play') : 'map';
  if (e.code === 'KeyP') S.paused = !S.paused;
  if (e.code === 'KeyN') toggleMute();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') attack();
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', e => {
  initAudio(); dragging = true; lastMX = e.clientX; lastMY = e.clientY;
  if (S.mode === 'play' && e.button === 0 && e.clientY > H * 0.2) attack();
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', e => {
  if (!dragging) return;
  S.cam.yaw -= (e.clientX - lastMX) * 0.0052;
  S.cam.pitch = clamp(S.cam.pitch + (e.clientY - lastMY) * 0.0038, -0.32, 0.85);
  lastMX = e.clientX; lastMY = e.clientY;
});
canvas.addEventListener('wheel', e => {
  S.cam.dist = clamp((S.cam.dist || 27) + Math.sign(e.deltaY) * 3, 14, 46);
}, { passive: true });
S.cam.dist = 27;

function startPlay() {
  S.mode = 'play';
  toast('Lantern Shore', 'Follow the lanterns. The eye is watching.');
  sfx.quest();
}
function toast(main, sub = '') { S.toast = main; S.toastSub = sub; S.toastT = 3.6; }

function setQuest(i) {
  S.questIdx = i;
  S.quest = QUESTS[i] || null;
  S.questTarget = S.quest ? place(S.quest.target) : null;
  S.embersAtQuestStart = S.embers;
  S.wolvesAtQuestStart = S.wolvesDown;
  if (S.quest) { toast(S.quest.title, S.quest.objective); sfx.quest(); saveGame(); }
}
function completeQuest() { setQuest(S.questIdx + 1); }

function saveGame() {
  try {
    localStorage.setItem('godpeak-save', JSON.stringify({
      q: S.questIdx, embers: S.embers, x: S.player.x, z: S.player.z,
      discovered: [...S.discovered], shrineLit: S.shrineLit,
    }));
  } catch { /* private mode */ }
}
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem('godpeak-save') || 'null');
    if (!d || !d.q) return;
    S.embers = d.embers || 0; S.shrineLit = !!d.shrineLit;
    S.discovered = new Set(d.discovered || ['shore']);
    S.player.x = d.x; S.player.z = d.z;
    S.player.y = heightAt(d.x, d.z);
    setQuest(Math.min(d.q, QUESTS.length - 1));
    S.toastT = 0;
  } catch { /* fresh climb */ }
}

function nearestNpc(maxD = 9) {
  let best = null, bd = maxD;
  for (const n of npcs) {
    const d = Math.hypot(n.x - S.player.x, n.z - S.player.z);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
function interact() {
  if (S.mode !== 'play') return;
  if (S.dialogue) {
    S.dialogue.idx++;
    sfx.talk();
    if (S.dialogue.idx >= S.dialogue.lines.length) {
      const npc = S.dialogue.npc;
      S.dialogue = null;
      if (S.quest && S.quest.npc === npc.name) completeQuest();
    } else S.dialogue.text = S.dialogue.lines[S.dialogue.idx];
    return;
  }
  const q = S.quest;
  if (q && q.shrine && Math.hypot(place('shrine').x - S.player.x, place('shrine').z - S.player.z) < 16) {
    S.shrineLit = true; sfx.quest();
    toast('The brazier catches', 'Somewhere above, stone shifts its weight.');
    completeQuest();
    return;
  }
  const npc = nearestNpc();
  if (npc) {
    S.dialogue = { npc, name: npc.name, lines: npc.lines, idx: 0, text: npc.lines[0] };
    sfx.talk();
  }
}
function attack() {
  if (S.mode !== 'play' || S.dialogue || S.swingT > 0) return;
  S.swingT = 0.38; sfx.swing();
  const fx = -Math.sin(S.cam.yaw), fz = -Math.cos(S.cam.yaw);
  let hitAny = false;
  for (const wolf of wolves) {
    if (wolf.dead) continue;
    const dx = wolf.x - S.player.x, dz = wolf.z - S.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 8.5 && (dx * fx + dz * fz) / (d || 1) > 0.25) {
      wolf.hp--; wolf.hurt = 0.35; wolf.state = 'chase'; hitAny = true;
      wolf.x += dx / (d || 1) * 3.2; wolf.z += dz / (d || 1) * 3.2;
      if (wolf.hp <= 0) {
        wolf.dead = true; wolf.respawnT = 45; S.wolvesDown++;
        toast('Wolf driven off', S.wolvesDown + ' driven from the route');
      }
    }
  }
  if (!bear.dead) {
    const dx = bear.x - S.player.x, dz = bear.z - S.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 11 && (dx * fx + dz * fz) / (d || 1) > 0.15) {
      bear.hp--; bear.hurt = 0.4; bear.state = 'chase'; hitAny = true;
      bear.x += dx / (d || 1) * 1.6; bear.z += dz / (d || 1) * 1.6;
      if (bear.hp <= 0) {
        bear.dead = true; bear.respawnT = 90; S.bearsDown++;
        toast('The great bear yields', 'Pinewatch sleeps warm tonight');
        if (S.quest && S.quest.bear) completeQuest();
      }
    }
  }
  if (guardian.active && !guardian.dead) {
    const dx = guardian.x - S.player.x, dz = guardian.z - S.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 13 && (dx * fx + dz * fz) / (d || 1) > 0.1) {
      guardian.hp--; guardian.hurt = 0.4; hitAny = true; S.shake = Math.max(S.shake, 0.35);
      sfx.drum();
      if (guardian.hp <= 0) {
        guardian.dead = true;
        toast('The guardian kneels', 'The way to the eye is open.');
        if (S.quest && S.quest.guardian) completeQuest();
      }
    }
  }
  if (hitAny) {
    sfx.hit();
    S.combo++; S.comboT = 2.6;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
  }
}
function hurtPlayer(dmg) {
  if (S.player.hurt > 0 || S.mode !== 'play') return;
  S.player.hp -= dmg; S.player.hurt = 0.9; S.shake = Math.max(S.shake, 0.5);
  sfx.hurt();
  if (S.player.hp <= 0) {
    S.player.hp = S.player.maxHp;
    const t = S.questTarget || place('shore');
    S.player.x = t.x + 14; S.player.z = t.z + 18;
    S.player.y = heightAt(S.player.x, S.player.z);
    toast('The god dreams you back', 'You wake at the last lantern light.');
  }
}

// ---- Update ---------------------------------------------------------------
function update(dt) {
  S.time += dt;
  if (S.toastT > 0) S.toastT -= dt;
  if (S.swingT > 0) S.swingT -= dt;
  if (S.player.hurt > 0) S.player.hurt -= dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.6);
  const p = S.player;

  if (S.mode === 'play' && !S.paused) {
    S.playTime += dt;
    S.dayT = (S.dayT + dt / 420) % 1; // a full day in seven minutes
    // Movement relative to the camera.
    let mx = 0, mz = 0;
    const fx = -Math.sin(S.cam.yaw), fz = -Math.cos(S.cam.yaw);
    const rx = -fz, rz = fx;
    if (!S.dialogue) {
      if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
      if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
      if (keys.KeyA || keys.ArrowLeft) { mx -= rx; mz -= rz; }
      if (keys.KeyD || keys.ArrowRight) { mx += rx; mz += rz; }
    }
    const moving = Math.hypot(mx, mz) > 0.01;
    const running = (keys.ShiftLeft || keys.ShiftRight) && p.stamina > 0.02 && moving;
    p.stamina = clamp(p.stamina + (running ? -dt * 0.32 : dt * 0.22), 0, 1);
    if (moving) {
      const len = Math.hypot(mx, mz); mx /= len; mz /= len;
      const slope = slopeAt(p.x, p.z);
      const uphill = Math.max(0, (heightAt(p.x + mx * 3, p.z + mz * 3) - heightAt(p.x, p.z)) / 3);
      let speed = (running ? 21 : 12.5) / (1 + uphill * 1.5);
      if (heightAt(p.x, p.z) < 2.2) speed *= 0.45; // wading
      if (slope > 1.9) speed *= 0.4;
      p.x = clamp(p.x + mx * speed * dt, -285, 285);
      p.z = clamp(p.z + mz * speed * dt, -285, 285);
      p.phase += dt * (running ? 11 : 8);
      p.facing = Math.abs(mx) > Math.abs(mz) * 0.7 ? Math.sign(mx) : 0;
      if (p.grounded && Math.sin(p.phase) > 0.96) sfx.step();
    }
    // Jump and glide.
    const ground = heightAt(p.x, p.z);
    if (keys.Space && p.grounded && !S.dialogue) {
      p.vy = 13.5; p.grounded = false; sfx.jump();
    }
    if (!p.grounded) {
      const gliding = keys.Space && p.vy < 1 && p.y > ground + 6;
      p.glide = gliding;
      p.vy -= (gliding ? 5.5 : 30) * dt;
      if (gliding) {
        p.vy = Math.max(p.vy, -4.2);
        p.x += fx * 15 * dt; p.z += fz * 15 * dt;
        if (Math.random() < dt * 0.7) sfx.glide();
      }
      p.y += p.vy * dt;
      if (p.y <= ground) {
        if (p.vy < -26) hurtPlayer(1);
        p.y = ground; p.vy = 0; p.grounded = true; p.glide = false;
      }
    } else {
      p.y = ground; p.glide = false;
    }
    // Birds in the morning jungle.
    if (S.dayT > 0.2 && S.dayT < 0.55 && heightAt(p.x, p.z) < 60 && Math.random() < dt * 0.25) sfx.bird();

    // Ember pickups.
    for (const prop of props) {
      if (prop.type !== 'ember' || prop.taken) continue;
      if (Math.hypot(prop.x - p.x, prop.z - p.z) < 4.6 && Math.abs(prop.y - p.y) < 7) {
        prop.taken = true; S.embers++;
        sfx.ember(S.embers);
        toast('God-ember gathered', S.embers + ' sparks carry the god\'s warmth');
        if (S.quest && S.quest.embers && S.embers - S.embersAtQuestStart >= S.quest.embers) completeQuest();
      }
    }
    // Discoveries.
    for (const pl of PLACES) {
      if (!S.discovered.has(pl.id) && Math.hypot(pl.x - p.x, pl.z - p.z) < 30) {
        S.discovered.add(pl.id);
        toast(pl.name, pl.kind === 'temple' ? 'The eye is very close now.' : 'A new place on the god');
        sfx.discover(); saveGame();
      }
    }
    // Quest progress by arrival / counts.
    const q = S.quest;
    if (q) {
      const t = place(q.target);
      const dist = Math.hypot(t.x - p.x, t.z - p.z);
      if (q.reach && dist < q.reach) completeQuest();
      else if (q.wolves && S.wolvesDown - S.wolvesAtQuestStart >= q.wolves) completeQuest();
      else if (q.guardian && dist < 34 && !guardian.active && !guardian.dead) {
        guardian.active = true; sfx.drum();
        toast('The guardian wakes', 'Strike its eye-heart. Watch for the slam.');
      } else if (q.wake && dist < 20) finishGame();
    }
    updateNpcs(dt);
    updateWolves(dt);
    updateGuardian(dt);
    updateBear(dt);
    // Miso trots at your heel, teleporting only if truly left behind.
    {
      const dx = p.x - dog.x, dz = p.z - dog.z, d = Math.hypot(dx, dz);
      if (d > 90) { dog.x = p.x + 4; dog.z = p.z + 4; }
      else if (d > 6.5) {
        const sp = d > 22 ? 24 : 13;
        dog.x += dx / d * sp * dt; dog.z += dz / d * sp * dt;
        dog.phase += dt * (d > 22 ? 15 : 10);
        dog.facing = dx >= 0 ? 1 : -1;
      }
    }
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }
    // Prompt line.
    S.prompt = '';
    if (!S.dialogue) {
      const npc = nearestNpc();
      if (npc) S.prompt = 'E — Talk to ' + npc.name;
      else if (q && q.shrine && Math.hypot(place('shrine').x - p.x, place('shrine').z - p.z) < 16)
        S.prompt = 'E — Light the shrine brazier';
    }
  } else {
    updateNpcs(dt * 0.6);
  }

  // The eye opens with altitude and story progress.
  const altK = clamp((heightAt(p.x, p.z) - 8) / 140, 0, 1);
  const target = S.mode === 'end' ? 1 : 0.14 + altK * 0.62 + S.questIdx * 0.025;
  S.eyeOpen = lerp(S.eyeOpen, clamp(target, 0.1, 1), Math.min(1, dt * 0.8));

  if (S.camLock) return;
  // Camera: orbit behind the climber, lifted by pitch, never under terrain.
  const dist = S.cam.dist || 27;
  const backX = Math.sin(S.cam.yaw), backZ = Math.cos(S.cam.yaw);
  const camGroundY = heightAt(p.x + backX * dist, p.z + backZ * dist);
  const wantY = Math.max(p.y + 7 + Math.sin(S.cam.pitch) * dist * 0.72, camGroundY + 4.5);
  S.cam.x = lerp(S.cam.x, p.x + backX * dist * Math.cos(S.cam.pitch * 0.6), Math.min(1, dt * 7));
  S.cam.z = lerp(S.cam.z, p.z + backZ * dist * Math.cos(S.cam.pitch * 0.6), Math.min(1, dt * 7));
  S.cam.y = lerp(S.cam.y, wantY, Math.min(1, dt * 7));
  if (S.shake > 0) {
    S.cam.x += (Math.random() - 0.5) * S.shake * 2.2;
    S.cam.y += (Math.random() - 0.5) * S.shake * 1.8;
  }
}

function updateNpcs(dt) {
  for (const n of npcs) {
    n.wanderT -= dt;
    if (n.wanderT <= 0) {
      n.wanderT = 2.5 + rnd() * 4;
      n.tx = n.homeX + (rnd() - 0.5) * 17;
      n.tz = n.homeZ + (rnd() - 0.5) * 14;
    }
    const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
    const talking = S.dialogue && S.dialogue.npc === n;
    if (d > 0.6 && !talking) {
      n.x += dx / d * 2.6 * dt; n.z += dz / d * 2.6 * dt;
      n.phase += dt * 6.5;
    }
  }
}
function updateWolves(dt) {
  const p = S.player;
  for (const wolf of wolves) {
    if (wolf.hurt > 0) wolf.hurt -= dt;
    if (wolf.dead) {
      wolf.respawnT -= dt;
      if (wolf.respawnT <= 0) { wolf.dead = false; wolf.hp = 3; wolf.x = wolf.homeX; wolf.z = wolf.homeZ; }
      continue;
    }
    const dx = p.x - wolf.x, dz = p.z - wolf.z, d = Math.hypot(dx, dz);
    if (d < 34) wolf.state = 'chase';
    else if (d > 55) wolf.state = 'roam';
    if (wolf.state === 'chase') {
      wolf.facing = dx >= 0 ? 1 : -1;
      if (d > 4.6) {
        wolf.x += dx / d * 13.5 * dt; wolf.z += dz / d * 13.5 * dt;
        wolf.phase += dt * 13;
      } else {
        wolf.biteT -= dt;
        if (wolf.biteT <= 0) { wolf.biteT = 1.15; sfx.wolf(); hurtPlayer(1); }
      }
    } else {
      wolf.wanderT -= dt;
      if (wolf.wanderT <= 0) {
        wolf.wanderT = 3 + rnd() * 4;
        wolf.tx = wolf.homeX + (rnd() - 0.5) * 44;
        wolf.tz = wolf.homeZ + (rnd() - 0.5) * 44;
      }
      const tx = wolf.tx - wolf.x, tz = wolf.tz - wolf.z, td = Math.hypot(tx, tz);
      if (td > 1) {
        wolf.x += tx / td * 4.2 * dt; wolf.z += tz / td * 4.2 * dt;
        wolf.phase += dt * 7; wolf.facing = tx >= 0 ? 1 : -1;
      }
    }
  }
}
function updateBear(dt) {
  const p = S.player;
  if (bear.hurt > 0) bear.hurt -= dt;
  if (bear.rearT > 0) bear.rearT -= dt;
  if (bear.dead) {
    bear.respawnT -= dt;
    if (bear.respawnT <= 0) { bear.dead = false; bear.hp = bear.maxHp; bear.x = bear.homeX; bear.z = bear.homeZ; }
    return;
  }
  const dx = p.x - bear.x, dz = p.z - bear.z, d = Math.hypot(dx, dz);
  if (d < 38) bear.state = 'chase';
  else if (d > 62) bear.state = 'roam';
  if (bear.state === 'chase') {
    bear.facing = dx >= 0 ? 1 : -1;
    if (d > 6.5) {
      bear.x += dx / d * 11.5 * dt; bear.z += dz / d * 11.5 * dt;
      bear.phase += dt * 10;
    } else {
      bear.biteT -= dt;
      if (bear.biteT <= 0) {
        bear.biteT = 1.5; bear.rearT = 0.7; sfx.wolf();
        if (Math.hypot(p.x - bear.x, p.z - bear.z) < 8.5) hurtPlayer(1);
      }
    }
  } else {
    bear.wanderT -= dt;
    if (bear.wanderT <= 0) {
      bear.wanderT = 3.5 + rnd() * 4;
      bear.tx = bear.homeX + (rnd() - 0.5) * 40;
      bear.tz = bear.homeZ + (rnd() - 0.5) * 40;
    }
    const tx = bear.tx - bear.x, tz = bear.tz - bear.z, td = Math.hypot(tx, tz);
    if (td > 1) {
      bear.x += tx / td * 3.6 * dt; bear.z += tz / td * 3.6 * dt;
      bear.phase += dt * 6; bear.facing = tx >= 0 ? 1 : -1;
    }
  }
}
function updateGuardian(dt) {
  if (!guardian.active || guardian.dead) return;
  if (guardian.hurt > 0) guardian.hurt -= dt;
  guardian.phase += dt * 2.2;
  const p = S.player;
  const dx = p.x - guardian.x, dz = p.z - guardian.z, d = Math.hypot(dx, dz);
  if (d > 11) { guardian.x += dx / d * 4.6 * dt; guardian.z += dz / d * 4.6 * dt; }
  guardian.slamCd -= dt;
  if (guardian.slamCd <= 0 && d < 17) {
    guardian.slamCd = 3.4; guardian.slamT = 0.55;
    setTimeout(() => {
      S.shake = Math.max(S.shake, 0.8); sfx.drum();
      if (Math.hypot(p.x - guardian.x, p.z - guardian.z) < 14 && p.grounded) hurtPlayer(1);
    }, 480);
  }
  if (guardian.slamT > 0) guardian.slamT -= dt;
}
function finishGame() {
  S.mode = 'end'; S.eyeOpen = 1;
  const mins = Math.floor(S.playTime / 60), secs = Math.floor(S.playTime % 60);
  const score = S.embers * 2 + S.discovered.size * 3 + S.wolvesDown;
  S.endStats = {
    time: mins + ':' + String(secs).padStart(2, '0'),
    embers: S.embers + ' / 90',
    wolves: S.wolvesDown,
    places: S.discovered.size + ' / ' + PLACES.length,
    rank: score >= 55 ? 'S — Voice of the God' : score >= 38 ? 'A — Summit Walker'
      : score >= 24 ? 'B — Lantern Bearer' : 'C — Shore Climber',
  };
  sfx.wake();
  try { localStorage.removeItem('godpeak-save'); } catch { /* fine */ }
}

// ---- Draw -----------------------------------------------------------------
function draw() {
  const sky = skyAt(S.dayT);
  drawSky(ctx, W, H, S.cam, sky, S.time, S.dayT);
  drawTerrain(ctx, W, H, S.cam, sky, S.time);
  drawRoute(ctx, W, H, S.cam, sky, S.time, ROUTE_PTS);
  for (const branch of BRANCHES) {
    const pts = [];
    for (let i = 0; i < branch.length - 1; i++) {
      const [ax, az] = branch[i], [bx, bz] = branch[i + 1];
      const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 8));
      for (let j = 0; j < n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
    }
    pts.push(branch[branch.length - 1]);
    drawRoute(ctx, W, H, S.cam, sky, S.time, pts);
  }
  // The eye before props so temple columns can overlap its lower edge.
  const lookX = clamp((S.player.x - PEAK.x) / 160, -1, 1);
  const lookY = clamp((heightAt(S.player.x, S.player.z) - 90) / 120, -1, 1);
  drawGodEye(ctx, W, H, S.cam, sky, S.time, S.eyeOpen, lookX, lookY);
  drawProps(ctx, W, H, S.cam, sky, S.time, props);

  // Actors sorted with the world by depth.
  const actors = [];
  const addActor = (x, y, z, fn) => {
    const pr = S.cam.project(x, y, z, W, H);
    if (pr) actors.push({ pr, fn });
  };
  for (const n of npcs) {
    const mark = S.quest && S.quest.npc === n.name ? '!' : '';
    addActor(n.x, heightAt(n.x, n.z), n.z, pr =>
      drawVillager(ctx, pr.x, pr.y, pr.f / pr.d, { phase: n.phase, color: n.color, mark, time: S.time }));
  }
  for (const wolf of wolves) {
    if (wolf.dead) continue;
    addActor(wolf.x, heightAt(wolf.x, wolf.z), wolf.z, pr =>
      drawWolf(ctx, pr.x, pr.y, pr.f / pr.d, { phase: wolf.phase, facing: wolf.facing, hurt: wolf.hurt }));
  }
  if (!guardian.dead) {
    addActor(guardian.x, heightAt(guardian.x, guardian.z), guardian.z, pr =>
      drawGuardian(ctx, pr.x, pr.y, pr.f / pr.d,
        { phase: guardian.phase, hurt: guardian.hurt, time: S.time, slam: guardian.slamT > 0 }));
  }
  if (!bear.dead) {
    addActor(bear.x, heightAt(bear.x, bear.z), bear.z, pr =>
      drawBear(ctx, pr.x, pr.y, pr.f / pr.d,
        { phase: bear.phase, facing: bear.facing, hurt: bear.hurt, time: S.time, rear: bear.rearT > 0 ? 1 - bear.rearT / 0.7 : 0 }));
  }
  addActor(dog.x, heightAt(dog.x, dog.z), dog.z, pr =>
    drawDog(ctx, pr.x, pr.y, pr.f / pr.d, { phase: dog.phase, facing: dog.facing, time: S.time }));
  const p = S.player;
  addActor(p.x, p.y, p.z, pr => {
    const u = pr.f / pr.d;
    drawClimber(ctx, pr.x, pr.y, u, { phase: p.phase, facing: p.facing, time: S.time, glide: p.glide || S.forceGlide, hurt: p.hurt });
    if (S.swingT > 0) {
      const k = 1 - S.swingT / 0.38;
      ctx.strokeStyle = `rgba(255,240,200,${0.85 * (1 - k)})`;
      ctx.lineWidth = Math.max(2, 0.5 * u); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(pr.x + 1.2 * u, pr.y - 3.6 * u, 3.4 * u, -1.9 + k * 2.4, -0.7 + k * 2.4);
      ctx.stroke();
      ctx.strokeStyle = '#d8dee6'; ctx.lineWidth = Math.max(1.6, 0.34 * u);
      const a = -0.7 + k * 2.4;
      ctx.beginPath();
      ctx.moveTo(pr.x + 1.2 * u + Math.cos(a) * 1.6 * u, pr.y - 3.6 * u + Math.sin(a) * 1.6 * u);
      ctx.lineTo(pr.x + 1.2 * u + Math.cos(a) * 4.4 * u, pr.y - 3.6 * u + Math.sin(a) * 4.4 * u);
      ctx.stroke();
    }
  });
  actors.sort((a, b) => b.pr.d - a.pr.d);
  for (const a of actors) a.fn(a.pr);

  // Guardian health bar.
  if (guardian.active && !guardian.dead && S.mode === 'play') {
    const bw = Math.min(620, W * 0.62), bx = W / 2 - bw / 2;
    ctx.fillStyle = 'rgba(4,10,18,0.45)';
    ctx.beginPath(); ctx.roundRect(bx + 2, H - 124, bw, 52, 12); ctx.fill();
    const bg2 = ctx.createLinearGradient(0, H - 128, 0, H - 76);
    bg2.addColorStop(0, 'rgba(22,16,28,0.9)'); bg2.addColorStop(1, 'rgba(10,8,18,0.9)');
    ctx.fillStyle = bg2;
    ctx.beginPath(); ctx.roundRect(bx, H - 128, bw, 52, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(216,178,106,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx + 0.5, H - 127.5, bw - 1, 51, 12); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.font = '800 14px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◆  GUARDIAN OF THE EYE  ◆', W / 2, H - 106);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(bx + 16, H - 98, bw - 32, 10, 5); ctx.fill();
    const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    hg.addColorStop(0, '#e05545'); hg.addColorStop(1, '#f2a03c');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.roundRect(bx + 16, H - 98, (bw - 32) * guardian.hp / guardian.maxHp, 10, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let i = 1; i < guardian.maxHp; i++) {
      const sx = bx + 16 + (bw - 32) * i / guardian.maxHp;
      ctx.beginPath(); ctx.moveTo(sx, H - 98); ctx.lineTo(sx, H - 88); ctx.stroke();
    }
    ctx.textAlign = 'left';
  }

  // World-space markers: objective diamond with distance, and floating
  // place labels — the navigation language shipped open worlds speak.
  if (S.mode === 'play') {
    ctx.textAlign = 'center';
    for (const pl of PLACES) {
      const d = Math.hypot(pl.x - p.x, pl.z - p.z);
      if (d > 190 || d < 14) continue;
      const pr = S.cam.project(pl.x, heightAt(pl.x, pl.z) + 17, pl.z, W, H);
      if (!pr || pr.x < 60 || pr.x > W - 60 || pr.y < 70 || pr.y > H - 90) continue;
      const a = clamp(1.15 - d / 190, 0.25, 0.92);
      ctx.font = '700 12.5px "Avenir Next", system-ui, sans-serif';
      const tw = ctx.measureText(pl.name).width + 22;
      ctx.fillStyle = `rgba(8,16,28,${0.62 * a})`;
      ctx.beginPath(); ctx.roundRect(pr.x - tw / 2, pr.y - 13, tw, 21, 10); ctx.fill();
      ctx.strokeStyle = `rgba(216,178,106,${0.55 * a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(pr.x - tw / 2, pr.y - 13, tw, 21, 10); ctx.stroke();
      ctx.fillStyle = `rgba(255,246,230,${a})`;
      ctx.fillText(pl.name, pr.x, pr.y + 2);
    }
    if (S.questTarget) {
      const t = S.questTarget;
      const d = Math.round(Math.hypot(t.x - p.x, t.z - p.z));
      const bob = Math.sin(S.time * 3) * 4;
      const pr = S.cam.project(t.x, heightAt(t.x, t.z) + 24, t.z, W, H);
      if (pr && pr.x > 40 && pr.x < W - 40 && pr.y > 60 && pr.y < H - 80) {
        ctx.fillStyle = '#ffd166';
        ctx.save(); ctx.translate(pr.x, pr.y + bob); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14); ctx.restore();
        ctx.strokeStyle = 'rgba(20,16,8,0.7)'; ctx.lineWidth = 1.6;
        ctx.save(); ctx.translate(pr.x, pr.y + bob); ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-7, -7, 14, 14); ctx.restore();
        ctx.font = '800 13px "Avenir Next", system-ui, sans-serif';
        const label = t.name + '  ' + d + ' m';
        const tw = ctx.measureText(label).width + 24;
        ctx.fillStyle = 'rgba(8,16,28,0.78)';
        ctx.beginPath(); ctx.roundRect(pr.x - tw / 2, pr.y + bob + 14, tw, 24, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,209,102,0.8)';
        ctx.beginPath(); ctx.roundRect(pr.x - tw / 2, pr.y + bob + 14, tw, 24, 12); ctx.stroke();
        ctx.fillStyle = '#fff6e6';
        ctx.fillText(label, pr.x, pr.y + bob + 30);
      }
    }
    ctx.textAlign = 'left';
  }

  // Weather by altitude: fireflies low, drifting snow high, embers at dusk.
  {
    const alt = heightAt(p.x, p.z);
    const snow = alt > 72, dusk = S.dayT > 0.6 && S.dayT < 0.9;
    for (let i = 0; i < 90; i++) {
      const seed = i * 137.5;
      const px = ((seed * 7 + S.time * (snow ? 26 : 9) * (1 + (i % 5) * 0.24)) % (W + 60)) - 30;
      const py = ((seed * 13 + S.time * (snow ? 42 : 14) * (1 + (i % 4) * 0.3)) % (H + 40)) - 20
        + Math.sin(S.time * 1.8 + i) * 9;
      if (snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(px, py, 1.4 + (i % 3), 0, 7); ctx.fill();
      } else if (dusk || sky.amb < 0.62) {
        const tw = 0.35 + Math.abs(Math.sin(S.time * 2.4 + i * 1.9)) * 0.65;
        ctx.fillStyle = `rgba(255,214,120,${0.75 * tw})`;
        ctx.beginPath(); ctx.arc(px, H - py * 0.72, 1.8, 0, 7); ctx.fill();
      } else if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(255,246,220,0.4)';
        ctx.beginPath(); ctx.arc(px, py, 1.3, 0, 7); ctx.fill();
      }
    }
  }
  // Cinematic vignette.
  {
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(6,10,18,0)'); vg.addColorStop(1, 'rgba(6,10,18,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // Fine film grain: kills the flat-vector look.
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 260; i++) {
      const gx = ((i * 613 + Math.floor(S.time * 24) * 97) % W);
      const gy = ((i * 389 + Math.floor(S.time * 24) * 57) % H);
      ctx.fillRect(gx, gy, 1.4, 1.4);
    }
  }

  drawHUD(ctx, W, H, S);
  if (S.dialogue) drawDialogue(ctx, W, H, S.dialogue);
  if (S.mode === 'title') drawTitle(ctx, W, H, S);
  if (S.coverTitle) drawTitleCompact(ctx, W, H);
  if (S.mode === 'map') drawMap(ctx, W, H, S);
  if (S.mode === 'end') drawEnd(ctx, W, H, S);
  if (S.paused && S.mode === 'play') {
    ctx.fillStyle = 'rgba(10,16,26,0.5)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff6dd'; ctx.font = '900 44px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText('P to resume · the god waits', W / 2, H / 2 + 36);
    ctx.textAlign = 'left';
  }
}

// ---- Screenshot staging (real states of the game, posed for the camera) ---
function stage(shot) {
  const p = S.player;
  if (shot === 'cover') {
    S.mode = 'play'; S.coverTitle = true; S.dayT = 0.70; S.eyeOpen = 0.72;
    p.x = -14; p.z = 116; p.y = heightAt(p.x, p.z); p.facing = 0; p.phase = 0.6;
    S.cam.yaw = 0.10; S.cam.pitch = 0.30; S.cam.dist = 36; S.cam.fov = 1.12;
    S.questIdx = 1; S.quest = QUESTS[1]; S.questTarget = place('jungle');
    S.embers = 3; S.time = 4.2;
    dog.x = p.x + 5.5; dog.z = p.z + 2; dog.facing = -1; dog.phase = 1.2;
  } else if (shot === 'village') {
    S.mode = 'play'; S.dayT = 0.38; S.eyeOpen = 0.3;
    const v = place('jungle');
    p.x = v.x + 7; p.z = v.z + 17; p.y = heightAt(p.x, p.z); p.facing = 0;
    S.cam.yaw = -0.24; S.cam.pitch = -0.10; S.cam.dist = 27;
    S.quest = QUESTS[2]; S.questTarget = place('jungle'); S.embers = 4; S.time = 6;
    const sef = npcs[1]; sef.x = v.x + 2; sef.z = v.z + 8;
    S.dialogue = { npc: sef, name: sef.name, lines: sef.lines, idx: 0, text: sef.lines[0] };
    toast('Rootfall Village', 'A new place on the god');
  } else if (shot === 'desert') {
    S.mode = 'play'; S.dayT = 0.62; S.eyeOpen = 0.45;
    const v = place('desert');
    p.x = v.x - 16; p.z = v.z + 24; p.y = heightAt(p.x, p.z); p.facing = 1;
    S.cam.yaw = 0.42; S.cam.pitch = -0.02; S.cam.dist = 30;
    S.quest = QUESTS[4]; S.questTarget = place('desert'); S.embers = 11; S.time = 8;
    S.swingT = 0.2; S.combo = 5; S.comboT = 2.4;
    dog.x = p.x - 6; dog.z = p.z + 3; dog.facing = 1; dog.phase = 2.4;
    wolves.slice(0, 3).forEach((wolf, i) => {
      wolf.dead = false; wolf.state = 'chase';
      wolf.x = p.x + 7 + i * 6; wolf.z = p.z - 7 - i * 5; wolf.facing = -1; wolf.phase = i * 2.1;
    });
    toast('Ochre Oasis', 'The god\'s tear, ringed with teeth');
  } else if (shot === 'summit') {
    S.mode = 'play'; S.dayT = 0.74; S.eyeOpen = 0.92;
    p.x = 10; p.z = -36; p.y = heightAt(p.x, p.z); p.facing = 0;
    S.cam.yaw = 0.05; S.cam.pitch = 0.05; S.cam.dist = 40;
    S.questIdx = 10; S.quest = QUESTS[10]; S.questTarget = place('temple'); S.embers = 41; S.time = 10;
    guardian.active = true; guardian.hp = 9; guardian.x = -2; guardian.z = -60;
    S.swingT = 0.18; S.combo = 7; S.comboT = 2.4;
    dog.x = p.x - 7; dog.z = p.z + 4; dog.facing = 1; dog.phase = 0.8;
    toast('Temple of the Eye', 'The guardian wakes');
  } else if (shot === 'glide') {
    // High glide off the summit shoulder: whole island, five biomes, the
    // lantern route and the eye in one frame — traversal proof.
    S.mode = 'play'; S.dayT = 0.40; S.eyeOpen = 0.8;
    p.x = -92; p.z = 26; p.y = heightAt(p.x, p.z) + 58; p.facing = 0; p.phase = 0.4;
    p.glide = true; p.grounded = false;
    S.cam.yaw = -2.56; S.cam.pitch = -0.36; S.cam.dist = 34; S.cam.fov = 1.18;
    S.questIdx = 8; S.quest = QUESTS[8]; S.questTarget = place('bell'); S.embers = 33; S.time = 9;
    dog.x = p.x + 30; dog.z = p.z + 60; dog.facing = 1;
    toast('The Wide Island', 'Five biomes under one wing');
  } else if (shot === 'map') {
    stage('village'); S.mode = 'map'; S.dialogue = null; S.toastT = 0;
    return;
  }
  S.camLock = true;
  // Snap the camera to its staged pose.
  const dist = S.cam.dist;
  S.cam.x = p.x + Math.sin(S.cam.yaw) * dist * Math.cos(S.cam.pitch * 0.6);
  S.cam.z = p.z + Math.cos(S.cam.yaw) * dist * Math.cos(S.cam.pitch * 0.6);
  S.cam.y = Math.max(p.y + 7 + Math.sin(S.cam.pitch) * dist * 0.72,
    heightAt(S.cam.x, S.cam.z) + 4.5);
  if (shot === 'cover') { S.cam.x += 9; S.cam.y += 3; }
  if (shot === 'glide') {
    S.forceGlide = true;
    S.cam.x = p.x - 26; S.cam.z = p.z - 40; S.cam.y = p.y + 14;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stage(shot); else loadGame();
if (!shot) {
  S.cam.x = S.player.x; S.cam.z = S.player.z + 27;
  S.cam.y = S.player.y + 11; S.cam.yaw = 0; S.cam.pitch = 0.02;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
