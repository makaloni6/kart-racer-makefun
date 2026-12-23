// Two side routes that leave the circuit and rejoin it further on.
//  - Lagoon Leap: a plank ramp over open water. Only a boosted kart clears the gap; the rest get wet.
//  - Lighthouse Cut: a narrow sand track. Slow on plain tyres, quick with a boost saved for it.
import { Path } from './spline.js';

const ROUTES = [
  {
    name: 'LAGOON LEAP',
    surface: 'plank',
    half: 5,
    from: [38, -100],
    to: [-70, -92],
    middle: [[24, -97.5, 12.2], [8, -96, 16.4], [-32, -93.5, 7.8], [-54, -92.5, 4.6]],
    gap: { fromX: 17, toX: -28 },
  },
  {
    name: 'LIGHTHOUSE CUT',
    surface: 'sand',
    half: 4.2,
    from: [-119, 6],
    to: [-72, 100],
    middle: [[-110, 34, 2.8], [-104, 62, 2.4], [-92, 86, 2.1]],
    gap: null,
  },
];

function buildRoute(route, circuit, scale) {
  const start = circuit.project(route.from[0] * scale, route.from[1] * scale);
  const end = circuit.project(route.to[0] * scale, route.to[1] * scale);
  const a = circuit.at(start.s);
  const b = circuit.at(end.s);
  const path = new Path([
    [a.x, a.z, a.y, route.half],
    ...route.middle.map(([x, z, y]) => [x * scale, z * scale, y, route.half]),
    [b.x, b.z, b.y, route.half],
  ]);
  let gap = null;
  if (route.gap) {
    const crossing = (x) => path.samples.findIndex((p) => p.x <= x * scale) * path.spacing;
    gap = { from: crossing(route.gap.fromX), to: crossing(route.gap.toX) };
  }
  const span = (end.s - start.s + circuit.length) % circuit.length;
  return { name: route.name, surface: route.surface, half: route.half, path, gap, entryS: start.s, exitS: end.s, span };
}

export function createShortcuts(circuit, scale) {
  return ROUTES.map((route) => buildRoute(route, circuit, scale));
}

/** Distance along the shortcut turned into distance around the lap, so progress never jumps. */
export function lapDistance(shortcut, along, circuit) {
  return circuit.wrap(shortcut.entryS + (along / shortcut.path.length) * shortcut.span);
}

export function overGap(shortcut, along) {
  return shortcut.gap !== null && along > shortcut.gap.from && along < shortcut.gap.to;
}
