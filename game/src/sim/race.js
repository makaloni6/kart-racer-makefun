// The race: grid, countdown, the fixed step that moves everything, finishing order and results.
// It knows nothing of the screen, so the tests run whole races without a browser.
import { RACE, RACERS } from '../config.js';
import { createDriver, driveKart } from './aiDriver.js';
import { bumpKarts } from './collisions.js';
import { createItems, pickUpBoxes, stepHazards, useItem } from './items.js';
import { createKart, rescueKart, stepKart } from './kart.js';
import { advanceProgress, hasFinished, rankKarts } from './laps.js';

const PLAYER = 0;
const GRID_GAP = 4.6;

export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Line up the grid: rivals ahead in two staggered columns, the player on the last slot. */
export function createRace(track, seed = 1) {
  const random = createRandom(seed);
  const karts = RACERS.map((_, id) => {
    const slot = id === PLAYER ? RACE.karts - 1 : id - 1;
    return createKart(id, track, 5 + slot * GRID_GAP, slot % 2 === 0 ? -3.4 : 3.4);
  });
  const race = {
    track, random, karts,
    player: karts[PLAYER],
    drivers: karts.map((kart) => createDriver(kart, random)),
    items: createItems(track),
    phase: 'countdown',
    countdown: RACE.countdown,
    clock: 0,
    time: 0,
    order: [],
    events: [],
  };
  race.order = rankKarts(karts);
  return race;
}

/** Rivals ease off a touch when far ahead of the player and push on when far behind. */
function setPace(race, kart) {
  if (kart === race.player) kart.pace = 1;
  else kart.pace = kart.racer.pace + Math.max(-0.075, Math.min(0.025, (race.player.progress - kart.progress) / 800));
}

function rescueIfStuck(kart, track, dt) {
  kart.slowFor = Math.abs(kart.speed) < 4 && kart.spin <= 0 && kart.rescue <= 0 ? kart.slowFor + dt : 0;
  if (kart.slowFor > 2.2) rescueKart(kart, track);
}

/** Advance one fixed step. `playerInput` null hands the player's kart to the autopilot. */
export function stepRace(race, playerInput, dt) {
  const { karts, track, events } = race;
  events.length = 0;
  race.clock += dt;
  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const now = Math.ceil(race.countdown);
    if (now < before && now >= 1 && now <= 3) events.push({ type: 'count', number: now });
    if (race.countdown > 0) return;
    race.phase = 'racing';
    events.push({ type: 'go' });
  }
  race.time += dt;
  for (const kart of karts) {
    const autopilot = kart !== race.player || playerInput === null || kart.finishTime !== null;
    const input = autopilot ? driveKart(race.drivers[kart.id], kart, race, dt) : playerInput;
    setPace(race, kart);
    if (input.useItem && kart.finishTime === null) useItem(race.items, kart, events);
    const s = stepKart(kart, input, dt, track, events);
    if (advanceProgress(kart, s, track.length)) {
      if (hasFinished(kart) && kart.finishTime === null) {
        kart.finishTime = race.time;
        events.push({ type: 'finish', kart });
      } else if (kart.finishTime === null) events.push({ type: 'lap', kart });
    }
    if (autopilot) rescueIfStuck(kart, track, dt);
  }
  bumpKarts(karts, events);
  pickUpBoxes(race.items, karts, dt, race.random, events);
  stepHazards(race.items, karts, track, dt, events);
  race.order = rankKarts(karts);
  if (race.player.finishTime !== null) race.phase = 'finished';
}
