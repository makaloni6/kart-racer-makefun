// A path is a Catmull-Rom curve through control points, resampled at an even spacing, that can
// answer two questions: "where is distance s?" and "how far along, and how far off, is this point?"

function catmull(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** Control points are [x, z, height, halfWidth]. */
function densePoints(points, closed) {
  const dense = [];
  const count = points.length;
  const pick = (i) => (closed ? points[(i + count) % count] : points[Math.max(0, Math.min(count - 1, i))]);
  const spans = closed ? count : count - 1;
  for (let i = 0; i < spans; i += 1) {
    const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
    for (let k = 0; k < 40; k += 1) dense.push(a.map((_, axis) => catmull(a[axis], b[axis], c[axis], d[axis], k / 40)));
  }
  dense.push(closed ? dense[0] : points[count - 1]);
  return dense;
}

export class Path {
  constructor(points, { closed = false, spacing = 2 } = {}) {
    this.closed = closed;
    const dense = densePoints(points, closed);
    const along = [0];
    for (let i = 1; i < dense.length; i += 1) {
      along.push(along[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    }
    this.length = along[along.length - 1];
    const steps = Math.round(this.length / spacing);
    this.spacing = this.length / steps;
    this.samples = [];
    let j = 0;
    for (let i = 0; i < (closed ? steps : steps + 1); i += 1) {
      const target = Math.min(i * this.spacing, this.length);
      while (j < along.length - 2 && along[j + 1] < target) j += 1;
      const f = (target - along[j]) / (along[j + 1] - along[j] || 1);
      const [x, z, y, half] = dense[j].map((v, axis) => v + (dense[j + 1][axis] - v) * f);
      this.samples.push({ x, z, y, half, tx: 1, tz: 0, bend: 0 });
    }
    this.measureTangents();
  }

  measureTangents() {
    const list = this.samples;
    for (let i = 0; i < list.length; i += 1) {
      const a = list[this.index(i - 1)];
      const b = list[this.index(i + 1)];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      list[i].tx = (b.x - a.x) / len;
      list[i].tz = (b.z - a.z) / len;
    }
    for (let i = 0; i < list.length; i += 1) {
      const a = list[this.index(i - 2)];
      const b = list[this.index(i + 2)];
      list[i].bend = Math.asin(Math.max(-1, Math.min(1, a.tx * b.tz - a.tz * b.tx))) / (4 * this.spacing);
    }
  }

  index(i) {
    const n = this.samples.length;
    return this.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
  }

  wrap(s) {
    if (!this.closed) return Math.max(0, Math.min(this.length, s));
    return ((s % this.length) + this.length) % this.length;
  }

  /** The point at distance s, `side` metres to the right of the centre line. */
  at(s, side = 0) {
    const u = this.wrap(s) / this.spacing;
    const i = Math.floor(u);
    const f = u - i;
    const a = this.samples[this.index(i)];
    const b = this.samples[this.index(i + 1)];
    const mix = (key) => a[key] + (b[key] - a[key]) * f;
    const tx = mix('tx');
    const tz = mix('tz');
    return {
      x: mix('x') - tz * side,
      z: mix('z') + tx * side,
      y: mix('y'),
      half: mix('half'),
      bend: mix('bend'),
      tx,
      tz,
      heading: Math.atan2(tz, tx),
    };
  }

  /** Nearest place on the path, searched only `reach` samples around `near` so a kart cannot jump across the map. */
  project(x, z, near, reach = 14) {
    let best = 0;
    let bestDistance = Infinity;
    const from = near === undefined ? 0 : near - reach;
    const to = near === undefined ? this.samples.length - 1 : near + reach;
    for (let i = from; i <= to; i += 1) {
      const k = this.index(i);
      const p = this.samples[k];
      const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = k;
      }
    }
    const p = this.samples[best];
    const forward = (x - p.x) * p.tx + (z - p.z) * p.tz;
    const s = this.wrap(best * this.spacing + forward);
    const here = this.at(s);
    return { index: best, s, side: (z - here.z) * here.tx - (x - here.x) * here.tz, y: here.y, half: here.half, heading: here.heading };
  }
}
