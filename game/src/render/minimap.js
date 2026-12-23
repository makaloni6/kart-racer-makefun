// The course map: the whole circuit, both shortcuts dashed in, the item rows, and a dot for every kart.

export function createMinimap(track, size) {
  const xs = track.path.samples.map((p) => p.x);
  const zs = track.path.samples.map((p) => p.z);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const scale = (size - 34) / Math.max(right - left, bottom - top);
  const height = (bottom - top) * scale + 34;
  const at = (x, z) => [17 + (x - left) * scale, 17 + (z - top) * scale];

  function trace(c, samples, closed) {
    c.beginPath();
    samples.forEach((p, i) => c[i === 0 ? 'moveTo' : 'lineTo'](...at(p.x, p.z)));
    if (closed) c.closePath();
  }

  function draw(c, x, y, race) {
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(12, 20, 44, 0.72)';
    c.beginPath();
    c.roundRect(0, 0, size, height, 16);
    c.fill();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    for (const route of track.shortcuts) {
      trace(c, route.path.samples, false);
      c.setLineDash([3, 7]);
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(255, 214, 92, 0.75)';
      c.stroke();
      c.setLineDash([]);
    }
    trace(c, track.path.samples, true);
    c.lineWidth = 12;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.lineWidth = 7;
    c.strokeStyle = '#4b5570';
    c.stroke();
    c.fillStyle = '#39d0ff';
    for (let i = 2; i < track.itemSpots.length; i += 9) {
      const [px, py] = at(track.itemSpots[i].x, track.itemSpots[i].z);
      c.fillRect(px - 3, py - 3, 6, 6);
    }
    const [sx, sy] = at(track.path.samples[0].x, track.path.samples[0].z);
    c.fillStyle = '#ffffff';
    c.fillRect(sx - 2, sy - 9, 4, 18);
    for (const kart of [...race.order].reverse()) {
      const [px, py] = at(kart.x, kart.z);
      const mine = kart === race.player;
      c.beginPath();
      c.arc(px, py, mine ? 8.5 : 5.5, 0, Math.PI * 2);
      c.fillStyle = kart.racer.css;
      c.fill();
      c.lineWidth = mine ? 3 : 1.5;
      c.strokeStyle = mine ? '#ffffff' : '#0c142c';
      c.stroke();
    }
    c.restore();
  }

  return { draw, size, height };
}
