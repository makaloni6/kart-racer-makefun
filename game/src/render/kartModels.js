// The karts and their drivers, plus the things that move on the track: crates, spin tops, jellies and kites.
import { CLOTH, GLOW, PAINT, PLAIN, Shape } from './shapes.js';

const WHITE = [1, 1, 1];
const DARK = [0.13, 0.14, 0.18];
const STEEL = [0.62, 0.66, 0.72];
const CREAM = [1, 0.95, 0.84];

const HATS = {
  kite: (s) => s.quad([-0.5, 1.95, 0], [-0.18, 2.75, 0], [0.12, 2.0, 0], [-0.18, 1.72, 0], [1, 0.85, 0.2], GLOW).box(-0.18, 1.6, 0, 0.05, 0.5, 0.05, DARK),
  fin: (s) => s.tri([-0.62, 1.7, 0.03], [0.2, 1.95, 0.03], [-0.55, 2.55, 0.03], WHITE, PLAIN).tri([-0.62, 1.7, -0.03], [0.2, 1.95, -0.03], [-0.55, 2.55, -0.03], WHITE, PLAIN),
  ears: (s) => {
    for (const z of [-0.26, 0.26]) s.column(-0.16, 1.85, z, 0.15, 0.05, 0.72, 6, WHITE, PLAIN, [1, 0.72, 0.72]);
  },
  spikes: (s) => {
    for (const [x, y] of [[0.14, 1.98], [-0.16, 2.03], [-0.44, 1.88]]) s.column(x, y - 0.05, 0, 0.14, 0, 0.42, 6, [1, 0.95, 0.5], PLAIN);
  },
};

/** Body, seat, engine and driver. White paint takes the racer's colour from the tint. */
export function kartBody(hat) {
  const s = new Shape();
  s.box(0, 0.3, 0, 2.5, 0.22, 1.15, DARK);
  s.box(0.15, 0.42, 0, 1.9, 0.3, 1.0, WHITE, PAINT, 0.94);
  // Nose: a wedge with a white stripe and a bumper.
  s.quad([1.0, 0.76, -0.5], [1.0, 0.76, 0.5], [1.75, 0.42, 0.4], [1.75, 0.42, -0.4], WHITE, PAINT);
  s.quad([1.0, 0.3, 0.5], [1.75, 0.3, 0.4], [1.75, 0.42, 0.4], [1.0, 0.76, 0.5], WHITE, PAINT);
  s.quad([1.0, 0.3, -0.5], [1.75, 0.3, -0.4], [1.75, 0.42, -0.4], [1.0, 0.76, -0.5], WHITE, PAINT);
  s.quad([1.0, 0.775, -0.14], [1.0, 0.775, 0.14], [1.76, 0.435, 0.12], [1.76, 0.435, -0.12], CREAM);
  s.box(1.76, 0.24, 0, 0.16, 0.2, 1.25, CREAM);
  for (const z of [-0.3, 0.3]) s.box(1.62, 0.44, z, 0.16, 0.12, 0.2, [1, 0.96, 0.7], GLOW);
  for (const z of [-0.78, 0.78]) {
    s.box(-0.05, 0.32, z, 1.25, 0.36, 0.42, WHITE, PAINT, 0.88);
    s.box(-0.05, 0.48, z * 1.27, 0.9, 0.1, 0.03, CREAM);
  }
  // Seat, engine, exhausts and rear wing.
  s.box(-0.62, 0.6, 0, 0.24, 0.72, 0.8, DARK, PLAIN, 0.85);
  s.box(-1.02, 0.5, 0, 0.55, 0.42, 0.78, STEEL, PLAIN, 0.8);
  for (const z of [-0.3, 0.3]) s.drum(-1.4, 0.62, z, 0.15, 0.22, 8, STEEL, DARK);
  for (const z of [-0.5, 0.5]) s.box(-1.2, 0.7, z, 0.1, 0.62, 0.08, DARK);
  s.box(-1.26, 1.28, 0, 0.5, 0.09, 1.55, WHITE, PAINT);
  for (const z of [-0.78, 0.78]) s.box(-1.26, 1.18, z, 0.56, 0.32, 0.06, CREAM);
  // Driver: torso, arms on the wheel, helmet with a visor and a hat of their own.
  s.box(-0.28, 0.66, 0, 0.44, 0.66, 0.62, WHITE, PAINT, 0.8);
  s.box(-0.05, 0.98, 0, 0.05, 0.22, 0.34, CREAM);
  for (const z of [-0.36, 0.36]) s.within(-0.1, 1.08, z, z > 0 ? -0.25 : 0.25, (part) => part.box(0.22, 0, 0, 0.62, 0.16, 0.17, CREAM));
  s.box(0.42, 0.96, 0, 0.08, 0.3, 0.46, DARK);
  s.ball(-0.22, 1.66, 0, 0.44, WHITE, PAINT, 7);
  s.box(0.1, 1.55, 0, 0.3, 0.26, 0.66, [0.09, 0.12, 0.2], PLAIN).box(0.26, 1.7, 0.16, 0.02, 0.07, 0.2, [0.7, 0.9, 1], GLOW);
  s.box(-0.22, 2.04, 0, 0.62, 0.06, 0.12, CREAM);
  HATS[hat](s);
  return s.floats;
}

export function wheel(rear) {
  return new Shape().drum(0, 0, 0, rear ? 0.45 : 0.38, rear ? 0.44 : 0.34, 12, [0.1, 0.1, 0.12], [0.75, 0.78, 0.84]).floats;
}

/** A lantern crate: glowing cube in a frame, with a star on each face. */
export function crate() {
  const s = new Shape();
  s.box(0, -0.72, 0, 1.44, 1.44, 1.44, [0.2, 0.72, 1.0], GLOW);
  const edge = [1, 0.86, 0.25];
  for (const a of [-0.74, 0.74]) {
    for (const b of [-0.74, 0.74]) {
      s.box(a, -0.82, b, 0.2, 1.64, 0.2, edge, GLOW);
      s.box(0, a - 0.1, b, 1.64, 0.2, 0.2, edge, GLOW);
      s.box(b, a - 0.1, 0, 0.2, 0.2, 1.64, edge, GLOW);
    }
  }
  for (let face = 0; face < 4; face += 1) {
    s.within(0, 0, 0, (face * Math.PI) / 2, (f) => {
      for (let i = 0; i < 5; i += 1) {
        const at = (k, r) => [0.76, Math.cos((k * Math.PI) / 5) * r, Math.sin((k * Math.PI) / 5) * r];
        f.quad([0.76, 0, 0], at(i * 2 - 1, 0.24), at(i * 2, 0.55), at(i * 2 + 1, 0.24), WHITE, GLOW);
      }
    });
  }
  return s.floats;
}

export function spinTop() {
  const s = new Shape();
  const red = [1, 0.25, 0.18];
  const gold = [1, 0.86, 0.25];
  s.column(0, 0.1, 0, 0.05, 0.95, 0.75, 12, red, GLOW, gold);
  s.column(0, 0.85, 0, 0.95, 0.3, 0.35, 12, gold, GLOW, red);
  return s.column(0, 1.2, 0, 0.1, 0.1, 0.5, 6, CREAM, GLOW).floats;
}

export function jelly() {
  const s = new Shape();
  s.ball(0, 0.5, 0, 1.1, [0.72, 0.36, 1.0], GLOW, 7, 0.75);
  for (const z of [-0.32, 0.32]) s.ball(0.92, 0.72, z, 0.2, WHITE, GLOW, 4).ball(1.08, 0.73, z, 0.1, DARK, GLOW, 3);
  return s.floats;
}

/** A diamond kite with a ribbon tail, nose along +x. */
export function kite(a, b) {
  const s = new Shape();
  const [nose, tail, left, right, mid] = [[2, 0, 0], [-2.8, 0, 0], [0.4, 0.3, -1.7], [0.4, 0.3, 1.7], [0.4, -0.25, 0]];
  s.tri(nose, left, mid, a, CLOTH).tri(nose, right, mid, b, CLOTH).tri(tail, left, mid, b, CLOTH).tri(tail, right, mid, a, CLOTH);
  for (let i = 0; i < 6; i += 1) {
    const x = -3.1 - i * 0.95;
    s.tri([x, 0, 0], [x - 0.5, 0.1, -0.42], [x - 0.5, -0.1, 0.42], i % 2 ? a : b, CLOTH);
  }
  return s.floats;
}
