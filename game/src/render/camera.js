// The chase camera: trails the player, widens under boost, shakes on hits, and sweeps the grid before the start.
import { RACE } from '../config.js';
import { lookAt, perspective } from './matrix.js';

const ease = (t) => t * t * (3 - 2 * t);

export function createCamera() {
  let yaw = null;
  let wide = 0;
  let shake = 0;
  let height = 0;

  function frame(eye, target, zoom, aspect) {
    const lensY = Math.tan(zoom / 2);
    const lens = [lensY * aspect, lensY];
    return { eye, lens, projection: perspective(lens[0], lens[1], 0.3, 900), ...lookAt(eye, target) };
  }

  function chase(kart, dt, aspect) {
    if (yaw === null) {
      yaw = kart.heading;
      height = kart.y;
    }
    const turn = Math.atan2(Math.sin(kart.heading - yaw), Math.cos(kart.heading - yaw));
    yaw += turn * Math.min(1, dt * 6.5);
    height += (kart.y - height) * Math.min(1, dt * 9);
    const fast = kart.boost > 0 || kart.storm > 0 ? 1 : 0;
    wide += (fast - wide) * Math.min(1, dt * 5);
    shake = Math.max(0, shake - dt * 1.6);
    const jolt = shake * shake * 0.5;
    const back = 7.4 - wide * 0.5;
    const eye = [kart.x - Math.cos(yaw) * back + (Math.random() - 0.5) * jolt, height + 3.7 + (Math.random() - 0.5) * jolt, kart.z - Math.sin(yaw) * back];
    const target = [kart.x + Math.cos(yaw) * 9, height + 1.0, kart.z + Math.sin(yaw) * 9];
    return frame(eye, target, 1.08 + wide * 0.26, aspect);
  }

  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  /** Sweep from the nose of the grid, hold high behind all eight karts, then drop in behind the player. */
  function gridSweep(race, aspect) {
    const { player, track } = race;
    const home = player.progress;
    // Each view is an eye and a target in track terms: [distance, side, height].
    const nose = [[9, -6, 2.4], [-14, 0, 1]];
    const high = [[home - 11.5, 1.5, 8.6], [home + 19, 0.6, 0.4]];
    const behind = [[home - 7.4, player.side, 3.7], [home + 9, player.side, 1]];
    const over = ease(Math.max(0, Math.min(1, (RACE.countdown - race.countdown) / 1.3)));
    const drop = ease(Math.max(0, Math.min(1, (1.5 - race.countdown) / 1.3)));
    const [eye, target] = [0, 1].map((k) => {
      const spot = mix(mix(nose[k], high[k], over), behind[k], drop);
      const p = track.path.at(spot[0], spot[1]);
      return [p.x, p.y + spot[2] + (k === 0 ? Math.sin(over * Math.PI) * 7 : 0), p.z];
    });
    yaw = player.heading;
    height = player.y;
    return frame(eye, target, 1.08, aspect);
  }

  /** Circle ahead of a kart, looking back at it. `aside` slides it off centre to leave room for a panel. */
  function orbit(kart, clock, aspect, aside = 0) {
    const angle = kart.heading + 0.42 + Math.sin(clock * 0.3) * 0.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const target = [kart.x - sin * -aside, kart.y + 1.3, kart.z + cos * -aside];
    return frame([target[0] + cos * 7.4, kart.y + 2.7, target[2] + sin * 7.4], target, 1.0, aspect);
  }

  return {
    chase, gridSweep, orbit, frame,
    kick(amount) {
      shake = Math.min(1, shake + amount);
    },
    reset() {
      yaw = null;
      wide = 0;
      shake = 0;
    },
  };
}
