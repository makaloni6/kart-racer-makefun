// Item crates and the five things inside them. The further back a kart is, the stronger its draw.
import { ITEM_BOX } from '../config.js';
import { giveBoost } from './drift.js';
import { hitKart } from './kart.js';

const TOP_SPEED = 58;
const TOP_LIFE = 4.5;

/** Draw weights [gust, top, jelly, bubble, storm] for the leader, the pack and the tail. */
const DRAWS = {
  leader: [1, 0.6, 4, 3.4, 0],
  pack: [3, 4, 1.4, 1.4, 0.35],
  tail: [3, 3.4, 0.2, 0.4, 3.2],
};
const KINDS = ['gust', 'top', 'jelly', 'bubble', 'storm'];

export function createItems(track) {
  return { boxes: track.itemSpots.map((spot) => ({ ...spot, wait: 0 })), tops: [], jellies: [] };
}

export function drawItem(place, count, random) {
  const share = (place - 1) / (count - 1);
  const weights = share < 0.2 ? DRAWS.leader : share < 0.65 ? DRAWS.pack : DRAWS.tail;
  let roll = random() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < KINDS.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return KINDS[i];
  }
  return KINDS[0];
}

export function pickUpBoxes(items, karts, dt, random, events) {
  for (const box of items.boxes) {
    if (box.wait > 0) {
      box.wait -= dt;
      continue;
    }
    for (const kart of karts) {
      if (Math.hypot(kart.x - box.x, kart.z - box.z) > ITEM_BOX.radius || Math.abs(kart.y - box.y) > 2.5) continue;
      box.wait = ITEM_BOX.respawn;
      events.push({ type: 'crate', kart, x: box.x, y: box.y, z: box.z });
      if (kart.item === null && kart.roulette <= 0) {
        kart.roulette = ITEM_BOX.roulette;
        kart.pending = drawItem(kart.place, karts.length, random);
      }
      break;
    }
  }
  for (const kart of karts) {
    if (kart.roulette <= 0) continue;
    kart.roulette -= dt;
    if (kart.roulette <= 0) {
      kart.item = kart.pending;
      events.push({ type: 'ready', kart });
    }
  }
}

export function useItem(items, kart, events) {
  if (kart.item === null || kart.spin > 0 || kart.rescue > 0) return false;
  const kind = kart.item;
  const cos = Math.cos(kart.heading);
  const sin = Math.sin(kart.heading);
  if (kind === 'gust') giveBoost(kart, 1.6);
  else if (kind === 'bubble') kart.bubble = true;
  else if (kind === 'storm') {
    kart.storm = 3.6;
    kart.driftCharge = 0;
  } else if (kind === 'jelly') items.jellies.push({ x: kart.x - cos * 3.4, z: kart.z - sin * 3.4, y: kart.ground ?? kart.y, owner: kart, age: 0 });
  else if (kart.onRoute) return false;
  else items.tops.push({ x: kart.x + cos * 3, z: kart.z + sin * 3, y: kart.y, heading: kart.heading, index: kart.index, owner: kart, target: null, age: 0 });
  kart.item = null;
  events.push({ type: 'use', kart, kind });
  return true;
}

function nextAhead(top, karts) {
  let best = null;
  let bestGap = 70;
  for (const kart of karts) {
    if (kart === top.owner || kart.spin > 0 || kart.rescue > 0) continue;
    const dx = kart.x - top.x;
    const dz = kart.z - top.z;
    const ahead = dx * Math.cos(top.heading) + dz * Math.sin(top.heading);
    const gap = Math.hypot(dx, dz);
    if (ahead > 0 && gap < bestGap && kart.progress > top.owner.progress) {
      best = kart;
      bestGap = gap;
    }
  }
  return best;
}

function stepTop(top, karts, track, dt) {
  const here = track.path.project(top.x, top.z, top.index, 14);
  top.index = here.index;
  top.y = here.y;
  top.target = nextAhead(top, karts);
  const close = top.target && Math.hypot(top.target.x - top.x, top.target.z - top.z) < 22;
  const guide = track.path.at(here.s + 12, Math.max(-here.half + 2, Math.min(here.half - 2, here.side * 0.9)));
  const goal = close ? top.target : guide;
  let turn = Math.atan2(goal.z - top.z, goal.x - top.x) - top.heading;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  top.heading += Math.max(-6 * dt, Math.min(6 * dt, turn));
  top.x += Math.cos(top.heading) * TOP_SPEED * dt;
  top.z += Math.sin(top.heading) * TOP_SPEED * dt;
  top.age += dt;
}

/** Fly the tops, leave the jellies lying, and spin whoever touches either. */
export function stepHazards(items, karts, track, dt, events) {
  for (const top of items.tops) stepTop(top, karts, track, dt);
  for (const jelly of items.jellies) jelly.age += dt;
  const strike = (hazard, reach) => {
    for (const kart of karts) {
      if (kart === hazard.owner && hazard.age < 1) continue;
      if (kart.rescue > 0 || Math.abs(kart.y - hazard.y) > 2.2) continue;
      if (Math.hypot(kart.x - hazard.x, kart.z - hazard.z) > reach) continue;
      hitKart(kart, events, hazard.owner);
      events.push({ type: 'burst', x: hazard.x, y: hazard.y, z: hazard.z, kart });
      return true;
    }
    return false;
  };
  items.tops = items.tops.filter((top) => top.age < TOP_LIFE && !strike(top, 2));
  items.jellies = items.jellies.filter((jelly) => jelly.age < 40 && !strike(jelly, 1.9));
}
