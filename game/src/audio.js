// audio.js — every sound synthesised with WebAudio: stone rumble on
// pebbled ice, granite clacks, broom swish, crowd swell. No audio files.
let ctx = null, master = null, rumbleGain = null, sweepGain = null, muted = false;

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
function loopNoise(filterType, freq, q) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2); src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return gain;
}

/** Call from the first user gesture; safe to call repeatedly. */
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  rumbleGain = loopNoise('lowpass', 320, 0.6);   // stone on pebble
  sweepGain = loopNoise('bandpass', 2400, 0.8);  // brooms on ice
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.8;
}
export function isMuted() { return muted; }

/** Continuous beds, driven each frame from the simulation. */
export function setRumble(speed) {
  if (!rumbleGain) return;
  const target = Math.min(0.34, speed * 0.045);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}
export function setSweeping(on) {
  if (!sweepGain) return;
  sweepGain.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, 0.05);
}

/**
 * Silence the continuous beds at once. Resetting or leaving a screen
 * mid-slide must not leave stone rumble / broom swish droning over the
 * next match; one-shot sounds (clacks, cheers) finish on their own.
 */
export function stopBeds() {
  setRumble(0);
  setSweeping(false);
}

/** Granite on granite. impact is the closing speed in m/s. */
export function clack(impact) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const strength = Math.min(1, impact / 3.2);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1900 + impact * 260, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.09);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.5 * strength, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.18);
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.08);
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2600;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.34 * strength, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  src.connect(f).connect(ng).connect(master);
  src.start(t);
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.5);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(1700, t + 0.28);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

/** The skip's call. A short two-tone shout synth, pitch rises with urgency. */
export function hurryHard(urgency = 0.5) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [offset, freq] of [[0, 330], [0.16, 440 + urgency * 160]]) {
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t + offset);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.82, t + offset + 0.14);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = 1100; f.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + offset);
    g.gain.exponentialRampToValueAtTime(0.14, t + offset + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.15);
    osc.connect(f).connect(g).connect(master);
    osc.start(t + offset); osc.stop(t + offset + 0.17);
  }
}

export function crowdCheer(big = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2.4);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass';
  f.frequency.setValueAtTime(700, t);
  f.frequency.linearRampToValueAtTime(1250, t + 0.5);
  f.frequency.linearRampToValueAtTime(800, t + 2);
  f.Q.value = 0.55;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.3, t + 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export function uiClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = 'triangle';
  osc.frequency.value = 880;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.08);
}
