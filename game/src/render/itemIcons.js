// Flat icons for the five items, used in the item slot and on the title screen.
import { ITEMS } from '../config.js';

const DRAWINGS = {
  gust(c) {
    c.lineWidth = 0.2;
    c.lineCap = 'round';
    for (const [y, w] of [[-0.45, 0.5], [0, 0.85], [0.45, 0.4]]) {
      c.beginPath();
      c.moveTo(-0.85, y);
      c.lineTo(w - 0.25, y);
      c.arc(w - 0.25, y - 0.2, 0.2, Math.PI / 2, -Math.PI * 0.9, true);
      c.stroke();
    }
  },
  top(c) {
    c.beginPath();
    c.moveTo(-0.85, -0.25);
    c.lineTo(0.85, -0.25);
    c.lineTo(0, 0.95);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd23c';
    c.fillRect(-0.85, -0.42, 1.7, 0.3);
    c.fillStyle = '#fff3d6';
    c.fillRect(-0.12, -0.95, 0.24, 0.55);
  },
  jelly(c) {
    c.beginPath();
    c.arc(0, 0.1, 0.8, Math.PI, 0);
    c.quadraticCurveTo(1, 0.75, 0.6, 0.7);
    c.lineTo(-0.6, 0.7);
    c.quadraticCurveTo(-1, 0.75, -0.8, 0.1);
    c.fill();
    c.fillStyle = '#ffffff';
    for (const x of [-0.3, 0.3]) {
      c.beginPath();
      c.arc(x, 0, 0.2, 0, 7);
      c.fill();
    }
    c.fillStyle = '#1a1030';
    for (const x of [-0.26, 0.34]) {
      c.beginPath();
      c.arc(x, 0.03, 0.1, 0, 7);
      c.fill();
    }
  },
  bubble(c) {
    c.globalAlpha = 0.35;
    c.beginPath();
    c.arc(0, 0, 0.85, 0, 7);
    c.fill();
    c.globalAlpha = 1;
    c.lineWidth = 0.13;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 0.55, Math.PI * 1.05, Math.PI * 1.45);
    c.strokeStyle = '#ffffff';
    c.stroke();
  },
  storm(c) {
    c.beginPath();
    c.moveTo(0.15, -1);
    c.lineTo(0.8, -0.2);
    c.lineTo(0, 0.7);
    c.lineTo(-0.55, -0.3);
    c.closePath();
    c.fill();
    c.fillStyle = '#ff4630';
    c.beginPath();
    c.moveTo(0.22, -0.55);
    c.lineTo(-0.15, 0);
    c.lineTo(0.1, 0);
    c.lineTo(-0.02, 0.42);
    c.lineTo(0.42, -0.16);
    c.lineTo(0.15, -0.16);
    c.closePath();
    c.fill();
    c.lineWidth = 0.1;
    c.beginPath();
    c.moveTo(0, 0.7);
    c.quadraticCurveTo(-0.5, 0.65, -0.45, 1);
    c.stroke();
  },
};

export function drawItemIcon(c, kind, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = ITEMS[kind].color;
  c.strokeStyle = ITEMS[kind].color;
  DRAWINGS[kind](c);
  c.restore();
}
