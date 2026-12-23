// Kart-to-kart contact: overlapping karts are pushed apart and trade a little speed. A storm kite rider bowls others over.
import { DRIVE } from '../config.js';
import { hitKart } from './kart.js';

export function bumpKarts(karts, events) {
  const reach = DRIVE.radius * 2;
  for (let i = 0; i < karts.length; i += 1) {
    for (let j = i + 1; j < karts.length; j += 1) {
      const a = karts[i];
      const b = karts[j];
      if (a.rescue > 0 || b.rescue > 0 || Math.abs(a.y - b.y) > 1.6) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const gap = Math.hypot(dx, dz);
      if (gap >= reach) continue;
      if (a.storm > 0 && b.storm <= 0) hitKart(b, events, a);
      if (b.storm > 0 && a.storm <= 0) hitKart(a, events, b);
      const nx = gap > 0.01 ? dx / gap : 1;
      const nz = gap > 0.01 ? dz / gap : 0;
      const push = (reach - gap) / 2;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
      // The kart behind loses speed, the one in front is nudged on.
      const facing = nx * Math.cos(a.heading) + nz * Math.sin(a.heading);
      const swap = (a.speed - b.speed) * 0.35 * Math.abs(facing);
      a.speed -= swap;
      b.speed += swap;
      if (Math.abs(swap) > 1.5) events.push({ type: 'bump', kart: a, other: b });
    }
  }
}
