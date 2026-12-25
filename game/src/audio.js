// GODPEAK sound: everything synthesized — wind, birdsong, footsteps, chimes
// for embers, a low drum under the guardian. No audio assets.

let ac = null, master = null, muted = false;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    startWind();
  } catch { /* silent is fine */ }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, vol, freq, delay = 0) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}
function startWind() {
  const len = ac.sampleRate * 3;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  const g = ac.createGain(); g.gain.value = 0.16;
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ac.createGain(); lfoG.gain.value = 0.07;
  lfo.connect(lfoG); lfoG.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(); lfo.start();
}
export const sfx = {
  step() { noiseBurst(0.09, 0.05, 300 + Math.random() * 200); },
  jump() { tone(320, 0.22, 'sine', 0.12, 560); },
  glide() { noiseBurst(0.7, 0.1, 900); },
  ember(n = 0) { const base = 880 * Math.pow(1.059, Math.min(n, 12)); tone(base, 0.5, 'sine', 0.16); tone(base * 2, 0.35, 'sine', 0.06); },
  talk() { tone(660, 0.12, 'triangle', 0.12); tone(880, 0.16, 'triangle', 0.1, null, 0.09); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.14, null, i * 0.13)); },
  discover() { tone(392, 0.8, 'triangle', 0.14); tone(587, 0.9, 'triangle', 0.12, null, 0.16); },
  swing() { noiseBurst(0.16, 0.12, 1600); },
  hit() { noiseBurst(0.14, 0.22, 500); tone(140, 0.2, 'square', 0.1, 70); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.14, 110); },
  wolf() { tone(520, 0.7, 'sawtooth', 0.05, 780); },
  drum() { tone(64, 0.7, 'sine', 0.5, 38); noiseBurst(0.2, 0.12, 180); },
  wake() { [196, 262, 330, 392, 523].forEach((f, i) => tone(f, 1.6, 'triangle', 0.16, null, i * 0.22)); },
  bird() { const f = 2200 + Math.random() * 900; tone(f, 0.14, 'sine', 0.035, f * 1.3); tone(f * 1.15, 0.12, 'sine', 0.03, f * 0.9, 0.16); },
};
