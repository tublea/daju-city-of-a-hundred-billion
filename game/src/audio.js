// Synthesised sound: no audio files, just WebAudio oscillators.
// A soft pentatonic music loop, footsteps-free UI blips, a bicycle bell,
// a cash-register sparkle for fish cans and a fanfare for finished quests.

let ctx = null;
let muted = false;
let musicTimer = null;
let step = 0;

const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.18, type = 'sine', gain = 0.05, when = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const sfx = {
  start() { tone(523.3, 0.2, 'triangle', 0.06); tone(659.3, 0.25, 'triangle', 0.06, 0.1); tone(784, 0.35, 'triangle', 0.06, 0.2); },
  pickup() { tone(987.8, 0.12, 'sine', 0.05); tone(1318.5, 0.2, 'sine', 0.045, 0.07); },
  talk() { tone(440, 0.08, 'square', 0.018); },
  bell() { tone(1568, 0.35, 'sine', 0.05); tone(2093, 0.3, 'sine', 0.03, 0.02); },
  quest() { [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, i * 0.11)); },
  error() { tone(196, 0.2, 'sawtooth', 0.03); },
  splash() { tone(320, 0.15, 'sine', 0.03); tone(240, 0.2, 'sine', 0.025, 0.08); },
};

export function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const note = SCALE[MELODY[step % MELODY.length]];
    tone(note, 0.5, 'triangle', 0.022);
    if (step % 4 === 0) tone(note / 2, 0.9, 'sine', 0.03);
    step += 1;
  }, 420);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function unlockAudio() { ensure(); startMusic(); }
