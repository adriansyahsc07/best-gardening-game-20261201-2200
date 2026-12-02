// Sunpatch Farm — game state and rules.
//
// A small gardening season: ten days on a 5 x 4 plot grid. Plant seeds, keep
// them watered so they grow, harvest into the basket, fill the daily market
// order for a bonus, and sell whatever is left in the basket when you sleep.
// Weeds sprout on empty and growing plots; clear them before they choke a
// crop's growth. Rain days water everything for free.

export const COLS = 5;
export const ROWS = 4;
export const PLOTS = COLS * ROWS;
export const SEASON_DAYS = 10;
export const DAY_SECONDS = 50;
export const START_COINS = 30;

// Crop catalogue. cost is the seed price, sell the basket price per crop,
// grow is the watered seconds a crop needs to reach maturity.
export const CROPS = {
  carrot:  { name: 'Carrot',  cost: 5,  sell: 9,  grow: 16, colour: '#e8813a' },
  tomato:  { name: 'Tomato',  cost: 8,  sell: 15, grow: 24, colour: '#d84a3a' },
  berry:   { name: 'Berry',   cost: 12, sell: 23, grow: 32, colour: '#7a4fd0' },
  pumpkin: { name: 'Pumpkin', cost: 15, sell: 32, grow: 42, colour: '#e07b24' },
};
export const CROP_KEYS = Object.keys(CROPS);
export const TOOLS = ['water', 'shovel'];
export const WEATHERS = ['sunny', 'cloudy', 'rain'];

/** mulberry32: a tiny deterministic rng so a seed always grows the same farm. */
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyPlot() {
  return { crop: null, growth: 0, watered: 0, weed: false };
}

function makeOrder(rand, day) {
  // One or two lines, sized to the day: early orders are a single easy crop.
  const lines = [];
  const first = CROP_KEYS[Math.floor(rand() * (day < 3 ? 2 : CROP_KEYS.length))];
  lines.push({ crop: first, count: 2 + Math.floor(rand() * 2) });
  if (day >= 3 && rand() < 0.7) {
    let second = CROP_KEYS[Math.floor(rand() * CROP_KEYS.length)];
    if (second === first) second = CROP_KEYS[(CROP_KEYS.indexOf(first) + 1) % CROP_KEYS.length];
    lines.push({ crop: second, count: 1 + Math.floor(rand() * 2) });
  }
  const value = lines.reduce((sum, l) => sum + CROPS[l.crop].sell * l.count, 0);
  return { lines, bonus: Math.round(value * 0.6), done: false };
}

export function createGame(seed) {
  const rand = rng(seed);
  const state = {
    rand,
    screen: 'title', // title | play | end
    day: 1,
    dayTime: 0,
    weather: 'sunny',
    coins: START_COINS,
    score: 0,
    earned: 0,
    harvested: 0,
    ordersDone: 0,
    selected: 'carrot',
    plots: Array.from({ length: PLOTS }, emptyPlot),
    basket: { carrot: 0, tomato: 0, berry: 0, pumpkin: 0 },
    order: null,
    message: '',
    messageTime: 0,
    seasonStats: null,
  };
  state.order = makeOrder(rand, 1);
  return state;
}

export function plotAt(state, index) {
  return state.plots[index];
}

/** What a click on a plot would do right now, for cursor hints and help text. */
export function clickHint(state, plot) {
  if (plot.weed) return 'Clear the weeds';
  if (plot.crop && plot.growth >= 1) return `Harvest ${CROPS[plot.crop].name}`;
  if (plot.crop) return state.selected === 'water' ? `Water ${CROPS[plot.crop].name}` : `${CROPS[plot.crop].name} is growing`;
  if (CROP_KEYS.includes(state.selected)) return `Plant ${CROPS[state.selected].name} (${CROPS[state.selected].cost}c)`;
  return 'Empty plot — pick a seed first';
}

function say(state, text) {
  state.message = text;
  state.messageTime = 3;
}

export function clickPlot(state, index) {
  const plot = state.plots[index];
  if (state.screen !== 'play') return;
  if (plot.weed) {
    plot.weed = false;
    say(state, 'Weeds cleared.');
    return 'clear';
  }
  if (plot.crop && plot.growth >= 1) {
    const key = plot.crop;
    state.basket[key] += 1;
    state.harvested += 1;
    state.score += 10;
    state.plots[index] = emptyPlot();
    say(state, `${CROPS[key].name} harvested into the basket.`);
    checkOrder(state);
    return 'harvest';
  }
  if (plot.crop) {
    if (state.selected === 'water') {
      plot.watered = 14;
      say(state, `${CROPS[plot.crop].name} watered.`);
      return 'water';
    }
    say(state, `${CROPS[plot.crop].name} is still growing.`);
    return 'noop';
  }
  if (CROP_KEYS.includes(state.selected)) {
    const crop = CROPS[state.selected];
    if (state.coins < crop.cost) {
      say(state, `Not enough coins for ${crop.name} seeds.`);
      return 'noop';
    }
    state.coins -= crop.cost;
    plot.crop = state.selected;
    plot.growth = 0;
    plot.watered = state.weather === 'rain' ? 14 : 0;
    say(state, `${crop.name} planted. Keep it watered!`);
    return 'plant';
  }
  if (state.selected === 'water') say(state, 'Nothing planted here yet.');
  return 'noop';
}

function checkOrder(state) {
  const order = state.order;
  if (!order || order.done) return;
  const covered = order.lines.every((l) => state.basket[l.crop] >= l.count);
  if (!covered) return;
  for (const l of order.lines) state.basket[l.crop] -= l.count;
  order.done = true;
  state.coins += order.bonus;
  state.earned += order.bonus;
  state.score += 50 + order.bonus;
  state.ordersDone += 1;
  say(state, `Order delivered! +${order.bonus}c bonus.`);
}

export function sleep(state) {
  if (state.screen !== 'play') return;
  // Leftover basket crops sell at base price overnight.
  let sold = 0;
  for (const key of CROP_KEYS) {
    sold += state.basket[key] * CROPS[key].sell;
    state.basket[key] = 0;
  }
  if (sold > 0) {
    state.coins += sold;
    state.earned += sold;
    state.score += sold;
  }
  if (state.day >= SEASON_DAYS) {
    state.screen = 'end';
    state.seasonStats = {
      score: state.score,
      earned: state.earned,
      harvested: state.harvested,
      orders: state.ordersDone,
      coins: state.coins,
    };
    return;
  }
  state.day += 1;
  state.dayTime = 0;
  state.weather = WEATHERS[Math.floor(state.rand() * WEATHERS.length)];
  state.order = makeOrder(state.rand, state.day);
  // Overnight weeds creep in.
  for (const plot of state.plots) {
    if (!plot.weed && state.rand() < 0.10) plot.weed = true;
  }
  say(state, sold > 0 ? `Day ${state.day}. Overnight sales: +${sold}c.` : `Day ${state.day} begins.`);
}

/** Advance the world by dt seconds (only meaningful on the play screen). */
export function step(state, dt) {
  if (state.messageTime > 0) state.messageTime -= dt;
  if (state.screen !== 'play') return;
  state.dayTime += dt;
  const raining = state.weather === 'rain';
  for (const plot of state.plots) {
    if (raining && plot.crop) plot.watered = Math.max(plot.watered, 2);
    if (plot.watered > 0) plot.watered -= dt;
    if (plot.crop && plot.growth < 1) {
      const rate = (plot.watered > 0 ? 1 : 0.22) / CROPS[plot.crop].grow;
      plot.growth = Math.min(1, plot.growth + rate * dt * (plot.weed ? 0.4 : 1));
    }
  }
  // Daytime weeds sprout now and then on any plot.
  if (state.rand() < dt * 0.012) {
    const plot = state.plots[Math.floor(state.rand() * PLOTS)];
    if (plot && !plot.weed) plot.weed = true;
  }
  if (state.dayTime >= DAY_SECONDS) sleep(state);
}
