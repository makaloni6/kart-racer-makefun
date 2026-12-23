// A small modelling kit: boxes, cylinders, cones, spheres and loose triangles gathered into one vertex list.
import { multiply, place } from './matrix.js';

export const PLAIN = 0;
export const PAINT = 1;
export const GLOW = 2;
export const GROUND = 3;
export const ASPHALT = 4;
export const WATER = 5;
export const CLOTH = 6;

export class Shape {
  constructor() {
    this.floats = [];
    this.stack = [place(0, 0, 0)];
  }

  /** Build everything inside `make` in a moved and turned frame. */
  within(x, y, z, heading, make, scale = 1, pitch = 0, roll = 0) {
    this.stack.push(multiply(this.stack[this.stack.length - 1], place(x, y, z, heading, pitch, roll, scale)));
    make(this);
    this.stack.pop();
    return this;
  }

  /** One flat triangle, or a smoothly shaded one when `centre` names the ball it belongs to. */
  tri(a, b, c, color, mat = PLAIN, centre = null) {
    const m = this.stack[this.stack.length - 1];
    const [p, q, r] = [a, b, c].map((v) => [
      m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
      m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
    ]);
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    for (const [v, own] of [[p, a], [q, b], [r, c]]) {
      let [nx, ny, nz] = [n[0] / len, n[1] / len, n[2] / len];
      if (centre) {
        const [dx, dy, dz] = [own[0] - centre[0], own[1] - centre[1], own[2] - centre[2]];
        const far = Math.hypot(dx, dy, dz) * Math.hypot(m[0], m[1], m[2]) || 1;
        nx = (m[0] * dx + m[4] * dy + m[8] * dz) / far;
        ny = (m[1] * dx + m[5] * dy + m[9] * dz) / far;
        nz = (m[2] * dx + m[6] * dy + m[10] * dz) / far;
      }
      this.floats.push(v[0], v[1], v[2], nx, ny, nz, color[0], color[1], color[2], mat);
    }
    return this;
  }

  quad(a, b, c, d, color, mat, centre) {
    return this.tri(a, b, c, color, mat, centre).tri(a, c, d, color, mat, centre);
  }

  /** A box centred on (x, z) and standing on y; `taper` narrows its top. */
  box(x, y, z, sx, sy, sz, color, mat, taper = 1) {
    const [hx, hz] = [sx / 2, sz / 2];
    const corner = (i, top) => {
      const k = top ? taper : 1;
      return [x + (i === 0 || i === 3 ? -hx : hx) * k, y + (top ? sy : 0), z + (i < 2 ? -hz : hz) * k];
    };
    for (let i = 0; i < 4; i += 1) this.quad(corner(i, false), corner((i + 1) % 4, false), corner((i + 1) % 4, true), corner(i, true), color, mat);
    this.quad(corner(0, true), corner(1, true), corner(2, true), corner(3, true), color, mat);
    return this.quad(corner(0, false), corner(1, false), corner(2, false), corner(3, false), color, mat);
  }

  /** An upright cylinder or cone frustum; give `colors` two entries for stripes. */
  column(x, y, z, bottom, top, height, sides, color, mat, other = color) {
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      const at = (angle, r, h) => [x + Math.cos(angle) * r, y + h, z + Math.sin(angle) * r];
      const tone = i % 2 ? color : other;
      this.quad(at(a, bottom, 0), at(b, bottom, 0), at(b, top, height), at(a, top, height), tone, mat);
      if (top > 0) this.tri(at(a, top, height), at(b, top, height), [x, y + height, z], tone, mat);
      this.tri(at(a, bottom, 0), at(b, bottom, 0), [x, y, z], tone, mat);
    }
    return this;
  }

  /** A wheel or drum lying across the kart, its axle along z. */
  drum(x, y, z, radius, width, sides, tread, face) {
    for (let i = 0; i < sides; i += 1) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      const at = (angle, r, w) => [x + Math.cos(angle) * r, y + Math.sin(angle) * r, z + w];
      this.quad(at(a, radius, -width / 2), at(b, radius, -width / 2), at(b, radius, width / 2), at(a, radius, width / 2), tread);
      for (const w of [-width / 2, width / 2]) {
        this.quad(at(a, radius, w), at(b, radius, w), at(b, radius * 0.62, w * 1.05), at(a, radius * 0.62, w * 1.05), tread);
        this.tri(at(a, radius * 0.62, w * 1.05), at(b, radius * 0.62, w * 1.05), [x, y, z + w * 1.05], i % 2 ? face : [0.95, 0.95, 0.92]);
      }
    }
    return this;
  }

  ball(x, y, z, radius, color, mat, rings = 6, squash = 1) {
    const at = (i, j) => {
      const v = (i / rings) * Math.PI;
      const u = (j / (rings * 2)) * Math.PI * 2;
      return [x + Math.sin(v) * Math.cos(u) * radius, y + Math.cos(v) * radius * squash, z + Math.sin(v) * Math.sin(u) * radius];
    };
    for (let i = 0; i < rings; i += 1) for (let j = 0; j < rings * 2; j += 1) this.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), color, mat, [x, y, z]);
    return this;
  }
}
