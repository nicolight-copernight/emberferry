// All sound is synthesised: wind that follows airspeed, a brass bell that
// seeds thermals, ember crackle, and a marimba dawn that arrives village by
// village. Nothing loads; the first key or click wakes the context.

let ctx = null;
let master = null;
let windGain = null;
let windFilter = null;
let muted = false;
let dawnLevel = 0; // 0..3 villages lit: the music fills in as light lands

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  // Looping filtered noise is the wind; its voice follows the airspeed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass'; windFilter.frequency.value = 480; windFilter.Q.value = 0.7;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  src.connect(windFilter).connect(windGain).connect(master);
  src.start();
  scheduleMarimba();
}

export function setWind(airspeed, lift) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  windGain.gain.setTargetAtTime(Math.min(0.34, airspeed * 0.0042), t, 0.12);
  windFilter.frequency.setTargetAtTime(340 + airspeed * 9 + lift * 26, t, 0.15);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

// The bell: two inharmonic partials and a breath of rising air.
export function bellSound() {
  tone(1180, 1.15, 'sine', 0.20);
  tone(1773, 0.8, 'sine', 0.10);
  tone(2960, 0.35, 'sine', 0.045);
  tone(220, 0.9, 'sine', 0.05, 660);
}

export function ringSound() {
  tone(880, 0.5, 'triangle', 0.16);
  tone(1320, 0.7, 'triangle', 0.12);
}

export function deliverySound() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    setTimeout(() => tone(f, 0.9, 'triangle', 0.16), i * 130);
  });
}

export function thudSound(hard) {
  tone(hard ? 64 : 92, hard ? 0.5 : 0.28, 'sine', hard ? 0.5 : 0.28, 38);
}

// Wheels meeting the strip: a chirp, then rumble that follows speed.
export function touchdownSound(grade) {
  tone(grade === 'duro' ? 70 : 96, 0.4, 'sine', 0.42, 40);
  tone(2400, 0.16, 'sine', 0.05, 1500);
}
let lastRoll = 0;
export function rollSound(speed) {
  if (!ctx || muted || speed < 6) return;
  const now = performance.now();
  if (now - lastRoll < 130) return;
  lastRoll = now;
  tone(58 + speed * 1.1, 0.14, 'triangle', Math.min(0.16, speed * 0.003));
}

export function stallSound() {
  tone(392, 0.22, 'square', 0.05, 330);
}

export function setDawnLevel(n) { dawnLevel = n; }

// A slow marimba figure in A minor; each lit village adds a voice.
const SCALE = [220, 261.63, 329.63, 392, 440, 523.25, 659.25];
const FIGURE = [0, 2, 4, 3, 2, 4, 5, 4, 2, 1, 2, 0];
let step = 0;
function scheduleMarimba() {
  if (!ctx) return;
  const play = () => {
    if (!muted && dawnLevel > 0) {
      const note = SCALE[FIGURE[step % FIGURE.length]];
      tone(note, 0.65, 'triangle', 0.055 + dawnLevel * 0.02);
      if (dawnLevel >= 2 && step % 4 === 2) tone(note * 1.5, 0.5, 'sine', 0.04);
      if (dawnLevel >= 3 && step % 8 === 6) tone(note / 2, 1.1, 'sine', 0.07);
    }
    step++;
    setTimeout(play, 460);
  };
  setTimeout(play, 600);
}
