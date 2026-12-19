// Game feel with a budget: every event fires one of three tiers through a
// single door, so a bell tick never shakes like a crash. Trauma decays on
// real time; hit-stop freezes the simulation, never the interface.

export const juice = {
  trauma: 0,
  freezeUntil: 0,
  flash: 0,
  flashColour: '255,190,90',
  zoomPulse: 0,
  shakeScale: 1,
};

const TIERS = {
  small: { trauma: 0.14, freeze: 0, flash: 0.10, zoom: 0 },
  medium: { trauma: 0.38, freeze: 0.045, flash: 0.22, zoom: 0.012 },
  large: { trauma: 0.85, freeze: 0.11, flash: 0.4, zoom: 0.03 },
};

export function feedback(tier, colour) {
  const t = TIERS[tier] || TIERS.small;
  juice.trauma = Math.min(1, juice.trauma + t.trauma);
  if (t.freeze > 0) {
    juice.freezeUntil = Math.max(juice.freezeUntil, performance.now() / 1000 + t.freeze);
  }
  juice.flash = Math.max(juice.flash, t.flash);
  if (colour) juice.flashColour = colour;
  juice.zoomPulse = Math.max(juice.zoomPulse, t.zoom);
}

export function updateJuice(dtReal) {
  juice.trauma = Math.max(0, juice.trauma - dtReal * 1.6);
  juice.flash = Math.max(0, juice.flash - dtReal * 2.6);
  juice.zoomPulse = Math.max(0, juice.zoomPulse - dtReal * 0.09);
}

export function isFrozen() {
  return performance.now() / 1000 < juice.freezeUntil;
}

// Offset for this frame: trauma squared, so small hits stay small.
export function shakeOffset(time) {
  const s = juice.trauma * juice.trauma * juice.shakeScale;
  return {
    x: Math.sin(time * 61.7) * 14 * s,
    y: Math.cos(time * 53.3) * 10 * s,
    roll: Math.sin(time * 47.9) * 0.02 * s,
  };
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
