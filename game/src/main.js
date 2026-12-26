// Daju: City of a Hundred Billion — game loop, input and simulation.
//
// Open-world systems: free movement with building/river collision, a
// rideable bicycle, sprint stamina, traffic that brakes for the player,
// wandering NPC citizens with dialogue, a six-quest story chain with a
// street-route guide, golden fish-can collectibles, landmark discovery,
// a day/night clock with lit windows and lamps, passing rain showers,
// particles, synthesised music/SFX, minimap, waypoint clicking and zoom.
// Screenshot scenes (?shot=city|quest|bike|night) stage real gameplay
// states deterministically for the entry's screenshots.

import { WORLD, ROADS_X, ROADS_Y, PLAYER, clamp, dist, mulberry32 } from './config.js';
import { buildCity, buildTrees, buildProps, buildCollectibles, isWalkable, LANDMARKS } from './world.js';
import { QUESTS, NPC_DEFS, CAR_COLORS, ACHIEVEMENTS, SHOPS } from './story.js';
import { drawWorld, drawHud, drawOverlay } from './render.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';
import { districtAt, saveGame, loadGame } from './systems.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const buildings = buildCity();
const state = {
  screen: 'title',
  time: 0,
  hour: 8.2,
  raining: false,
  rainTimer: 150,
  buildings,
  trees: buildTrees(buildings),
  props: buildProps(),
  cans: buildCollectibles(),
  cansTaken: 0,
  money: 120,
  stamina: 100,
  questIndex: 0,
  dialogue: null,
  toast: null,
  discovered: new Set(),
  particles: [],
  player: {
    x: 560, y: 2210, dirX: 1, dirY: 0, moving: false,
    riding: false, phase: 0, waypoint: null, speedNow: 0,
  },
  bike: { x: 640, y: 2190 },
  npcs: NPC_DEFS.map((d, i) => ({
    ...d, dirX: 1, moving: false, phase: i * 1.37,
    targetX: d.home[0], targetY: d.home[1], wait: i * 1.3, lineIndex: 0,
  })),
  cars: buildTraffic(),
  boats: buildBoats(),
  fishCooldown: 0,
  achievements: new Set(),
  buffUntil: 0,
  secretFound: false,
  metroFlip: false,
  zoom: 0.92,
  camX: 0, camY: 0,
  muted: false,
  journal: false,
  district: 'Old Town',
  shake: 0,
  pedestrians: buildPedestrians(),
};

function buildTraffic() {
  const rand = mulberry32(31337);
  const cars = [];
  for (let i = 0; i < 26; i++) {
    const horizontal = rand() < 0.55;
    const lane = horizontal
      ? ROADS_Y[Math.floor(rand() * ROADS_Y.length)]
      : ROADS_X[Math.floor(rand() * ROADS_X.length)];
    const dir = rand() < 0.5 ? 1 : -1;
    cars.push({
      horizontal, lane, dir,
      pos: rand() * (horizontal ? WORLD.width : WORLD.height),
      speed: 150 + rand() * 130,
      kind: ['car', 'car', 'taxi', 'bus', 'truck'][Math.floor(rand() * 5)],
      color: CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)],
      x: 0, y: 0, angle: 0,
    });
  }
  return cars;
}

// Ambient citizens: 24 unnamed animal pedestrians who walk the pavements,
// so every street feels lived-in even away from the named cast.
function buildPedestrians() {
  const rand = mulberry32(555);
  const species = ['cat', 'dog', 'rabbit', 'owl', 'panda'];
  const furs = ['#f2c894', '#b08968', '#f2f2f2', '#8a9bb5', '#d8c8f0', '#7ab8d9', '#c98d5e'];
  const outfits = ['#ff6b9d', '#19b5a6', '#ffc93c', '#4dabf7', '#69db7c', '#b197fc', '#ffa94d'];
  return Array.from({ length: 24 }, (_, i) => {
    const x = 120 + rand() * (WORLD.width - 240);
    const y = ROADS_Y[Math.floor(rand() * ROADS_Y.length)] + (rand() < 0.5 ? -86 : 86);
    return {
      name: '', noLabel: true, species: species[i % species.length],
      color: furs[Math.floor(rand() * furs.length)],
      accent: outfits[Math.floor(rand() * outfits.length)],
      x, y, home: [x, y], dirX: rand() < 0.5 ? -1 : 1, moving: true,
      phase: rand() * 6, targetX: x + (rand() - 0.5) * 700, targetY: y,
      wait: rand() * 2, lineIndex: 0, pedestrian: true,
    };
  });
}
function buildBoats() {
  const rand = mulberry32(2027);
  return Array.from({ length: 7 }, (_, i) => ({
    y: rand() * WORLD.height, dir: i % 2 ? 1 : -1,
    speed: 42 + rand() * 38, color: CAR_COLORS[i % CAR_COLORS.length],
    x: WORLD.river.x + 42 + (i % 3) * 52,
  }));
}

// ---------------------------------------------------------------- input --
const keys = new Set();
let view = { w: 1280, h: 720, camX: 0, camY: 0, zoom: state.zoom };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = dpr;
}
window.addEventListener('resize', resize);
resize();

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  unlockAudio();
  if (state.screen === 'title' && (k === 'enter' || k === ' ')) return startGame();
  if (state.screen === 'win' && k === 'enter') { state.screen = 'play'; return; }
  if (k === 'p' || k === 'escape') {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
    return;
  }
  if (k === 'm') { state.muted = toggleMute(); toast(state.muted ? '🔇 Sound off' : '🔊 Sound on'); return; }
  if (k === 'tab' || k === 'j') { e.preventDefault(); state.journal = !state.journal; return; }
  if (k === 'k') { toast(saveGame(state) ? '💾 Day saved. Press L to reload it.' : '💾 Save unavailable here.'); return; }
  if (k === 'l') { toast(loadGame(state) ? '💾 Saved day loaded.' : '💾 No save yet — press K to save.'); return; }
  if (state.screen !== 'play') return;
  if (k === 'e') interact();
  if (k === 'f') toggleBike();
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (state.screen === 'title') return startGame();
  if (state.screen === 'win') { state.screen = 'play'; return; }
  if (state.screen !== 'play') return;
  if (state.dialogue) return advanceDialogue();
  // Click sets a waypoint Daju walks/rides toward; clicking a nearby NPC talks.
  const wx = view.camX + e.clientX / view.zoom;
  const wy = view.camY + e.clientY / view.zoom;
  const npc = nearestNpc(90);
  if (npc && dist(wx, wy, npc.x, npc.y) < 70) return talkTo(npc);
  state.player.waypoint = { x: clamp(wx, 30, WORLD.width - 30), y: clamp(wy, 30, WORLD.height - 30) };
  burst(wx, wy, '#ffc93c', 8, 'spark');
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.zoom = clamp(state.zoom * (e.deltaY < 0 ? 1.09 : 0.92), 0.5, 1.6);
}, { passive: false });

function startGame() {
  state.screen = 'play';
  sfx.start();
  toast('☀ 8:12 — clock in at Jinghai Tower. Bike is by your door (F).');
}

function unlock(id) {
  if (state.achievements.has(id)) return;
  state.achievements.add(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) toast(`🏅 Achievement: ${a.icon} ${a.name} — ${a.desc} (${state.achievements.size}/${ACHIEVEMENTS.length})`, 4.6);
  sfx.quest();
  burst(state.player.x, state.player.y - 52, '#ffc93c', 22, 'text', '🏅');
}
function toast(text, seconds = 4.2) {
  state.toast = { text, until: state.time + seconds };
}

function burst(x, y, color, count = 14, kind = 'spark', text = null) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 130;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
      life: 0.7 + Math.random() * 0.6, rot: Math.random() * 6,
      color, kind, size: 2.4 + Math.random() * 2.6, text,
    });
  }
}

// -------------------------------------------------------------- actions --
function nearestNpc(range) {
  let best = null;
  let bestD = range;
  for (const npc of state.npcs) {
    const d = dist(state.player.x, state.player.y, npc.x, npc.y);
    if (d < bestD) { best = npc; bestD = d; }
  }
  return best;
}

function interact() {
  if (state.dialogue) return advanceDialogue();
  const npc = nearestNpc(96);
  if (npc) return talkTo(npc);
  if (dist(state.player.x, state.player.y, 2380, 2220) < 150) return fishHarbor();
  if (dist(state.player.x, state.player.y, 1430, 1980) < 150) return rideMetro();
  const q = QUESTS[state.questIndex];
  if (q && dist(state.player.x, state.player.y, q.x, q.y) < 110) return completeQuest();
  const shop = SHOPS.find((s) => dist(state.player.x, state.player.y, s.x, s.y) < 130);
  if (shop) return buyFrom(shop);
  toast('Nothing here. Follow the golden route ⭐');
  sfx.error();
}

function fishHarbor() {
  if (state.time < state.fishCooldown) return toast('🎣 The fish are shy. Wait a moment…');
  state.fishCooldown = state.time + 6;
  const catchFish = Math.random() < 0.72;
  sfx.splash();
  burst(2470, 2220, '#7fd4ff', 18, 'spark');
  if (catchFish) {
    const value = 8 + Math.floor(Math.random() * 18);
    state.money += value;
    toast(`🎣 Caught a river fish! Sold for ¥${value}`); unlock('angler');
    burst(state.player.x, state.player.y - 40, '#ffc93c', 16, 'text', '🐟');
  } else toast('🎣 Nothing bit… the river keeps its secrets.');
}
function rideMetro() {
  state.metroFlip = !state.metroFlip;
  const dest = state.metroFlip ? { x: 1620, y: 820, name: 'Jinghai Tower' } : { x: 560, y: 2210, name: "Daju's Rental" };
  state.player.x = dest.x; state.player.y = dest.y; state.player.waypoint = null;
  sfx.bell();
  burst(dest.x, dest.y - 30, '#69db7c', 22, 'spark');
  toast(`🚇 Metro fast-travel → ${dest.name}`); unlock('metro');
}
function buyFrom(shop) {
  if (state.money < shop.price) { toast(`${shop.icon} ${shop.item} costs ¥${shop.price} — earn more first!`); sfx.error(); return; }
  state.money -= shop.price;
  state.stamina = Math.min(100, state.stamina + shop.stamina);
  if (shop.buff) state.buffUntil = state.time + shop.buff;
  sfx.pickup();
  burst(state.player.x, state.player.y - 40, '#69db7c', 16, 'text', shop.icon);
  toast(`${shop.icon} Bought ${shop.item} (-¥${shop.price})${shop.buff ? ' — speed boost!' : ' — stamina restored!'}`);
  unlock('shopper');
}
function talkTo(npc) {
  sfx.talk();
  state.dialogue = {
    lines: [[npc.name, npc.lines[npc.lineIndex % npc.lines.length]]],
    index: 0, onDone: null,
  };
  npc.lineIndex += 1;
  npc.dirX = state.player.x >= npc.x ? 1 : -1;
}

function advanceDialogue() {
  const d = state.dialogue;
  if (!d) return;
  sfx.talk();
  d.index += 1;
  if (d.index >= d.lines.length) {
    state.dialogue = null;
    if (d.onDone) d.onDone();
  }
}

function toggleBike() {
  const p = state.player;
  if (p.riding) {
    p.riding = false;
    state.bike.x = p.x + 34;
    state.bike.y = p.y + 10;
    toast('🚲 Parked the bike. Mind the traffic!');
  } else if (dist(p.x, p.y, state.bike.x, state.bike.y) < 110) {
    p.riding = true;
    p.waypoint = null;
    sfx.bell();
    toast('🚲 Riding! Shift to pedal hard, F to park.'); unlock('cyclist');
    burst(p.x, p.y - 20, '#69db7c', 10, 'spark');
  } else {
    toast('🚲 Your bike is not here — check the minimap route home.');
    sfx.error();
  }
}

function completeQuest() {
  const q = QUESTS[state.questIndex];
  state.dialogue = {
    lines: q.dialogue, index: 0,
    onDone: () => {
      state.money += q.reward;
      state.questIndex += 1;
      unlock('clockin'); state.shake = 7; saveGame(state);
      if (state.money >= 500) unlock('rich');
      sfx.quest();
      burst(state.player.x, state.player.y - 40, '#ffc93c', 26, 'text', '✦');
      if (state.questIndex >= QUESTS.length) {
        unlock('heir');
        state.screen = 'win';
      } else {
        toast(`✅ Quest complete${q.reward ? ` +¥${q.reward}` : ''} — next: ${QUESTS[state.questIndex].title}`);
      }
    },
  };
}

// ------------------------------------------------------------ simulation --
function moveActor(actor, dx, dy, radius) {
  // Axis-separated collision gives smooth wall sliding.
  if (isWalkable(buildings, actor.x + dx, actor.y, radius)) actor.x += dx;
  if (isWalkable(buildings, actor.x, actor.y + dy, radius)) actor.y += dy;
}

function updatePlayer(dt) {
  const p = state.player;
  let ax = 0, ay = 0;
  if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
  if (keys.has('d') || keys.has('arrowright')) ax += 1;
  if (keys.has('w') || keys.has('arrowup')) ay -= 1;
  if (keys.has('s') || keys.has('arrowdown')) ay += 1;
  if (ax || ay) p.waypoint = null;
  if (!ax && !ay && p.waypoint) {
    const dx = p.waypoint.x - p.x;
    const dy = p.waypoint.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 18) p.waypoint = null;
    else { ax = dx / d; ay = dy / d; }
  }
  const len = Math.hypot(ax, ay);
  p.moving = len > 0.01 && !state.dialogue;
  const sprinting = (keys.has('shift')) && state.stamina > 1;
  let speed = (p.riding ? PLAYER.bikeSpeed : sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (state.time < state.buffUntil ? 1.22 : 1);
  if (sprinting && p.moving) state.stamina = clamp(state.stamina - dt * (p.riding ? 7 : 17), 0, 100);
  else state.stamina = clamp(state.stamina + dt * 11, 0, 100);
  if (state.raining && !p.riding) speed *= 0.92;
  p.speedNow = p.moving ? speed : 0;
  if (p.moving) {
    const nx = ax / (len || 1), ny = ay / (len || 1);
    if (Math.abs(nx) > 0.08) p.dirX = nx;
    p.dirY = ny;
    moveActor(p, nx * speed * dt, ny * speed * dt, PLAYER.radius);
    if (!p.riding && Math.random() < dt * 5) {
      state.particles.push({
        x: p.x - p.dirX * 8, y: p.y + 16, vx: -p.dirX * 14, vy: -8,
        life: 0.4, rot: 0, color: 'rgba(220,215,200,0.7)', kind: 'spark', size: 2.4,
      });
    }
    if (p.riding && Math.random() < dt * 7) {
      state.particles.push({
        x: p.x - p.dirX * 24, y: p.y + 14, vx: -p.dirX * 30, vy: -16,
        life: 0.5, rot: 0, color: 'rgba(200,205,215,0.8)', kind: 'spark', size: 3,
      });
    }
  }
  if (p.riding) { state.bike.x = p.x; state.bike.y = p.y; }

  // Collectibles.
  for (const c of state.cans) {
    if (!c.taken && dist(p.x, p.y, c.x, c.y) < 42) {
      c.taken = true;
      state.cansTaken += 1;
      state.money += 5;
      sfx.pickup();
      burst(c.x, c.y - 10, '#ffc93c', 14, 'spark');
      toast(`🐟 Golden fish can ${state.cansTaken}/${state.cans.length} (+¥5)${[10,25,50].includes(state.cansTaken) ? ' 🏅 Milestone!' : ''}`, 2.4);
      if (state.cansTaken >= 10) unlock('cans10');
      if (state.cansTaken >= 50) unlock('cans50');
    }
  }
  // Landmark discovery.
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && dist(p.x, p.y, lm.x, lm.y) < 190) {
      state.discovered.add(lm.id);
      toast(`${lm.icon} Discovered: ${lm.name} (${state.discovered.size}/${LANDMARKS.length})`, 3.2);
      burst(p.x, p.y - 46, '#69db7c', 12, 'text', '✦');
      if (state.discovered.size >= 8) unlock('explore8');
      if (state.discovered.size >= LANDMARKS.length) unlock('explore16');
    }
  }
  // Quest arrival prompt (dialogue starts with E, or automatically when close).
  const here = districtAt(p.x, p.y);
  if (here !== state.district) {
    state.district = here;
    toast(`📍 ${here}`, 2.6);
  }
  if (!state.secretFound && dist(p.x, p.y, 1880, 2060) < 80) {
    state.secretFound = true;
    state.money += 88;
    toast('🌸 Grandpa’s secret garden! A lucky ¥88 under the flower arch.', 4.6);
    burst(p.x, p.y - 40, '#ff8fab', 26, 'text', '🌸');
    unlock('secret');
  }
  if (state.money >= 500) unlock('rich');
  const q = QUESTS[state.questIndex];
  if (q && !state.dialogue && dist(p.x, p.y, q.x, q.y) < 72) completeQuest();
}

function updateNpcs(dt) {
  const rand = Math.random;
  for (const npc of [...state.npcs, ...state.pedestrians]) {
    if (state.dialogue && dist(npc.x, npc.y, state.player.x, state.player.y) < 120) {
      npc.moving = false;
      continue;
    }
    if (npc.wait > 0) {
      npc.wait -= dt;
      npc.moving = false;
      continue;
    }
    const dx = npc.targetX - npc.x;
    const dy = npc.targetY - npc.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) {
      npc.wait = 1.6 + rand() * 3.4;
      // Wander around home, staying on pavements near their post.
      npc.targetX = clamp(npc.home[0] + (rand() - 0.5) * 340, 60, WORLD.width - 60);
      npc.targetY = clamp(npc.home[1] + (rand() - 0.5) * 260, 60, WORLD.height - 60);
      npc.moving = false;
    } else {
      npc.moving = true;
      npc.dirX = dx;
      const sp = 62;
      const ox = npc.x, oy = npc.y;
      moveActor(npc, (dx / d) * sp * dt, (dy / d) * sp * dt, 15);
      if (Math.abs(npc.x - ox) + Math.abs(npc.y - oy) < 0.05) npc.wait = 0.4; // blocked: rethink
    }
  }
}

function updateTraffic(dt) {
  for (const car of state.cars) {
    // Brake when Daju is right ahead — friendly city, no game over by bus.
    const aheadX = car.horizontal ? car.x + car.dir * 95 : car.x;
    const aheadY = car.horizontal ? car.y : car.y + car.dir * 95;
    const braking = dist(aheadX, aheadY, state.player.x, state.player.y) < 62;
    const sp = braking ? car.speed * 0.12 : car.speed;
    car.pos += car.dir * sp * dt;
    const limit = car.horizontal ? WORLD.width : WORLD.height;
    if (car.pos > limit + 90) car.pos = -90;
    if (car.pos < -90) car.pos = limit + 90;
    const laneOffset = car.dir > 0 ? 27 : -27; // right-hand traffic
    if (car.horizontal) {
      car.x = car.pos;
      car.y = car.lane + laneOffset;
      car.angle = car.dir > 0 ? 0 : Math.PI;
    } else {
      car.x = car.lane - laneOffset;
      car.y = car.pos;
      car.angle = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
}

function updateBoats(dt) {
  for (const b of state.boats) {
    b.y += b.dir * b.speed * dt;
    if (b.y > WORLD.height + 80) b.y = -80;
    if (b.y < -80) b.y = WORLD.height + 80;
  }
}
function updateAmbient(dt) {
  updateBoats(dt);
  // Night fireworks over the Ferris wheel.
  if ((state.hour > 19.4 || state.hour < 5) && Math.random() < dt * 0.55) {
    burst(2280 + (Math.random() - 0.5) * 420, 1900 + Math.random() * 160,
      ['#ff6b9d', '#ffc93c', '#69db7c', '#4dabf7'][Math.floor(Math.random() * 4)], 30, 'spark');
  }
  state.hour = (state.hour + dt * (1 / 150)) % 24; // a full day in ~60 minutes
  state.rainTimer -= dt;
  if (state.rainTimer <= 0) {
    state.raining = !state.raining;
    state.rainTimer = state.raining ? 55 : 210;
    if (state.screen === 'play') toast(state.raining ? '🌧 A shower rolls over Jinghai…' : '🌈 Rain cleared — rainbow over the bridge!');
    if (state.raining) sfx.splash();
  }
  // Drifting leaves / petals near the camera.
  if (Math.random() < dt * 2.4) {
    state.particles.push({
      x: state.player.x + (Math.random() - 0.5) * 1100,
      y: state.player.y - 420 + Math.random() * 200,
      vx: 26 + Math.random() * 30, vy: 34 + Math.random() * 26,
      life: 5, rot: Math.random() * 6,
      color: ['#7ac74f', '#ffb7d5', '#ffd97a'][Math.floor(Math.random() * 3)],
      kind: 'leaf', size: 3,
    });
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.kind === 'leaf' ? 6 : 190) * dt;
    pt.rot += dt * 2.4;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

// -------------------------------------------------------- screenshot rig --
// ?shot=city|quest|bike|night stages a real gameplay state (position, quest,
// clock, dialogue) so entry screenshots are honest renders of the game.
function stageShot(name) {
  const p = state.player;
  if (name === 'city') {
    state.screen = 'title';
    p.x = 1750; p.y = 1050; state.hour = 10.4; state.zoom = 0.78;
    state.questIndex = 1; state.cansTaken = 12; state.money = 260;
    state.discovered = new Set(['home', 'bus', 'tower', 'cafe', 'library', 'plaza']); state.achievements = new Set(['clockin','cyclist','cans10']);
  } else if (name === 'quest') {
    state.screen = 'play';
    p.x = 620; p.y = 1305; p.dirX = 1; state.hour = 9.1; state.zoom = 1.12;
    state.questIndex = 2; state.cansTaken = 17; state.money = 315;
    state.discovered = new Set(['home', 'bus', 'tower', 'cafe', 'market']); state.achievements = new Set(['clockin','cyclist','cans10','shopper']);
    state.dialogue = { lines: QUESTS[2].dialogue, index: 0, onDone: null };
  } else if (name === 'bike') {
    state.screen = 'play';
    p.x = 2540; p.y = 1387; p.riding = true; p.moving = true; p.dirX = 1;
    state.hour = 18.35; state.zoom = 0.95;
    state.questIndex = 3; state.cansTaken = 26; state.money = 430;
    state.discovered = new Set(['home', 'bus', 'tower', 'cafe', 'market', 'bridge']); state.achievements = new Set(['clockin','cyclist','cans10','shopper','metro']);
    toast('🚲 Crossing the Rainbow Bridge — East Food Street ahead!', 999);
  } else if (name === 'night') {
    state.screen = 'play';
    p.x = 2280; p.y = 2360; state.hour = 20.7; state.zoom = 0.8;
    state.questIndex = 7; state.cansTaken = 38; state.money = 640;
    state.discovered = new Set(['home','bus','tower','cafe','market','bridge','food','park','library','gym','cinema','ferris']); state.achievements = new Set(['clockin','cyclist','cans10','shopper','metro','explore8','rich','secret']);
    state.dialogue = { lines: [['Operator Lan','Grandpa built this wheel for you, Daju. One ride?'],['Daju','One ride. Then I sign my future.']], index: 0, onDone: null };
    for (let i = 0; i < 5; i++) burst(2080 + i * 100, 1850 + (i % 2) * 70, ['#ff6b9d','#ffc93c','#69db7c','#4dabf7','#b197fc'][i], 26, 'spark');
  }
  // Settle traffic/NPCs into the staged frame.
  for (let i = 0; i < 90; i++) { updateTraffic(1 / 30); updateNpcs(1 / 30); }
  state.time = 12.34;
}
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) stageShot(shotName);

// ---------------------------------------------------------------- loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.screen === 'play') {
    updatePlayer(dt);
    updateNpcs(dt);
    updateTraffic(dt);
    updateAmbient(dt);
  } else {
    updateTraffic(dt * 0.6);
    updateNpcs(dt * 0.6);
    updateAmbient(dt * 0.35);
  }
  // Camera: smooth follow, clamped to the world, wider on the title.
  const targetZoom = state.screen === 'title' ? Math.min(state.zoom, 0.78) : state.zoom;
  view.zoom += (targetZoom - view.zoom) * Math.min(1, dt * 5);
  state.shake = Math.max(0, state.shake - dt * 26);
  const shakeX = (Math.random() - 0.5) * state.shake;
  const shakeY = (Math.random() - 0.5) * state.shake;
  const focusX = (state.screen === 'title' ? state.player.x + Math.sin(state.time * 0.11) * 130
    : state.player.x + state.player.dirX * 46) + shakeX;
  const focusY = (state.screen === 'title' ? state.player.y - 60 + Math.cos(state.time * 0.09) * 60 : state.player.y - 30) + shakeY;
  const vw = view.w / view.zoom;
  const vh = view.h / view.zoom;
  const wantX = clamp(focusX - vw / 2, -40, Math.max(-40, WORLD.width - vw + 40));
  const wantY = clamp(focusY - vh / 2, -40, Math.max(-40, WORLD.height - vh + 40));
  if (!view.camX && !view.camY) { view.camX = wantX; view.camY = wantY; }
  view.camX += (wantX - view.camX) * Math.min(1, dt * 4.5);
  view.camY += (wantY - view.camY) * Math.min(1, dt * 4.5);

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawWorld(ctx, view, state);
  drawHud(ctx, view, state);
  if (state.screen !== 'play') drawOverlay(ctx, view, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
