// The race overlay on a 1280x720 canvas: lap, place, times, standings, item slot, drift meter, speed and warnings.
import { DRIFT_TIERS, ITEMS, RACE } from '../config.js';
import { driftTier } from '../sim/drift.js';
import { drawItemIcon } from './itemIcons.js';
import { createMinimap } from './minimap.js';

export const FONT = '"Arial Black", "Segoe UI Black", "Helvetica Neue", Arial, sans-serif';
const PANEL = 'rgba(12, 20, 44, 0.72)';
const SUFFIX = ['ST', 'ND', 'RD', 'TH'];
const PLACE_COLORS = ['#ffd23c', '#e4ecf7', '#f0a35c', '#ffffff'];

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, '0')}`;
}

export function placeName(place) {
  return `${place}${SUFFIX[Math.min(place, 4) - 1]}`;
}

export function text(c, value, x, y, size, color, align = 'left', outline = 'rgba(8, 14, 34, 0.95)') {
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  if (outline) {
    c.lineJoin = 'round';
    c.lineWidth = Math.max(3, size * 0.16);
    c.strokeStyle = outline;
    c.strokeText(value, x, y);
  }
  c.fillStyle = color;
  c.fillText(value, x, y);
}

export function panel(c, x, y, w, h, radius = 16, fill = PANEL) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fill();
}

export function createHud(track) {
  const map = createMinimap(track, 264);
  let notice = null;

  function lapAndTime(c, race) {
    const { player } = race;
    panel(c, 20, 18, 238, 112);
    text(c, 'LAP', 36, 72, 30, '#ffd23c');
    text(c, `${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 242, 78, 56, '#ffffff', 'right');
    text(c, formatTime(player.finishTime ?? race.time), 242, 116, 25, '#bfe9ff', 'right');
    text(c, 'TIME', 36, 115, 18, '#9fb3d9');
  }

  function standings(c, race) {
    race.order.forEach((kart, i) => {
      const y = 142 + i * 27;
      const mine = kart === race.player;
      panel(c, 20, y, 154, 24, 7, mine ? 'rgba(255, 70, 48, 0.92)' : PANEL);
      text(c, String(i + 1), 40, y + 18, 15, i === 0 ? '#ffd23c' : '#ffffff', 'center', null);
      c.fillStyle = kart.racer.css;
      c.fillRect(54, y + 5, 14, 14);
      text(c, kart.racer.name, 77, y + 18, 15, '#ffffff', 'left', null);
    });
  }

  function placeBadge(c, race) {
    const { place } = race.player;
    text(c, String(place), 24, 696, 132, PLACE_COLORS[Math.min(place, 4) - 1]);
    const width = c.measureText(String(place)).width;
    text(c, SUFFIX[Math.min(place, 4) - 1], 32 + width, 634, 40, PLACE_COLORS[Math.min(place, 4) - 1]);
    text(c, `/ ${RACE.karts}`, 32 + width, 694, 40, '#ffffff');
  }

  function itemSlot(c, race, clock) {
    const { player } = race;
    const kinds = Object.keys(ITEMS);
    const kind = player.roulette > 0 ? kinds[Math.floor(clock * 14) % kinds.length] : player.item;
    const x = 640;
    panel(c, x - 54, 16, 108, 108, 22);
    c.lineWidth = 5;
    c.strokeStyle = kind ? ITEMS[kind].color : 'rgba(255,255,255,0.45)';
    c.stroke();
    if (!kind) {
      text(c, 'ITEM', x, 78, 22, 'rgba(255,255,255,0.5)', 'center', null);
      return;
    }
    drawItemIcon(c, kind, x, 70, 40);
    if (player.roulette <= 0) {
      text(c, ITEMS[kind].label, x, 150, 21, '#ffffff', 'center');
      text(c, `[E]  ${ITEMS[kind].hint}`, x, 172, 14, '#cfe6ff', 'center');
    }
  }

  function speedo(c, race) {
    const { player } = race;
    const boosting = player.boost > 0 || player.storm > 0;
    panel(c, 1012, 612, 248, 90);
    text(c, String(Math.round(Math.abs(player.speed) * 3.6)), 1168, 668, 52, boosting ? '#ffb02e' : '#ffffff', 'right');
    text(c, 'KM/H', 1246, 666, 20, '#9fb3d9', 'right');
    const full = DRIFT_TIERS[DRIFT_TIERS.length - 1].charge;
    const tier = driftTier(player);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(1028, 680, 216, 12);
    c.fillStyle = tier > 0 ? `rgb(${DRIFT_TIERS[tier - 1].color.map((v) => Math.round(v * 255)).join(',')})` : '#ffffff';
    c.fillRect(1028, 680, 216 * Math.min(1, player.driftCharge / full), 12);
    c.fillStyle = '#0c142c';
    c.fillRect(1028 + (216 * DRIFT_TIERS[0].charge) / full - 1, 680, 3, 12);
  }

  /** Name tags over nearby rivals and an arrow over the player, pinned to their karts. */
  function tags(c, race, camera) {
    for (const kart of race.karts) {
      if (kart.rescue > 0) continue;
      const rel = [kart.x - camera.eye[0], kart.y + 3.1 - camera.eye[1], kart.z - camera.eye[2]];
      const dot = (axis) => rel[0] * axis[0] + rel[1] * axis[1] + rel[2] * axis[2];
      const depth = dot(camera.forward);
      if (depth < 3 || depth > 62) continue;
      const x = 640 + (dot(camera.right) / depth / camera.lens[0]) * 640;
      const y = 360 - (dot(camera.up) / depth / camera.lens[1]) * 360;
      if (kart === race.player) {
        const bob = Math.sin(race.clock * 5) * 3;
        c.fillStyle = '#ffffff';
        c.strokeStyle = '#ff4630';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x - 13, y - 14 + bob);
        c.lineTo(x + 13, y - 14 + bob);
        c.lineTo(x, y + 4 + bob);
        c.closePath();
        c.stroke();
        c.fill();
      } else {
        const size = Math.max(11, Math.min(19, 260 / depth));
        if (kart.spin > 0) text(c, 'SPIN!', x, y - 6, Math.min(34, size * 1.7), '#ffe14a', 'center');
        else text(c, `${kart.place} ${kart.racer.name}`, x, y, size, kart.racer.css, 'center');
      }
    }
  }

  function speedLines(c, race) {
    if (race.player.boost <= 0 && race.player.storm <= 0) return;
    c.lineCap = 'round';
    for (let i = 0; i < 34; i += 1) {
      const angle = i * 2.39996 + Math.floor(race.clock * 24) * 0.7;
      const from = 390 + ((i * 83 + Math.floor(race.clock * 30) * 57) % 210);
      c.strokeStyle = `rgba(255,255,255,${0.2 + (i % 4) * 0.1})`;
      c.lineWidth = 2 + (i % 3);
      c.beginPath();
      c.moveTo(640 + Math.cos(angle) * from * 1.25, 360 + Math.sin(angle) * from * 0.85);
      c.lineTo(640 + Math.cos(angle) * (from + 150) * 1.25, 360 + Math.sin(angle) * (from + 150) * 0.85);
      c.stroke();
    }
  }

  function warnings(c, race) {
    const { player } = race;
    const chased = race.items.tops.some((top) => top.owner !== player && top.target === player && Math.hypot(top.x - player.x, top.z - player.z) < 60);
    if (chased && Math.floor(race.clock * 8) % 2 === 0) text(c, '! SPIN TOP BEHIND YOU !', 640, 600, 30, '#ff6a4d', 'center');
    if (player.wrongWay && player.spin <= 0) text(c, 'WRONG WAY', 640, 300, 60, '#ff5a4d', 'center');
  }

  function countdown(c, race) {
    if (race.phase === 'countdown' && race.countdown <= 3) text(c, String(Math.ceil(race.countdown)), 640, 262, 130, '#ffd23c', 'center');
    else if (race.phase === 'racing' && race.time < 0.9) text(c, 'GO!', 640, 330, 170, '#6dff9a', 'center');
  }

  function banner(c, race) {
    if (!notice || race.clock > notice.until) return;
    text(c, notice.words, 640, 238, 40, notice.color, 'center');
  }

  function react(race) {
    const say = (words, color, time = 1.6) => {
      notice = { words, color, until: race.clock + time };
    };
    for (const e of race.events) {
      if (e.kart !== race.player) {
        if (e.type === 'hit' && e.by === race.player) say(`${e.kart.racer.name} SPUN OUT!`, '#ffd23c');
        continue;
      }
      if (e.type === 'lap') say(e.kart.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${e.kart.lap}`, '#ffd23c', 2.2);
      if (e.type === 'boost') say(e.tier > 1 ? 'SUPER DRIFT BOOST!' : 'DRIFT BOOST!', e.tier > 1 ? '#ffb02e' : '#7fe0ff', 1);
      if (e.type === 'hit') say(e.by && e.by !== e.kart ? `HIT BY ${e.by.racer.name}!` : 'SPUN OUT!', '#ff6a4d');
      if (e.type === 'pop') say('BUBBLE BLOCKED IT!', '#7dffc8');
      if (e.type === 'splash') say('SPLASH! BRING A BOOST', '#7fe0ff', 2);
    }
  }

  function draw(c, race, camera, clock) {
    speedLines(c, race);
    tags(c, race, camera);
    lapAndTime(c, race);
    standings(c, race);
    placeBadge(c, race);
    itemSlot(c, race, clock);
    map.draw(c, 1260 - map.size, 18, race);
    speedo(c, race);
    warnings(c, race);
    banner(c, race);
    countdown(c, race);
  }

  return {
    draw, react,
    reset() {
      notice = null;
    },
  };
}
