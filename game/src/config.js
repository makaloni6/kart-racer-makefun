// Every tuning number of Kite Harbor GP in one place. Distances are metres, times are seconds.

export const TITLE = 'KITE HARBOR GP';
export const STEP = 1 / 60;
export const RACE = { laps: 3, karts: 8, countdown: 3.6 };

export const DRIVE = {
  topSpeed: 36,
  reverseSpeed: 9,
  accel: 19,
  brake: 42,
  coast: 9,
  turnRate: 1.42,
  driftTurn: 1.22,
  driftSteer: 0.8,
  driftMinSpeed: 17,
  driftSlip: 0.5,
  offroadTop: 17,
  sandTop: 27,
  offroadDrag: 34,
  gravity: 30,
  radius: 1.25,
};

/** Seconds of drift that arm each spark tier, and the boost each one pays out on release. */
export const DRIFT_TIERS = [
  { charge: 0.75, boost: 0.75, color: [0.35, 0.8, 1.0] },
  { charge: 1.65, boost: 1.45, color: [1.0, 0.62, 0.15] },
];

export const BOOST = { topSpeed: 50, accel: 62 };
export const SPIN = { time: 1.0, shield: 1.8, keepSpeed: 0.3 };

export const ITEM_BOX = { respawn: 2.6, radius: 2.1, roulette: 0.9 };

export const ITEMS = {
  gust: { label: 'GUST', hint: 'speed boost', color: '#39d0ff' },
  top: { label: 'SPIN TOP', hint: 'seeks the kart ahead', color: '#ff5a4d' },
  jelly: { label: 'JELLY', hint: 'drop it behind', color: '#b06bff' },
  bubble: { label: 'BUBBLE', hint: 'blocks one hit', color: '#7dffc8' },
  storm: { label: 'STORM KITE', hint: 'comeback ride', color: '#ffc928' },
};

/** The cast. Index 0 is the player; pace is a share of the shared top speed. */
export const RACERS = [
  { name: 'YOU', color: [0.95, 0.2, 0.13], css: '#ff4630', hat: 'kite', pace: 1.0, lane: 0 },
  { name: 'BRINE', color: [0.12, 0.4, 0.95], css: '#3d7dff', hat: 'fin', pace: 0.940, lane: -0.3 },
  { name: 'TANSY', color: [1.0, 0.77, 0.05], css: '#ffcb1f', hat: 'ears', pace: 0.934, lane: 0.35 },
  { name: 'KELP', color: [0.13, 0.7, 0.3], css: '#2fd069', hat: 'spikes', pace: 0.928, lane: -0.5 },
  { name: 'MOTH', color: [0.56, 0.25, 0.88], css: '#a864ff', hat: 'ears', pace: 0.922, lane: 0.55 },
  { name: 'SORREL', color: [1.0, 0.42, 0.7], css: '#ff7bbd', hat: 'spikes', pace: 0.916, lane: -0.15 },
  { name: 'FLINT', color: [0.2, 0.22, 0.27], css: '#aab4c4', hat: 'fin', pace: 0.909, lane: 0.2 },
  { name: 'JUNO', color: [0.05, 0.78, 0.8], css: '#27dfe0', hat: 'kite', pace: 0.902, lane: 0.6 },
];

export const BEST_KEY = 'kite-harbor-gp.best-time';
