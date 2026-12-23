// The rival driver: reads the racing line ahead, brakes for what it cannot turn, drifts long bends,
// steps around jellies and decides when an item is worth using. It returns the same input a player gives.
import { DRIVE } from '../config.js';
import { driftTier } from './drift.js';
import { overGap } from '../track/shortcuts.js';

/** Drivers who go for Lagoon Leap when they hold the boost to clear it: the autopilot, Tansy and Moth. */
const DARING = new Set([0, 2, 4]);

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createDriver(kart, random) {
  return { lane: kart.racer.lane, wobble: random() * 6, itemWait: 0, input: { steer: 0, throttle: 1, brake: false, drift: false, useItem: false } };
}

function laneOffset(driver, kart, sample, line, clock) {
  const room = sample.half - 2.2;
  const wander = Math.sin(clock * 0.7 + driver.wobble) * 0.5;
  return Math.max(-room, Math.min(room, line + driver.lane * 3.2 + wander));
}

/** Slide aside when a jelly or a slower kart sits on the chosen lane. */
function avoid(kart, side, race) {
  let shift = 0;
  const cos = Math.cos(kart.heading);
  const sin = Math.sin(kart.heading);
  const consider = (x, z, reach, width) => {
    const dx = x - kart.x;
    const dz = z - kart.z;
    const ahead = dx * cos + dz * sin;
    const across = -dx * sin + dz * cos;
    if (ahead > 0 && ahead < reach && Math.abs(across) < width) shift += across > 0 ? -(width - across) : width + across;
  };
  for (const jelly of race.items.jellies) consider(jelly.x, jelly.z, 26, 2.8);
  for (const other of race.karts) if (other !== kart && other.speed < kart.speed - 1) consider(other.x, other.z, 11, 2.4);
  return side + Math.max(-4, Math.min(4, shift));
}

function wantsItem(driver, kart, race, bendAhead, dt) {
  if (kart.item === null) {
    driver.itemWait = (kart === race.player ? 3.5 : 0.8) + driver.wobble * 0.3;
    return false;
  }
  driver.itemWait -= dt;
  if (driver.itemWait > 0) return false;
  if (kart.item === 'gust' || kart.item === 'storm') return bendAhead < 0.018;
  if (kart.item === 'top') return race.karts.some((other) => other !== kart && other.progress > kart.progress + 6 && other.progress < kart.progress + 50);
  if (kart.item === 'jelly') return race.karts.some((other) => other !== kart && other.progress < kart.progress - 3 && other.progress > kart.progress - 22);
  return true;
}

/** Steer along a shortcut, saving the boost for the run-up to the gap. */
function driveRoute(input, kart, route) {
  const here = route.path.project(kart.x, kart.z);
  const goal = route.path.at(here.s + 9);
  const error = wrapAngle(Math.atan2(goal.z - kart.z, goal.x - kart.x) - kart.heading);
  Object.assign(input, { steer: Math.max(-1, Math.min(1, error * 4)), throttle: 1, brake: false, drift: false });
  input.useItem = !overGap(route, here.s) && (kart.item === 'gust' || kart.item === 'storm');
  return input;
}

function fancies(kart, race) {
  if (!DARING.has(kart.id) || !(kart.item === 'gust' || kart.item === 'storm' || kart.storm > 1.5)) return null;
  const leap = race.track.shortcuts[0];
  const ahead = leap.entryS - kart.s;
  return ahead > -14 && ahead < 5 ? leap : null;
}

export function driveKart(driver, kart, race, dt) {
  const { track, clock } = race;
  const route = kart.onRoute ?? fancies(kart, race);
  if (route) return driveRoute(driver.input, kart, route);
  const { path, line, lineBend } = track;
  const input = driver.input;
  const speed = Math.max(6, kart.speed);
  const look = 6 + speed * 0.34;
  const aimIndex = path.index(Math.round((kart.s + look) / path.spacing));
  const sample = path.samples[aimIndex];
  const side = Math.max(-sample.half + 1.6, Math.min(sample.half - 1.6, avoid(kart, laneOffset(driver, kart, sample, line[aimIndex], clock), race)));
  const goalX = sample.x - sample.tz * side;
  const goalZ = sample.z + sample.tx * side;
  const error = wrapAngle(Math.atan2(goalZ - kart.z, goalX - kart.x) - kart.heading);
  const wantRate = (2 * speed * Math.sin(error)) / Math.hypot(goalX - kart.x, goalZ - kart.z);

  // The tightest bend within braking distance sets the speed.
  let tight = 0;
  let longBend = 0;
  const reach = Math.ceil((8 + (speed * speed) / (2 * DRIVE.brake)) / path.spacing);
  for (let i = 0; i <= reach; i += 1) tight = Math.max(tight, Math.abs(lineBend[path.index(kart.index + i)]));
  for (let i = 2; i < 22; i += 1) longBend += lineBend[path.index(kart.index + i)] * path.spacing;
  const canDrift = speed > DRIVE.driftMinSpeed + 2;
  const maxRate = canDrift ? DRIVE.driftTurn + DRIVE.driftSteer * 0.55 : DRIVE.turnRate;
  const safe = maxRate / Math.max(0.001, tight);

  if (kart.drift !== 0) {
    input.steer = Math.max(-1, Math.min(1, (wantRate - kart.drift * DRIVE.driftTurn) / DRIVE.driftSteer));
    const straightening = longBend * kart.drift < 0.25 || wantRate * kart.drift < 0.3;
    input.drift = !(straightening && (driftTier(kart) > 0 || wantRate * kart.drift < 0.35));
  } else {
    input.steer = Math.max(-1, Math.min(1, wantRate / DRIVE.turnRate));
    input.drift = canDrift && Math.abs(longBend) > 0.75 && wantRate * Math.sign(longBend) > 0.55 && kart.surface === 'road';
  }
  input.brake = kart.speed > safe * 1.05 + 1;
  input.throttle = kart.speed < safe ? 1 : 0;
  input.useItem = wantsItem(driver, kart, race, tight, dt);
  return input;
}
