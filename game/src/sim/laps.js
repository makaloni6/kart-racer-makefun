// Lap counting and race order. A kart's progress is the net distance it has driven forward around
// the lap, so reversing over the line takes the lap away again and weaving across it earns nothing.
import { RACE } from '../config.js';

export function startProgress(kart, offset, length) {
  kart.progress = -offset;
  kart.s = length - offset;
  kart.lap = 1;
  kart.bestProgress = -offset;
  kart.finishTime = null;
}

/** Move the kart's progress to its new place on the lap. Returns true when a new lap begins. */
export function advanceProgress(kart, s, length) {
  let delta = s - kart.s;
  if (delta > length / 2) delta -= length;
  if (delta < -length / 2) delta += length;
  kart.s = s;
  kart.progress += delta;
  kart.wrongWay = kart.progress < kart.bestProgress - 12;
  if (kart.progress > kart.bestProgress) kart.bestProgress = kart.progress;
  const lap = Math.floor(kart.bestProgress / length) + 1;
  if (lap <= kart.lap) return false;
  kart.lap = lap;
  return true;
}

export function hasFinished(kart) {
  return kart.lap > RACE.laps;
}

/** First to last: finishers by time, then everyone still racing by progress. */
export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finishTime !== null || b.finishTime !== null) return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    return b.progress - a.progress;
  });
  order.forEach((kart, index) => {
    kart.place = index + 1;
  });
  return order;
}
