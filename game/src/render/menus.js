// Title, pause and results screens, with buttons that work by mouse as well as by key.
import { ITEMS, TITLE } from '../config.js';
import { drawItemIcon } from './itemIcons.js';
import { formatTime, panel, placeName, text } from './hud.js';

const KEYS = [
  ['W / UP', 'accelerate'], ['S / DOWN', 'brake, reverse'], ['A D / LEFT RIGHT', 'steer'],
  ['SPACE / SHIFT', 'hold in a turn to drift'], ['E / CLICK', 'use item'], ['P  R  M', 'pause, restart, mute'],
];

export function createMenus() {
  let buttons = [];

  function button(c, id, label, x, y, w, color, pointer) {
    const h = 58;
    const hover = pointer && pointer.x > x && pointer.x < x + w && pointer.y > y && pointer.y < y + h;
    panel(c, x, y + 5, w, h, 18, 'rgba(6, 10, 26, 0.7)');
    panel(c, x, y - (hover ? 3 : 0), w, h, 18, color);
    text(c, label, x + w / 2, y + 39 - (hover ? 3 : 0), 26, '#ffffff', 'center');
    buttons.push({ id, x, y, w, h });
  }

  function title(c, best, pointer) {
    buttons = [];
    const shade = c.createLinearGradient(0, 0, 0, 720);
    shade.addColorStop(0, 'rgba(8, 16, 44, 0.55)');
    shade.addColorStop(0.35, 'rgba(8, 16, 44, 0)');
    shade.addColorStop(1, 'rgba(8, 16, 44, 0.45)');
    c.fillStyle = shade;
    c.fillRect(0, 0, 1280, 720);
    text(c, TITLE, 640, 118, 92, '#ffd23c', 'center');
    text(c, 'THREE LAPS  -  EIGHT KARTS  -  TWO SHORTCUTS', 640, 160, 22, '#ffffff', 'center');
    panel(c, 60, 408, 520, 264, 20);
    KEYS.forEach(([key, what], i) => {
      text(c, key, 84, 448 + i * 40, 19, '#7fe0ff', 'left', null);
      text(c, what, 306, 448 + i * 40, 18, '#ffffff', 'left', null);
    });
    panel(c, 700, 408, 520, 264, 20);
    Object.entries(ITEMS).forEach(([kind, item], i) => {
      drawItemIcon(c, kind, 738, 440 + i * 50, 17);
      text(c, item.label, 774, 447 + i * 50, 19, item.color, 'left', null);
      text(c, item.hint, 940, 447 + i * 50, 18, '#ffffff', 'left', null);
    });
    button(c, 'start', 'RACE!  [ENTER]', 500, 322, 280, '#ff4630', pointer);
    if (best) text(c, `BEST TIME ${formatTime(best)}`, 640, 204, 22, '#7dffc8', 'center');
  }

  function pause(c, pointer) {
    buttons = [];
    c.fillStyle = 'rgba(8, 14, 34, 0.6)';
    c.fillRect(0, 0, 1280, 720);
    text(c, 'PAUSED', 640, 270, 88, '#ffffff', 'center');
    button(c, 'resume', 'RESUME  [P]', 500, 330, 280, '#22a862', pointer);
    button(c, 'restart', 'RESTART  [R]', 500, 410, 280, '#ff4630', pointer);
  }

  function results(c, race, best, isRecord, pointer) {
    buttons = [];
    const { player, order } = race;
    const won = player.place === 1;
    text(c, won ? 'YOU WIN!' : `YOU FINISHED ${placeName(player.place)}`, 330, 118, won ? 92 : 46, won ? '#ffd23c' : '#ffffff', 'center');
    text(c, formatTime(player.finishTime), 330, 172, 40, '#ffffff', 'center');
    text(c, isRecord ? 'NEW BEST TIME!' : `BEST TIME ${formatTime(best)}`, 330, 208, 22, '#7dffc8', 'center');
    panel(c, 660, 40, 580, 542, 24, 'rgba(12, 20, 44, 0.84)');
    text(c, 'RACE RESULTS', 686, 88, 32, '#ffd23c', 'left', null);
    text(c, 'LAP 3/3', 1214, 88, 24, '#7fe0ff', 'right', null);
    order.forEach((kart, i) => {
      const y = 108 + i * 57;
      panel(c, 678, y, 544, 50, 11, kart === player ? 'rgba(255, 70, 48, 0.96)' : 'rgba(255, 255, 255, 0.1)');
      text(c, placeName(i + 1), 696, y + 35, 28, i === 0 ? '#ffd23c' : '#ffffff', 'left', null);
      c.fillStyle = kart.racer.css;
      c.beginPath();
      c.arc(806, y + 25, 14, 0, 7);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#ffffff';
      c.stroke();
      text(c, kart.racer.name, 836, y + 35, 28, '#ffffff', 'left', null);
      const waiting = kart.finishTime === null;
      text(c, waiting ? 'RACING...' : formatTime(kart.finishTime), 1206, y + 35, waiting ? 20 : 27, waiting ? '#9fb3d9' : '#ffffff', 'right', null);
    });
    button(c, 'restart', 'RACE AGAIN  [ENTER]', 760, 612, 380, '#ff4630', pointer);
  }

  return {
    title, pause, results,
    clear() {
      buttons = [];
    },
    hit(x, y) {
      return buttons.find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)?.id ?? null;
    },
  };
}
