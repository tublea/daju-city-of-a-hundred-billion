// Meta-systems: achievements, economy helpers, district lookup, save data
// and the graded ending. Kept separate from simulation (main.js) and
// presentation (render.js) so each layer stays small and testable.

import { DISTRICTS } from './config.js';
import { ACHIEVEMENTS } from './story.js';

/** Which named district a world position sits in (for HUD + entry toasts). */
export function districtAt(x, y) {
  for (const d of DISTRICTS) {
    if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return d.name;
  }
  return 'Central Jinghai';
}

/** Day grade for the ending screen: exploration and thrift both count. */
export function dayGrade(state) {
  const score = state.cansTaken * 10
    + state.discovered.size * 25
    + (state.achievements ? state.achievements.size : 0) * 40
    + Math.min(200, state.money);
  if (score >= 900) return { score, label: 'S — True Heir of Jinghai' };
  if (score >= 600) return { score, label: 'A — Independent Survivor' };
  if (score >= 350) return { score, label: 'B — Promising Clerk' };
  return { score, label: 'C — Alive at Clock-Out' };
}

export const ACHIEVEMENT_TOTAL = ACHIEVEMENTS.length;

const SAVE_KEY = 'daju-city-save-v1';

/** Persist progress (quest, money, collectibles, discoveries, achievements). */
export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questIndex: state.questIndex, money: state.money,
      cansTaken: state.cansTaken, taken: state.cans.map((c) => c.taken),
      discovered: [...state.discovered], achievements: [...state.achievements],
      secretFound: state.secretFound, hour: state.hour,
      x: state.player.x, y: state.player.y,
    }));
    return true;
  } catch { return false; }
}

/** Restore a saved day, if one exists. Returns true when applied. */
export function loadGame(state) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    state.questIndex = s.questIndex ?? 0;
    state.money = s.money ?? 120;
    state.cansTaken = s.cansTaken ?? 0;
    if (Array.isArray(s.taken)) state.cans.forEach((c, i) => { c.taken = !!s.taken[i]; });
    state.discovered = new Set(s.discovered || []);
    state.achievements = new Set(s.achievements || []);
    state.secretFound = !!s.secretFound;
    state.hour = s.hour ?? 8.2;
    if (s.x) { state.player.x = s.x; state.player.y = s.y; }
    return true;
  } catch { return false; }
}
