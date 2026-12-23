// The Kite Harbor circuit: quay straight, headland sweep, S-bend, hill crest, lagoon hairpin,
// north bank and lighthouse turns. Points are [x, z, height, halfWidth]; the race runs toward +x at the line.
import { Path } from './spline.js';
import { createShortcuts } from './shortcuts.js';

const S = 1.16;
const CIRCUIT = [
  [-20, 100, 2, 9], [35, 100, 2, 9], [85, 97, 2, 9], [125, 80, 2.5, 9], [146, 46, 3.5, 8.5], [135, 10, 5, 8.5],
  [104, -10, 6.5, 8.5], [92, -40, 8, 8.5], [112, -70, 10.5, 8.5], [102, -104, 12.5, 8.5], [66, -114, 13, 8.5],
  [34, -96, 12, 8.5], [24, -58, 8.5, 8.5], [6, -24, 5, 8.5], [-28, -18, 3.5, 8.5], [-52, -46, 3.5, 8.5],
  [-66, -88, 4, 8.5], [-98, -108, 5, 8.5], [-134, -90, 5.5, 8.5], [-142, -48, 5, 8.5], [-118, -12, 4, 8.5],
  [-122, 28, 3, 8.5], [-150, 58, 2.5, 8.5], [-138, 92, 2, 8.5], [-104, 101, 2, 9], [-62, 100, 2, 9],
].map(([x, z, y, half]) => [x * S, z * S, y, half]);

/** Metres of slow grass between the kerb and the fence. */
export const VERGE = 5;

/** Where the rows of item crates stand, as a share of the lap. */
const ITEM_ROWS = [0.1, 0.29, 0.47, 0.64, 0.83];

/** Pull the line toward each apex by repeatedly straightening it inside the kerbs. */
function racingLine(path) {
  const n = path.samples.length;
  const side = new Float64Array(n);
  for (const reach of [16, 10, 5]) {
    for (let pass = 0; pass < 90; pass += 1) {
      for (let i = 0; i < n; i += 1) {
        const p = path.samples[i];
        const a = path.samples[path.index(i - reach)];
        const b = path.samples[path.index(i + reach)];
        const sa = side[path.index(i - reach)];
        const sb = side[path.index(i + reach)];
        const mx = (a.x - a.tz * sa + b.x - b.tz * sb) / 2;
        const mz = (a.z + a.tx * sa + b.z + b.tx * sb) / 2;
        const want = (mz - p.z) * p.tx - (mx - p.x) * p.tz;
        const limit = p.half - 2.6;
        side[i] += (Math.max(-limit, Math.min(limit, want)) - side[i]) * 0.5;
      }
    }
  }
  return side;
}

/** How tightly the racing line itself bends at each sample. */
function lineBend(path, side) {
  const n = path.samples.length;
  const at = (i) => {
    const k = path.index(i);
    const p = path.samples[k];
    return [p.x - p.tz * side[k], p.z + p.tx * side[k]];
  };
  return Float64Array.from({ length: n }, (_, i) => {
    const [ax, az] = at(i - 4);
    const [bx, bz] = at(i);
    const [cx, cz] = at(i + 4);
    const turn = Math.atan2((bx - ax) * (cz - bz) - (bz - az) * (cx - bx), (bx - ax) * (cx - bx) + (bz - az) * (cz - bz));
    return turn / (Math.hypot(cx - ax, cz - az) / 2);
  });
}

export function createTrack() {
  const path = new Path(CIRCUIT, { closed: true, spacing: 2 });
  const line = racingLine(path);
  const itemSpots = [];
  for (const share of ITEM_ROWS) {
    // Two staggered rows, so the tail of the pack still finds a crate.
    for (const [ahead, side] of [[0, -6], [0, -3], [0, 0], [0, 3], [0, 6], [9, -4.5], [9, -1.5], [9, 1.5], [9, 4.5]]) {
      const p = path.at(share * path.length + ahead, side);
      itemSpots.push({ x: p.x, z: p.z, y: p.y });
    }
  }
  return { path, length: path.length, line, lineBend: lineBend(path, line), shortcuts: createShortcuts(path, S), itemSpots };
}
