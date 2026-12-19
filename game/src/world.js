// The island of the Emberferry: a volcanic cone in a crater lake, three dark
// villages waiting for dawn, one runway on the shore. Terrain is a seeded
// value-noise heightfield so every run is the same island, drawn the same way.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261219);
const lattice = new Float32Array(256 * 256);
for (let i = 0; i < lattice.length; i++) lattice[i] = rand();

function latticeAt(ix, iz) {
  return lattice[((iz & 255) << 8) | (ix & 255)];
}

function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = latticeAt(ix, iz), b = latticeAt(ix + 1, iz);
  const c = latticeAt(ix, iz + 1), d = latticeAt(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function fbm(x, z, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * smoothNoise(x * freq, z * freq);
    norm += amp; amp *= 0.5; freq *= 2.13;
  }
  return sum / norm;
}

// World layout, in metres. The volcano sits north-west of the lake centre.
export const VOLCANO = { x: -1500, z: -1900, height: 640, radius: 1500 };
export const LAKE_RADIUS = 3300;
export const RUNWAY = { x: -450, z: 650, heading: 2.91, length: 920, width: 96 };

// A longer sortie with rhythm: ring, village, ring, village, ring,
// village, home. Each leg is a short hop you can see the end of, but
// the whole dawn takes two to three minutes to deliver.
export const VILLAGES = [
  { name: 'Puerto Ceniza', x: 980, z: -120 },
  { name: 'San Farol', x: -280, z: -980 },
  { name: 'Aldea Alba', x: -1050, z: 180 },
];

// Three green rings, one at a time: only the ring you must pass
// through is ever drawn, so a ring always means "go here, it pays".
export const RINGS = [
  { x: 520, z: 880, alt: 250 },
  { x: 380, z: -680, alt: 265 },
  { x: -920, z: -480, alt: 255 },
];

// Optional green rings before each village, plus a couple on short
// detours: the same rings as always — they pull you in, pay light and
// lift you. Freedom, not homework: wander through them or follow the
// arrow straight on, no punishment for skipping. None during landing.
export const OPTIONAL_RINGS = [
  { x: 840, z: 300, alt: 245 },
  { x: -30, z: -880, alt: 250 },
  { x: -840, z: -140, alt: 240 },
  { x: 1220, z: 700, alt: 255 },
  { x: -1380, z: -420, alt: 250 },
];

// Dark ash clouds sit near the route, big and labelled: a thing to
// steer around, never a surprise. Brushing one scorches slowly.
export const ASH_CLOUDS = [
  { x: 820, z: 420, alt: 300, r: 215, drift: 0.9 },
  { x: 120, z: -420, alt: 310, r: 205, drift: 1.3 },
  { x: -620, z: -760, alt: 295, r: 200, drift: 0.7 },
  { x: -1250, z: -1100, alt: 380, r: 230, drift: 1.1 },
  { x: 1350, z: 450, alt: 320, r: 180, drift: 1.5 },
];

function volcanoHeight(x, z) {
  const dx = x - VOLCANO.x, dz = z - VOLCANO.z;
  const d = Math.hypot(dx, dz);
  if (d > VOLCANO.radius * 1.6) return 0;
  const cone = Math.max(0, 1 - d / VOLCANO.radius);
  const crater = d < 210 ? -150 * (1 - d / 210) : 0;
  const ribs = 1 + 0.16 * Math.sin(Math.atan2(dz, dx) * 9 + d * 0.004);
  return VOLCANO.height * Math.pow(cone, 1.35) * ribs + crater;
}

export function terrainHeight(x, z) {
  const d = Math.hypot(x, z);
  const island = Math.max(0, 1 - Math.pow(d / LAKE_RADIUS, 2.4));
  let h = island * (18 + 300 * Math.pow(fbm(x * 0.00042 + 7.3, z * 0.00042 + 2.9), 1.5));
  h += island * 46 * fbm(x * 0.0019 + 1.7, z * 0.0019 + 8.4, 3);
  h += volcanoHeight(x, z);
  // Flatten a shore shelf for the runway so landing reads as a place, not luck.
  const rx = x - RUNWAY.x, rz = z - RUNWAY.z;
  const along = rx * Math.sin(RUNWAY.heading) - rz * Math.cos(RUNWAY.heading);
  const across = rx * Math.cos(RUNWAY.heading) + rz * Math.sin(RUNWAY.heading);
  const shelf = Math.exp(-(across * across) / (2 * 190 * 190)) *
    Math.exp(-(along * along) / (2 * 620 * 620));
  h = h * (1 - shelf * 0.92) + 7 * shelf;
  return h;
}

export function isWater(x, z) {
  return terrainHeight(x, z) < 3.2;
}

// Colour by height and slope, in the game's one palette: indigo water,
// coffee-dark lowland, green shoulder, ash-grey cone, ember crater.
export function terrainColour(h, slope, shade) {
  let r, g, b;
  if (h < 3.2) { r = 38; g = 52; b = 104; }            // lake, pre-dawn indigo
  else if (h < 10) { r = 196; g = 158; b = 104; }      // shore sand
  else if (h < 110) { r = 66; g = 112; b = 60; }        // lowland green
  else if (h < 260) { r = 50; g = 92; b = 58; }        // coffee slopes
  else if (h < 380) { r = 96; g = 88; b = 78; }        // ash shoulder
  else { r = 70; g = 62; b = 66; }                     // cone rock
  const s = Math.max(0.42, Math.min(1.18, shade - slope * 0.55));
  return `rgb(${(r * s) | 0},${(g * s) | 0},${(b * s) | 0})`;
}
