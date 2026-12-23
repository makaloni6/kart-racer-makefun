// Turns the state of a race into the list of things to draw this frame.
import { ITEM_BOX, RACERS } from '../config.js';
import { spinAngle } from '../sim/kart.js';
import { createRandom } from '../sim/race.js';
import { createEffects } from './effects.js';
import { crate, jelly, kartBody, kite, spinTop, wheel } from './kartModels.js';
import { lookAt, multiply, orthographic, place } from './matrix.js';
import { buildScenery } from './scenery.js';
import { buildTrackMesh, buildWater, createGroundHeight } from './trackMesh.js';

const SUN = [0.42, 0.72, 0.55];
const AXLES = [[1.05, 0.38, -0.86, false], [1.05, 0.38, 0.86, false], [-0.95, 0.45, -0.88, true], [-0.95, 0.45, 0.88, true]];
const KITE_COLORS = [[[1, 0.3, 0.25], [1, 0.85, 0.2]], [[0.2, 0.55, 1], [0.95, 0.95, 1]], [[0.65, 0.35, 0.95], [1, 0.6, 0.8]], [[0.2, 0.8, 0.5], [1, 0.95, 0.4]]];

export function createScene(graphics, track) {
  const random = createRandom(77);
  const height = createGroundHeight(track);
  const identity = place(0, 0, 0);
  const still = [
    { mesh: graphics.mesh(buildTrackMesh(track, height)), model: identity },
    { mesh: graphics.mesh(buildScenery(track, height, random)), model: identity },
    { mesh: graphics.mesh(buildWater()), model: identity, shadeless: true },
  ];
  const bodies = new Map([...new Set(RACERS.map((r) => r.hat))].map((hat) => [hat, graphics.mesh(kartBody(hat))]));
  const wheels = { front: graphics.mesh(wheel(false)), rear: graphics.mesh(wheel(true)) };
  const props = { crate: graphics.mesh(crate()), top: graphics.mesh(spinTop()), jelly: graphics.mesh(jelly()) };
  const kites = KITE_COLORS.map(([a, b]) => graphics.mesh(kite(a, b)));
  const flock = Array.from({ length: 26 }, (_, i) => ({ x: (random() - 0.5) * 330, y: 24 + random() * 26, z: -130 + random() * 270, turn: random() * 6, mesh: kites[i % 4], size: 1.3 + random() * 1.5 }));
  const effects = createEffects();
  const rolls = new Map();

  function kartParts(kart, time, dt, solids) {
    if (kart.rescue > 0 && kart.y < -2.4) return;
    const angle = kart.heading + kart.slip + spinAngle(kart);
    const hop = kart.hop > 0 ? Math.sin((kart.hop / 0.22) * Math.PI) * 0.45 : 0;
    const pitch = kart.airborne ? Math.max(-0.25, Math.min(0.3, kart.vy * 0.02)) : Math.atan2(kart.vy ?? 0, Math.max(12, Math.abs(kart.speed)));
    const roll = kart.drift * 0.1 + kart.steer * 0.04;
    const body = place(kart.x, kart.y + hop + (kart.storm > 0 ? 0.5 + Math.sin(time * 7) * 0.15 : 0), kart.z, angle, pitch, roll);
    const flash = kart.shield > 0 && kart.spin <= 0 && Math.floor(time * 12) % 2 === 0 ? 0.55 : 0;
    solids.push({ mesh: bodies.get(kart.racer.hat), model: body, tint: kart.racer.color, flash });
    const turned = (rolls.get(kart) ?? 0) - (kart.speed * dt) / 0.42;
    rolls.set(kart, turned);
    for (const [x, y, z, rear] of AXLES) {
      const steer = rear ? 0 : kart.steer * 0.42 - kart.slip * 0.7;
      const hub = multiply(place(x, y, z, steer), rollAboutAxle(turned));
      solids.push({ mesh: rear ? wheels.rear : wheels.front, model: multiply(body, hub), flash });
    }
    if (kart.storm > 0) solids.push({ mesh: kites[0], model: place(kart.x + Math.cos(kart.heading) * 5.5, kart.y + 5.4 + Math.sin(time * 5) * 0.4, kart.z + Math.sin(kart.heading) * 5.5, kart.heading, 0.35, 0, 1.25) });
  }

  function rollAboutAxle(angle) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  function draw(race, camera, time, dt) {
    const solids = [...still];
    for (const kart of race.karts) kartParts(kart, time, dt, solids);
    for (const box of race.items.boxes) {
      const grow = box.wait > 0 ? Math.max(0, 1 - box.wait / (ITEM_BOX.respawn * 0.12)) : 1;
      if (grow > 0) solids.push({ mesh: props.crate, model: place(box.x, box.y + 1.45 + Math.sin(time * 2.4 + box.x) * 0.16, box.z, time * 1.1 + box.z, 0, 0, grow * 1.2) });
    }
    for (const top of race.items.tops) solids.push({ mesh: props.top, model: place(top.x, top.y + 0.1, top.z, time * 22, 0.12, 0, 1.15) });
    for (const drop of race.items.jellies) solids.push({ mesh: props.jelly, model: place(drop.x, drop.y + Math.abs(Math.sin(time * 4)) * 0.12, drop.z, drop.owner.heading + 3) });
    for (const k of flock) solids.push({ mesh: k.mesh, shadeless: true, model: place(k.x + Math.sin(time * 0.4 + k.turn) * 4, k.y + Math.sin(time * 0.7 + k.turn) * 1.6, k.z, k.turn + Math.sin(time * 0.5 + k.turn) * 0.4, 0.75, Math.sin(time + k.turn) * 0.3, k.size) });

    // The sun's box follows what the camera looks at.
    const focus = [camera.eye[0] + camera.forward[0] * 42, race.player.y, camera.eye[2] + camera.forward[2] * 42];
    const snapped = focus.map((v) => Math.round(v / 2) * 2);
    const sunEye = snapped.map((v, i) => v + SUN[i] * 160);
    const sunView = multiply(orthographic(66, 20, 320), lookAt(sunEye, snapped).view);
    const length = Math.hypot(...SUN);
    graphics.draw({ camera, sunView, sunDir: SUN.map((v) => v / length), solids, softQuads: effects.quads(race, camera), time });
  }

  return { draw, step: effects.step };
}
