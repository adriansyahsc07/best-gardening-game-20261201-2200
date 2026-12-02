// Sunpatch Farm — browser bootstrap: canvas, input, the frame loop, sound.
//
// Plain ES modules, no library, no network. Open index.html and play.
// ?shot=start|play|harvest|end&seed=N stages a deterministic scene for the
// screenshots; anything else starts a fresh season at the title screen.

import { createGame, step, clickPlot, sleep, CROP_KEYS } from './state.js';
import { draw, uiRegions, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotName = params.get('shot');

let state = shotName ? stageShot(shotName, seed) : createGame(seed);

// --- tiny synth: three soft blips, no audio files -------------------------
let audio = null;
function blip(freq, seconds = 0.07) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // Sound is a garnish; a silent farm still plays.
  }
}
const SOUNDS = { plant: 520, water: 340, harvest: 760, clear: 240, sleep: 440 };

// --- canvas sizing ----------------------------------------------------------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
}
window.addEventListener('resize', resize);
resize();

function toView(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function announce() {
  status.textContent = `Day ${state.day} of 10. Score ${state.score}. ${state.coins} coins. ${state.message ?? ''}`;
}

function activate(point) {
  const regions = uiRegions(state);
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (point.x < r.x || point.x > r.x + r.w || point.y < r.y || point.y > r.y + r.h) continue;
    if (r.action === 'start') {
      state.screen = 'play';
      blip(660);
    } else if (r.action === 'restart') {
      state = createGame((Date.now() % 2147483647) >>> 0);
      state.screen = 'play';
      blip(660);
    } else if (r.action === 'select') {
      state.selected = r.key;
      blip(500, 0.04);
    } else if (r.action === 'sleep') {
      sleep(state);
      blip(SOUNDS.sleep);
    } else if (r.action === 'plot') {
      const result = clickPlot(state, r.index);
      if (SOUNDS[result]) blip(SOUNDS[result]);
    }
    announce();
    return;
  }
}

canvas.addEventListener('pointerdown', (event) => {
  activate(toView(event.clientX, event.clientY));
});

const SELECT_KEYS = [...CROP_KEYS, 'water', 'shovel'];
window.addEventListener('keydown', (event) => {
  if (state.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    state.screen = 'play';
    return;
  }
  if (state.screen === 'end' && event.key.toLowerCase() === 'r') {
    state = createGame((Date.now() % 2147483647) >>> 0);
    state.screen = 'play';
    return;
  }
  const n = Number.parseInt(event.key, 10);
  if (n >= 1 && n <= SELECT_KEYS.length) state.selected = SELECT_KEYS[n - 1];
  if (event.key === 'Enter' && state.screen === 'play') sleep(state);
});

// --- frame loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotName) step(state, dt);
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
