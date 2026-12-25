// World generation: the city of Jinghai, built deterministically from a seed.
//
// Layout story: Daju, a fresh-graduate orange tabby clerk, rents a room in
// Old Town (west), works at the Jinghai Construction Tower in the Office
// Core, and has just learned his grandfather left him a hundred billion —
// if he can pass the old cat's trials of independent living. The map is the
// stage for that first day: home, bus stop, tower, market, park, river
// bridges and the east-bank food street are all walkable or rideable.

import { WORLD, ROADS_X, ROADS_Y, ROAD_W, mulberry32 } from './config.js';

const BUILDING_PALETTE = [
  ['#f2c894', '#d99a5b'], ['#f6e3c5', '#e0b98a'], ['#cfe3f5', '#93b8dc'],
  ['#f5cfcf', '#dd9a9a'], ['#d8ecd2', '#a3c795'], ['#e6ddf5', '#b3a3d9'],
  ['#f9efd2', '#e3cd8f'], ['#d2e8e4', '#8fc4ba'], ['#f3d9b8', '#d9a86c'],
  ['#e8eef4', '#aebfd2'],
];
const ROOF_PALETTE = ['#b5543c', '#8a5a44', '#5d7a8c', '#7a6a9c', '#4f7d6a', '#c47b4a'];

/** Named landmarks: quest anchors, minimap labels and photo spots. */
export const LANDMARKS = [
  { id: 'home', name: "Daju's Rental", icon: '🏠', x: 560, y: 2050, w: 210, h: 170, color: '#f2c894', roof: '#b5543c', floors: 3, sign: 'DAJU\'S RENTAL' },
  { id: 'bus', name: 'Bus Stop', icon: '🚌', x: 830, y: 1900, w: 0, h: 0, prop: 'busstop' },
  { id: 'tower', name: 'Jinghai Tower', icon: '🏢', x: 1620, y: 560, w: 300, h: 300, color: '#bcd6f2', roof: '#4a6f9e', floors: 18, sign: 'JINGHAI TOWER', tower: true },
  { id: 'cafe', name: 'Pawprint Café', icon: '☕', x: 1120, y: 1050, w: 220, h: 180, color: '#f6e3c5', roof: '#7a4a32', floors: 2, sign: 'PAWPRINT CAFÉ' },
  { id: 'market', name: 'Morning Market', icon: '🐟', x: 620, y: 1080, w: 340, h: 240, color: '#f9efd2', roof: '#c47b4a', floors: 2, sign: 'MORNING MARKET' },
  { id: 'park', name: 'Riverside Park', icon: '🌳', x: 2050, y: 2050, w: 0, h: 0, prop: 'park' },
  { id: 'bridge', name: 'Rainbow Bridge', icon: '🌉', x: 2565, y: 1360, w: 0, h: 0, prop: 'bridge' },
  { id: 'food', name: 'East Food Street', icon: '🍜', x: 3120, y: 1050, w: 280, h: 220, color: '#f5cfcf', roof: '#a03c50', floors: 3, sign: 'EAST FOOD STREET' },
  { id: 'school', name: 'Kitten School', icon: '🎒', x: 3120, y: 2050, w: 260, h: 200, color: '#d8ecd2', roof: '#4f7d6a', floors: 3, sign: 'KITTEN SCHOOL' },
  { id: 'bank', name: 'Grandpa’s Bank', icon: '🏦', x: 2150, y: 560, w: 260, h: 220, color: '#e8eef4', roof: '#8a6d3b', floors: 5, sign: 'GRANDPA\'S BANK' },
  { id: 'library', name: 'Jinghai Library', icon: '📚', x: 620, y: 560, w: 260, h: 200, color: '#e6ddf5', roof: '#5d4a8c', floors: 4, sign: 'JINGHAI LIBRARY' },
  { id: 'gym', name: 'Paw Power Gym', icon: '🏋️', x: 1120, y: 1560, w: 240, h: 190, color: '#d2e8e4', roof: '#1f7a6d', floors: 3, sign: 'PAW POWER GYM' },
  { id: 'cinema', name: 'Starlight Cinema', icon: '🎬', x: 3120, y: 560, w: 280, h: 210, color: '#f5d6e8', roof: '#8c2f5d', floors: 4, sign: 'STARLIGHT CINEMA' },
  { id: 'metro', name: 'Metro Station', icon: '🚇', x: 1430, y: 1980, w: 0, h: 0, prop: 'metro' },
  { id: 'harbor', name: 'Riverside Harbor', icon: '⛵', x: 2380, y: 2220, w: 0, h: 0, prop: 'harbor' },
  { id: 'ferris', name: 'Grandpa’s Ferris Wheel', icon: '🎡', x: 2280, y: 2070, w: 0, h: 0, prop: 'ferris' },
];

export const PARK = { x: 1760, y: 1960, w: 640, h: 470 };
export const PLAZA = { x: 1430, y: 980, w: 560, h: 330 };

function overlaps(a, b, pad = 0) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x &&
         a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}
function onRoad(x, y, w, h) {
  for (const ry of ROADS_Y) if (y < ry + ROAD_W / 2 + 26 && y + h > ry - ROAD_W / 2 - 26) return true;
  for (const rx of ROADS_X) if (x < rx + ROAD_W / 2 + 26 && x + w > rx - ROAD_W / 2 - 26) return true;
  return false;
}

/**
 * Generate every building: hand-placed landmarks first, then seeded filler
 * blocks between the roads, skipping park, plaza, river and road margins.
 */
export function buildCity() {
  const rand = mulberry32(20261225);
  const buildings = [];
  for (const lm of LANDMARKS) {
    if (lm.w > 0) buildings.push({ ...lm, landmark: true, seed: rand() });
  }
  const reserved = [
    PARK, PLAZA,
    { x: WORLD.river.x - 70, y: 0, w: WORLD.river.width + 140, h: WORLD.height },
    ...buildings.map((b) => ({ x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h })),
  ];
  for (let gx = 90; gx < WORLD.width - 160; gx += 118) {
    for (let gy = 90; gy < WORLD.height - 150; gy += 112) {
      if (rand() < 0.16) continue; // courtyards and pocket gardens
      const w = 86 + rand() * 70;
      const h = 76 + rand() * 62;
      const rect = { x: gx + rand() * 22, y: gy + rand() * 18, w, h };
      if (onRoad(rect.x, rect.y, w, h)) continue;
      if (reserved.some((r) => overlaps(rect, r, 34))) continue;
      const [color] = BUILDING_PALETTE[Math.floor(rand() * BUILDING_PALETTE.length)];
      buildings.push({
        x: rect.x + w / 2, y: rect.y + h / 2, w, h, color,
        roof: ROOF_PALETTE[Math.floor(rand() * ROOF_PALETTE.length)],
        floors: 2 + Math.floor(rand() * 7),
        seed: rand(),
      });
    }
  }
  return buildings;
}

/** Trees: dense in the park, lining pavements and the river bank. */
export function buildTrees(buildings) {
  const rand = mulberry32(777);
  const trees = [];
  const blocked = (x, y) =>
    onRoad(x - 14, y - 14, 28, 28) ||
    (x > WORLD.river.x - 30 && x < WORLD.river.x + WORLD.river.width + 30) ||
    buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 26 && Math.abs(y - b.y) < b.h / 2 + 26);
  for (let i = 0; i < 260; i++) {
    const inPark = i < 110;
    const x = inPark ? PARK.x + 30 + rand() * (PARK.w - 60) : 60 + rand() * (WORLD.width - 120);
    const y = inPark ? PARK.y + 30 + rand() * (PARK.h - 60) : 60 + rand() * (WORLD.height - 120);
    if (!blocked(x, y)) trees.push({ x, y, r: 20 + rand() * 18, hue: rand(), seed: rand() });
  }
  return trees;
}

/** Street props: lamps, benches, hydrants, market stalls, bus shelter. */
export function buildProps() {
  const rand = mulberry32(4242);
  const props = [];
  for (const ry of ROADS_Y) {
    for (let x = 180; x < WORLD.width - 120; x += 300) {
      props.push({ kind: 'lamp', x: x + rand() * 60, y: ry - ROAD_W / 2 - 16 });
      props.push({ kind: 'lamp', x: x + 150 + rand() * 60, y: ry + ROAD_W / 2 + 16 });
    }
  }
  for (let i = 0; i < 26; i++) {
    props.push({ kind: 'bench', x: PARK.x + 50 + rand() * (PARK.w - 100), y: PARK.y + 50 + rand() * (PARK.h - 100), rot: rand() * 0.6 - 0.3 });
  }
  for (let i = 0; i < 12; i++) {
    props.push({ kind: 'stall', x: 500 + (i % 6) * 52, y: 1265 + Math.floor(i / 6) * 58, hue: rand() });
  }
  props.push({ kind: 'busstop', x: 830, y: 1900 });
  props.push({ kind: 'fountain', x: PLAZA.x + PLAZA.w / 2, y: PLAZA.y + PLAZA.h / 2 });
  props.push({ kind: 'statue', x: 1620, y: 820 });
  props.push({ kind: 'ferris', x: 2280, y: 2070 });
  props.push({ kind: 'metro', x: 1430, y: 1980 });
  props.push({ kind: 'harbor', x: 2380, y: 2220 });
  for (let i = 0; i < 10; i++) props.push({ kind: 'stall', x: 2980 + (i % 5) * 66, y: 1265 + Math.floor(i / 5) * 62, hue: rand() });
  for (let i = 0; i < 18; i++) props.push({ kind: 'flower', x: PARK.x + 40 + rand() * (PARK.w - 80), y: PARK.y + 40 + rand() * (PARK.h - 80), hue: rand() });
  // Grandpa's secret garden: a hidden flower arch in the park's west corner,
  // unmarked on the minimap — finding it pays out and unlocks an achievement.
  props.push({ kind: 'garden', x: 1880, y: 2060 });
  return props;
}

/** 50 golden fish cans hidden city-wide: the collectible that funds Daju's lunch. */
export function buildCollectibles() {
  const rand = mulberry32(99);
  const cans = [];
  const spots = [
    [560, 1880], [880, 1360], [1430, 860], [1980, 1360], [2565, 860],
    [2920, 1860], [3370, 360], [330, 2320], [2050, 2200], [3120, 1360],
  ];
  for (const [x, y] of spots) cans.push({ x, y, taken: false, bob: rand() * 6 });
  for (let i = 0; i < 40; i++) {
    const onY = rand() < 0.5;
    cans.push({
      x: onY ? 120 + rand() * (WORLD.width - 240) : ROADS_X[Math.floor(rand() * ROADS_X.length)],
      y: onY ? ROADS_Y[Math.floor(rand() * ROADS_Y.length)] : 120 + rand() * (WORLD.height - 240),
      taken: false, bob: rand() * 6,
    });
  }
  return cans;
}

/** Is a circle at (x, y) with radius r free of buildings and the river? */
export function isWalkable(buildings, x, y, r) {
  if (x < r + 8 || y < r + 8 || x > WORLD.width - r - 8 || y > WORLD.height - r - 8) return false;
  const river = WORLD.river;
  if (x + r > river.x && x - r < river.x + river.width) {
    const onBridge = ROADS_Y.some((ry) => Math.abs(y - ry) < ROAD_W / 2 - 6);
    if (!onBridge) return false;
  }
  for (const b of buildings) {
    if (Math.abs(x - b.x) < b.w / 2 + r - 4 && Math.abs(y - b.y) < b.h / 2 + r - 4) return false;
  }
  return true;
}
