// The circuit and the land it sits on: asphalt, kerbs, verge, fences, start line, shortcuts, ground and water.
import { VERGE } from '../track/harborTrack.js';
import { overGap } from '../track/shortcuts.js';
import { ASPHALT, GLOW, GROUND, PLAIN, Shape, WATER } from './shapes.js';

const ROAD = [0.31, 0.33, 0.39];
const RED = [0.93, 0.16, 0.14];
const WHITE = [0.97, 0.96, 0.92];
const GRASS = [0.34, 0.62, 0.24];
const SAND = [0.95, 0.8, 0.5];
const PLANK = [0.72, 0.48, 0.27];
const CELL = 5;
const WATERS = [
  { x: 0, z: 50, rx: 104, rz: 38 },
  { x: -16, z: -100, rx: 30, rz: 62 },
];

const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A point on sample `p`, `side` metres right of centre and `lift` metres up. */
const edge = (p, side, lift = 0) => [p.x - p.tz * side, p.y + lift, p.z + p.tx * side];

function strip(shape, a, b, from, to, lift, color, mat) {
  shape.quad(edge(a, from, lift), edge(b, from, lift), edge(b, to, lift), edge(a, to, lift), color, mat);
}

function onShortcut(track, x, z) {
  return track.shortcuts.some((route) => {
    const on = route.path.project(x, z);
    return Math.abs(on.side) < route.half + 1.4 && on.s > 1 && on.s < route.path.length - 1;
  });
}

function buildRoad(shape, path) {
  const list = path.samples;
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    const b = list[path.index(i + 1)];
    strip(shape, a, b, -a.half, a.half, 0, ROAD, ASPHALT);
    for (const sign of [-1, 1]) {
      const h = a.half * sign;
      strip(shape, a, b, h, h + 1.3 * sign, 0.06, i % 2 ? RED : WHITE, PLAIN);
      strip(shape, a, b, h - 0.55 * sign, h - 0.3 * sign, 0.03, WHITE, PLAIN);
      strip(shape, a, b, h + 1.3 * sign, h + (VERGE + 1.4) * sign, -0.02, GRASS, GROUND);
      // The bank under the verge, so the road never floats above the ground.
      shape.quad(edge(a, h + (VERGE + 1.4) * sign, -0.02), edge(b, h + (VERGE + 1.4) * sign, -0.02), edge(b, h + (VERGE + 7) * sign, -4), edge(a, h + (VERGE + 7) * sign, -4), GRASS, GROUND);
    }
    if (i % 5 < 2) strip(shape, a, b, -0.14, 0.14, 0.03, [0.86, 0.86, 0.8], PLAIN);
    // Yellow chevrons painted on the way into tight bends.
    if (Math.abs(b.bend) > 0.024 && i % 4 === 0) {
      for (const offset of [-3, 3]) {
        const [tip, l, r] = [edge(b, offset, 0.04), edge(a, offset - 1.2, 0.04), edge(a, offset + 1.2, 0.04)];
        shape.tri(tip, l, r, [0.98, 0.78, 0.15], PLAIN);
      }
    }
  }
}

function buildFences(shape, track) {
  const { path } = track;
  for (let i = 0; i < path.samples.length; i += 2) {
    const a = path.samples[i];
    const b = path.samples[path.index(i + 2)];
    for (const sign of [-1, 1]) {
      const side = (a.half + VERGE + 0.4) * sign;
      const post = edge(a, side);
      const next = edge(b, (b.half + VERGE + 0.4) * sign);
      if (onShortcut(track, post[0], post[2]) || onShortcut(track, next[0], next[2])) continue;
      shape.box(post[0], post[1] - 0.6, post[2], 0.24, 1.9, 0.24, WHITE);
      const tone = Math.floor(i / 6) % 2 ? RED : WHITE;
      for (const h of [0.45, 0.95]) shape.quad([post[0], post[1] + h, post[2]], [next[0], next[1] + h, next[2]], [next[0], next[1] + h + 0.3, next[2]], [post[0], post[1] + h + 0.3, post[2]], tone);
      // Outside a tight bend: a wall of arrow boards.
      if (Math.abs(a.bend) > 0.03 && Math.sign(a.bend) !== sign && i % 4 === 0) {
        const mid = [(post[0] + next[0]) / 2, a.y + 1.3, (post[2] + next[2]) / 2];
        shape.within(mid[0], mid[1], mid[2], Math.atan2(a.tz, a.tx), (board) => {
          board.box(0, 0, 0, 3.4, 1.7, 0.16, [0.12, 0.14, 0.24]);
          for (const face of [-0.12, 0.12]) {
            board.quad([-0.9, 0.2, face], [-0.1, 0.2, face], [0.9, 0.85, face], [0.1, 0.85, face], [1, 0.82, 0.15], GLOW);
            board.quad([-0.9, 1.5, face], [-0.1, 1.5, face], [0.9, 0.85, face], [0.1, 0.85, face], [1, 0.82, 0.15], GLOW);
          }
        });
      }
    }
  }
}

function buildStartLine(shape, path) {
  const [a, b] = [path.at(-1.6), path.at(1.6)];
  const cells = 12;
  for (let row = 0; row < 3; row += 1) {
    const [p, q] = [path.at(-1.6 + row * 1.07), path.at(-0.53 + row * 1.07)];
    for (let c = 0; c < cells; c += 1) {
      const from = -a.half + (c / cells) * a.half * 2;
      strip(shape, p, q, from, from + (a.half * 2) / cells, 0.045, (row + c) % 2 ? [0.08, 0.08, 0.1] : WHITE, PLAIN);
    }
  }
  // Grid boxes for eight karts.
  for (let slot = 0; slot < 8; slot += 1) {
    const front = path.at(-5 - slot * 4.6 + 2);
    const back = path.at(-5 - slot * 4.6 + 1.75);
    const side = slot % 2 === 0 ? -3.4 : 3.4;
    strip(shape, back, front, side - 1.5, side + 1.5, 0.04, WHITE, PLAIN);
    for (const s of [-1.5, 1.3]) strip(shape, path.at(-5 - slot * 4.6 - 1), front, side + s, side + s + 0.2, 0.04, WHITE, PLAIN);
  }
  return b;
}

function buildShortcuts(shape, track) {
  for (const route of track.shortcuts) {
    const { samples, spacing } = route.path;
    for (let i = 0; i < samples.length - 1; i += 1) {
      const [a, b] = [samples[i], samples[i + 1]];
      const along = i * spacing;
      if (overGap(route, along) || overGap(route, along + spacing)) continue;
      // Where a shortcut meets the circuit, the asphalt wins: no planks or posts on the racing road.
      const main = track.path.project(b.x, b.z);
      const past = Math.abs(main.side) - main.half;
      if (past < 0.4) continue;
      if (route.surface === 'sand') {
        strip(shape, a, b, -route.half, route.half, -0.05, SAND, GROUND);
        for (const sign of [-1, 1]) {
          strip(shape, a, b, route.half * sign, (route.half + 3) * sign, -0.12, GRASS, GROUND);
          if (i % 4 === 0 && past > 5) {
            const p = edge(a, (route.half + 0.6) * sign);
            shape.box(p[0], p[1] - 0.5, p[2], 0.4, 1.5, 0.4, [0.55, 0.36, 0.2]);
          }
        }
        continue;
      }
      const shade = i % 2 ? PLANK : PLANK.map((c) => c * 0.84);
      strip(shape, a, b, -route.half, route.half, -0.04, shade, PLAIN);
      const nearGap = route.gap && along > route.gap.from - 10 && along < route.gap.from;
      if (nearGap) for (const s of [-2.6, 2.6]) shape.tri(edge(b, s, 0.03), edge(a, s - 1.3, 0.03), edge(a, s + 1.3, 0.03), [0.2, 0.9, 1], GLOW);
      for (const sign of [-1, 1]) {
        shape.quad(edge(a, route.half * sign, 0), edge(b, route.half * sign, 0), edge(b, route.half * sign, -0.7), edge(a, route.half * sign, -0.7), [0.5, 0.32, 0.18]);
        if (i % 3 === 0 && past > 5) {
          const p = edge(a, (route.half - 0.2) * sign);
          shape.box(p[0], -5, p[2], 0.5, p[1] + 5, 0.5, [0.42, 0.28, 0.17]);
        }
      }
    }
  }
}

/** Ground height: gentle land cut by the harbour, the lagoon and the sea, pulled to road level near the road. */
export function createGroundHeight(track) {
  const anchors = [];
  for (const p of track.path.samples) anchors.push([p.x, p.z, p.y, p.half + VERGE]);
  for (const route of track.shortcuts) {
    route.path.samples.forEach((p, i) => {
      if (route.surface === 'sand' && i % 2 === 0) anchors.push([p.x, p.z, p.y, route.half + 2]);
    });
  }
  return (x, z) => {
    let gap = Infinity;
    let level = 0;
    for (const [ax, az, ay, room] of anchors) {
      const d = Math.hypot(ax - x, az - z) - room;
      if (d < gap) {
        gap = d;
        level = ay;
      }
    }
    let land = 2.4 + 4.5 * smooth(60, 170, -z) + 2 * Math.sin(x * 0.045) * Math.cos(z * 0.05) + 24 * smooth(172, 300, Math.hypot(x, z * 1.1)) * smooth(-40, -170, z);
    for (const w of WATERS) land = -5 + (land + 5) * smooth(0.72, 1.08, Math.hypot((x - w.x) / w.rx, (z - w.z) / w.rz));
    land = -5 + (land + 5) * (1 - smooth(134, 146, z));
    return level - 0.45 + (land - level + 0.45) * smooth(1, 20, gap);
  };
}

function buildGround(shape, height) {
  const [x0, x1, z0, z1] = [-330, 330, -330, 200];
  const cols = Math.round((x1 - x0) / CELL);
  const rows = Math.round((z1 - z0) / CELL);
  const heights = [];
  for (let r = 0; r <= rows; r += 1) for (let c = 0; c <= cols; c += 1) heights.push(height(x0 + c * CELL, z0 + r * CELL));
  const point = (c, r) => [x0 + c * CELL, heights[r * (cols + 1) + c], z0 + r * CELL];
  const tone = (y) => (y < 0.4 ? SAND : y > 15 ? [0.42, 0.56, 0.34] : GRASS);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const [p, q, s, t] = [point(c, r), point(c + 1, r), point(c + 1, r + 1), point(c, r + 1)];
      if (Math.max(p[1], q[1], s[1], t[1]) < -3) continue;
      shape.tri(p, q, s, tone((p[1] + q[1] + s[1]) / 3), GROUND).tri(p, s, t, tone((p[1] + s[1] + t[1]) / 3), GROUND);
    }
  }
}

export function buildTrackMesh(track, height) {
  const shape = new Shape();
  buildRoad(shape, track.path);
  buildFences(shape, track);
  buildStartLine(shape, track.path);
  buildShortcuts(shape, track);
  buildGround(shape, height);
  return shape.floats;
}

export function buildWater() {
  const shape = new Shape();
  for (let x = -900; x < 900; x += 300) for (let z = -900; z < 900; z += 300) shape.quad([x, -1.1, z], [x + 300, -1.1, z], [x + 300, -1.1, z + 300], [x, -1.1, z + 300], [0.1, 0.56, 0.72], WATER);
  return shape.floats;
}
