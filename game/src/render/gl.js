// The WebGL2 layer: shaders, the sun's shadow map, solid meshes and the soft translucent quads.
// Everything above this file speaks in meshes, matrices and colours.
import { multiply } from './matrix.js';

const SHADOW_SIZE = 2048;
export const FLOATS = 10;

const SOLID_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
uniform mat4 uView, uModel, uSun;
uniform float uTime;
out vec3 vWorld, vNormal, vColor;
out vec4 vSun;
flat out int vMat;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vMat = int(aColor.a + 0.5);
  if (vMat == 6) world.y += sin(uTime * 5.0 + world.x * 1.3 + world.z * 1.1) * 0.16;
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vColor = aColor.rgb;
  vSun = uSun * world;
  gl_Position = uView * world;
}`;

// Materials: 0 plain, 1 racer paint, 2 glowing, 3 grass and sand, 4 asphalt, 5 water, 6 cloth in the wind.
const SOLID_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vWorld, vNormal, vColor;
in vec4 vSun;
flat in int vMat;
uniform vec3 uEye, uTint, uSunDir;
uniform float uTime, uFlash;
uniform sampler2DShadow uShadow;
out vec4 outColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float sunlight(vec3 n) {
  vec3 p = vSun.xyz * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  p.z -= 0.0011 + 0.0016 * (1.0 - max(dot(n, uSunDir), 0.0));
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) lit += texture(uShadow, vec3(p.xy + vec2(x, y) / ${SHADOW_SIZE}.0, p.z));
  return lit / 9.0;
}
void main() {
  vec3 toEye = uEye - vWorld;
  float away = length(toEye);
  toEye /= away;
  vec3 n = normalize(vNormal);
  if (dot(n, toEye) < 0.0) n = -n;
  vec3 base = vColor;
  float gloss = 0.0;
  if (vMat == 1) { base = vColor * uTint; gloss = 0.55; }
  if (vMat == 3) base *= 0.8 + 0.28 * noise(vWorld.xz * 0.22) + 0.16 * noise(vWorld.xz * 1.9);
  if (vMat == 4) base *= 0.86 + 0.13 * noise(vWorld.xz * 0.35) + 0.13 * noise(vWorld.xz * 7.0) * smoothstep(70.0, 10.0, away);
  if (vMat == 5) {
    vec2 q = vWorld.xz * 0.21;
    float a = noise(q + uTime * 0.35), b = noise(q * 2.3 - uTime * 0.5);
    n = normalize(vec3((a - 0.5) * 0.5, 1.0, (b - 0.5) * 0.5));
    base = mix(base, vec3(0.55, 0.92, 0.95), smoothstep(0.62, 0.8, a * 0.6 + b * 0.5) * 0.55);
    gloss = 1.0;
  }
  float sun = max(dot(n, uSunDir), 0.0) * sunlight(n);
  vec3 sky = mix(vec3(0.42, 0.38, 0.36), vec3(0.56, 0.68, 0.86), n.y * 0.5 + 0.5);
  vec3 lit = base * (sky * 0.78 + vec3(1.0, 0.9, 0.72) * sun * 1.02);
  vec3 halfway = normalize(uSunDir + toEye);
  lit += vec3(1.0, 0.95, 0.8) * gloss * pow(max(dot(n, halfway), 0.0), 60.0) * min(sun * 2.0, 1.0);
  if (vMat == 1) lit += vec3(0.5, 0.7, 0.9) * 0.18 * pow(1.0 - max(dot(n, toEye), 0.0), 3.0);
  if (vMat == 2) lit = base * 1.15;
  lit = mix(lit, vec3(1.0), uFlash);
  float fog = 1.0 - exp(-pow(away / 330.0, 2.0));
  outColor = vec4(mix(lit, vec3(0.74, 0.87, 0.95), fog * 0.85), 1.0);
}`;

const SHADOW_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uSun, uModel;
void main() { gl_Position = uSun * uModel * vec4(aPos, 1.0); }`;
const SHADOW_FS = `#version 300 es
precision mediump float;
void main() {}`;

const SOFT_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aShape;
layout(location=2) in vec4 aColor;
uniform mat4 uView;
out vec3 vShape;
out vec4 vColor;
void main() { vShape = aShape; vColor = aColor; gl_Position = uView * vec4(aPos, 1.0); }`;
// Shape z picks the look: 0 flat quad, 1 soft puff, 2 ring, 3 bubble shell, 4 star.
const SOFT_FS = `#version 300 es
precision mediump float;
in vec3 vShape;
in vec4 vColor;
out vec4 outColor;
void main() {
  float r = length(vShape.xy);
  float a = 1.0;
  if (vShape.z > 3.5) a = r < 0.62 + 0.36 * cos(5.0 * atan(vShape.x, vShape.y)) ? 1.0 : 0.0;
  else if (vShape.z > 2.5) a = r > 1.0 ? 0.0 : 0.16 + 0.84 * pow(r, 5.0) + 0.7 * smoothstep(0.24, 0.05, length(vShape.xy - vec2(-0.4, 0.45)));
  else if (vShape.z > 1.5) a = smoothstep(0.62, 0.78, r) * smoothstep(1.0, 0.9, r);
  else if (vShape.z > 0.5) a = smoothstep(1.0, 0.35, r);
  outColor = vec4(vColor.rgb, vColor.a * min(a, 1.0));
}`;

const SKY_VS = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.9999, 1.0); }`;
const SKY_FS = `#version 300 es
precision highp float;
uniform vec3 uRight, uUp, uForward, uSunDir;
uniform vec2 uSize, uLens;
uniform float uTime;
out vec4 outColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec3 d = normalize(uForward + uRight * p.x * uLens.x + uUp * p.y * uLens.y);
  vec3 sky = mix(vec3(0.78, 0.9, 0.96), vec3(0.16, 0.5, 0.88), smoothstep(0.0, 0.5, d.y));
  float sun = max(dot(d, uSunDir), 0.0);
  sky += vec3(1.0, 0.8, 0.5) * (pow(sun, 9.0) * 0.28 + smoothstep(0.9985, 0.9992, sun));
  if (d.y > 0.01) {
    vec2 q = d.xz / (d.y + 0.16) * 1.5 + uTime * 0.012;
    float c = noise(q) * 0.55 + noise(q * 2.1) * 0.28 + noise(q * 4.7) * 0.17;
    sky = mix(sky, vec3(1.0, 0.99, 0.97), smoothstep(0.52, 0.7, c) * smoothstep(0.01, 0.16, d.y) * 0.92);
  }
  outColor = vec4(sky, 1.0);
}`;

function compile(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function createShadowMap(gl) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, target };
}

export function createGraphics(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return null;
  const solid = compile(gl, SOLID_VS, SOLID_FS);
  const shadow = compile(gl, SHADOW_VS, SHADOW_FS);
  const soft = compile(gl, SOFT_VS, SOFT_FS);
  const sky = compile(gl, SKY_VS, SKY_FS);
  const shadowMap = createShadowMap(gl);
  const empty = gl.createVertexArray();
  const softBuffer = gl.createBuffer();
  const softArray = gl.createVertexArray();
  layout(softArray, softBuffer);

  function layout(array, buffer) {
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([slot, size, offset]) => {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, FLOATS * 4, offset);
    });
    gl.bindVertexArray(null);
  }

  /** Upload a finished list of vertices (position, normal, colour + material). */
  function mesh(floats) {
    const buffer = gl.createBuffer();
    const array = gl.createVertexArray();
    layout(array, buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(floats), gl.STATIC_DRAW);
    return { array, count: floats.length / FLOATS };
  }

  function drawList(list, uniforms, tinted) {
    for (const item of list) {
      gl.uniformMatrix4fv(uniforms.uModel, false, item.model);
      if (tinted) {
        gl.uniform3fv(uniforms.uTint, item.tint ?? [1, 1, 1]);
        gl.uniform1f(uniforms.uFlash, item.flash ?? 0);
      }
      gl.bindVertexArray(item.mesh.array);
      gl.drawArrays(gl.TRIANGLES, 0, item.mesh.count);
    }
  }

  /** Paint one frame: shadow pass, sky, solid things, then the translucent quads over them. */
  function draw({ camera, sunView, sunDir, solids, softQuads, time }) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowMap.target);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shadow.program);
    gl.uniformMatrix4fv(shadow.uniforms.uSun, false, sunView);
    drawList(solids.filter((item) => !item.shadeless), shadow.uniforms, false);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const view = multiply(camera.projection, camera.view);
    gl.useProgram(solid.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap.texture);
    gl.uniform1i(solid.uniforms.uShadow, 0);
    gl.uniformMatrix4fv(solid.uniforms.uView, false, view);
    gl.uniformMatrix4fv(solid.uniforms.uSun, false, sunView);
    gl.uniform3fv(solid.uniforms.uEye, camera.eye);
    gl.uniform3fv(solid.uniforms.uSunDir, sunDir);
    gl.uniform1f(solid.uniforms.uTime, time);
    drawList(solids, solid.uniforms, true);

    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(sky.program);
    gl.uniform3fv(sky.uniforms.uRight, camera.right);
    gl.uniform3fv(sky.uniforms.uUp, camera.up);
    gl.uniform3fv(sky.uniforms.uForward, camera.forward);
    gl.uniform3fv(sky.uniforms.uSunDir, sunDir);
    gl.uniform2f(sky.uniforms.uSize, canvas.width, canvas.height);
    gl.uniform2fv(sky.uniforms.uLens, camera.lens);
    gl.uniform1f(sky.uniforms.uTime, time);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (softQuads.length > 0) {
      gl.useProgram(soft.program);
      gl.uniformMatrix4fv(soft.uniforms.uView, false, view);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(softArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, softBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(softQuads), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, softQuads.length / FLOATS);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  return { mesh, draw };
}
