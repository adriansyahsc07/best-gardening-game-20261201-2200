// Sunpatch Farm — screenshot scenes behind ?shot=start|play|harvest|end.
//
// Each scene builds a farm by playing the real rules' building blocks by
// hand: plots are planted and grown to chosen stages, the basket and purse
// are set to what honest play would have produced by that day, and the
// screen is the one the scene is about. Same seed, same scene, every time.

import { createGame } from './state.js';

function setPlot(state, index, crop, growth, watered, weed = false) {
  const plot = state.plots[index];
  plot.crop = crop;
  plot.growth = growth;
  plot.watered = watered;
  plot.weed = weed;
}

/** The title screen over a freshly tilled garden. */
function stageStart(state) {
  state.screen = 'title';
  return state;
}

/** Day 3: a working garden — some crops ready, some growing, one weed. */
function stagePlay(state) {
  state.screen = 'play';
  state.day = 3;
  state.dayTime = 21;
  state.weather = 'sunny';
  state.coins = 64;
  state.score = 380;
  state.earned = 96;
  state.harvested = 9;
  state.ordersDone = 1;
  state.selected = 'water';
  setPlot(state, 0, 'carrot', 1, 6);
  setPlot(state, 1, 'carrot', 0.72, 9);
  setPlot(state, 2, 'tomato', 0.45, 0);
  setPlot(state, 3, null, 0, 0, true);
  setPlot(state, 5, 'tomato', 1, 4);
  setPlot(state, 6, 'berry', 0.3, 11);
  setPlot(state, 7, 'carrot', 0.15, 8);
  setPlot(state, 10, 'pumpkin', 0.58, 7);
  setPlot(state, 11, 'berry', 0.85, 0, true);
  setPlot(state, 12, 'carrot', 1, 2);
  state.basket.carrot = 1;
  state.basket.tomato = 1;
  state.order = { lines: [{ crop: 'carrot', count: 3 }, { crop: 'tomato', count: 2 }], bonus: 25, done: false };
  state.message = 'The tomatoes are thirsty — water them to speed them up.';
  state.messageTime = 999;
  return state;
}

/** Day 5: harvest time — a row of ripe crops and an order one click away. */
function stageHarvest(state) {
  state.screen = 'play';
  state.day = 5;
  state.dayTime = 34;
  state.weather = 'cloudy';
  state.coins = 112;
  state.score = 760;
  state.earned = 214;
  state.harvested = 21;
  state.ordersDone = 3;
  state.selected = 'carrot';
  setPlot(state, 0, 'carrot', 1, 5);
  setPlot(state, 1, 'tomato', 1, 3);
  setPlot(state, 2, 'tomato', 1, 8);
  setPlot(state, 3, 'carrot', 1, 1);
  setPlot(state, 4, 'berry', 0.66, 9);
  setPlot(state, 6, 'pumpkin', 0.92, 6);
  setPlot(state, 7, 'carrot', 0.4, 0);
  setPlot(state, 10, 'berry', 1, 4);
  setPlot(state, 13, 'tomato', 0.25, 10);
  state.basket.carrot = 2;
  state.basket.tomato = 1;
  state.order = { lines: [{ crop: 'carrot', count: 3 }, { crop: 'tomato', count: 2 }], bonus: 25, done: false };
  state.message = 'Ripe crops glow gold — click them to harvest into the basket.';
  state.messageTime = 999;
  return state;
}

/** The season summary after day 10. */
function stageEnd(state) {
  state.screen = 'end';
  state.day = 10;
  state.coins = 148;
  state.score = 1840;
  state.earned = 486;
  state.harvested = 57;
  state.ordersDone = 7;
  setPlot(state, 0, 'pumpkin', 1, 4);
  setPlot(state, 2, 'berry', 0.8, 6);
  setPlot(state, 6, 'tomato', 1, 2);
  setPlot(state, 11, 'carrot', 0.5, 8);
  state.seasonStats = { score: 1840, earned: 486, harvested: 57, orders: 7, coins: 148 };
  return state;
}

const SCENES = { start: stageStart, play: stagePlay, harvest: stageHarvest, end: stageEnd };

/** Build the named scene (any other name is the start scene). */
export function stageShot(name, seed) {
  const state = createGame(seed);
  (SCENES[name] ?? stageStart)(state);
  return state;
}
