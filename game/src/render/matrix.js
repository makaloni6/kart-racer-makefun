// The few column-major 4x4 matrices the renderer needs.

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

export function perspective(lensX, lensY, near, far) {
  const depth = near - far;
  return new Float32Array([1 / lensX, 0, 0, 0, 0, 1 / lensY, 0, 0, 0, 0, (far + near) / depth, -1, 0, 0, (2 * far * near) / depth, 0]);
}

export function orthographic(half, near, far) {
  const depth = near - far;
  return new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, 2 / depth, 0, 0, 0, (far + near) / depth, 1]);
}

const normal = (v) => {
  const len = Math.hypot(...v) || 1;
  return v.map((c) => c / len);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function lookAt(eye, target) {
  const forward = normal([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  const right = normal(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const view = new Float32Array([
    right[0], up[0], -forward[0], 0, right[1], up[1], -forward[1], 0, right[2], up[2], -forward[2], 0,
    -dot(right, eye), -dot(up, eye), dot(forward, eye), 1,
  ]);
  return { view, forward, right, up };
}

/** Place a model whose nose points along +x: heading about y, then pitch and roll, then scale. */
export function place(x, y, z, heading = 0, pitch = 0, roll = 0, scale = 1) {
  const [ch, sh, cp, sp, cr, sr] = [Math.cos(heading), Math.sin(heading), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const f = [ch * cp, sp, sh * cp];
  const side = [-sh, 0, ch];
  const top = [-ch * sp, cp, -sh * sp];
  const u = top.map((c, i) => c * cr + side[i] * sr);
  const r = side.map((c, i) => c * cr - top[i] * sr);
  return new Float32Array([...f.map((c) => c * scale), 0, ...u.map((c) => c * scale), 0, ...r.map((c) => c * scale), 0, x, y, z, 1]);
}
