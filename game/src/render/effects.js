// Sparks, flames, dust, splashes, skid marks, bubbles and warning rings: everything soft and short-lived.
import { DRIFT_TIERS } from '../config.js';
import { driftTier } from '../sim/drift.js';

const FLAT = 0;
const PUFF = 1;
const RING = 2;
const SHELL = 3;
const STAR = 4;
const MAX_SKIDS = 420;

export function createEffects() {
  let puffs = [];
  let skids = [];
  const lastTread = new Map();

  function puff(x, y, z, vx, vy, vz, size, grow, life, color, fall = 0) {
    puffs.push({ x, y, z, vx, vy, vz, size, grow, life, age: 0, color, fall });
  }
  const spread = (n) => (Math.random() - 0.5) * n;

  function trail(kart) {
    const angle = kart.heading + kart.slip;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (back, side) => [kart.x - cos * back - sin * side, kart.z - sin * back + cos * side];
    if (kart.rescue > 0) return;
    if (kart.boost > 0 || kart.storm > 0) {
      for (const side of [-0.3, 0.3]) {
        const [x, z] = at(1.7, side);
        puff(x, kart.y + 0.65, z, Math.cos(kart.heading) * kart.speed * 0.72 + spread(3), spread(2), Math.sin(kart.heading) * kart.speed * 0.72 + spread(3), 0.62, -1.6, 0.26, Math.random() < 0.5 ? [1, 0.55, 0.1, 0.95] : [1, 0.9, 0.35, 0.95]);
      }
    }
    if (kart.drift !== 0 && !kart.airborne) {
      const tier = driftTier(kart);
      const color = tier > 0 ? DRIFT_TIERS[tier - 1].color : [0.95, 0.95, 0.95];
      for (const side of [-0.85, 0.85]) {
        const [x, z] = at(1.0, side);
        if (tier > 0) for (let i = 0; i < 2; i += 1) puff(x, kart.y + 0.2, z, Math.cos(kart.heading) * kart.speed * 0.6 + spread(9), 2.5 + Math.random() * 5, Math.sin(kart.heading) * kart.speed * 0.6 + spread(9), 0.2, -0.3, 0.36, [...color, 1], 16);
        if (Math.random() < 0.45) puff(x, kart.y + 0.25, z, spread(2), 0.8, spread(2), 0.4, 1.7, 0.42, [0.95, 0.95, 0.95, 0.26]);
      }
    }
    if ((kart.surface === 'grass' || kart.surface === 'sand') && kart.speed > 8 && !kart.airborne && Math.random() < 0.6) {
      const [x, z] = at(1.2, spread(1.6));
      puff(x, kart.y + 0.3, z, spread(3), 2.4, spread(3), 0.5, 1.8, 0.6, kart.surface === 'sand' ? [0.95, 0.82, 0.55, 0.65] : [0.45, 0.62, 0.25, 0.6]);
    }
  }

  function layRubber(kart) {
    if ((kart.drift === 0 && kart.spin <= 0) || kart.airborne || kart.surface !== 'road') {
      lastTread.delete(kart);
      return;
    }
    const angle = kart.heading + kart.slip;
    const spots = [-0.85, 0.85].map((side) => [kart.x - Math.cos(angle) - Math.sin(angle) * side, kart.y + 0.07, kart.z - Math.sin(angle) + Math.cos(angle) * side]);
    const last = lastTread.get(kart);
    if (last && Math.hypot(last[0][0] - spots[0][0], last[0][2] - spots[0][2]) < 1) return;
    if (last) for (let i = 0; i < 2; i += 1) skids.push([last[i], spots[i]]);
    if (skids.length > MAX_SKIDS) skids = skids.slice(-MAX_SKIDS);
    lastTread.set(kart, spots);
  }

  function burst(x, y, z, colors, count, speed, size) {
    for (let i = 0; i < count; i += 1) puff(x, y + 0.8, z, spread(speed), Math.random() * speed * 0.7, spread(speed), size, -size * 0.6, 0.55 + Math.random() * 0.4, colors[i % colors.length], 18);
  }

  function react(event) {
    const k = event.kart;
    if (event.type === 'crate') burst(event.x, event.y, event.z, [[0.3, 0.8, 1, 1], [1, 0.88, 0.3, 1], [1, 1, 1, 1]], 22, 15, 0.34);
    if (event.type === 'hit') burst(k.x, k.y + 0.6, k.z, [[1, 0.9, 0.3, 1], [1, 0.4, 0.25, 1], [1, 1, 1, 1]], 20, 15, 0.3);
    if (event.type === 'burst') puff(event.x, event.y + 1.5, event.z, 0, 0, 0, 1, 8, 0.28, [1, 0.95, 0.7, 0.85]);
    if (event.type === 'pop') burst(k.x, k.y + 0.6, k.z, [[0.6, 1, 0.9, 1]], 18, 12, 0.3);
    if (event.type === 'splash') burst(k.x, 0, k.z, [[0.85, 0.97, 1, 1], [0.4, 0.8, 0.95, 1]], 50, 20, 0.7);
    if (event.type === 'finish') for (let i = 0; i < 90; i += 1) puff(k.x + spread(14), k.y + 6 + Math.random() * 6, k.z + spread(14), spread(6), 1 + Math.random() * 4, spread(6), 0.26, 0, 2.6, [[1, 0.3, 0.3, 1], [1, 0.85, 0.2, 1], [0.3, 0.75, 1, 1], [0.4, 0.95, 0.5, 1]][i % 4], 5);
  }

  function step(race, dt) {
    for (const event of race.events) react(event);
    for (const kart of race.karts) {
      trail(kart);
      layRubber(kart);
    }
    for (const p of puffs) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= p.fall * dt;
      p.size = Math.max(0.02, p.size + p.grow * dt);
    }
    puffs = puffs.filter((p) => p.age < p.life);
  }

  /** The frame's translucent quads, ground marks first and then everything facing the camera, far to near. */
  function quads(race, camera) {
    const out = [];
    const push = (p, shape, c) => out.push(p[0], p[1], p[2], shape[0], shape[1], shape[2], c[0], c[1], c[2], c[3]);
    const quad = (corners, kind, color) => {
      const uv = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) push(corners[i], [...uv[i], kind], color);
    };
    for (const [a, b] of skids) {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const len = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [(-dz / len) * 0.17, (dx / len) * 0.17];
      quad([[a[0] - nx, a[1], a[2] - nz], [a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz]], FLAT, [0.05, 0.05, 0.07, 0.5]);
    }
    const ring = (x, y, z, r, color) => quad([[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], RING, color);
    const pulse = 1 + 0.18 * Math.sin(race.clock * 14);
    for (const top of race.items.tops) ring(top.x, top.y + 0.12, top.z, 2.3 * pulse, [1, 0.3, 0.2, 0.95]);
    for (const jelly of race.items.jellies) ring(jelly.x, jelly.y + 0.12, jelly.z, 2.1 * pulse, [0.85, 0.5, 1, 0.9]);
    const { right, up, eye } = camera;
    const face = (x, y, z, size, kind, color) => {
      const corner = (a, b) => [x + (right[0] * a + up[0] * b) * size, y + (right[1] * a + up[1] * b) * size, z + (right[2] * a + up[2] * b) * size];
      quad([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], kind, color);
    };
    const sprites = puffs.map((p) => ({ ...p, kind: PUFF, tone: [p.color[0], p.color[1], p.color[2], p.color[3] * Math.min(1, (1 - p.age / p.life) * 1.8)] }));
    for (const kart of race.karts) if (kart.bubble && kart.rescue <= 0) sprites.push({ x: kart.x, y: kart.y + 1.1, z: kart.z, size: 2.15, kind: SHELL, tone: [0.55, 1, 0.92, 0.85] });
    // Three stars circle the head of anyone mid-spin.
    for (const kart of race.karts) {
      if (kart.spin <= 0) continue;
      for (let i = 0; i < 3; i += 1) {
        const a = race.clock * 9 + (i * Math.PI * 2) / 3;
        sprites.push({ x: kart.x + Math.cos(a) * 1.3, y: kart.y + 2.6, z: kart.z + Math.sin(a) * 1.3, size: 0.42, kind: STAR, tone: [1, 0.88, 0.2, 1] });
      }
    }
    for (const p of sprites) p.away = (p.x - eye[0]) ** 2 + (p.y - eye[1]) ** 2 + (p.z - eye[2]) ** 2;
    sprites.sort((a, b) => b.away - a.away);
    for (const p of sprites) if (p.away > 4) face(p.x, p.y, p.z, p.size, p.kind, p.tone);
    return out;
  }

  return { step, quads };
}
