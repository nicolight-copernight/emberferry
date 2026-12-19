// Emberferry: conduct the wind, deliver the dawn. Main loop, states and the
// screenshot scenes. The simulation freezes for hit-stop; the interface and
// the shake never do.

import { newFlight, stepFlight, ringBell, PHASE } from './flight.js';
import { renderWorld } from './render.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { installInput, input, steerAxes } from './input.js';
import { updateJuice, isFrozen } from './feedback.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let W = 1280, H = 720;

function resize() {
  const scale = Math.min(window.devicePixelRatio || 1, 1.6);
  W = Math.round(window.innerWidth * scale);
  H = Math.round(window.innerHeight * scale);
  canvas.width = W;
  canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

let flight = newFlight();
const params = new URLSearchParams(location.search);

// Screenshot scenes: real states of the real game, posed at its best angles.
function poseShot(name) {
  flight = newFlight();
  if (name === 'title') {
    flight.phase = PHASE.TITLE;
    flight.time = 4;
  } else if (name === 'ring') {
    flight.phase = PHASE.FLYING;
    flight.x = 180; flight.z = 1240; flight.alt = 252;
    flight.heading = 0.72; flight.speed = 62; flight.bank = -0.3;
    flight.objective = 0; flight.time = 9;
    flight.thermals.push({ x: 520, z: 880, r: 170, strength: 15, life: 20, age: 4 });
  } else if (name === 'village') {
    flight.phase = PHASE.FLYING;
    flight.x = 760; flight.z = 120; flight.alt = 215;
    flight.heading = 0.42; flight.speed = 52; flight.bank = 0.28;
    flight.objective = 1; flight.time = 42;
    flight.ringsHit = [true, false, false];
    flight.score = 300;
  } else if (name === 'landing') {
    flight.phase = PHASE.FLYING;
    flight.x = -575; flight.z = 120; flight.alt = 118;
    flight.heading = 2.91; flight.speed = 52; flight.bank = 0.06;
    flight.objective = 6; flight.time = 138;
    flight.villagesLit = [true, true, true];
    flight.ringsHit = [true, true, true];
    flight.light = 84; flight.score = 2100;
  }
  status.textContent = `Emberferry ${name} scene`;
}
if (params.has('shot')) poseShot(params.get('shot'));

function startFlight() {
  if (flight.phase === PHASE.TITLE) {
    flight.phase = PHASE.FLYING;
    status.textContent = 'Volando. Pasá por el aro verde.';
  } else if (flight.phase === PHASE.WON || flight.phase === PHASE.LOST) {
    flight = newFlight();
    flight.phase = PHASE.FLYING;
  }
}

installInput(canvas, {
  wake: () => audio.wakeAudio(),
  mute: () => { status.textContent = audio.toggleMute() ? 'Muted' : 'Sound on'; },
  restart: () => { flight = newFlight(); flight.phase = PHASE.FLYING; },
  confirm: () => startFlight(),
});

let last = performance.now() / 1000;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dtReal = Math.min(0.05, now - last);
  last = now;
  updateJuice(dtReal);

  if (flight.phase === PHASE.TITLE || flight.phase === PHASE.WON || flight.phase === PHASE.LOST) {
    flight.time += dtReal;
    // A slow cinematic drift behind the title and end cards.
    flight.heading += dtReal * 0.03;
    flight.x += Math.sin(flight.heading) * 14 * dtReal;
    flight.z -= Math.cos(flight.heading) * 14 * dtReal;
  } else if (!isFrozen()) {
    if (input.bellQueued) { ringBell(flight); input.bellQueued = false; }
    stepFlight(flight, dtReal, steerAxes());
  } else {
    input.bellQueued = false;
  }

  document.body.dataset.phase = flight.phase;
  const cam = renderWorld(ctx, W, H, flight);
  if (flight.phase === PHASE.FLYING) drawHud(ctx, W, H, cam, flight);
  else if (flight.phase === PHASE.TITLE) drawTitle(ctx, W, H, flight);
  else drawEnd(ctx, W, H, flight);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for playtests: state you can assert, never a cheat code.
window.__emberferry = {
  get state() { return flight; },
  start: startFlight,
  bell: () => ringBell(flight),
};
