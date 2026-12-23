// The screenshot scenes behind ?shot=NAME&seed=N. Each one races the real rules forward with the autopilot
// at the wheel and stops on a frame of that race, so nothing is posed.
import { RACE, STEP } from './config.js';
import { driftTier } from './sim/drift.js';

const LIMIT = 60 * 200;

/** Scenes picked out by race time (&t=) on the seed they were found on; the others stop on their own moment. */
const SCENES = {
  moment: (race, time) => race.phase === 'racing' && race.time >= time,
  grid: (race) => race.countdown < 1.72,
  finish: (race) => race.player.finishTime !== null && race.time > race.player.finishTime + 2.4,
};

export function stageShot(name, game) {
  const scene = SCENES[name];
  if (!scene) return 'unknown scene';
  const query = new URLSearchParams(window.location.search);
  const first = Number(query.get('seed')) || 1;
  const time = Number(query.get('t'));
  game.autopilot();
  const race = game.createRace(first);
  for (let i = 0; i < LIMIT; i += 1) {
    game.step();
    game.tick(STEP);
    if (scene(race, time)) {
      if (name === 'finish') game.showResults();
      return `seed ${first}, ${race.time.toFixed(2)} s, lap ${race.player.lap} of ${RACE.laps}, place ${race.player.place}`;
    }
  }
  return 'scene never came up';
}
