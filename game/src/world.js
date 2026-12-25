// GODPEAK world: one island that is a sleeping god. The mountain is the body,
// the summit holds the eye, and a lantern route zigzags from the shore village
// through five stacked biomes to the temple. Everything is deterministic.

export const WORLD_R = 300;
export const PEAK = { x: 0, z: -78, h: 168 };

// Small seeded RNG so the island is the same on every visit.
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise from a hashed lattice.
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x, z) {
  return noise2(x, z) * 0.55 + noise2(x * 2.1 + 7, z * 2.1 + 3) * 0.3 + noise2(x * 4.3 + 13, z * 4.3 + 9) * 0.15;
}

// Height of the god. A great cone with ridged shoulders, a flattened shore
// shelf to the south where the village sits, and a sea floor beyond the island.
export function heightAt(x, z) {
  const dx = x - PEAK.x, dz = z - PEAK.z;
  const d = Math.hypot(dx, dz);
  const cone = Math.max(0, 1 - d / 235);
  let h = Math.pow(cone, 1.55) * PEAK.h;
  // Ridged flanks: angular ribs so the silhouette is not a smooth party hat.
  const ang = Math.atan2(dz, dx);
  const rib = Math.sin(ang * 9 + fbm(x * 0.012, z * 0.012) * 5) * 0.5 + 0.5;
  h += rib * cone * 16 - cone * 6;
  h += (fbm(x * 0.02, z * 0.02) - 0.5) * 22 * (0.25 + cone);
  h += (fbm(x * 0.07, z * 0.07) - 0.5) * 3.2;
  // Summit bowl for the temple terrace.
  if (d < 30) h = h * (d / 30) + (PEAK.h - 14) * (1 - d / 30);
  // Shore shelf and sea.
  const shore = Math.hypot(x * 0.92, z - 6);
  if (shore > 225) h = Math.min(h, 14 - (shore - 225) * 0.55);
  if (z > 150) h = Math.min(h, 9 - (z - 150) * 0.16);
  return h;
}

export function slopeAt(x, z) {
  const e = 2.2;
  const dx = heightAt(x + e, z) - heightAt(x - e, z);
  const dz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

// Five biomes stacked by height, with a dry desert shoulder on the east flank.
export function biomeAt(x, z, h) {
  if (h < 1.2) return 'sea';
  if (h < 5) return 'beach';
  const eastDry = z > -120 && z < 70 && x + noise2(x * 0.02 + 31, z * 0.02) * 46 > 40;
  if (h > 78) return 'snow';
  if (h > 56) return 'pine';
  if (h > 46) return eastDry ? 'desert' : 'pine';
  if (h > 24) return eastDry ? 'desert' : 'jungle';
  return 'jungle';
}

export const BIOME_COLORS = {
  sea:    [23, 92, 110],
  beach:  [232, 205, 150],
  jungle: [52, 138, 74],
  desert: [222, 158, 84],
  pine:   [38, 96, 74],
  snow:   [238, 244, 248],
  rock:   [112, 104, 108],
};

// Named places the quest chain walks the player through, shore to summit.
export const PLACES = [
  { id: 'shore',   name: 'Lantern Shore',   x: 6,    z: 168,  kind: 'village' },
  { id: 'jungle',  name: 'Rootfall Village',x: -52,  z: 96,   kind: 'village' },
  { id: 'desert',  name: 'Ochre Oasis',     x: 104,  z: 22,   kind: 'village' },
  { id: 'ribs',    name: 'The Ribcage',     x: -88,  z: 8,    kind: 'landmark' },
  { id: 'tower',   name: 'Broken Watchtower',x: 66,  z: -58,  kind: 'landmark' },
  { id: 'lodge',   name: 'Pinewatch Lodge', x: -44,  z: -34,  kind: 'village' },
  { id: 'hand',    name: 'The Stone Hand',  x: 38,   z: -104, kind: 'landmark' },
  { id: 'shrine',  name: 'Snowline Shrine', x: -22,  z: -96,  kind: 'shrine' },
  { id: 'temple',  name: 'Temple of the Eye',x: 0,   z: -78,  kind: 'temple' },
  { id: 'grotto',  name: 'Crystal Grotto',  x: -152, z: -16,  kind: 'landmark' },
  { id: 'falls',   name: 'The God\'s Tears Falls', x: -98, z: 52, kind: 'landmark' },
  { id: 'pyramid', name: 'Sunken Pyramid',  x: 158,  z: -34,  kind: 'landmark' },
  { id: 'bell',    name: 'The Drowned Bell',x: 178,  z: 128,  kind: 'landmark' },
  { id: 'foot',    name: 'Toes of the God', x: -168, z: 118,  kind: 'landmark' },
  { id: 'grove',   name: 'Embercap Grove',  x: -118, z: -72,  kind: 'landmark' },
];

// Branch trails off the lantern route: the world is wider than one road.
export const BRANCHES = [
  [[-52, 96], [-98, 52], [-152, -16]],
  [[104, 22], [140, -8], [158, -34]],
  [[6, 168], [92, 156], [178, 128]],
  [[-44, -34], [-88, -58], [-118, -72]],
  [[-18, 138], [-96, 130], [-168, 118]],
];

// The lantern route: switchbacks up the south face. This line of warm lights
// is the game's compass — the finish is visible from the first minute.
export const ROUTE = [
  [6, 168], [-18, 138], [-52, 96], [-30, 66], [14, 48], [58, 34], [104, 22],
  [76, -6], [66, -58], [30, -66], [-6, -52], [-44, -34], [-58, -64],
  [-22, -96], [10, -104], [38, -104], [16, -88], [0, -78],
];

// Points along the route, densified for lantern posts.
export function routePoints(step = 13) {
  const pts = [];
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const [ax, az] = ROUTE[i], [bx, bz] = ROUTE[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / step));
    for (let j = 0; j < n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
  }
  pts.push(ROUTE[ROUTE.length - 1]);
  return pts;
}

function nearRoute(x, z, r) {
  for (const [rx, rz] of routePoints(9)) if (Math.hypot(x - rx, z - rz) < r) return true;
  return false;
}

// Scatter the island: trees by biome, rocks on steeps, houses at villages,
// lanterns on the route, gates and monuments at landmarks, embers to collect.
export function buildProps() {
  const rnd = mulberry(20261224);
  const props = [];
  const add = (type, x, z, s = 1, extra = {}) =>
    props.push({ type, x, z, y: heightAt(x, z), s, rot: rnd() * Math.PI * 2, seed: rnd(), ...extra });

  for (let i = 0; i < 1500; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 262;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.96 + 4;
    const h = heightAt(x, z), b = biomeAt(x, z, h);
    if (h < 4.5 || slopeAt(x, z) > 1.15) continue;
    if (nearRoute(x, z, 8)) continue;
    if (b === 'jungle') add(rnd() < 0.34 ? 'palm' : 'broadleaf', x, z, 0.62 + rnd() * 0.5);
    else if (b === 'pine') add('pine', x, z, 0.7 + rnd() * 0.55);
    else if (b === 'desert' && rnd() < 0.3) add(rnd() < 0.6 ? 'cactus' : 'deadTree', x, z, 0.8 + rnd() * 0.6);
    else if (b === 'snow' && rnd() < 0.35) add('snowPine', x, z, 0.8 + rnd() * 0.6);
  }
  for (let i = 0; i < 420; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 255;
    const x = Math.cos(a) * r, z = Math.sin(a) * r + 2;
    const h = heightAt(x, z);
    if (h < 2) continue;
    add('rock', x, z, 0.5 + rnd() * 1.6);
  }
  // Villages: houses ringed around a banner pole and a fire.
  for (const p of PLACES) {
    if (p.kind !== 'village') continue;
    const n = p.id === 'shore' ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
      const r = 13 + rnd() * 11;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r * 0.8;
      if (heightAt(x, z) < 3.5) continue;
      add('house', x, z, 0.9 + rnd() * 0.45, { village: p.id });
    }
    add('banner', p.x + 3, p.z - 2, 1.15);
    add('fire', p.x, p.z + 4, 1);
  }
  // Route lanterns, alternating sides of the path.
  routePoints(12).forEach(([x, z], i) => {
    add('lantern', x + (i % 2 ? 2.6 : -2.6), z + (i % 2 ? -1 : 1), 1);
  });
  // Landmarks: each one a silhouette you can navigate by.
  for (let i = 0; i < 6; i++) add('rib', -88 + i * 7 - 17, 8 - i * 2.4, 1.5 - Math.abs(i - 2.5) * 0.14, { ribI: i });
  add('tower', 66, -58, 1.6);
  add('tower', -128, 58, 1.1);
  for (let i = 0; i < 5; i++) add('finger', 38 + (i - 2) * 6.5, -104 + Math.abs(i - 2) * 3, 1.25 - Math.abs(i - 2) * 0.16);
  add('gate', -22, -96, 1.3);
  add('gate', -52, 96, 1.1);
  add('gate', 104, 22, 1.1);
  add('temple', 0, -92, 1.7);
  add('eyeStone', 0, -66, 1);
  for (const p of PLACES) if (p.kind !== 'village') add('banner', p.x + 5, p.z + 4, 1);
  // New landmarks of the wide island: crystal grotto, falls, pyramid,
  // drowned bell, the god's toes in the surf, glowing embercap grove.
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 30;
    add('crystal', -152 + Math.cos(a) * r, -16 + Math.sin(a) * r * 0.8, 0.8 + rnd() * 1.7);
  }
  for (let i = 0; i < 9; i++) add('crystal', -118 + (rnd() - 0.5) * 36, -72 + (rnd() - 0.5) * 30, 0.5 + rnd());
  add('waterfall', -98, 52, 1.6);
  add('waterfall', -108, 44, 1.05);
  add('pyramid', 158, -34, 2.1);
  add('bellTower', 178, 128, 1.5);
  for (let i = 0; i < 5; i++) add('toe', -168 + (i - 2) * 13, 118 + Math.abs(i - 2) * 5, 1.5 - Math.abs(i - 2) * 0.22);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 34;
    add('mushroom', -118 + Math.cos(a) * r, -72 + Math.sin(a) * r * 0.8, 0.7 + rnd() * 1.1);
  }
  // Flower meadows and grass tufts: the lowlands bloom.
  for (let i = 0; i < 700; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 250;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.96 + 4;
    const h = heightAt(x, z), b = biomeAt(x, z, h);
    if (h < 4.5 || slopeAt(x, z) > 0.9 || nearRoute(x, z, 5)) continue;
    if (b === 'jungle') add(rnd() < 0.45 ? 'flowers' : 'grass', x, z, 0.8 + rnd() * 0.7);
    else if (b === 'pine' && rnd() < 0.4) add('grass', x, z, 0.8 + rnd() * 0.6);
    else if (b === 'desert' && rnd() < 0.25) add('grass', x, z, 0.7 + rnd() * 0.5);
  }
  // Branch-trail lanterns, sparser than the main route.
  for (const branch of BRANCHES) {
    for (let i = 0; i < branch.length - 1; i++) {
      const [ax, az] = branch[i], [bx, bz] = branch[i + 1];
      const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 22));
      for (let j = 1; j < n; j++) add('lantern', ax + (bx - ax) * j / n, az + (bz - az) * j / n, 0.9);
    }
  }
  // God-embers: the collectible that pulls you off the route.
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = 30 + Math.sqrt(rnd()) * 215;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < 4) continue;
    add('ember', x, z, 1, { id: i });
  }
  // Moored boats at the shore, sails up, for the opening frame.
  add('boat', -34, 196, 1.3); add('boat', 44, 204, 1.1); add('boat', 96, 178, 0.95);
  return props;
}
