// Whole races without a browser: node --test tests/
import assert from 'node:assert/strict';
import test from 'node:test';
import { RACE, SPIN, STEP } from '../game/src/config.js';
import { createRace, stepRace } from '../game/src/sim/race.js';
import { hitKart, spinAngle } from '../game/src/sim/kart.js';
import { giveBoost } from '../game/src/sim/drift.js';
import { createTrack } from '../game/src/track/harborTrack.js';
import { createKeyDriver } from './keyDriver.mjs';

const track = createTrack();
const idle = { steer: 0, throttle: 0, brake: false, drift: false, useItem: false };

function startedRace(seed = 1) {
  const race = createRace(track, seed);
  while (race.phase === 'countdown') stepRace(race, idle, STEP);
  return race;
}

/** Place a kart alone on a shortcut's entry, facing along it. */
function enterRoute(race, route, along = 24) {
  const kart = race.player;
  const p = route.path.at(along);
  Object.assign(kart, { x: p.x, z: p.z, y: p.y, ground: p.y, heading: p.heading, onRoute: route, speed: 34, s: route.entryS, airborne: false });
  kart.progress = kart.bestProgress = route.entryS;
  for (const other of race.karts) if (other !== kart) other.rescue = 1e9;
}

const followRoute = (kart, route) => {
  const here = route.path.project(kart.x, kart.z);
  const goal = route.path.at(here.s + 9);
  const turn = Math.atan2(goal.z - kart.z, goal.x - kart.x) - kart.heading;
  return { ...idle, throttle: 1, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 4)) };
};

test('every kart finishes three laps, on several seeds', () => {
  const places = [];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const race = startedRace(seed);
    while (race.karts.some((k) => k.finishTime === null) && race.time < 260) stepRace(race, null, STEP);
    const times = race.order.map((k) => `${k.racer.name} ${k.finishTime?.toFixed(1)}`);
    places.push(race.player.place);
    console.log(`seed ${seed}: lap ${track.length.toFixed(0)} m, player ${race.player.place}; ${times.join(', ')}`);
    assert.ok(race.karts.every((k) => k.finishTime !== null && k.lap === RACE.laps + 1));
    race.order.forEach((k, i) => assert.equal(k.place, i + 1));
  }
  assert.ok(places.includes(1), 'the autopilot can win from the back of the grid');
});

test('reversing over the line and driving forward again earns no lap', () => {
  const race = startedRace();
  for (const other of race.karts) if (other !== race.player) other.rescue = 1e9;
  for (let i = 0; i < 60 * 12; i += 1) stepRace(race, { ...idle, brake: true }, STEP);
  assert.ok(race.player.progress < -40);
  assert.equal(race.player.lap, 1);
  assert.ok(race.player.wrongWay);
  for (let i = 0; i < 60 * 9; i += 1) stepRace(race, { ...idle, throttle: 1 }, STEP);
  assert.equal(race.player.lap, 1);
});

test('a hit spins a kart exactly once, then shields it; a bubble absorbs one hit', () => {
  const race = startedRace();
  const kart = race.player;
  const events = [];
  assert.equal(hitKart(kart, events), true);
  assert.equal(hitKart(kart, events), false);
  let turned = 0;
  let last = 0;
  for (let i = 0; i < 60 * SPIN.time + 2; i += 1) {
    stepRace(race, idle, STEP);
    const angle = spinAngle(kart);
    if (angle > last) turned += angle - last;
    last = angle;
  }
  assert.ok(Math.abs(turned - Math.PI * 2) < 0.05);
  assert.ok(kart.shield > 0);
  assert.equal(hitKart(kart, events), false);
  assert.equal(kart.spinsTaken, 1);
  kart.shield = 0;
  kart.bubble = true;
  assert.equal(hitKart(kart, events), false);
  assert.equal(kart.bubble, false);
});

test('Lagoon Leap needs a boost: without one the kart sinks, with one it lands', () => {
  const [leap] = track.shortcuts;
  for (const boosted of [false, true]) {
    const race = startedRace();
    enterRoute(race, leap);
    let splashed = false;
    let landed = false;
    for (let i = 0; i < 60 * 5 && !splashed && !landed; i += 1) {
      if (boosted) giveBoost(race.player, 0.3);
      stepRace(race, followRoute(race.player, leap), STEP);
      splashed = race.events.some((e) => e.type === 'splash');
      landed = race.player.onRoute === null;
    }
    assert.equal(splashed, !boosted);
    assert.equal(landed, boosted);
    assert.equal(race.player.lap, 1);
  }
});

test('Lighthouse Cut rejoins the circuit without skipping progress', () => {
  const route = track.shortcuts[1];
  const race = startedRace();
  enterRoute(race, route);
  let biggest = 0;
  let last = race.player.progress;
  for (let i = 0; i < 60 * 8 && race.player.onRoute; i += 1) {
    stepRace(race, followRoute(race.player, route), STEP);
    if (i > 2) biggest = Math.max(biggest, race.player.progress - last);
    last = race.player.progress;
  }
  assert.equal(race.player.onRoute, null);
  assert.ok(biggest < 14, `largest jump ${biggest}`);
  assert.ok(race.player.progress < track.length);
});

test('drifting a bend pays spark boosts on release, on every tier', () => {
  const race = startedRace(3);
  const paid = [0, 0, 0];
  while (race.time < 80) {
    stepRace(race, null, STEP);
    for (const e of race.events) if (e.type === 'boost') paid[e.tier] += 1;
  }
  console.log(`drift boosts paid in 80 s: tier 1 x${paid[1]}, tier 2 x${paid[2]}`);
  assert.ok(paid[1] > 5 && paid[2] > 5);
});

test('a person at the keyboard can win, and learning to drift is what gets them there', () => {
  const places = [0, 1].map((skill) => {
    const result = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const race = startedRace(seed);
      const keys = createKeyDriver(skill);
      while (race.player.finishTime === null && race.time < 200) stepRace(race, keys(race), STEP);
      result.push(race.player.place);
    }
    return result;
  });
  console.log(`keyboard driver places: steering only ${places[0].join(' ')}; with drifts and items ${places[1].join(' ')}`);
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  assert.ok(places[1].includes(1));
  assert.ok(mean(places[1]) < mean(places[0]) - 1.5);
});
