// Daju: City of a Hundred Billion — shared tuning constants.
//
// The whole game is dependency-free ES modules on a 2D canvas. It runs from
// any static server, makes no network request, and every asset (art, sound,
// music) is drawn or synthesised in code, so the world is fully original.

export const WORLD = {
  width: 3600,
  height: 2600,
  // The river runs north-south; road bridges are the only crossings.
  river: { x: 2470, width: 190 },
};

export const ROADS_Y = [360, 860, 1360, 1860, 2320];
export const ROADS_X = [330, 880, 1430, 1980, 2920, 3370];
export const ROAD_W = 118;

export const PLAYER = {
  walkSpeed: 235,
  sprintSpeed: 360,
  bikeSpeed: 560,
  radius: 17,
  staminaMax: 100,
};

export const COLORS = {
  grass: '#7ec850',
  grassDark: '#6cb544',
  park: '#8fd45e',
  pavement: '#cfd4d8',
  pavementEdge: '#aeb6bd',
  asphalt: '#3d4451',
  asphaltEdge: '#2e3440',
  lane: '#f7e08a',
  crosswalk: '#eef1f3',
  river: '#3fa7d6',
  riverDeep: '#2b86b8',
  sand: '#ecd9a0',
  ink: '#22304a',
  paper: '#fff8ea',
  accent: '#ff9f2e',
  accentDark: '#e07b12',
  teal: '#19b5a6',
  pink: '#ff6b9d',
  gold: '#ffc93c',
};

// District tints wash each city block so neighbourhoods read at a glance:
// the office core is cool grey-blue, old town is warm, the east bank is green.
export const DISTRICTS = [
  { name: 'Old Town', x: 0, y: 0, w: 1150, h: 2600, tint: 'rgba(255,183,102,0.16)' },
  { name: 'Office Core', x: 1150, y: 0, w: 1320, h: 1600, tint: 'rgba(120,170,255,0.14)' },
  { name: 'Riverside', x: 1150, y: 1600, w: 1320, h: 1000, tint: 'rgba(102,217,200,0.14)' },
  { name: 'East Bank', x: 2660, y: 0, w: 940, h: 2600, tint: 'rgba(150,230,120,0.16)' },
];

/** Deterministic PRNG so the city layout is identical on every load. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const TAU = Math.PI * 2;
