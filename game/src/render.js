// Renderer: 2.5D oblique-projection canvas art, all drawn in code.
//
// Buildings are extruded boxes (roof + front wall + side wall) whose height
// grows with their floor count, so the Office Core towers over Old Town.
// Entities depth-sort against building fronts. A day/night tint, lit
// windows, street lamps, rain and drifting leaves sell the living city,
// while the HUD keeps quest, route, minimap and stamina readable in stills.

import { WORLD, ROADS_X, ROADS_Y, ROAD_W, COLORS, DISTRICTS, clamp, TAU } from './config.js';
import { LANDMARKS, PARK, PLAZA } from './world.js';
import { QUESTS, ACHIEVEMENTS } from './story.js';
import { dayGrade } from './systems.js';

// English display typography: an offline system-font stack (no webfont
// downloads) styled with tracking, layered shadows, strokes and gradients,
// so signs and titles read like painted lettering in still screenshots.
const FONT_DISPLAY = "'Arial Rounded MT Bold','Trebuchet MS','Liberation Sans','DejaVu Sans',sans-serif";
const FONT_SERIF = "Georgia,'Liberation Serif','DejaVu Serif',serif";
const FONT_UI = "'Trebuchet MS','Liberation Sans','DejaVu Sans',sans-serif";
function displayFont(size, weight = 900, serif = false) {
  return `${weight} ${size}px ${serif ? FONT_SERIF : FONT_DISPLAY}`;
}
function artText(ctx, text, x, y, {
  size = 20, weight = 900, serif = false, fill = '#fff8ea', stroke = null,
  strokeWidth = 0, tracking = 0, shadow = 'rgba(20,28,48,0.45)', shadowBlur = 6,
  shadowY = 3, maxWidth = undefined,
} = {}) {
  ctx.save();
  ctx.font = displayFont(size, weight, serif);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
  ctx.shadowColor = shadow; ctx.shadowBlur = shadowBlur; ctx.shadowOffsetY = shadowY;
  if (stroke && strokeWidth) {
    ctx.lineWidth = strokeWidth; ctx.strokeStyle = stroke; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y, maxWidth);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y, maxWidth);
  ctx.restore();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function hash2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

/** Darkness 0 (noon) .. 1 (midnight) from the in-game clock. */
export function darkness(hour) {
  const d = Math.cos(((hour - 13) / 24) * TAU); // peak light early afternoon
  return clamp(0.62 - d * 0.72, 0, 0.82);
}

export function drawWorld(ctx, view, state) {
  const { camX, camY, zoom, w, h } = view;
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawGround(ctx, view, state);
  drawRoads(ctx, view);
  drawRiver(ctx, view, state);
  drawBoats(ctx, view, state);
  drawParkAndPlaza(ctx, state);
  drawRoute(ctx, state);
  drawCollectibles(ctx, state);
  drawProps(ctx, view, state);
  drawSorted(ctx, view, state);
  drawBeacon(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();
  const dark = darkness(state.hour);
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(18,24,58,${dark * 0.55})`;
    ctx.fillRect(0, 0, w, h);
    drawLampGlow(ctx, view, state, dark);
  }
  const sunset = Math.max(0, 1 - Math.abs(state.hour - 18.4) / 1.5);
  if (sunset > 0.03) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(255,140,66,${0.30 * sunset})`);
    g.addColorStop(1, `rgba(190,60,120,${0.20 * sunset})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  // Depth cueing: far (top) haze fades into sky light, near (bottom)
  // foreground darkens slightly — cheap aerial perspective for 2.5D depth.
  const haze = ctx.createLinearGradient(0, 0, 0, h);
  haze.addColorStop(0, `rgba(210,232,255,${0.20 - dark * 0.13})`);
  haze.addColorStop(0.45, 'rgba(210,232,255,0)');
  haze.addColorStop(1, 'rgba(16,24,48,0.13)');
  ctx.fillStyle = haze; ctx.fillRect(0, 0, w, h);
  if (dark < 0.4) { // low sun glow, top-left, source of the long shadows
    const sun = ctx.createRadialGradient(w * 0.08, -h * 0.12, 10, w * 0.08, -h * 0.12, h * 0.85);
    sun.addColorStop(0, `rgba(255,224,150,${0.34 - dark * 0.5})`);
    sun.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
  }
  drawClouds(ctx, view, state);
  if (state.raining) drawRain(ctx, view, state);
  // Warm colour grade + vignette for a painted, cinematic still.
  const grade = ctx.createLinearGradient(0, 0, w, h);
  grade.addColorStop(0, 'rgba(255,190,90,0.07)');
  grade.addColorStop(0.55, 'rgba(255,255,255,0)');
  grade.addColorStop(1, 'rgba(40,70,160,0.09)');
  ctx.fillStyle = grade; ctx.fillRect(0, 0, w, h);
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(10,16,38,0)');
  vig.addColorStop(1, 'rgba(10,16,38,0.30)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
  // Fireflies drift over the night city.
  if (dark > 0.35) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const fx = ((hash2(i, 7) * (w + 120) + Math.sin(state.time * 0.7 + i * 2.3) * 34) % (w + 80)) - 40;
      const fy = (hash2(i, 13) * h + Math.cos(state.time * 0.9 + i * 1.7) * 22 + h) % h;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 2.2 + i * 1.9));
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 13);
      g.addColorStop(0, `rgba(255,236,150,${0.75 * tw})`);
      g.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, 13, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

function visible(view, x, y, pad = 420) {
  return x > view.camX - pad && x < view.camX + view.w / view.zoom + pad &&
         y > view.camY - pad && y < view.camY + view.h / view.zoom + pad;
}

function drawGround(ctx, view, state) {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(view.camX - 60, view.camY - 60, view.w / view.zoom + 120, view.h / view.zoom + 120);
  // Mowing stripes + district tints + block pavements.
  ctx.fillStyle = COLORS.grassDark;
  for (let x = Math.floor(view.camX / 180) * 180; x < view.camX + view.w / view.zoom + 180; x += 360) {
    ctx.fillRect(x, view.camY - 60, 180, view.h / view.zoom + 120);
  }
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.tint;
    ctx.fillRect(d.x, d.y, d.w, d.h);
  }
  // Grass texture: deterministic speckles, clover patches, tiny wildflowers.
  const gx0 = Math.floor(view.camX / 46) * 46, gy0 = Math.floor(view.camY / 46) * 46;
  for (let gx = gx0; gx < view.camX + view.w / view.zoom + 46; gx += 46) {
    for (let gy = gy0; gy < view.camY + view.h / view.zoom + 46; gy += 46) {
      const n = hash2(gx, gy);
      const px = gx + n * 38, py = gy + hash2(gy, gx) * 38;
      if (n > 0.72) {
        ctx.fillStyle = n > 0.9 ? 'rgba(255,214,120,0.85)' : 'rgba(255,183,213,0.8)';
        ctx.beginPath(); ctx.arc(px, py, 2.6, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = n > 0.4 ? 'rgba(46,120,52,0.5)' : 'rgba(150,220,110,0.55)';
        ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py); ctx.lineTo(px - 3, py - 7);
        ctx.moveTo(px + 4, py); ctx.lineTo(px + 6, py - 8);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = COLORS.pavement;
  for (const b of state.buildings) {
    if (!visible(view, b.x, b.y, 300)) continue;
    rr(ctx, b.x - b.w / 2 - 22, b.y - b.h / 2 - 22, b.w + 44, b.h + 44, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,130,140,0.45)'; ctx.lineWidth = 2.4;
    rr(ctx, b.x - b.w / 2 - 22, b.y - b.h / 2 - 22, b.w + 44, b.h + 44, 14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,150,160,0.28)'; ctx.lineWidth = 1.6;
    for (let px = b.x - b.w / 2 + 18; px < b.x + b.w / 2 + 20; px += 42) {
      ctx.beginPath(); ctx.moveTo(px, b.y - b.h / 2 - 20); ctx.lineTo(px, b.y + b.h / 2 + 20); ctx.stroke();
    }
    // Hedge dots along the pavement edge.
    ctx.fillStyle = '#4da653';
    for (let hx = b.x - b.w / 2 - 14; hx <= b.x + b.w / 2 + 14; hx += 34) {
      if (Math.abs(hx - b.x) < 34) continue;
      ctx.beginPath(); ctx.arc(hx, b.y + b.h / 2 + 16, 8 + hash2(hx, b.y) * 4, 0, TAU); ctx.fill();
    }
  }
}

function drawRoads(ctx, view) {
  ctx.fillStyle = COLORS.asphaltEdge;
  for (const y of ROADS_Y) ctx.fillRect(0, y - ROAD_W / 2 - 8, WORLD.width, ROAD_W + 16);
  for (const x of ROADS_X) ctx.fillRect(x - ROAD_W / 2 - 8, 0, ROAD_W + 16, WORLD.height);
  ctx.fillStyle = COLORS.asphalt;
  for (const y of ROADS_Y) ctx.fillRect(0, y - ROAD_W / 2, WORLD.width, ROAD_W);
  for (const x of ROADS_X) ctx.fillRect(x - ROAD_W / 2, 0, ROAD_W, WORLD.height);
  // Pale kerbs + solid edge lines so streets read as built surfaces.
  ctx.fillStyle = '#d7dde2';
  for (const y of ROADS_Y) { ctx.fillRect(0, y - ROAD_W / 2 - 8, WORLD.width, 8); ctx.fillRect(0, y + ROAD_W / 2, WORLD.width, 8); }
  for (const x of ROADS_X) { ctx.fillRect(x - ROAD_W / 2 - 8, 0, 8, WORLD.height); ctx.fillRect(x + ROAD_W / 2, 0, 8, WORLD.height); }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const y of ROADS_Y) { ctx.fillRect(0, y - ROAD_W / 2 + 7, WORLD.width, 4); ctx.fillRect(0, y + ROAD_W / 2 - 11, WORLD.width, 4); }
  for (const x of ROADS_X) { ctx.fillRect(x - ROAD_W / 2 + 7, 0, 4, WORLD.height); ctx.fillRect(x + ROAD_W / 2 - 11, 0, 4, WORLD.height); }
  // Asphalt grain.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 260; i++) {
    const px = view.camX + hash2(i, 31) * (view.w / view.zoom);
    const py = view.camY + hash2(i, 47) * (view.h / view.zoom);
    ctx.fillRect(px, py, 3, 3);
  }
  // Lane dashes.
  ctx.fillStyle = COLORS.lane;
  for (const y of ROADS_Y) for (let x = 20; x < WORLD.width; x += 72) ctx.fillRect(x, y - 3, 38, 6);
  for (const x of ROADS_X) for (let y = 20; y < WORLD.height; y += 72) ctx.fillRect(x - 3, y, 6, 38);
  // Crosswalks at every junction.
  ctx.fillStyle = COLORS.crosswalk;
  for (const x of ROADS_X) for (const y of ROADS_Y) {
    if (!visible(view, x, y, 200)) continue;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(x - ROAD_W / 2 - 26, y + i * 20 - 6, 20, 12);
      ctx.fillRect(x + ROAD_W / 2 + 6, y + i * 20 - 6, 20, 12);
      ctx.fillRect(x + i * 20 - 6, y - ROAD_W / 2 - 26, 12, 20);
      ctx.fillRect(x + i * 20 - 6, y + ROAD_W / 2 + 6, 12, 20);
    }
  }
}

function drawRiver(ctx, view, state) {
  const r = WORLD.river;
  ctx.fillStyle = COLORS.sand;
  ctx.fillRect(r.x - 26, 0, r.width + 52, WORLD.height);
  const grad = ctx.createLinearGradient(r.x, 0, r.x + r.width, 0);
  grad.addColorStop(0, COLORS.riverDeep);
  grad.addColorStop(0.5, COLORS.river);
  grad.addColorStop(1, COLORS.riverDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(r.x, 0, r.width, WORLD.height);
  // Animated sparkle strokes drifting downstream.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const seed = i * 137.5;
    const x = r.x + 14 + ((seed * 7) % (r.width - 28));
    const y = ((seed * 13 + state.time * 46) % (WORLD.height + 80)) - 40;
    if (!visible(view, x, y, 80)) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16 + (i % 3) * 7, y);
    ctx.stroke();
  }
  // Layered wave arcs + golden reflection streaks at dusk.
  const dusk = Math.max(0, 1 - Math.abs(state.hour - 18.4) / 1.6);
  ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const wx = r.x + 16 + hash2(i, 61) * (r.width - 32);
    const wy = ((hash2(i, 67) * WORLD.height + state.time * 30) % (WORLD.height + 60)) - 30;
    if (!visible(view, wx, wy, 70)) continue;
    ctx.strokeStyle = dusk > 0.25 && i % 3 === 0 ? `rgba(255,170,80,${0.55 * dusk})` : 'rgba(210,240,255,0.5)';
    ctx.beginPath();
    ctx.arc(wx, wy, 11 + (i % 4) * 4, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  // Bank stones.
  ctx.fillStyle = '#c9b183';
  for (let y = Math.floor(view.camY / 54) * 54; y < view.camY + view.h / view.zoom + 54; y += 54) {
    ctx.beginPath(); ctx.ellipse(r.x - 13, y + hash2(y, 3) * 30, 11, 7, 0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r.x + r.width + 13, y + 24 + hash2(y, 5) * 30, 11, 7, -0.4, 0, TAU); ctx.fill();
  }
  // Bridges where roads cross, with rainbow rails on the middle one.
  for (const y of ROADS_Y) {
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(r.x - 30, y - ROAD_W / 2 - 14, r.width + 60, ROAD_W + 28);
    ctx.fillStyle = COLORS.asphalt;
    ctx.fillRect(r.x - 30, y - ROAD_W / 2, r.width + 60, ROAD_W);
    const rainbow = y === 1360;
    const rails = rainbow ? ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7'] : ['#dfe6ec'];
    rails.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(r.x - 30, y - ROAD_W / 2 - 14 + i * 3, r.width + 60, 3);
      ctx.fillRect(r.x - 30, y + ROAD_W / 2 + 11 - i * 3, r.width + 60, 3);
    });
  }
}

function drawBoats(ctx, view, state) {
  for (const b of state.boats || []) {
    if (!visible(view, b.x, b.y, 160)) continue;
    ctx.save(); ctx.translate(b.x, b.y); if (b.dir < 0) ctx.scale(1, -1);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(-16, 34); ctx.lineTo(0, 62); ctx.lineTo(16, 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.moveTo(-20, -30); ctx.lineTo(20, -30); ctx.lineTo(13, 30); ctx.lineTo(-13, 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ea'; rr(ctx, -12, -18, 24, 26, 4); ctx.fill();
    ctx.fillStyle = '#22304a'; rr(ctx, -8, -13, 16, 10, 2); ctx.fill();
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -52); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(22, -24); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
function drawParkAndPlaza(ctx, state) {
  ctx.fillStyle = COLORS.park;
  rr(ctx, PARK.x, PARK.y, PARK.w, PARK.h, 36); ctx.fill();
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(PARK.x + 30, PARK.y + PARK.h / 2);
  ctx.bezierCurveTo(PARK.x + PARK.w * 0.35, PARK.y + 60, PARK.x + PARK.w * 0.65, PARK.y + PARK.h - 60, PARK.x + PARK.w - 30, PARK.y + PARK.h / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(PARK.x + PARK.w / 2, PARK.y + 30);
  ctx.lineTo(PARK.x + PARK.w / 2, PARK.y + PARK.h - 30);
  ctx.stroke();
  // Plaza paving + fountain basin.
  ctx.fillStyle = '#e9dfc9';
  rr(ctx, PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(160,140,100,0.35)'; ctx.lineWidth = 2;
  for (let x = PLAZA.x + 40; x < PLAZA.x + PLAZA.w; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, PLAZA.y + 8); ctx.lineTo(x, PLAZA.y + PLAZA.h - 8); ctx.stroke();
  }
  const fx = PLAZA.x + PLAZA.w / 2, fy = PLAZA.y + PLAZA.h / 2;
  ctx.fillStyle = '#b8c9d6';
  ctx.beginPath(); ctx.arc(fx, fy, 74, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.river;
  ctx.beginPath(); ctx.arc(fx, fy, 62, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + state.time * 0.7;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 26);
    ctx.quadraticCurveTo(fx + Math.cos(a) * 34, fy - 44, fx + Math.cos(a) * 54, fy + Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#8fa6b8';
  ctx.beginPath(); ctx.arc(fx, fy - 24, 12, 0, TAU); ctx.fill();
}

/** Dashed golden route from Daju to the current quest target. */
function drawRoute(ctx, state) {
  const q = QUESTS[state.questIndex];
  if (!q || state.screen !== 'play') return;
  const p = state.player;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,201,60,0.95)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 26]);
  ctx.lineDashOffset = -state.time * 60;
  ctx.beginPath();
  // Route via the nearest road corner so it reads like a real street route.
  const midX = ROADS_X.reduce((best, x) => (Math.abs(x - p.x) < Math.abs(best - p.x) ? x : best), ROADS_X[0]);
  const midY = ROADS_Y.reduce((best, y) => (Math.abs(y - q.y) < Math.abs(best - q.y) ? y : best), ROADS_Y[0]);
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(midX, p.y);
  ctx.lineTo(midX, midY);
  ctx.lineTo(q.x, midY);
  ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.restore();
}

function drawBeacon(ctx, state) {
  const q = QUESTS[state.questIndex];
  if (!q || state.screen !== 'play') return;
  const pulse = 1 + Math.sin(state.time * 4) * 0.14;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.arc(q.x, q.y, 52 * pulse, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(q.x, q.y, 38 * pulse, 0, TAU); ctx.stroke();
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accentDark;
  ctx.fillText('!', q.x, q.y - 56 - Math.sin(state.time * 4) * 6);
  ctx.restore();
}

function drawCollectibles(ctx, state) {
  for (const c of state.cans) {
    if (c.taken) continue;
    const bob = Math.sin(state.time * 3 + c.bob) * 4;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(0, 14 - bob, 15, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    rr(ctx, -14, -12, 28, 24, 6); ctx.fill();
    ctx.fillStyle = '#e8a90c';
    rr(ctx, -14, -12, 28, 7, 3); ctx.fill();
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐟', 0, 7);
    ctx.restore();
  }
}

function drawProps(ctx, view, state) {
  for (const p of state.props) {
    if (!visible(view, p.x, p.y, 160)) continue;
    if (p.kind === 'lamp') {
      ctx.strokeStyle = '#46536b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 34); ctx.stroke();
      ctx.fillStyle = darkness(state.hour) > 0.25 ? '#ffe9a3' : '#e8eef4';
      ctx.beginPath(); ctx.arc(p.x, p.y - 38, 7, 0, TAU); ctx.fill();
    } else if (p.kind === 'bench') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = '#9a6a44'; rr(ctx, -26, -8, 52, 16, 4); ctx.fill();
      ctx.fillStyle = '#7d5433'; rr(ctx, -26, -13, 52, 7, 3); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'stall') {
      const awning = ['#ff6b6b', '#ffa94d', '#4dabf7', '#69db7c'][Math.floor(p.hue * 4)];
      ctx.fillStyle = '#8a5a44'; rr(ctx, p.x - 24, p.y - 6, 48, 30, 4); ctx.fill();
      ctx.fillStyle = awning;
      ctx.beginPath();
      ctx.moveTo(p.x - 30, p.y - 4); ctx.lineTo(p.x, p.y - 30); ctx.lineTo(p.x + 30, p.y - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = -2; i <= 2; i++) ctx.fillRect(p.x + i * 12 - 3, p.y - 22 + Math.abs(i) * 4, 6, 14);
      // Goods piles on the counter.
      const goods = ['#ff8787', '#ffd43b', '#69db7c', '#ffa94d'];
      for (let gi = 0; gi < 4; gi++) {
        ctx.fillStyle = goods[(gi + Math.floor(p.hue * 4)) % 4];
        ctx.beginPath(); ctx.arc(p.x - 16 + gi * 11, p.y + 8, 5.5, 0, TAU); ctx.fill();
      }
      // String lights under the awning, glowing after dark.
      for (let li = -3; li <= 3; li++) {
        const lx = p.x + li * 9, ly = p.y - 6 + Math.abs(li) * 1.6;
        if (darkness(state.hour) > 0.25) {
          ctx.fillStyle = 'rgba(255,214,120,0.4)';
          ctx.beginPath(); ctx.arc(lx, ly, 8, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = ['#ffd97a', '#ff8fab', '#8ce8d8'][Math.abs(li) % 3];
        ctx.beginPath(); ctx.arc(lx, ly, 3, 0, TAU); ctx.fill();
      }
      ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🐟', p.x, p.y + 22);
    } else if (p.kind === 'busstop') {
      ctx.fillStyle = 'rgba(120,180,220,0.5)';
      rr(ctx, p.x - 52, p.y - 40, 104, 52, 8); ctx.fill();
      ctx.fillStyle = '#2b6cb0'; rr(ctx, p.x - 58, p.y - 52, 116, 14, 6); ctx.fill();
      ctx.textAlign = 'center'; artText(ctx, 'BUS STOP', p.x, p.y - 41, { size: 13, tracking: 1.6, stroke: 'rgba(20,50,90,0.65)', strokeWidth: 2 });
      ctx.fillStyle = '#9a6a44'; rr(ctx, p.x - 40, p.y - 8, 80, 10, 3); ctx.fill();
    } else if (p.kind === 'flower') {
      const cols = ['#ff6b9d', '#ffc93c', '#b197fc', '#ff8787'];
      ctx.fillStyle = cols[Math.floor(p.hue * 4)];
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(p.x + Math.cos(i * 1.26) * 6, p.y + Math.sin(i * 1.26) * 6, 4.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, TAU); ctx.fill();
    } else if (p.kind === 'metro') {
      ctx.fillStyle = '#22304a'; rr(ctx, p.x - 74, p.y - 30, 148, 62, 12); ctx.fill();
      ctx.fillStyle = '#19b5a6'; rr(ctx, p.x - 74, p.y - 30, 148, 20, 10); ctx.fill();
      ctx.textAlign = 'center'; artText(ctx, '🚇 METRO STATION', p.x, p.y - 15, { size: 15, tracking: 1.2, stroke: 'rgba(8,80,74,0.7)', strokeWidth: 2.4 });
      ctx.fillStyle = '#ffd97a'; rr(ctx, p.x - 52, p.y + 2, 104, 22, 6); ctx.fill();
      ctx.fillStyle = '#22304a'; ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('E — fast travel', p.x, p.y + 17);
    } else if (p.kind === 'harbor') {
      ctx.fillStyle = '#9a6a44'; rr(ctx, p.x - 70, p.y - 14, 170, 30, 6); ctx.fill();
      ctx.strokeStyle = '#7d5433'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(p.x - 58 + i * 30, p.y - 14); ctx.lineTo(p.x - 58 + i * 30, p.y + 16); ctx.stroke(); }
      ctx.fillStyle = '#2b6cb0'; rr(ctx, p.x - 62, p.y - 52, 124, 28, 8); ctx.fill();
      ctx.textAlign = 'center'; artText(ctx, '⛵ HARBOR · E TO FISH', p.x, p.y - 33, { size: 14, tracking: 0.8, stroke: 'rgba(20,50,90,0.65)', strokeWidth: 2.2 });
    } else if (p.kind === 'ferris') {
      const Rr = 118, cy = p.y - 128, a0 = state.time * 0.12;
      ctx.strokeStyle = '#5d6d7e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 62, p.y + 16); ctx.lineTo(p.x, cy); ctx.lineTo(p.x + 62, p.y + 16); ctx.stroke();
      ctx.strokeStyle = darkness(state.hour) > 0.2 ? '#ffd97a' : '#e07b12'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(p.x, cy, Rr, 0, TAU); ctx.stroke();
      ctx.lineWidth = 3.4;
      for (let i = 0; i < 8; i++) {
        const a = a0 + i * TAU / 8, gx = p.x + Math.cos(a) * Rr, gy = cy + Math.sin(a) * Rr;
        ctx.beginPath(); ctx.moveTo(p.x, cy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = ['#ff6b9d','#ffc93c','#69db7c','#4dabf7'][i % 4];
        rr(ctx, gx - 17, gy - 4, 34, 28, 9); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, gx - 11, gy + 2, 22, 11, 4); ctx.fill();
      }
      ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(p.x, cy, 15, 0, TAU); ctx.fill();
      ctx.font = '17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎡', p.x, cy + 6);
    } else if (p.kind === 'garden') {
      // Hidden flower arch — Grandpa's secret garden, off the minimap.
      ctx.strokeStyle = '#7d5433'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 46, p.y + 22); ctx.quadraticCurveTo(p.x, p.y - 78, p.x + 46, p.y + 22); ctx.stroke();
      const cols = ['#ff6b9d', '#ffc93c', '#b197fc', '#ff8787', '#8ce8d8'];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, gx = p.x - 46 + t * 92, gy = p.y + 22 - Math.sin(t * Math.PI) * 72;
        ctx.fillStyle = cols[i % 5];
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(gx + Math.cos(k * 1.26) * 6, gy + Math.sin(k * 1.26) * 6, 5, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(gx, gy, 3.6, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,214,120,0.9)';
      ctx.beginPath(); ctx.arc(p.x, p.y + 6, 13 + Math.sin(state.time * 3) * 2, 0, TAU); ctx.fill();
      ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🧧', p.x, p.y + 11);
    } else if (p.kind === 'statue') {
      ctx.fillStyle = '#a8b2bd'; rr(ctx, p.x - 30, p.y - 8, 60, 26, 4); ctx.fill();
      ctx.fillStyle = '#c3ccd6';
      ctx.beginPath(); ctx.arc(p.x, p.y - 52, 17, 0, TAU); ctx.fill(); // head
      ctx.beginPath();
      ctx.moveTo(p.x - 13, p.y - 66); ctx.lineTo(p.x - 7, p.y - 84); ctx.lineTo(p.x - 1, p.y - 67);
      ctx.moveTo(p.x + 13, p.y - 66); ctx.lineTo(p.x + 7, p.y - 84); ctx.lineTo(p.x + 1, p.y - 67);
      ctx.fill(); // ears: Grandpa was a cat too
      rr(ctx, p.x - 15, p.y - 38, 30, 32, 8); ctx.fill();
      ctx.textAlign = 'center'; artText(ctx, 'GRANDPA', p.x, p.y + 12, { size: 11, serif: true, fill: '#46586e', tracking: 2, shadowBlur: 2, shadowY: 1 });
    }
  }
}

/** Buildings, trees, cars, NPCs and the player, depth-sorted by base Y. */
function drawSorted(ctx, view, state) {
  const items = [];
  for (const b of state.buildings) if (visible(view, b.x, b.y)) items.push({ y: b.y + b.h / 2, draw: () => drawBuilding(ctx, b, state) });
  for (const t of state.trees) if (visible(view, t.x, t.y, 200)) items.push({ y: t.y + 8, draw: () => drawTree(ctx, t, state) });
  for (const car of state.cars) if (visible(view, car.x, car.y, 240)) items.push({ y: car.y + 14, draw: () => drawCar(ctx, car) });
  for (const npc of state.npcs) items.push({ y: npc.y + 14, draw: () => drawAnimal(ctx, npc, state) });
  for (const ped of state.pedestrians || []) if (visible(view, ped.x, ped.y, 160)) items.push({ y: ped.y + 14, draw: () => drawAnimal(ctx, ped, state) });
  items.push({ y: state.bike.y + 10, draw: () => drawBike(ctx, state.bike, state) });
  items.push({ y: state.player.y + 16, draw: () => drawPlayer(ctx, state) });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();
}

function drawBuilding(ctx, b, state) {
  // 2.5D oblique projection: the roof plane is shifted north-west of the
  // footprint by (dx, lift), exposing a sunlit south face and a shaded
  // east face. Height grows with floors, so towers loom over Old Town.
  const lift = Math.min(260, 34 + b.floors * 22);
  const roofH = b.h * 0.58; // foreshortened roof depth: the 2.5D cue
  const dx = lift * 0.38;
  const x = b.x - b.w / 2, y = b.y - b.h / 2;      // footprint NW corner
  const rx = x - dx, ry = y + b.h - lift - roofH;                // roof NW corner
  const dark = darkness(state.hour);
  const poly = (pts, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fill();
  };
  // Long cast shadow to the south-east, length proportional to height.
  const shx = lift * 0.85, shy = lift * 0.5;
  poly([[x, y + b.h], [x + b.w, y + b.h], [x + b.w + shx, y + b.h + shy],
        [x + shx, y + b.h + shy]], 'rgba(28,42,68,0.16)');
  poly([[x + b.w, y], [x + b.w + shx, y + shy], [x + b.w + shx, y + b.h + shy],
        [x + b.w, y + b.h]], 'rgba(28,42,68,0.10)');
  ctx.fillStyle = 'rgba(28,42,68,0.20)';
  rr(ctx, x + 8, y + b.h - 6, b.w + 14, 16, 8); ctx.fill(); // contact shadow
  // East face (shaded) with its own window grid in parallelogram space.
  const eastGrad = ctx.createLinearGradient(rx + b.w, ry, x + b.w, y + b.h);
  eastGrad.addColorStop(0, shade(b.color, 0.72));
  eastGrad.addColorStop(1, shade(b.color, 0.5));
  poly([[rx + b.w, ry], [x + b.w, y], [x + b.w, y + b.h], [rx + b.w, ry + roofH]], eastGrad);
  // South face (sunlit).
  const southGrad = ctx.createLinearGradient(rx, ry + roofH, x, y + b.h);
  southGrad.addColorStop(0, shade(b.color, 1.06));
  southGrad.addColorStop(1, shade(b.color, 0.82));
  poly([[rx, ry + roofH], [rx + b.w, ry + roofH], [x + b.w, y + b.h], [x, y + b.h]], southGrad);
  // Floor bands on both faces.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2.4;
  const rows = Math.max(1, Math.floor(lift / 30));
  for (let r = 1; r <= rows; r++) {
    const t = r / (rows + 0.4);
    ctx.beginPath();
    ctx.moveTo(rx + dx * t, ry + roofH + lift * t);
    ctx.lineTo(rx + b.w + dx * t, ry + roofH + lift * t);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + b.w + dx * t, ry + lift * t);
    ctx.lineTo(rx + b.w + dx * t, ry + roofH + lift * t);
    ctx.stroke();
  }
  // Corner edge highlight where the two faces meet.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(rx + b.w, ry + roofH); ctx.lineTo(x + b.w, y + b.h); ctx.stroke();
  // Roof: parapet, tiled gradient surface.
  const roofGrad = ctx.createLinearGradient(rx, ry, rx + b.w, ry + roofH);
  roofGrad.addColorStop(0, shade(b.roof, 1.22));
  roofGrad.addColorStop(0.55, b.roof);
  roofGrad.addColorStop(1, shade(b.roof, 0.8));
  ctx.fillStyle = shade(b.roof, 0.62);
  rr(ctx, rx - 7, ry - 5, b.w + 14, roofH + 12, 10); ctx.fill();
  ctx.fillStyle = roofGrad;
  rr(ctx, rx - 3, ry - 3, b.w + 6, roofH + 6, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 2;
  for (let tx = rx + 22; tx < rx + b.w - 8; tx += 30) {
    ctx.beginPath(); ctx.moveTo(tx, ry + 4); ctx.lineTo(tx, ry + roofH - 4); ctx.stroke();
  }
  for (let ty = ry + 24; ty < ry + roofH - 8; ty += 30) {
    ctx.beginPath(); ctx.moveTo(rx + 4, ty); ctx.lineTo(rx + b.w - 4, ty); ctx.stroke();
  }
  // Skylight strip catching the sky.
  ctx.fillStyle = dark > 0.3 ? 'rgba(255,217,122,0.85)' : 'rgba(190,227,245,0.85)';
  rr(ctx, rx + b.w * 0.18, ry + roofH * 0.16, b.w * 0.3, 15, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  rr(ctx, rx + b.w * 0.18, ry + roofH * 0.16, b.w * 0.3, 15, 6); ctx.stroke();
  // Rooftop garden / pool on some buildings.
  if (b.seed > 0.62 && !b.tower) {
    ctx.fillStyle = '#57b25e';
    rr(ctx, rx + b.w * 0.56, ry + roofH * 0.52, b.w * 0.34, roofH * 0.34, 10); ctx.fill();
    ctx.fillStyle = '#7ac74f';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(rx + b.w * (0.62 + hash2(i, b.seed * 99) * 0.22), ry + roofH * (0.58 + hash2(i, b.seed * 57) * 0.22), 8, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(rx + b.w * (0.6 + hash2(i, b.seed * 31) * 0.26), ry + roofH * (0.56 + hash2(i, b.seed * 77) * 0.26), 3.4, 0, TAU);
      ctx.fill();
    }
  } else if (b.seed < 0.3 && !b.tower) {
    ctx.fillStyle = '#4fc3e8';
    rr(ctx, rx + b.w * 0.58, ry + roofH * 0.5, b.w * 0.32, roofH * 0.36, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    rr(ctx, rx + b.w * 0.58, ry + roofH * 0.5, b.w * 0.32, b.h * 0.36, 14); ctx.stroke();
  }
  // AC units with fan circles, themselves tiny extruded boxes.
  const units = 1 + Math.floor(b.seed * 3);
  for (let i = 0; i < units; i++) {
    const ux = rx + 16 + ((b.seed * 997 + i * 61) % Math.max(20, b.w - 52));
    const uy = ry + 14 + ((b.seed * 613 + i * 47) % Math.max(16, roofH - 48));
    ctx.fillStyle = 'rgba(120,135,155,0.9)';
    ctx.fillRect(ux + 3, uy + 14, 26, 7);
    ctx.fillStyle = 'rgba(240,244,248,0.95)';
    rr(ctx, ux, uy, 26, 20, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(90,105,125,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ux + 13, uy + 10, 6.5, 0, TAU); ctx.stroke();
  }
  if (b.tower) {
    ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(rx + b.w / 2, ry + roofH / 2, 52, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffe9a3'; ctx.font = 'bold 54px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('H', rx + b.w / 2, ry + roofH / 2 + 19);
    ctx.strokeStyle = '#46536b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(rx + b.w * 0.82, ry + 20); ctx.lineTo(rx + b.w * 0.82, ry - 58); ctx.stroke();
    if (Math.sin(state.time * 3.2) > 0) {
      ctx.fillStyle = '#ff5252';
      ctx.beginPath(); ctx.arc(rx + b.w * 0.82, ry - 62, 6, 0, TAU); ctx.fill();
    }
  }
  // Windows on the south face: parallelogram panes following the shear.
  const cols = Math.max(2, Math.floor(b.w / 34));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const litSeed = (b.seed * 7919 + r * 131 + c * 17) % 1;
      const lit = litSeed < 0.18 + dark * 0.62;
      const u = 14 + c * ((b.w - 28) / Math.max(1, cols - 1 || 1));
      const v = 8 + r * 30;                       // depth down the face
      const wx = rx + u + dx * (v / lift), wy = ry + roofH + v;
      const skew = dx * (18 / lift);
      if (lit && dark > 0.25) {
        ctx.fillStyle = `rgba(255,196,86,${0.20 * dark})`;
        ctx.beginPath(); ctx.arc(wx, wy + 9, 17, 0, TAU); ctx.fill();
      }
      poly([[wx - 8.5, wy - 1.5], [wx + 8.5, wy - 1.5],
            [wx + 8.5 + skew, wy + 19.5], [wx - 8.5 + skew, wy + 19.5]],
           'rgba(255,255,255,0.85)');
      poly([[wx - 7, wy], [wx + 7, wy], [wx + 7 + skew, wy + 18], [wx - 7 + skew, wy + 18]],
           lit ? '#ffd97a' : '#7fa8c9');
      if (litSeed > 0.55 && litSeed < 0.72) {
        poly([[wx - 7, wy], [wx - 1, wy], [wx - 1 + skew, wy + 18], [wx - 7 + skew, wy + 18]],
             'rgba(255,143,171,0.85)');
      }
    }
  }
  // Windows on the shaded east face, dimmer, sheared the other way.
  const ecols = Math.max(1, Math.floor(b.h / 44));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < ecols; c++) {
      const litSeed = (b.seed * 104729 + r * 57 + c * 23) % 1;
      const lit = litSeed < 0.14 + dark * 0.55;
      const along = (20 + c * ((b.h - 40) / Math.max(1, ecols - 1 || 1))) * 0.58;
      const v = 8 + r * 30;
      const wx = rx + b.w + dx * (v / lift), wy = ry + along + v;
      const skew = dx * (16 / lift);
      poly([[wx, wy], [wx + 11, wy + 5], [wx + 11 + skew, wy + 21], [wx + skew, wy + 16]],
           lit ? '#e8b95e' : '#5d84ad');
    }
  }
  // Striped awning + door on the south face base.
  const awn = ['#ff6b6b', '#19b5a6', '#ffa94d', '#4dabf7'][Math.floor(b.seed * 4)];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff8ea' : awn;
    ctx.beginPath();
    ctx.moveTo(b.x - 42 + i * 14, y + b.h - 44);
    ctx.lineTo(b.x - 35 + i * 14, y + b.h - 30);
    ctx.lineTo(b.x - 21 + i * 14, y + b.h - 30);
    ctx.lineTo(b.x - 28 + i * 14, y + b.h - 44);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#4a3728';
  rr(ctx, b.x - 15, y + b.h - 34, 30, 34, 5); ctx.fill();
  ctx.fillStyle = dark > 0.3 ? '#ffd97a' : '#bfe3f5';
  rr(ctx, b.x - 10, y + b.h - 29, 20, 13, 3); ctx.fill();
  if (b.sign) {
    const label = `${b.icon || ''} ${b.sign}`;
    ctx.font = displayFont(18, 900);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    const signSize = Math.min(18, 18 * (b.w + 70) / Math.max(1, ctx.measureText(label).width + 26));
    ctx.font = displayFont(Math.max(12, signSize), 900);
    const tw = ctx.measureText(label).width + 30;
    const sxp = rx + b.w / 2;
    ctx.save();
    if (dark > 0.28) { ctx.shadowColor = '#ff6b9d'; ctx.shadowBlur = 18; }
    ctx.fillStyle = dark > 0.3 ? 'rgba(120,20,90,0.96)' : 'rgba(34,48,74,0.94)';
    rr(ctx, sxp - tw / 2, ry - 42, tw, 30, 9); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = dark > 0.3 ? 'rgba(255,183,213,0.9)' : 'rgba(255,217,122,0.75)';
    ctx.lineWidth = 2;
    rr(ctx, sxp - tw / 2, ry - 42, tw, 30, 9); ctx.stroke();
    ctx.textAlign = 'center';
    artText(ctx, label, sxp, ry - 20, { size: Math.max(12, signSize), fill: '#fff8ea', stroke: 'rgba(70,24,64,0.55)', strokeWidth: 2.5, tracking: 1, shadowBlur: dark > 0.28 ? 12 : 5 });
  }
}

function drawTree(ctx, t, state) {
  const sway = Math.sin(state.time * 1.4 + t.seed * 9) * 2;
  ctx.fillStyle = 'rgba(30,60,30,0.20)';
  ctx.beginPath(); ctx.ellipse(t.x + t.r * 0.85, t.y + 12, t.r * 1.25, t.r * 0.42, 0.18, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(30,60,30,0.26)';
  ctx.beginPath(); ctx.ellipse(t.x + 4, t.y + 9, t.r * 0.62, t.r * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6d4729';
  ctx.beginPath();
  ctx.moveTo(t.x - 5, t.y + 8); ctx.lineTo(t.x - 2.5, t.y - t.r * 0.75);
  ctx.lineTo(t.x + 2.5, t.y - t.r * 0.75); ctx.lineTo(t.x + 5, t.y + 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6d4729'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(t.x, t.y - t.r * 0.45); ctx.lineTo(t.x - t.r * 0.4, t.y - t.r * 0.8);
  ctx.moveTo(t.x, t.y - t.r * 0.55); ctx.lineTo(t.x + t.r * 0.42, t.y - t.r * 0.92);
  ctx.stroke();
  const greens = ['#3f9e4d', '#57b25e', '#2f8f57', '#7ac74f'];
  const base = greens[Math.floor(t.hue * greens.length)];
  const canopy = ctx.createRadialGradient(t.x - t.r * 0.3 + sway, t.y - t.r * 1.05, t.r * 0.15, t.x + sway, t.y - t.r * 0.7, t.r * 1.35);
  canopy.addColorStop(0, shade(base, 1.32));
  canopy.addColorStop(0.55, base);
  canopy.addColorStop(1, shade(base, 0.68));
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.arc(t.x + sway, t.y - t.r * 0.55, t.r, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(t.x - t.r * 0.35 + sway, t.y - t.r * 0.85, t.r * 0.68, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(t.x + t.r * 0.38 + sway, t.y - t.r * 0.9, t.r * 0.6, 0, TAU); ctx.fill();
  // Leaf clusters + fruit dots.
  for (let i = 0; i < 9; i++) {
    const a = t.seed * 31 + i * 2.4;
    const lx = t.x + Math.cos(a) * t.r * 0.62 + sway;
    const ly = t.y - t.r * 0.8 + Math.sin(a) * t.r * 0.42;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,150,80,0.95)' : 'rgba(190,240,150,0.5)';
    ctx.beginPath(); ctx.arc(lx, ly, i % 3 === 0 ? 3.6 : 5.5, 0, TAU); ctx.fill();
  }
  if (t.hue > 0.82) { // blossom trees
    ctx.fillStyle = 'rgba(255,183,213,0.85)';
    for (let i = 0; i < 6; i++) {
      const a = t.seed * 20 + i * 1.7;
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * t.r * 0.55 + sway, t.y - t.r * 0.85 + Math.sin(a) * t.r * 0.4, 6, 0, TAU);
      ctx.fill();
    }
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(20,32,58,0.28)';
  rr(ctx, -28, -6, 74, 32, 10); ctx.fill();
  const long = car.kind === 'bus' || car.kind === 'truck';
  if (long) ctx.scale(1.55, 1.12);
  ctx.fillStyle = car.kind === 'taxi' ? '#ffc93c' : car.color;
  rr(ctx, -38, -19, 76, 38, 12); ctx.fill();
  if (car.kind === 'truck') { ctx.fillStyle = '#f1f4f8'; rr(ctx, -36, -16, 44, 32, 4); ctx.fill(); }
  if (car.kind === 'bus') {
    ctx.fillStyle = '#bfe3f5';
    for (let i = 0; i < 5; i++) rr(ctx, -32 + i * 15, -14, 11, 28, 3), ctx.fill();
    ctx.fillStyle = 'rgba(255,248,234,0.92)'; rr(ctx, -25, -7, 50, 14, 7); ctx.fill();
    ctx.fillStyle = '#22304a'; ctx.font = displayFont(8, 900); ctx.textAlign = 'center';
    ctx.fillText('JINGHAI BUS', 0, 3);
  }
  if (car.kind === 'taxi') {
    ctx.fillStyle = '#22304a'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TAXI', 2, 4);
  }
  if (car.kind !== 'bus') { ctx.fillStyle = shade(car.color, 1.12); rr(ctx, -16, -16, 36, 32, 9); ctx.fill(); }
  if (car.kind !== 'bus') {
    ctx.fillStyle = '#bfe3f5';
    rr(ctx, -12, -13, 13, 26, 4); ctx.fill();
    rr(ctx, 5, -13, 11, 26, 4); ctx.fill();
  }
  ctx.fillStyle = '#22252b';
  for (const [wx, wy] of [[-26, -20], [24, -20], [-26, 14], [24, 14]]) {
    rr(ctx, wx, wy, 15, 8, 3); ctx.fill();
  }
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(38, -11, 4, 0, TAU); ctx.arc(38, 11, 4, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBike(ctx, bike, state) {
  if (state.player.riding) return;
  ctx.save();
  ctx.translate(bike.x, bike.y);
  ctx.strokeStyle = '#22304a'; ctx.lineWidth = 3.4;
  for (const dx of [-17, 17]) {
    ctx.beginPath(); ctx.arc(dx, 0, 11, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-17, 0); ctx.lineTo(-3, -15); ctx.lineTo(15, -13); ctx.lineTo(17, 0);
  ctx.moveTo(-3, -15); ctx.lineTo(2, 0); ctx.lineTo(17, 0);
  ctx.stroke();
  ctx.strokeStyle = '#22304a'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(15, -13); ctx.lineTo(19, -21); ctx.moveTo(13, -21); ctx.lineTo(25, -21); ctx.stroke();
  ctx.fillStyle = '#5d4037'; rr(ctx, -11, -20, 15, 6, 3); ctx.fill();
  ctx.fillStyle = '#f4c95d'; rr(ctx, 18, -16, 15, 12, 3); ctx.fill(); // delivery basket
  ctx.restore();
}

/** A cute animal citizen: body, head, species ears, outfit accent. */
export function drawAnimal(ctx, npc, state, isPlayer = false) {
  const bob = npc.moving ? Math.abs(Math.sin(state.time * 11 + (npc.phase || 0))) * 3.4 : Math.sin(state.time * 2 + (npc.phase || 0)) * 0.8;
  const dir = npc.dirX < -0.1 ? -1 : 1;
  ctx.save();
  ctx.translate(npc.x, npc.y - bob);
  ctx.fillStyle = 'rgba(20,32,58,0.16)';
  ctx.beginPath(); ctx.ellipse(13, 19 + bob, 21, 6.5, 0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(20,32,58,0.28)';
  ctx.beginPath(); ctx.ellipse(1, 18 + bob, 15, 5.5, 0, 0, TAU); ctx.fill();
  // Tail
  ctx.strokeStyle = isPlayer ? '#e07b12' : npc.color;
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-dir * 12, 8);
  ctx.quadraticCurveTo(-dir * 26, 2 + Math.sin(state.time * 3 + (npc.phase || 0)) * 4, -dir * 24, -12);
  ctx.stroke();
  // Legs
  const step = npc.moving ? Math.sin(state.time * 11 + (npc.phase || 0)) * 7 : 0;
  ctx.fillStyle = isPlayer ? '#33415e' : shade(npc.accent, 0.85);
  rr(ctx, -11 + step * 0.5, 8, 9, 13, 4); ctx.fill();
  rr(ctx, 3 - step * 0.5, 8, 9, 13, 4); ctx.fill();
  // Body / outfit
  ctx.fillStyle = isPlayer ? '#ffffff' : npc.accent;
  rr(ctx, -14, -16, 28, 27, 10); ctx.fill();
  if (isPlayer) {
    ctx.fillStyle = '#274b8f'; // the dark blue tie
    ctx.beginPath();
    ctx.moveTo(-3.4, -15); ctx.lineTo(3.4, -15); ctx.lineTo(2, 4); ctx.lineTo(0, 8); ctx.lineTo(-2, 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a'; rr(ctx, 6, -6, 9, 11, 2); ctx.fill(); // employee badge
    ctx.fillStyle = '#e07b12'; ctx.fillRect(7.5, -4.5, 6, 3);
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3.4; // canvas bag strap
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, 6); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; rr(ctx, 8, 2, 15, 13, 3); ctx.fill();
  }
  // Arms
  ctx.strokeStyle = isPlayer ? '#f59a3c' : npc.color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-14, -10); ctx.lineTo(-19, 2 - step * 0.6);
  ctx.moveTo(14, -10); ctx.lineTo(19, 2 + step * 0.6);
  ctx.stroke();
  // Head
  const fur = isPlayer ? '#f59a3c' : npc.color;
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(0, -30, 16.5, 0, TAU); ctx.fill();
  // Ears by species
  ctx.fillStyle = fur;
  if (npc.species === 'rabbit') {
    for (const dx of [-8, 8]) { rr(ctx, dx - 4.5, -64, 9, 26, 4.5); ctx.fill(); }
    ctx.fillStyle = '#ffb7d5';
    for (const dx of [-8, 8]) { rr(ctx, dx - 2, -60, 4, 18, 2); ctx.fill(); }
  } else if (npc.species === 'owl') {
    ctx.beginPath();
    ctx.moveTo(-14, -40); ctx.lineTo(-11, -52); ctx.lineTo(-5, -43);
    ctx.moveTo(14, -40); ctx.lineTo(11, -52); ctx.lineTo(5, -43);
    ctx.fill();
  } else if (npc.species !== 'turtle') {
    ctx.beginPath();
    ctx.moveTo(-15, -39); ctx.lineTo(-12, -54); ctx.lineTo(-3, -44);
    ctx.moveTo(15, -39); ctx.lineTo(12, -54); ctx.lineTo(3, -44);
    ctx.fill();
    ctx.fillStyle = '#ffb7a5';
    ctx.beginPath();
    ctx.moveTo(-12.4, -41); ctx.lineTo(-11, -49); ctx.lineTo(-6, -43.4);
    ctx.moveTo(12.4, -41); ctx.lineTo(11, -49); ctx.lineTo(6, -43.4);
    ctx.fill();
  }
  if (isPlayer || npc.species === 'cat') { // tabby stripes
    ctx.strokeStyle = 'rgba(160,80,10,0.55)'; ctx.lineWidth = 2.6;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath(); ctx.moveTo(dx, -46); ctx.lineTo(dx, -39); ctx.stroke();
    }
  }
  if (npc.species === 'panda') {
    ctx.fillStyle = '#2b2b30';
    ctx.beginPath(); ctx.arc(-8, -32, 5.4, 0, TAU); ctx.arc(8, -32, 5.4, 0, TAU); ctx.fill();
  }
  // Muzzle, eyes, nose, whiskers
  ctx.fillStyle = 'rgba(255,248,234,0.95)';
  ctx.beginPath(); ctx.ellipse(0, -23.5, 8.5, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#22304a';
  const blink = Math.sin(state.time * 0.9 + (npc.phase || 0) * 3) > 0.985;
  for (const dx of [-6.4, 6.4]) {
    if (blink) ctx.fillRect(dx - 2.6, -32.6, 5.2, 1.8);
    else { ctx.beginPath(); ctx.arc(dx + dir * 1.2, -32, 2.7, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = '#e56b7f';
  ctx.beginPath();
  ctx.moveTo(-2.4, -26.4); ctx.lineTo(2.4, -26.4); ctx.lineTo(0, -23.6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,160,0.55)'; // blush cheeks
  ctx.beginPath(); ctx.ellipse(-11, -25, 4.6, 3, 0, 0, TAU); ctx.ellipse(11, -25, 4.6, 3, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,60,60,0.5)'; ctx.lineWidth = 1.3;
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(s * 7, -25 + i * 3);
    ctx.lineTo(s * 17, -27 + i * 4);
    ctx.stroke();
  }
  ctx.restore();
  if (npc.noLabel) return;
  // Name plate for NPCs (and Daju).
  ctx.save();
  ctx.font = displayFont(13, 900);
  const label = isPlayer ? 'DAJU' : npc.name;
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = isPlayer ? 'rgba(224,123,18,0.92)' : 'rgba(34,48,74,0.78)';
  rr(ctx, npc.x - tw / 2, npc.y - 86 - bob, tw, 20, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(label, npc.x, npc.y - 72 - bob);
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (p.riding) {
    // Bike under Daju, wheels spinning with speed.
    ctx.save();
    ctx.translate(p.x, p.y + 12);
    if (p.dirX < 0) ctx.scale(-1, 1);
    ctx.strokeStyle = '#22304a'; ctx.lineWidth = 3.6;
    for (const dx of [-21, 21]) {
      ctx.beginPath(); ctx.arc(dx, 0, 13, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(34,48,74,0.45)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = state.time * 9 + i * (TAU / 3);
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx + Math.cos(a) * 12, Math.sin(a) * 12);
        ctx.stroke();
      }
      ctx.strokeStyle = '#22304a'; ctx.lineWidth = 3.6;
    }
    ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-21, 0); ctx.lineTo(-4, -18); ctx.lineTo(18, -15); ctx.lineTo(21, 0);
    ctx.moveTo(-4, -18); ctx.lineTo(3, 0); ctx.lineTo(21, 0);
    ctx.stroke();
    ctx.strokeStyle = '#22304a'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(18, -15); ctx.lineTo(23, -25); ctx.moveTo(16, -25); ctx.lineTo(30, -25); ctx.stroke();
    ctx.fillStyle = '#f4c95d'; rr(ctx, 22, -20, 17, 14, 3); ctx.fill();
    ctx.restore();
    drawAnimal(ctx, { ...p, y: p.y - 16, species: 'cat' }, state, true);
  } else {
    drawAnimal(ctx, { ...p, species: 'cat' }, state, true);
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillStyle = pt.color;
    if (pt.kind === 'leaf') {
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, TAU); ctx.fill();
    } else if (pt.kind === 'spark') {
      ctx.beginPath(); ctx.arc(0, 0, pt.size, 0, TAU); ctx.fill();
    } else {
      ctx.font = `${pt.size * 4}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(pt.text || '✦', 0, 0);
    }
    ctx.restore();
  }
}

function drawLampGlow(ctx, view, state, dark) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of state.props) {
    if (p.kind !== 'lamp') continue;
    const sx = (p.x - view.camX) * view.zoom;
    const sy = (p.y - 38 - view.camY) * view.zoom;
    if (sx < -120 || sy < -120 || sx > view.w + 120 || sy > view.h + 120) continue;
    const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 90 * view.zoom);
    grad.addColorStop(0, `rgba(255,214,120,${0.34 * dark})`);
    grad.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx, sy, 90 * view.zoom, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawClouds(ctx, view, state) {
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const x = ((i * 397 + state.time * (9 + i * 2)) % (view.w + 420)) - 210;
    const y = 36 + (i * 83) % Math.max(120, view.h * 0.42);
    const s = 0.7 + (i % 3) * 0.28;
    ctx.fillStyle = `rgba(255,255,255,${0.34 - darkness(state.hour) * 0.22})`;
    for (const [dx, dy, rr2] of [[0,0,44],[-40,10,32],[42,10,34],[4,-16,34]]) {
      ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, rr2 * s, rr2 * 0.52 * s, 0, 0, TAU); ctx.fill();
    }
  }
  // Birds by day.
  if (darkness(state.hour) < 0.3) {
    ctx.strokeStyle = 'rgba(34,48,74,0.65)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x = ((i * 211 + state.time * 34) % (view.w + 160)) - 80;
      const y = 64 + (i * 47) % 150 + Math.sin(state.time * 3 + i) * 5;
      const flap = Math.sin(state.time * 9 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(x - 11, y + flap); ctx.quadraticCurveTo(x, y - 5, x, y);
      ctx.quadraticCurveTo(x, y - 5, x + 11, y + flap); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawRain(ctx, view, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(190,220,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const x = ((i * 173.3 + state.time * 240) % (view.w + 80)) - 40;
    const y = ((i * 291.7 + state.time * 760) % (view.h + 80)) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(70,90,130,0.16)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.restore();
}

// ---------------------------------------------------------------- HUD ----

export function drawHud(ctx, view, state) {
  const { w } = view;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: identity + resources.
  panel(ctx, 16, 16, 348, 96);
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  artText(ctx, '🐱 DAJU · HUNDRED BILLION CITY', 34, 48, { size: 19, fill: COLORS.ink, tracking: 0.4, shadow: 'rgba(224,123,18,0.35)', shadowBlur: 3, shadowY: 2, maxWidth: 318 });
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#5a6a84';
  const hh = Math.floor(state.hour);
  const mm = Math.floor((state.hour - hh) * 60);
  ctx.fillText(`Day 1  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ${state.raining ? '🌧 Rain' : state.hour > 18.5 || state.hour < 6 ? '🌙 Night' : '☀ Sunny'}`, 34, 74);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`💰 ¥${state.money}   🐟 ${state.cansTaken}/${state.cans.length}   📍 ${state.discovered.size}/${LANDMARKS.length}   🏅 ${state.achievements ? state.achievements.size : 0}/${ACHIEVEMENTS.length}`, 34, 98);
  // Stamina bar.
  ctx.fillStyle = 'rgba(34,48,74,0.18)';
  rr(ctx, 244, 62, 92, 10, 5); ctx.fill();
  ctx.fillStyle = state.stamina > 25 ? COLORS.teal : COLORS.pink;
  rr(ctx, 244, 62, 92 * (state.stamina / 100), 10, 5); ctx.fill();

  // Quest tracker, top centre.
  const q = QUESTS[state.questIndex];
  if (q) {
    const label = `⭐ Quest ${state.questIndex + 1}/${QUESTS.length} — ${q.title}`;
    ctx.font = 'bold 17px system-ui, sans-serif';
    const tw = Math.min(w - 680, ctx.measureText(label).width + 44);
    panel(ctx, w / 2 - tw / 2, 16, tw, 66, 'rgba(255,248,234,0.95)');
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(label, w / 2, 44, tw - 28);
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillStyle = '#5a6a84';
    ctx.fillText(q.hint, w / 2, 67, tw - 28);
  } else {
    panel(ctx, w / 2 - 240, 16, 480, 56, 'rgba(255,248,234,0.95)');
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏆 Trial one passed — free-roam Jinghai!', w / 2, 52);
  }

  drawMinimap(ctx, view, state);

  // Controls hint, bottom-left (title screen shows feature chips instead).
  if (state.screen !== 'title') panel(ctx, 16, view.h - 58, 560, 42, 'rgba(23,35,59,0.72)');
  ctx.fillStyle = '#eaf1fb';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  if (state.screen !== 'title') ctx.fillText('WASD move · Shift sprint · F bike · E talk/shop · Tab journal · K save · Wheel zoom', 32, view.h - 31);

  if (state.toast && state.toast.until > state.time) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    const tw = ctx.measureText(state.toast.text).width + 48;
    panel(ctx, w / 2 - tw / 2, view.h - 128, tw, 46, 'rgba(34,48,74,0.92)');
    ctx.fillStyle = '#fff8ea';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, w / 2, view.h - 98);
  }
  if (state.journal) drawJournal(ctx, view, state);
  if (state.dialogue) drawDialogue(ctx, view, state);
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill = 'rgba(255,248,234,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,55,0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
  rr(ctx, x + 1, y + 1, w - 2, h - 2, 15);
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, view, state) {
  const mw = 252, mh = 184;
  const x = view.w - mw - 16, y = 16;
  panel(ctx, x, y, mw, mh + 30, 'rgba(23,35,59,0.82)');
  ctx.save();
  rr(ctx, x + 8, y + 8, mw - 16, mh - 8, 10);
  ctx.clip();
  const sx = (mw - 16) / WORLD.width;
  const sy = (mh - 8) / WORLD.height;
  ctx.fillStyle = '#8fd45e';
  ctx.fillRect(x + 8, y + 8, mw - 16, mh - 8);
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.tint;
    ctx.fillRect(x + 8 + d.x * sx, y + 8 + d.y * sy, d.w * sx, d.h * sy);
  }
  ctx.fillStyle = COLORS.river;
  ctx.fillRect(x + 8 + WORLD.river.x * sx, y + 8, WORLD.river.width * sx, mh - 8);
  ctx.strokeStyle = 'rgba(61,68,81,0.85)';
  ctx.lineWidth = 3;
  for (const ry of ROADS_Y) {
    ctx.beginPath(); ctx.moveTo(x + 8, y + 8 + ry * sy); ctx.lineTo(x + mw - 8, y + 8 + ry * sy); ctx.stroke();
  }
  for (const rx of ROADS_X) {
    ctx.beginPath(); ctx.moveTo(x + 8 + rx * sx, y + 8); ctx.lineTo(x + 8 + rx * sx, y + mh); ctx.stroke();
  }
  ctx.fillStyle = COLORS.park;
  ctx.fillRect(x + 8 + PARK.x * sx, y + 8 + PARK.y * sy, PARK.w * sx, PARK.h * sy);
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    ctx.fillText(lm.icon, x + 8 + lm.x * sx, y + 12 + lm.y * sy);
  }
  const q = QUESTS[state.questIndex];
  if (q) {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(x + 8 + q.x * sx, y + 8 + q.y * sy, 6 + Math.sin(state.time * 5) * 1.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Player arrow.
  const px = x + 8 + state.player.x * sx;
  const py = y + 8 + state.player.y * sy;
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#eaf1fb';
  ctx.textAlign = 'center';
  artText(ctx, `🗺 JINGHAI CITY · ${state.district || ''}`, x + mw / 2, y + mh + 21, { size: 12.5, fill: '#eaf1fb', tracking: 0.8, shadowBlur: 4, maxWidth: mw - 12 });
}

function drawJournal(ctx, view, state) {
  const bw = 620, bh = 470, x = view.w / 2 - bw / 2, y = view.h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 'rgba(255,248,234,0.98)');
  ctx.fillStyle = COLORS.ink; ctx.textAlign = 'left';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('📖 Daju’s Journal — Trial One', x + 30, y + 46);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = COLORS.accentDark;
  ctx.fillText('Story quests', x + 30, y + 82);
  ctx.font = '15px system-ui, sans-serif';
  QUESTS.forEach((q, i) => {
    const done = i < state.questIndex, now = i === state.questIndex;
    ctx.fillStyle = done ? '#8a97ad' : now ? COLORS.ink : '#b6c0d0';
    ctx.fillText(`${done ? '✅' : now ? '⭐' : '○'} ${i + 1}. ${q.title}${q.reward ? `  (+¥${q.reward})` : ''}`, x + 34, y + 110 + i * 24);
  });
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = COLORS.accentDark;
  ctx.fillText(`Achievements  ${state.achievements.size}/${ACHIEVEMENTS.length}`, x + 30, y + 110 + QUESTS.length * 24 + 22);
  ctx.font = '14.5px system-ui, sans-serif';
  ACHIEVEMENTS.forEach((a, i) => {
    const got = state.achievements.has(a.id);
    ctx.fillStyle = got ? COLORS.ink : '#b6c0d0';
    const col = i % 2, row = Math.floor(i / 2);
    ctx.fillText(`${got ? a.icon : '🔒'} ${a.name}`, x + 34 + col * 300, y + 110 + QUESTS.length * 24 + 50 + row * 23);
  });
  ctx.fillStyle = '#8a97ad'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Tab / J — close · K save · L load', x + bw / 2, y + bh - 18);
}
function drawDialogue(ctx, view, state) {
  const d = state.dialogue;
  const [speaker, line] = d.lines[d.index];
  const bw = Math.min(860, view.w - 120);
  const x = view.w / 2 - bw / 2;
  const y = view.h - 216;
  panel(ctx, x, y, bw, 118, 'rgba(255,248,234,0.97)');
  // Big speaker portrait: Daju's orange tabby face, or a citizen medallion.
  const isDaju = speaker.startsWith('Daju');
  const npc = state.npcs.find((n) => n.name === speaker);
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 62, y + 59, 44, 0, TAU); ctx.clip();
  ctx.fillStyle = isDaju ? '#ffe3c2' : '#e3ecfb'; ctx.fillRect(x + 18, y + 15, 88, 88);
  ctx.restore();
  ctx.strokeStyle = COLORS.accent; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x + 62, y + 59, 44, 0, TAU); ctx.stroke();
  drawAnimal(ctx, { x: x + 62, y: y + 88, dirX: 1, moving: false, phase: 1, noLabel: true, name: speaker,
    species: isDaju ? 'cat' : (npc ? npc.species : 'cat'),
    color: isDaju ? '#f59a3c' : (npc ? npc.color : '#c98d5e'),
    accent: isDaju ? '#ffffff' : (npc ? npc.accent : '#19b5a6') }, state, isDaju);
  ctx.fillStyle = COLORS.accent;
  rr(ctx, x + 122, y + 18, ctx.measureText(speaker).width + 90, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(speaker, x + 138, y + 39);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '19px system-ui, sans-serif';
  wrapText(ctx, line, x + 134, y + 78, bw - 168, 25);
  ctx.fillStyle = '#8a97ad';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`E / Click ▸  ${d.index + 1}/${d.lines.length}`, x + bw - 26, y + 104);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  ctx.fillText(line, x, cy);
}

/** Title / victory overlay drawn over the living city. */
export function drawOverlay(ctx, view, state) {
  const { w, h } = view;
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(23,35,59,0.42)');
  grad.addColorStop(0.55, 'rgba(23,35,59,0.10)');
  grad.addColorStop(1, 'rgba(23,35,59,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  if (state.screen === 'title') {
    const titleGrad = ctx.createLinearGradient(0, h * 0.30 - 76, 0, h * 0.30 + 8);
    titleGrad.addColorStop(0, '#ffffff');
    titleGrad.addColorStop(0.6, '#fff3d6');
    titleGrad.addColorStop(1, '#ffc93c');
    // Layered display lettering: deep offset shadow, dark outline, gold fill.
    artText(ctx, 'DAJU', w / 2 + 5, h * 0.30 + 6, { size: 104, fill: 'rgba(80,35,8,0.55)', tracking: 10, shadowBlur: 0, shadowY: 0 });
    artText(ctx, 'DAJU', w / 2, h * 0.30, { size: 104, fill: titleGrad, stroke: 'rgba(74,38,10,0.88)', strokeWidth: 7, tracking: 10, shadowBlur: 20, shadowY: 7 });
    artText(ctx, 'CITY OF A HUNDRED BILLION', w / 2, h * 0.30 + 54, { size: 31, serif: true, fill: '#ffd97a', stroke: 'rgba(60,32,8,0.75)', strokeWidth: 4, tracking: 5, shadowBlur: 12, shadowY: 4 });
    ctx.shadowBlur = 8;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#eaf1fb';
    ctx.fillText('A junior clerk cat. One hundred billion. Nine trials of independent living.', w / 2, h * 0.30 + 98);
    ctx.fillText('16 landmarks · 16 citizens · boats, metro, fishing, Ferris wheel — one living city.', w / 2, h * 0.30 + 128);
    const pulse = 1 + Math.sin(state.time * 3.4) * 0.03;
    ctx.save();
    ctx.translate(w / 2, h * 0.72);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = COLORS.accent;
    rr(ctx, -190, -34, 380, 68, 34); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('▶  Press ENTER to clock in', 0, 9);
    ctx.restore();
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(234,241,251,0.9)';
    ctx.fillText('WASD / Arrows move · Shift sprint · F bicycle · E talk · Mouse waypoint + zoom', w / 2, h * 0.72 + 76);
    // Feature chips: the systems a still frame cannot show, spelled out.
    const chips = ['🚲 Bicycle', '🚇 Metro', '🎣 Fishing', '🎡 Ferris wheel', '🏅 12 achievements', '☕ Shop economy', '🌸 Secret garden', '📖 Quest journal', '💾 Save / load'];
    ctx.font = 'bold 14.5px system-ui, sans-serif';
    let cx = w / 2 - chips.reduce((s, c) => s + ctx.measureText(c).width + 34, 0) / 2;
    for (const chip of chips) {
      const cw = ctx.measureText(chip).width + 26;
      ctx.fillStyle = 'rgba(23,35,59,0.72)';
      rr(ctx, cx, h - 52, cw, 34, 17); ctx.fill();
      ctx.strokeStyle = 'rgba(255,201,60,0.55)'; ctx.lineWidth = 1.4;
      rr(ctx, cx, h - 52, cw, 34, 17); ctx.stroke();
      ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center';
      ctx.fillText(chip, cx + cw / 2, h - 30);
      cx += cw + 8;
    }
  } else if (state.screen === 'win') {
    panel(ctx, w / 2 - 330, h * 0.24, 660, 330, 'rgba(255,248,234,0.97)');
    ctx.fillStyle = COLORS.ink;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('🏆 Trial One: Passed!', w / 2, h * 0.24 + 76);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#5a6a84';
    ctx.fillText('Daju signed with his right paw. The coward clause stays unsigned.', w / 2, h * 0.24 + 122);
    const grade = dayGrade(state).label;
    ctx.fillText(`Fish cans ${state.cansTaken}/${state.cans.length} · Landmarks ${state.discovered.size}/${LANDMARKS.length} · Achievements ${state.achievements ? state.achievements.size : 0}/${ACHIEVEMENTS.length} · ¥${state.money}`, w / 2, h * 0.24 + 162);
    ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = COLORS.accentDark;
    ctx.fillText(`Day grade: ${grade}`, w / 2, h * 0.24 + 192);
    ctx.font = '20px system-ui, sans-serif'; ctx.fillStyle = '#5a6a84';
    ctx.fillText('“Today, I clocked out alive.” — Daju', w / 2, h * 0.24 + 220);
    ctx.fillStyle = COLORS.accent;
    rr(ctx, w / 2 - 170, h * 0.24 + 238, 340, 56, 28); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('ENTER — keep exploring', w / 2, h * 0.24 + 274);
  } else if (state.screen === 'pause') {
    ctx.fillStyle = '#fff8ea';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('⏸ Paused', w / 2, h / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P or ESC to resume · the city waits for no cat', w / 2, h / 2 + 36);
  }
  ctx.restore();
}
