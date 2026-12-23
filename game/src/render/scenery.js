// The harbour around the race: town houses, grandstand and crowd, start gantry, lighthouse, boats, trees and flags.
import { VERGE } from '../track/harborTrack.js';
import { CLOTH, GLOW, PLAIN, Shape } from './shapes.js';

const WHITE = [0.97, 0.96, 0.92];
const RED = [0.93, 0.2, 0.16];
const WOOD = [0.55, 0.37, 0.22];
const NIGHT = [0.12, 0.15, 0.27];
const BRIGHT = [[0.95, 0.3, 0.25], [1, 0.78, 0.15], [0.2, 0.6, 0.95], [0.3, 0.78, 0.4], [0.95, 0.5, 0.75], [0.6, 0.4, 0.9]];
const WALLS = [[0.98, 0.72, 0.55], [0.98, 0.88, 0.6], [0.65, 0.85, 0.9], [0.95, 0.62, 0.62], [0.8, 0.9, 0.7], [0.96, 0.94, 0.88]];

function house(s, x, y, z, heading, random) {
  const [w, h, d] = [8 + random() * 4, 6 + random() * 7, 8];
  const wall = WALLS[Math.floor(random() * WALLS.length)];
  s.within(x, y, z, heading, (b) => {
    b.box(0, -4, 0, w, h + 4, d, wall);
    const roof = random() < 0.5 ? [0.82, 0.32, 0.22] : [0.28, 0.42, 0.6];
    const [a, e] = [w / 2 + 0.5, d / 2 + 0.5];
    b.quad([-a, h, -e], [a, h, -e], [a, h + 3, 0], [-a, h + 3, 0], roof).quad([-a, h, e], [a, h, e], [a, h + 3, 0], [-a, h + 3, 0], roof);
    b.tri([-a + 0.5, h, -e], [-a + 0.5, h, e], [-a + 0.5, h + 3, 0], wall).tri([a - 0.5, h, -e], [a - 0.5, h, e], [a - 0.5, h + 3, 0], wall);
    for (const side of [-d / 2 - 0.05, d / 2 + 0.05]) {
      for (let floor = 1.6; floor < h - 1.6; floor += 3) for (const wx of [-w / 3.4, 0, w / 3.4]) b.box(wx, floor, side, 1.2, 1.5, 0.12, NIGHT).box(wx, floor - 0.2, side * 1.02, 1.5, 0.2, 0.3, WHITE);
      b.box(0, 3.1, side * 1.12, w * 0.8, 0.2, 1.4, BRIGHT[Math.floor(random() * BRIGHT.length)]);
    }
  });
}

function tree(s, x, y, z, size, random) {
  s.column(x, y - 1, z, 0.35 * size, 0.25 * size, 3 * size, 6, WOOD);
  const green = [0.16 + random() * 0.12, 0.5 + random() * 0.14, 0.24];
  if (random() < 0.5) {
    for (let i = 0; i < 3; i += 1) s.column(x, y + (1.4 + i * 1.5) * size, z, (2.3 - i * 0.55) * size, 0, 2.6 * size, 8, green, PLAIN, green.map((c) => c * 0.88));
  } else {
    s.ball(x, y + 3.6 * size, z, 2 * size, green, PLAIN, 5).ball(x + size, y + 2.9 * size, z + 0.7 * size, 1.3 * size, green.map((c) => c * 1.12), PLAIN, 4);
  }
}

function boat(s, x, z, heading, color) {
  s.within(x, -1.1, z, heading, (b) => {
    b.box(0, -0.4, 0, 7, 1.6, 2.6, color, PLAIN, 1.08);
    b.tri([3.7, 1.2, -1.4], [3.7, 1.2, 1.4], [5.6, 1.4, 0], WHITE).tri([3.5, -0.4, -1.3], [3.7, 1.2, -1.4], [5.6, 1.4, 0], color).tri([3.5, -0.4, 1.3], [3.7, 1.2, 1.4], [5.6, 1.4, 0], color);
    b.box(-1.4, 1.2, 0, 2.4, 1.3, 1.7, WHITE);
    b.box(0.6, 1, 0, 0.2, 9, 0.2, WOOD);
    b.tri([0.4, 2.2, 0], [0.4, 9.6, 0], [-3.9, 2.4, 0.2], WHITE, CLOTH).tri([0.9, 2.2, 0], [0.8, 8.6, 0], [3.9, 2.4, 0.2], color, CLOTH);
  });
}

function lighthouse(s, x, y, z) {
  for (let i = 0; i < 6; i += 1) s.column(x, y + i * 3.4 - 1, z, 3.3 - i * 0.28, 3.02 - i * 0.28, 3.4, 14, i % 2 ? RED : WHITE);
  s.column(x, y + 19.4, z, 2.6, 2.6, 0.5, 14, NIGHT);
  s.column(x, y + 19.9, z, 1.3, 1.3, 2.4, 10, [1, 0.93, 0.55], GLOW);
  s.column(x, y + 22.3, z, 2.1, 0, 1.9, 12, RED);
}

/** The start gantry: two towers, a checkered banner and a row of lamps. */
function gantry(s, track) {
  const p = track.path.at(1);
  s.within(p.x, p.y, p.z, p.heading, (g) => {
    const reach = p.half + 2.4;
    for (const z of [-reach, reach]) g.box(0, -1, z, 1.5, 10.6, 1.5, RED).box(0, 9.6, z, 2, 0.6, 2, WHITE);
    g.box(0, 6.7, 0, 0.8, 2.5, reach * 2, NIGHT);
    for (const x of [-0.45, 0.45]) {
      for (let c = 0; c < 26; c += 1) {
        for (let r = 0; r < 4; r += 1) {
          const inner = c >= 8 && c < 18;
          if (inner) continue;
          const z = -reach + 0.8 + ((c + 0.5) / 26) * (reach * 2 - 1.6);
          g.box(x, 6.72 + r * 0.61, z, 0.06, 0.61, (reach * 2 - 1.6) / 26, (r + c) % 2 ? WHITE : [0.06, 0.06, 0.09]);
        }
      }
      for (let lamp = -2; lamp <= 2; lamp += 1) g.box(x * 1.1, 7.45, lamp * 1.35, 0.1, 1, 1, lamp % 2 ? [1, 0.8, 0.2] : [1, 0.35, 0.25], GLOW);
    }
  });
}

function grandstand(s, track, from, to, side, random) {
  const [a, b] = [track.path.at(from), track.path.at(to)];
  const length = to - from;
  const p = track.path.at((from + to) / 2, side);
  s.within(p.x, p.y, p.z, Math.atan2(b.z - a.z, b.x - a.x), (g) => {
    const out = Math.sign(side);
    for (let row = 0; row < 6; row += 1) {
      g.box(0, -3, out * row * 1.6, length, 4 + row * 1.1, 1.6, row % 2 ? [0.66, 0.7, 0.78] : [0.56, 0.6, 0.7]);
      for (let x = -length / 2 + 1; x < length / 2 - 0.5; x += 1.25) {
        if (random() < 0.12) continue;
        const shirt = BRIGHT[Math.floor(random() * BRIGHT.length)];
        const y = 1 + row * 1.1;
        g.box(x, y, out * row * 1.6, 0.62, 0.9, 0.5, shirt).box(x, y + 0.92, out * row * 1.6, 0.42, 0.45, 0.42, random() < 0.5 ? [0.96, 0.76, 0.58] : [0.55, 0.36, 0.24]);
        if (random() < 0.25) g.box(x + 0.3, y + 1, out * row * 1.6, 0.12, 0.9, 0.12, shirt);
      }
    }
    for (let x = -length / 2; x <= length / 2; x += length / 4) g.box(x, 0, out * 9.4, 0.4, 11.5, 0.4, WHITE);
    for (let i = 0; i < length / 2; i += 1) g.quad([-length / 2 + i * 2, 10.4, -out], [-length / 2 + i * 2 + 2, 10.4, -out], [-length / 2 + i * 2 + 2, 12, out * 10], [-length / 2 + i * 2, 12, out * 10], i % 2 ? RED : WHITE);
  });
}

function flags(s, track) {
  const { path } = track;
  for (let i = 0; i < path.samples.length; i += 12) {
    const side = (path.samples[i].half + VERGE + 1.6) * (i % 24 ? 1 : -1);
    const p = path.at(i * path.spacing, side);
    if (track.shortcuts.some((route) => Math.abs(route.path.project(p.x, p.z).side) < route.half + 2.5)) continue;
    const color = BRIGHT[(i / 12) % BRIGHT.length];
    s.box(p.x, p.y - 1.5, p.z, 0.2, 8.5, 0.2, WHITE);
    for (let k = 0; k < 3; k += 1) s.quad([p.x + k * 0.8, p.y + 3.4, p.z], [p.x + k * 0.8 + 0.8, p.y + 3.4, p.z], [p.x + k * 0.8 + 0.8, p.y + 6.7 - k * 0.5, p.z], [p.x + k * 0.8, p.y + 6.9 - k * 0.5, p.z], color, CLOTH);
  }
}

export function buildScenery(track, height, random) {
  const s = new Shape();
  const { path } = track;
  gantry(s, track);
  grandstand(s, track, 14, 62, -(9 + VERGE + 4), random);
  grandstand(s, track, -70, -22, -(9 + VERGE + 4), random);
  grandstand(s, track, 300, 330, 8.5 + VERGE + 4, random);
  flags(s, track);
  const beacon = [-154, 62];
  lighthouse(s, beacon[0], height(...beacon), beacon[1]);

  const clear = (x, z, room) => {
    const near = path.project(x, z);
    if (Math.hypot(x - path.samples[near.index].x, z - path.samples[near.index].z) < room + VERGE + 9) return false;
    return !track.shortcuts.some((route) => route.path.samples.some((p) => Math.hypot(p.x - x, p.z - z) < room + route.half));
  };
  // Town houses facing the outside of the quay and the headland.
  for (let along = 70; along < path.length; along += 13) {
    const p = path.at(along, path.at(along).half + VERGE + 11);
    if (height(p.x, p.z) < 0.5 || !clear(p.x, p.z, 5.2)) continue;
    if (along < 400 || along > path.length - 130 || random() < 0.3) house(s, p.x, height(p.x, p.z), p.z, p.heading, random);
  }
  for (let i = 0; i < 620; i += 1) {
    const [x, z] = [(random() - 0.5) * 540, -290 + random() * 425];
    const y = height(x, z);
    if (y > 0.8 && clear(x, z, 3.4) && Math.hypot(x - beacon[0], z - beacon[1]) > 8) tree(s, x, y, z, 0.9 + random() * 0.9, random);
  }
  const moorings = [[-60, 40], [-28, 62], [10, 36], [44, 66], [70, 44], [-80, 66], [24, 76], [-8, 20], [-20, -140], [-30, -160], [30, 190], [-60, 175], [110, 170], [-130, 185]];
  moorings.forEach(([x, z], i) => {
    if (height(x, z) < -2) boat(s, x, z, random() * 6.3, BRIGHT[i % BRIGHT.length]);
  });
  return s.floats;
}
