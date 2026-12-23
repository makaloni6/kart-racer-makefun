// One kart: how it accelerates, steers, slides, flies, meets the fence, falls in the water and spins.
// The player and every rival run through the same stepKart with the same kind of input.
import { BOOST, DRIVE, RACERS, SPIN } from '../config.js';
import { VERGE } from '../track/harborTrack.js';
import { lapDistance, overGap } from '../track/shortcuts.js';
import { cancelDrift, driftTurnRate, updateDrift } from './drift.js';
import { startProgress } from './laps.js';

const WATER_LEVEL = -1.2;
const RESCUE_TIME = 1.3;

export function createKart(id, track, gridOffset, side) {
  const p = track.path.at(-gridOffset, side);
  const kart = {
    id,
    racer: RACERS[id],
    x: p.x, y: p.y, z: p.z,
    heading: p.heading,
    slip: 0, steer: 0,
    speed: 0, vy: 0, airborne: false, hop: 0,
    drift: 0, driftCharge: 0, driftHeld: false,
    boost: 0, storm: 0,
    spin: 0, spinsTaken: 0, shield: 0, bubble: false,
    item: null, roulette: 0,
    onRoute: null, index: 0, side, surface: 'road',
    rescue: 0, slowFor: 0, wrongWay: false,
    place: id + 1,
  };
  kart.index = track.path.index(Math.round((track.length - gridOffset) / track.path.spacing));
  startProgress(kart, gridOffset, track.length);
  return kart;
}

/** Work out which surface is under the kart, swapping between the circuit and a shortcut where they meet. */
function locate(kart, track) {
  const circuit = track.path;
  if (kart.onRoute) {
    const route = kart.onRoute;
    const on = route.path.project(kart.x, kart.z);
    const nearIndex = Math.round((on.s < route.path.length / 2 ? route.entryS : route.exitS) / circuit.spacing);
    const main = circuit.project(kart.x, kart.z, nearIndex, 16);
    if (Math.abs(main.side) < main.half && !overGap(route, on.s) && Math.hypot(kart.x - circuit.samples[main.index].x, kart.z - circuit.samples[main.index].z) < main.half + 2) {
      kart.onRoute = null;
      kart.index = main.index;
      return { ...main, lapS: main.s, surface: 'road', limit: main.half + VERGE, ground: main.y };
    }
    const gap = overGap(route, on.s);
    return { ...on, lapS: lapDistance(route, on.s, circuit), surface: route.surface, limit: route.half, ground: gap ? WATER_LEVEL - 4 : on.y };
  }
  const main = circuit.project(kart.x, kart.z, kart.index);
  kart.index = main.index;
  if (Math.abs(main.side) > main.half) {
    for (const route of track.shortcuts) {
      const on = route.path.project(kart.x, kart.z);
      if (Math.abs(on.side) < route.half && on.s > 2 && on.s < route.path.length - 2) {
        kart.onRoute = route;
        return { ...on, lapS: lapDistance(route, on.s, circuit), surface: route.surface, limit: route.half, ground: on.y };
      }
    }
  }
  return { ...main, lapS: main.s, surface: Math.abs(main.side) > main.half + 0.6 ? 'grass' : 'road', limit: main.half + VERGE, ground: main.y };
}

function topSpeedOn(kart, surface) {
  if (kart.storm > 0) return BOOST.topSpeed;
  if (kart.boost > 0) return surface === 'grass' ? BOOST.topSpeed * 0.75 : BOOST.topSpeed;
  const top = DRIVE.topSpeed * (kart.pace ?? 1);
  if (surface === 'grass') return DRIVE.offroadTop;
  if (surface === 'sand') return DRIVE.sandTop;
  return top;
}

function updateSpeed(kart, input, dt) {
  const top = topSpeedOn(kart, kart.surface);
  if (kart.boost > 0 || kart.storm > 0) {
    kart.speed = Math.min(top, kart.speed + BOOST.accel * dt);
    if (kart.speed > top) kart.speed = top;
  } else if (kart.speed > top) {
    kart.speed = Math.max(top, kart.speed - (kart.surface === 'road' ? DRIVE.coast * 1.8 : DRIVE.offroadDrag) * dt);
  } else if (input.throttle > 0) {
    const push = DRIVE.accel * (1.15 - 0.85 * Math.max(0, kart.speed) / top);
    kart.speed = Math.min(top, kart.speed + push * dt);
  } else if (!input.brake) {
    kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), DRIVE.coast * dt);
  }
  if (input.brake && kart.boost <= 0) {
    kart.speed = kart.speed > 0.5 ? kart.speed - DRIVE.brake * dt : Math.max(-DRIVE.reverseSpeed, kart.speed - DRIVE.accel * 0.6 * dt);
  }
}

function updateHeading(kart, input, dt) {
  kart.steer += (input.steer - kart.steer) * Math.min(1, dt * 11);
  const grip = Math.min(1, Math.abs(kart.speed) / 9) * Math.sign(kart.speed || 1);
  const rate = kart.drift !== 0 ? driftTurnRate(kart, kart.steer) : kart.steer * DRIVE.turnRate * (kart.boost > 0 ? 0.88 : 1);
  kart.heading += rate * grip * (kart.airborne ? 0.4 : 1) * dt;
  const wantSlip = kart.drift !== 0 ? kart.drift * (DRIVE.driftSlip + 0.12 * kart.steer * kart.drift) : kart.steer * 0.07;
  kart.slip += (wantSlip - kart.slip) * Math.min(1, dt * 8);
}

/** Keep the kart inside the fence, turning it along the rail so it scrapes past and never sticks. */
function meetFence(kart, place, events) {
  const over = Math.abs(place.side) - place.limit;
  if (over <= 0 || kart.airborne && kart.onRoute) return;
  const sign = Math.sign(place.side);
  kart.x += Math.sin(place.heading) * sign * over;
  kart.z -= Math.cos(place.heading) * sign * over;
  let angle = kart.heading - place.heading;
  angle = Math.atan2(Math.sin(angle), Math.cos(angle));
  const along = Math.abs(angle) < Math.PI / 2 ? 0 : Math.PI;
  const into = Math.sin(angle) * sign;
  if (into > 0) {
    const rail = place.heading + along;
    let turn = rail - kart.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    kart.heading += turn * 0.35;
    if (into > 0.25 && kart.speed > 12) events.push({ type: 'scrape', kart });
    kart.speed *= 1 - Math.min(0.25, into * 0.16);
    if (into > 0.5) cancelDrift(kart);
  }
}

function updateHeight(kart, ground, dt) {
  const rise = (ground - (kart.ground ?? ground)) / dt;
  kart.ground = ground;
  if (!kart.airborne) {
    if (ground < kart.y - 0.9) {
      kart.airborne = true;
    } else {
      kart.vy = Math.max(-14, Math.min(17, rise));
      kart.y = ground;
      return;
    }
  }
  kart.vy -= DRIVE.gravity * dt;
  kart.y += kart.vy * dt;
  // Too low to make the far edge: carry on down past it into the water.
  if (kart.y <= ground && kart.y > ground - 3) {
    kart.y = ground;
    kart.airborne = false;
    kart.vy = 0;
  }
}

/** Put a sunk or stuck kart back on the road, facing the right way. */
export function rescueKart(kart, track) {
  const route = kart.onRoute;
  const s = route ? route.entryS : kart.s;
  const p = track.path.at(s);
  Object.assign(kart, { x: p.x, z: p.z, y: p.y + 2.5, ground: p.y, heading: p.heading, speed: 0, vy: 0, slip: 0, airborne: true, onRoute: null, boost: 0, storm: 0, slowFor: 0 });
  kart.index = track.path.index(Math.round(s / track.path.spacing));
  kart.rescue = 0;
  kart.shield = SPIN.shield;
  cancelDrift(kart);
}

/** Knock the kart into exactly one full turn. Shields, bubbles and storm kites shrug it off. */
export function hitKart(kart, events, by = null) {
  if (kart.spin > 0 || kart.shield > 0 || kart.storm > 0 || kart.rescue > 0) return false;
  if (kart.bubble) {
    kart.bubble = false;
    kart.shield = 0.6;
    events.push({ type: 'pop', kart });
    return false;
  }
  kart.spin = SPIN.time;
  kart.spinsTaken += 1;
  kart.speed *= SPIN.keepSpeed;
  kart.boost = 0;
  cancelDrift(kart);
  events.push({ type: 'hit', kart, by });
  return true;
}

/** How far round the spin has turned the body: 0 to one whole turn, eased out. */
export function spinAngle(kart) {
  if (kart.spin <= 0) return 0;
  const t = 1 - kart.spin / SPIN.time;
  return Math.PI * 2 * (1 - (1 - t) ** 2);
}

export function stepKart(kart, input, dt, track, events) {
  for (const timer of ['boost', 'storm', 'shield', 'hop']) kart[timer] = Math.max(0, kart[timer] - dt);
  if (kart.rescue > 0) {
    kart.rescue -= dt;
    kart.y = Math.max(WATER_LEVEL - 1.5, kart.y - dt * 2);
    if (kart.rescue <= 0) rescueKart(kart, track);
    return kart.s;
  }
  let controls = input;
  if (kart.spin > 0) {
    kart.spin = Math.max(0, kart.spin - dt);
    if (kart.spin === 0) kart.shield = SPIN.shield;
    controls = { steer: 0, throttle: 0, brake: false, drift: false };
  }
  const tier = updateDrift(kart, controls, dt);
  if (tier > 0) events.push({ type: 'boost', kart, tier });
  updateSpeed(kart, controls, dt);
  updateHeading(kart, controls, dt);
  kart.x += Math.cos(kart.heading) * kart.speed * dt;
  kart.z += Math.sin(kart.heading) * kart.speed * dt;

  const place = locate(kart, track);
  kart.surface = place.surface;
  kart.side = place.side;
  meetFence(kart, place, events);
  updateHeight(kart, place.ground, dt);
  if (kart.y < WATER_LEVEL) {
    kart.rescue = RESCUE_TIME;
    kart.speed = 0;
    events.push({ type: 'splash', kart });
  }
  return place.lapS;
}
