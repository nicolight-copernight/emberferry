// One special button only: the bell. It makes one thing — a column of
// rising air. Every green ring pulls you in, pays light into your tank
// and lifts you. Every village you light refills your tank too. The
// whole game pays you for doing the thing it asked for.

import { terrainHeight, VILLAGES, RINGS, ASH_CLOUDS, RUNWAY, OPTIONAL_RINGS } from './world.js';
import { feedback } from './feedback.js';
import * as audio from './audio.js';

export const PHASE = { TITLE: 'title', FLYING: 'flying', WON: 'won', LOST: 'lost' };

export function newFlight() {
  return {
    phase: PHASE.TITLE,
    time: 0,
    // Start on final approach over the lake, dawn ahead, island in frame.
    x: -80, z: 1500, alt: 260,
    heading: 0.72,          // radians, 0 = north (-z)
    speed: 52,               // m/s cruise: the dawn takes minutes, not seconds
    climb: 0,                // m/s vertical
    bank: 0, pitchVis: 0,
    light: 100,              // la luz que llevás; aros y pueblos la rellenan
    lightShown: 100,         // tank level as drawn, chases light so gains animate
    lightFlashUntil: 0,
    magnetRing: -1,          // ring currently pulling the ferry in
    rescueAt: -99,
    hull: 100,
    bellCooldown: 0,
    thermals: [],            // {x, z, r, strength, life}
    particles: [],
    ringsHit: RINGS.map(() => false),
    optionalHit: OPTIONAL_RINGS.map(() => false),
    magnetOptional: -1,
    villagesLit: VILLAGES.map(() => false),
    objective: 0,            // index into the sortie plan below
    message: '',
    messageUntil: 0,
    stallWarned: 0,
    inLift: false,
    liftLabelUntil: 0,
    bellUsed: false,
    score: 0,
    endReason: '',
    landed: false,
    windCross: 0,            // m/s sideways push, + = pushes you right
    ashSeen: false,
    rollout: 0,              // seconds rolling on the runway after touchdown
    landingGrade: '',
    finalTime: 0,
  };
}

// The sortie: thread two rings, light three villages, come home to the lake.
export const SORTIE = [
  { kind: 'ring', index: 0, label: 'Pasá por el aro verde' },
  { kind: 'village', index: 0, label: 'Pasá bajo sobre Puerto Ceniza' },
  { kind: 'ring', index: 1, label: 'Pasá por el aro verde' },
  { kind: 'village', index: 1, label: 'Pasá bajo sobre San Farol' },
  { kind: 'ring', index: 2, label: 'Pasá por el aro verde' },
  { kind: 'village', index: 2, label: 'Pasá bajo sobre Aldea Alba' },
  { kind: 'runway', label: 'Aterrizá en la pista del lago' },
];

export function objectiveTarget(f) {
  const step = SORTIE[f.objective];
  if (!step) return null;
  if (step.kind === 'ring') return { ...RINGS[step.index], label: step.label };
  if (step.kind === 'village') {
    const v = VILLAGES[step.index];
    return { x: v.x, z: v.z, alt: terrainHeight(v.x, v.z) + 55, label: step.label };
  }
  return { x: RUNWAY.x, z: RUNWAY.z, alt: terrainHeight(RUNWAY.x, RUNWAY.z) + 12, label: step.label };
}

function say(f, text, seconds = 3.4) {
  f.message = text;
  f.messageUntil = f.time + seconds;
}

// Light earned, tank refilled, bar animated: every reward is visible.
export function gainLight(f, amount) {
  f.light = Math.min(130, f.light + amount);
  f.lightFlashUntil = f.time + 1.6;
}

function spawnParticles(f, x, alt, z, n, colour, spread, rise) {
  for (let i = 0; i < n && f.particles.length < 420; i++) {
    f.particles.push({
      x: x + (Math.random() - 0.5) * spread,
      alt: alt + (Math.random() - 0.5) * spread * 0.4,
      z: z + (Math.random() - 0.5) * spread,
      vx: (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6,
      rise: rise * (0.6 + Math.random() * 0.8),
      life: 1.4 + Math.random() * 1.6, age: 0, colour,
    });
  }
}

// Ring the bell: a wind-seed lands ahead and blooms into a thermal column.
export function ringBell(f) {
  if (f.phase !== PHASE.FLYING || f.bellCooldown > 0) return;
  if (f.light < 9) { say(f, 'Pasá por un aro verde: te da luz.'); return; }
  f.light -= 9;   // light is a choice now: spend it to climb, or save it
  if (!f.bellUsed) { f.bellUsed = true; f.liftLabelUntil = f.time + 6; }
  f.bellCooldown = 0.8;
  const ahead = 130;
  const tx = f.x + Math.sin(f.heading) * ahead;
  const tz = f.z - Math.cos(f.heading) * ahead;
  f.thermals.push({ x: tx, z: tz, r: 230, strength: 21, life: 24, age: 0 });
  spawnParticles(f, tx, terrainHeight(tx, tz) + 30, tz, 60, '255,255,255', 170, 22);
  feedback('medium', '255,255,255');
  audio.bellSound();
  say(f, '▲ ¡Aire que sube adelante! Entrá a la columna.', 3.2);
}

function liftAt(f) {
  let lift = 0;
  for (const t of f.thermals) {
    const d = Math.hypot(f.x - t.x, f.z - t.z);
    if (d < t.r) lift += t.strength * Math.cos((d / t.r) * Math.PI * 0.5);
  }
  // Slope lift off the volcano's sunward ribs: free, if you dare the ash.
  const ground = terrainHeight(f.x, f.z);
  if (ground > 240 && f.alt - ground < 170) lift += 4.5;
  return lift;
}

export function stepFlight(f, dt, axes) {
  if (f.phase !== PHASE.FLYING) return;
  f.time += dt;
  if (f.rollout > 0) {
    // Wheels on the strip: dust behind, brakes biting, speed bleeding
    // off while the runway lights run past. This is the landing.
    f.rollout += dt;
    f.speed = Math.max(0, f.speed - dt * 13);
    f.heading += (RUNWAY.heading - f.heading) * Math.min(1, dt * 1.4);
    f.bank += (0 - f.bank) * Math.min(1, dt * 3);
    f.pitchVis += (0 - f.pitchVis) * Math.min(1, dt * 3);
    f.climb = 0;
    f.x += Math.sin(f.heading) * f.speed * dt;
    f.z -= Math.cos(f.heading) * f.speed * dt;
    f.alt = terrainHeight(f.x, f.z) + 3;
    if (f.speed > 8 && Math.random() < dt * 40) {
      spawnParticles(f, f.x, f.alt + 2, f.z, 3, '216,190,150', 26, 3);
    }
    audio.rollSound(f.speed);
    f.lightShown += (f.light - f.lightShown) * Math.min(1, dt * 2.6);
    for (const pt of f.particles) { pt.age += dt; pt.x += pt.vx * dt; pt.z += pt.vz * dt; pt.alt += pt.rise * dt; }
    f.particles = f.particles.filter((pt) => pt.age < pt.life);
    if (f.speed < 5 || f.rollout > 6) {
      f.phase = PHASE.WON;
      f.finalTime = f.time;
      const timeBonus = Math.max(0, Math.round((210 - f.time) * 3));
      f.score += Math.round(f.light * 4 + f.hull * 2) + timeBonus;
      feedback('large', '255,220,150');
    }
    return;
  }
  f.bellCooldown = Math.max(0, f.bellCooldown - dt);

  // Steering: bank turns the ferry; turn rate fades as speed bleeds off.
  const targetBank = axes.roll * 0.85;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.2);
  const authority = Math.min(1, f.speed / 34);
  f.heading += Math.sin(f.bank) * 0.88 * authority * dt;

  // Dive to go fast, pull up to climb, bell for rising air. The trim
  // speed is brisk and the sink is gentle: a first-time player stays
  // in the sky while learning, and objectives arrive while they watch.
  const pitch = axes.pitch;
  f.pitchVis += (pitch - f.pitchVis) * Math.min(1, dt * 4.5);
  const accel = -pitch * 13 - (f.speed - 52) * 0.055;
  f.speed = Math.max(34, Math.min(90, f.speed + accel * dt));
  // Landing help, strong: near home the ferry aims itself at a point on
  // the runway centreline ahead, settles to a gentle speed and rides a
  // shallow glide slope down. The player steers roughly; home does the rest.
  const stepHome = SORTIE[f.objective];
  if (stepHome && stepHome.kind === 'runway') {
    const rx = f.x - RUNWAY.x, rz = f.z - RUNWAY.z;
    const distHome = Math.hypot(rx, rz);
    if (distHome < 1500) {
      const sinH = Math.sin(RUNWAY.heading), cosH = Math.cos(RUNWAY.heading);
      const along = rx * sinH - rz * cosH;
      const aimAlong = Math.max(-RUNWAY.length / 2, Math.min(RUNWAY.length / 2, along + 420));
      const aimX = RUNWAY.x + sinH * aimAlong, aimZ = RUNWAY.z - cosH * aimAlong;
      const want = Math.atan2(aimX - f.x, -(aimZ - f.z));
      let turn = ((want - f.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const grip = distHome < 650 ? 0.55 : 0.32;
      f.heading += Math.max(-grip * dt, Math.min(grip * dt, turn * dt * 1.6));
      f.speed += (47 - f.speed) * Math.min(1, dt * 0.55);
      // Glide slope: height above the strip shrinks as the strip nears.
      const stripAlt = terrainHeight(RUNWAY.x, RUNWAY.z);
      const glideAlt = stripAlt + Math.max(0, distHome - 120) * 0.10;
      if (distHome < 950 && f.alt > glideAlt + 55) {
        f.alt += (glideAlt + 55 - f.alt) * Math.min(1, dt * 0.35);
      }
    }
  }

  const lift = liftAt(f);
  const inLiftNow = lift > 3.5;
  if (inLiftNow && !f.inLift) say(f, '▲ ¡La corriente te está subiendo!', 2.8);
  f.inLift = inLiftNow;
  const sink = 1.45 + Math.abs(Math.sin(f.bank)) * 0.9 + Math.max(0, 44 - f.speed) * 0.10;
  const targetClimb = pitch * (f.speed * 0.30) + lift - sink;
  f.climb += (targetClimb - f.climb) * Math.min(1, dt * 3.1);
  f.alt += f.climb * dt;
  f.x += Math.sin(f.heading) * f.speed * dt;
  f.z -= Math.cos(f.heading) * f.speed * dt;
  // Crosswind: a slow-turning push with gusts. You feel it drift you
  // off the arrow; the HUD names it and the streaks show it.
  const windAngle = 1.15 + Math.sin(f.time * 0.045) * 0.85;
  let windStrength = 6.5 + 5.5 * Math.max(0, Math.sin(f.time * 0.21 + 1.3));
  const stepWind = SORTIE[f.objective];
  if (stepWind && stepWind.kind === 'runway') windStrength *= 0.45;
  const windX = Math.sin(windAngle) * windStrength;
  const windZ = -Math.cos(windAngle) * windStrength;
  f.x += windX * dt;
  f.z += windZ * dt;
  f.windCross = windX * Math.cos(f.heading) + windZ * Math.sin(f.heading);

  // Ring magnet: get near any green ring and it pulls you to its centre,
  // heading and height together, so passing through always happens.
  f.magnetRing = -1;
  RINGS.forEach((r, i) => {
    const stepRing = SORTIE[f.objective];
    if (f.ringsHit[i] || !stepRing || stepRing.kind !== 'ring' || stepRing.index !== i) return;
    const d = Math.hypot(f.x - r.x, f.z - r.z);
    if (d > 460 || Math.abs(f.alt - r.alt) > 210) return;
    f.magnetRing = i;
    const want = Math.atan2(r.x - f.x, -(r.z - f.z));
    let turn = ((want - f.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const pull = (1 - d / 460) * 1.5;
    f.heading += Math.max(-pull * dt, Math.min(pull * dt, turn * dt * 2.2));
    f.alt += (r.alt - f.alt) * Math.min(1, dt * (0.35 + pull * 0.8));
    if (Math.random() < dt * 26) {
      spawnParticles(f, r.x, r.alt, r.z, 2, '150,255,175', 150, 2);
    }
  });

  // Optional rings pull too, gentler, and never during landing.
  f.magnetOptional = -1;
  const stepOpt = SORTIE[f.objective];
  if (!(stepOpt && stepOpt.kind === 'runway')) {
    OPTIONAL_RINGS.forEach((r, i) => {
      if (f.optionalHit[i]) return;
      const d = Math.hypot(f.x - r.x, f.z - r.z);
      if (d > 380 || Math.abs(f.alt - r.alt) > 190) return;
      f.magnetOptional = i;
      const want = Math.atan2(r.x - f.x, -(r.z - f.z));
      let turn = ((want - f.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const pull = (1 - d / 380) * 1.1;
      f.heading += Math.max(-pull * dt, Math.min(pull * dt, turn * dt * 1.8));
      f.alt += (r.alt - f.alt) * Math.min(1, dt * (0.3 + pull * 0.6));
    });
  }

  // Rescue current: sink low away from the runway and rising air blooms
  // under you, free, with the bell hint. Nobody falls out of the sky
  // while learning where the button is.
  const aboveNow = f.alt - terrainHeight(f.x, f.z);
  const stepNow = SORTIE[f.objective];
  if (aboveNow < 85 && f.climb < 1 && f.time - f.rescueAt > 9
      && !(stepNow && stepNow.kind === 'runway'
        && Math.hypot(f.x - RUNWAY.x, f.z - RUNWAY.z) < 650)) {
    f.rescueAt = f.time;
    f.thermals.push({ x: f.x, z: f.z, r: 250, strength: 20, life: 14, age: 0 });
    say(f, 'Tocá la campana 🔔 para subir ▲', 3.6);
    audio.bellSound();
  }

  if (f.speed < 42 && f.time - f.stallWarned > 2.4 && !(stepNow && stepNow.kind === 'runway')) {
    f.stallWarned = f.time;
    say(f, '¡Muy lento! Picá para ganar velocidad.', 2.2);
    audio.stallSound();
    feedback('small', '255,120,90');
  }

  // The light you carry fades barely at all; rings and villages refill it.
  f.light = Math.max(0, f.light - dt * 0.18);
  f.lightShown += (f.light - f.lightShown) * Math.min(1, dt * 2.6);

  for (const t of f.thermals) {
    t.age += dt;
    if (Math.random() < dt * 30) {
      spawnParticles(f, t.x, terrainHeight(t.x, t.z) + 16, t.z, 3, '255,255,255', t.r * 1.15, 24);
    }
  }
  f.thermals = f.thermals.filter((t) => t.age < t.life);

  for (const p of f.particles) {
    p.age += dt;
    p.x += p.vx * dt; p.z += p.vz * dt; p.alt += p.rise * dt;
  }
  f.particles = f.particles.filter((p) => p.age < p.life);

  // Ash clouds scorch the hull and shake the frame.
  for (const c of ASH_CLOUDS) {
    const cx = c.x + Math.sin(f.time * 0.05 * c.drift) * 130;
    const d = Math.hypot(f.x - cx, f.z - c.z);
    if (d < c.r && Math.abs(f.alt - c.alt) < 95) {
      f.hull = Math.max(0, f.hull - dt * 2.2);
      f.speed = Math.max(34, f.speed - dt * 5);
      if (Math.random() < dt * 9) feedback('small', '180,170,190');
      if (!f.ashSeen) { f.ashSeen = true; say(f, 'Nube de ceniza: rodeala, te frena y te daña.', 3.4); }
      else say(f, '¡Ceniza! Salí de la nube gris.', 1.6);
    }
  }

  checkObjective(f);
  checkGround(f);
  audio.setWind(f.speed, lift);
}

function checkObjective(f) {
  // Optional rings before each village: same pull, same pay, no
  // punishment for skipping. Open-world freedom on the way.
  OPTIONAL_RINGS.forEach((r, i) => {
    if (f.optionalHit[i]) return;
    const step = SORTIE[f.objective];
    if (step && step.kind === 'runway') return;
    const d = Math.hypot(f.x - r.x, f.z - r.z);
    if (d < 150 && Math.abs(f.alt - r.alt) < 120) {
      f.optionalHit[i] = true;
      gainLight(f, 12);
      f.climb += 9;
      f.thermals.push({ x: r.x, z: r.z, r: 210, strength: 19, life: 20, age: 0 });
      f.score += 150;
      feedback('large', '125,255,154');
      audio.ringSound();
      spawnParticles(f, r.x, r.alt, r.z, 60, '170,255,190', 160, 14);
      say(f, '¡Aro! 💛 +luz ▲ y el aire te sube');
    }
  });
  // Every ring pays, whichever one you reach: flash, chime, light into
  // the tank and a push of rising air. No ring is decoration.
  RINGS.forEach((r, i) => {
    const stepRing = SORTIE[f.objective];
    if (f.ringsHit[i] || !stepRing || stepRing.kind !== 'ring' || stepRing.index !== i) return;
    const d = Math.hypot(f.x - r.x, f.z - r.z);
    if (d < 150 && Math.abs(f.alt - r.alt) < 120) {
      f.ringsHit[i] = true;
      gainLight(f, 12);
      f.climb += 9;
      f.thermals.push({ x: r.x, z: r.z, r: 210, strength: 19, life: 20, age: 0 });
      f.score += 150;
      feedback('large', '125,255,154');
      audio.ringSound();
      spawnParticles(f, r.x, r.alt, r.z, 70, '170,255,190', 170, 14);
      spawnParticles(f, f.x, f.alt, f.z, 30, '255,220,140', 60, 6);
      say(f, '¡Aro! 💛 +luz ▲ y el aire te sube');
      const step = SORTIE[f.objective];
      if (step && step.kind === 'ring') f.objective++;
    }
  });
  const step = SORTIE[f.objective];
  if (!step) return;
  if (step.kind === 'village') {
    const v = VILLAGES[step.index];
    const d = Math.hypot(f.x - v.x, f.z - v.z);
    const above = f.alt - terrainHeight(v.x, v.z);
    if (d < 240 && above > 12 && above < 270) {
      f.villagesLit[step.index] = true;
      gainLight(f, 18);
      f.score += 400;
      audio.setDawnLevel(f.villagesLit.filter(Boolean).length);
      feedback('large', '255,205,120');
      audio.deliverySound();
      spawnParticles(f, v.x, terrainHeight(v.x, v.z) + 40, v.z, 60, '255,214,130', 260, 9);
      say(f, `¡${v.name} ya tiene luz! 💛 +luz en tu tanque`, 4.4);
      f.objective++;
    }
  }
}

function checkGround(f) {
  const ground = terrainHeight(f.x, f.z);
  const above = f.alt - ground;
  if (above > 4) return;
  const rx = f.x - RUNWAY.x, rz = f.z - RUNWAY.z;
  const along = rx * Math.sin(RUNWAY.heading) - rz * Math.cos(RUNWAY.heading);
  const across = rx * Math.cos(RUNWAY.heading) + rz * Math.sin(RUNWAY.heading);
  const distHome = Math.hypot(rx, rz);
  const onStrip = Math.abs(along) < RUNWAY.length / 2 + 90 && Math.abs(across) < RUNWAY.width * 1.7;
  const nearHome = distHome < 300;
  const gentle = f.climb > -17 && f.speed < 88;
  // Home is generous: on the strip, or merely near it and gentle, counts.
  if ((onStrip || nearHome) && gentle && f.objective >= SORTIE.length - 1 && !f.rollout) {
    // Touchdown: grade the descent the player actually flew, then roll.
    f.landed = true;
    f.rollout = 0.001;
    const drop = -f.climb;
    f.landingGrade = drop < 4.5 ? 'suave' : drop < 9.5 ? 'firme' : 'duro';
    f.score += f.landingGrade === 'suave' ? 500 : f.landingGrade === 'firme' ? 300 : 120;
    if (f.landingGrade === 'duro') f.hull = Math.max(0, f.hull - 10);
    f.alt = ground + 3;
    feedback(f.landingGrade === 'duro' ? 'large' : 'medium', '255,220,150');
    audio.touchdownSound(f.landingGrade);
    spawnParticles(f, f.x, f.alt + 2, f.z, 46, '216,190,150', 40, 4);
    say(f, `¡Ruedas en la pista! Aterrizaje ${f.landingGrade}. Frenando…`, 4);
    return;
  }
  if (above <= 0) {
    // Touching ground anywhere else is a bounce, never instant death:
    // a scrape, a hint, and back into the sky. Only repeated damage ends it.
    const hard = f.climb < -20;
    f.hull = Math.max(0, f.hull - (hard ? 18 : 8));
    feedback(hard ? 'large' : 'medium', '255,120,90');
    audio.thudSound(hard);
    if (f.hull <= 0) {
      f.phase = PHASE.LOST;
      f.endReason = 'El avión se dañó de tantos golpes.';
    } else {
      f.alt = ground + 42;
      f.climb = 10;
      f.speed = Math.max(46, f.speed * 0.85);
      const step = SORTIE[f.objective];
      say(f, step && step.kind === 'runway'
        ? 'Casi. Seguí la flecha a la pista 🛬'
        : 'Casi. Tocá la campana 🔔 para subir ▲', 3.4);
    }
  }
  if (f.light <= 12 && f.phase === PHASE.FLYING) {
    say(f, 'Seguí la flecha: el objetivo te da luz 💛', 3);
  }
}
