// Sunpatch Farm — canvas rendering and the clickable layout.
//
// Everything is drawn with canvas paths: no image files, no fonts to load.
// The same layout constants drive both drawing and click hit-testing, and
// main.js asks uiRegions() what a click point means.

import { COLS, ROWS, CROPS, CROP_KEYS, SEASON_DAYS, DAY_SECONDS, clickHint } from './state.js';

export const VIEW_W = 960;
export const VIEW_H = 640;

const GRID_X = 36;
const GRID_Y = 96;
const TILE_W = 104;
const TILE_H = 92;
const GAP = 10;
const PANEL_X = 612;
const PANEL_W = 312;

export function plotRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return { x: GRID_X + col * (TILE_W + GAP), y: GRID_Y + row * (TILE_H + GAP), w: TILE_W, h: TILE_H };
}

function shopRects() {
  const rects = [];
  CROP_KEYS.forEach((key, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    rects.push({ key, x: PANEL_X + 12 + col * 148, y: 138 + row * 62, w: 140, h: 54 });
  });
  rects.push({ key: 'water', x: PANEL_X + 12, y: 272, w: 140, h: 46 });
  rects.push({ key: 'shovel', x: PANEL_X + 160, y: 272, w: 140, h: 46 });
  return rects;
}

const SLEEP_RECT = { x: 700, y: 548, w: 224, h: 58 };
const RESTART_RECT = { x: 330, y: 470, w: 300, h: 60 };

/** Clickable regions for the current screen, topmost last. */
export function uiRegions(state) {
  if (state.screen === 'title') return [{ action: 'start', x: 0, y: 0, w: VIEW_W, h: VIEW_H }];
  if (state.screen === 'end') return [{ action: 'restart', ...RESTART_RECT }];
  const regions = [];
  for (let i = 0; i < COLS * ROWS; i += 1) regions.push({ action: 'plot', index: i, ...plotRect(i) });
  for (const r of shopRects()) regions.push({ action: 'select', key: r.key, x: r.x, y: r.y, w: r.w, h: r.h });
  regions.push({ action: 'sleep', ...SLEEP_RECT });
  return regions;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawPlant(ctx, plot, cx, cy) {
  const g = plot.growth;
  const crop = CROPS[plot.crop];
  if (g < 0.25) {
    // Seed: two tiny leaves on a sprout stem.
    ctx.strokeStyle = '#4d9b4d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy + 16); ctx.lineTo(cx, cy + 2); ctx.stroke();
    ctx.fillStyle = '#67b95e';
    ctx.beginPath(); ctx.ellipse(cx - 6, cy, 7, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 6, cy, 7, 3.5, 0.6, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const h = 14 + g * 26;
  ctx.strokeStyle = '#3f8f3f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, cy + 18); ctx.quadraticCurveTo(cx + 3, cy + 18 - h / 2, cx, cy + 18 - h); ctx.stroke();
  ctx.fillStyle = '#5cab52';
  for (const [dx, dy, s] of [[-10, 8, 1], [10, 2, 0.9], [-7, -6, 0.8], [8, -12, 0.7]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * g + dx * 0.3, cy + 16 - h + dy * -0.4 - dy, 8 * s * (0.5 + g / 2), 4 * s, dx > 0 ? 0.5 : -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (g >= 0.55) {
    // Fruit appears and swells toward maturity.
    const r = 4 + (g - 0.55) * 16;
    ctx.fillStyle = crop.colour;
    if (plot.crop === 'carrot') {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy + 8);
      ctx.lineTo(cx + r * 0.5, cy + 8);
      ctx.lineTo(cx, cy + 8 + r * 1.7);
      ctx.closePath(); ctx.fill();
    } else if (plot.crop === 'pumpkin') {
      ctx.beginPath(); ctx.ellipse(cx, cy + 12, r * 1.25, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c96a1d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy + 12, r * 0.6, r * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
    } else {
      const spots = plot.crop === 'berry' ? [[-8, 2], [6, -3], [0, 9], [10, 7]] : [[-7, 0], [7, 4], [0, -8]];
      for (const [dx, dy] of spots) {
        ctx.beginPath(); ctx.arc(cx + dx, cy + 4 + dy, r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawWeed(ctx, x, y) {
  ctx.strokeStyle = '#7d8c5c';
  ctx.lineWidth = 3;
  for (const dx of [-12, -5, 2, 9, 15]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.quadraticCurveTo(x + dx + 3, y - 12, x + dx + (dx > 0 ? 7 : -7), y - 20 - Math.abs(dx));
    ctx.stroke();
  }
}

function drawPlot(ctx, state, index) {
  const plot = state.plots[index];
  const { x, y, w, h } = plotRect(index);
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.fillStyle = '#75502c';
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let r = 1; r <= 2; r += 1) {
    ctx.beginPath(); ctx.moveTo(x + 10, y + r * (h / 3)); ctx.lineTo(x + w - 10, y + r * (h / 3)); ctx.stroke();
  }
  if (plot.crop) {
    if (plot.watered > 0) {
      ctx.fillStyle = 'rgba(90,160,255,0.20)';
      roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 8); ctx.fill();
    }
    drawPlant(ctx, plot, x + w / 2, y + h / 2 - 6);
    // Growth bar.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + 12, y + h - 14, w - 24, 6, 3); ctx.fill();
    ctx.fillStyle = plot.growth >= 1 ? '#ffd94d' : '#7ed37e';
    if (plot.growth > 0) { roundRect(ctx, x + 12, y + h - 14, (w - 24) * plot.growth, 6, 3); ctx.fill(); }
    if (plot.growth >= 1) {
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 9); ctx.fill();
      text(ctx, 'READY', x + w / 2, y + 13, 11, '#ffe98a', 'center', 800);
    } else if (plot.watered <= 0) {
      text(ctx, 'dry', x + w / 2, y + 13, 11, '#d9c9a8', 'center', 700);
    }
  } else {
    text(ctx, '·', x + w / 2, y + h / 2, 28, 'rgba(255,255,255,0.18)', 'center');
  }
  if (plot.weed) drawWeed(ctx, x + w - 22, y + h - 12);
}

function drawWeather(ctx, weather, x, y) {
  if (weather === 'sunny') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      ctx.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = weather === 'rain' ? '#9db8cc' : '#cfd6da';
    ctx.beginPath();
    ctx.arc(x - 6, y + 2, 7, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 2, 9, 0, Math.PI * 2);
    ctx.arc(x + 10, y + 3, 6, 0, Math.PI * 2);
    ctx.fill();
    if (weather === 'rain') {
      ctx.strokeStyle = '#6fa8dc'; ctx.lineWidth = 2;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y + 12); ctx.lineTo(x + dx - 3, y + 19); ctx.stroke();
      }
    }
  }
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#2e4a2a';
  ctx.fillRect(0, 0, VIEW_W, 56);
  drawWeather(ctx, state.weather, 30, 28);
  text(ctx, `DAY ${state.day} / ${SEASON_DAYS}`, 52, 21, 19, '#ffffff');
  text(ctx, state.weather.toUpperCase(), 52, 42, 11, '#bcd8b4');
  text(ctx, `SCORE ${state.score}`, VIEW_W / 2, 28, 24, '#ffe98a', 'center', 800);
  // Coin purse, top-right corner.
  ctx.fillStyle = '#f2b53a';
  ctx.beginPath(); ctx.arc(VIEW_W - 118, 28, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c78d1e'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'c', VIEW_W - 118, 29, 13, '#7a5510', 'center', 800);
  text(ctx, `${state.coins} COINS`, VIEW_W - 98, 28, 20, '#ffffff');
  // Day progress.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 56, VIEW_W, 5);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(0, 56, VIEW_W * Math.min(1, state.dayTime / DAY_SECONDS), 5);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, PANEL_X, GRID_Y, PANEL_W, 394, 12); ctx.fill();
  ctx.strokeStyle = '#d8c491'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'SEED SHOP & TOOLS', PANEL_X + 16, GRID_Y + 22, 15, '#5a4632');
  for (const r of shopRects()) {
    const selected = state.selected === r.key;
    ctx.fillStyle = selected ? '#ffe1a8' : '#ffffff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = selected ? '#e07b24' : '#c9b98f';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    if (CROPS[r.key]) {
      const crop = CROPS[r.key];
      ctx.fillStyle = crop.colour;
      ctx.beginPath(); ctx.arc(r.x + 22, r.y + r.h / 2, 10, 0, Math.PI * 2); ctx.fill();
      text(ctx, crop.name, r.x + 40, r.y + r.h / 2 - 8, 15, '#3c2f22');
      text(ctx, `${crop.cost}c seed · sells ${crop.sell}c`, r.x + 40, r.y + r.h / 2 + 11, 10.5, '#8a7455', 'left', 600);
    } else if (r.key === 'water') {
      ctx.fillStyle = '#5b9bd5';
      ctx.beginPath();
      ctx.moveTo(r.x + 22, r.y + 10);
      ctx.quadraticCurveTo(r.x + 34, r.y + 26, r.x + 22, r.y + 34);
      ctx.quadraticCurveTo(r.x + 10, r.y + 26, r.x + 22, r.y + 10);
      ctx.fill();
      text(ctx, 'Water', r.x + 44, r.y + r.h / 2, 15, '#2b5ea7');
    } else {
      text(ctx, 'Shovel', r.x + 14, r.y + r.h / 2, 15, '#6b5136');
      text(ctx, 'clears weeds', r.x + 90, r.y + r.h / 2, 11, '#8a7455', 'left', 600);
    }
  }
  text(ctx, 'BASKET', PANEL_X + 16, 348, 13, '#5a4632');
  const basketLine = CROP_KEYS.map((k) => `${CROPS[k].name} ×${state.basket[k]}`).join('   ');
  text(ctx, basketLine, PANEL_X + 16, 370, 13, '#3c2f22', 'left', 600);
  text(ctx, "TODAY'S ORDER", PANEL_X + 16, 402, 13, '#5a4632');
  if (state.order && !state.order.done) {
    const line = state.order.lines.map((l) => `${l.count}× ${CROPS[l.crop].name}`).join('  +  ');
    text(ctx, line, PANEL_X + 16, 424, 14, '#3c2f22', 'left', 700);
    text(ctx, `Deliver from the basket for a +${state.order.bonus}c bonus`, PANEL_X + 16, 446, 11.5, '#8a7455', 'left', 600);
  } else {
    text(ctx, 'Order delivered — nice work!', PANEL_X + 16, 424, 14, '#3f8f3f', 'left', 700);
  }
  text(ctx, `Orders filled: ${state.ordersDone} · Harvested: ${state.harvested}`, PANEL_X + 16, 472, 11.5, '#8a7455', 'left', 600);
}

function drawBottom(ctx, state) {
  ctx.fillStyle = '#3a5c34';
  roundRect(ctx, 36, 506, 640, 100, 12); ctx.fill();
  const hint = state.messageTime > 0 ? state.message : `Selected: ${state.selected === 'water' ? 'Watering can' : state.selected === 'shovel' ? 'Shovel' : `${CROPS[state.selected].name} seeds`}. Click a plot to use it. Keys 1-6 select, Enter sleeps.`;
  text(ctx, hint, 56, 536, 15, '#ffffff', 'left', 600);
  const season = `SEASON PROGRESS — day ${state.day} of ${SEASON_DAYS}`;
  text(ctx, season, 56, 566, 12, '#bcd8b4', 'left', 600);
  for (let d = 0; d < SEASON_DAYS; d += 1) {
    ctx.fillStyle = d < state.day - 1 ? '#ffd94d' : d === state.day - 1 ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(66 + d * 26, 588, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e07b24';
  roundRect(ctx, SLEEP_RECT.x, SLEEP_RECT.y, SLEEP_RECT.w, SLEEP_RECT.h, 12); ctx.fill();
  text(ctx, 'SLEEP → NEXT DAY', SLEEP_RECT.x + SLEEP_RECT.w / 2, SLEEP_RECT.y + 24, 16, '#ffffff', 'center', 800);
  text(ctx, 'leftover basket sells overnight', SLEEP_RECT.x + SLEEP_RECT.w / 2, SLEEP_RECT.y + 44, 10.5, '#ffe1c9', 'center', 600);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(24,42,22,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'SUNPATCH FARM', VIEW_W / 2, 190, 54, '#ffe98a', 'center', 800);
  text(ctx, 'A ten-day gardening season in a sunny little patch.', VIEW_W / 2, 244, 19, '#ffffff', 'center', 600);
  text(ctx, 'Plant seeds, water them as they grow, harvest into your basket,', VIEW_W / 2, 300, 16, '#d9e8d2', 'center', 600);
  text(ctx, "fill each day's market order for a bonus, and clear the weeds.", VIEW_W / 2, 326, 16, '#d9e8d2', 'center', 600);
  text(ctx, 'When the tenth day ends, the season is scored.', VIEW_W / 2, 352, 16, '#d9e8d2', 'center', 600);
  ctx.fillStyle = '#e07b24';
  roundRect(ctx, 330, 410, 300, 60, 14); ctx.fill();
  text(ctx, 'CLICK TO START', VIEW_W / 2, 441, 20, '#ffffff', 'center', 800);
  text(ctx, `You start with ${30} coins. Carrots are cheap and quick; pumpkins pay best.`, VIEW_W / 2, 520, 13, '#bcd8b4', 'center', 600);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(24,42,22,0.85)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const s = state.seasonStats ?? { score: state.score, earned: state.earned, harvested: state.harvested, orders: state.ordersDone, coins: state.coins };
  ctx.fillStyle = '#223d20';
  roundRect(ctx, 240, 84, 480, 372, 18); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'SEASON COMPLETE', VIEW_W / 2, 130, 40, '#ffe98a', 'center', 800);
  text(ctx, 'The last sunset falls on Sunpatch Farm.', VIEW_W / 2, 172, 16, '#d9e8d2', 'center', 600);
  text(ctx, `FINAL SCORE  ${s.score}`, VIEW_W / 2, 250, 38, '#ffffff', 'center', 800);
  const rows = [
    ['Coins earned over the season', `${s.earned}c`],
    ['Crops harvested', `${s.harvested}`],
    ['Market orders filled', `${s.orders}`],
    ['Coins left in the purse', `${s.coins}c`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 310 + i * 38;
    text(ctx, label, VIEW_W / 2 - 190, y, 16, '#d9e8d2', 'left', 600);
    text(ctx, value, VIEW_W / 2 + 190, y, 16, '#ffffff', 'right', 800);
  });
  ctx.fillStyle = '#e07b24';
  roundRect(ctx, RESTART_RECT.x, RESTART_RECT.y, RESTART_RECT.w, RESTART_RECT.h, 14); ctx.fill();
  text(ctx, 'PLAY AGAIN', RESTART_RECT.x + RESTART_RECT.w / 2, RESTART_RECT.y + 31, 19, '#ffffff', 'center', 800);
}

export function draw(ctx, state) {
  // Sky and grass backdrop.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#aee2ff');
  sky.addColorStop(0.35, '#cdeeb8');
  sky.addColorStop(1, '#8fbf6d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHud(ctx, state);
  for (let i = 0; i < COLS * ROWS; i += 1) drawPlot(ctx, state, i);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'end') drawEnd(ctx, state);
}

export { SLEEP_RECT, RESTART_RECT, clickHint };
