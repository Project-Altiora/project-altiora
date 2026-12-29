const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

const SOLID_V = `#version 300 es
in vec4 a; in vec4 n; in vec2 e;
uniform mat4 cam; uniform vec3 at; uniform vec3 size; uniform float mirror; uniform vec4 pose;
out vec2 g; out vec2 m; out float up; flat out float dot_;
void main(){
  vec2 p = mix(a.xy, a.zw, size.z) + pose.zw * e.y;
  vec2 c = vec2(115., 0.);
  p = c + mat2(pose.x, pose.y, -pose.y, pose.x) * (p - c);
  vec3 q = at + vec3(p * size.x, e.x * size.y);
  g = p; m = mix(n.xy, n.zw, size.z); dot_ = e.y; up = q.y;
  q.y *= mirror;
  gl_Position = cam * vec4(q, 1.);
}`;
const FACE_F = `#version 300 es
precision highp float;
in vec2 g; in vec2 m; in float up; flat in float dot_; out vec4 o;
uniform vec3 face, sun; uniform float dry;
void main(){ if (up < dry) discard; o = vec4(dot_ > .5 ? sun : face, 1.); }`;
const WALL_F = `#version 300 es
precision highp float;
in vec2 g; in vec2 m; in float up; flat in float dot_; out vec4 o;
uniform vec3 lit, shade; uniform vec2 lamp; uniform float dry;
void main(){
  if (up < dry) discard;
  float c = dot(normalize(m), normalize(lamp - g));
  o = vec4(mix(shade, lit, clamp(c / max(fwidth(c), 1e-5) + .5, 0., 1.)), 1.);
}`;
const MIRROR_F = `#version 300 es
precision highp float;
in vec2 g; in vec2 m; in float up; flat in float dot_; out vec4 o;
uniform vec3 face, sun; uniform vec4 cut; uniform float dry;
void main(){
  if (up < dry) discard;
  float v = g.y / cut.x, w = fwidth(v), s = fract(v), t = clamp(cut.y - cut.z * v, 0., 1.);
  float k = v > cut.w ? 0. : clamp((t - s) / w + .5, 0., 1.) * clamp(s / w + .5, 0., 1.);
  if (t >= 1.) k = 1.;
  o = vec4(dot_ > .5 ? sun : face, k);
}`;
const FLAT_V = `#version 300 es
in vec4 a; uniform mat4 cam;
void main(){ gl_Position = cam * vec4(a.xyz, 1.); }`;
const FLAT_F = `#version 300 es
precision highp float;
out vec4 o; uniform vec3 face;
void main(){ o = vec4(face, 1.); }`;
const GROUND_F = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec3 d0, dx, dy, sky, low, sea; uniform vec2 edge, px;
float cover(float v){ return clamp(v / max(fwidth(v), 1e-7) + .5, 0., 1.); }
void main(){
  vec2 s = vec2(uv.x, 1. - uv.y) * px;
  vec3 d = d0 + dx * s.x + dy * s.y;
  float up = d.y / sqrt(d.z * d.z + edge.y * d.x * d.x);
  vec3 c = mix(low, sky, cover(up - edge.x));
  o = vec4(mix(sea, c, cover(up)), 1.);
}`;

function createWorld(canvas, quality) {
  const kit = createGL(canvas, { antialias: true, depth: true, stencil: true }), gl = kit.gl;
  const P = { face: kit.program(FACE_F, SOLID_V), wall: kit.program(WALL_F, SOLID_V), mirror: kit.program(MIRROR_F, SOLID_V), ground: kit.program(GROUND_F), flat: kit.program(FLAT_F, FLAT_V) };
  const NAMES = ['a', 'n', 'e'];
  const vaoFor = (data, program) => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    NAMES.forEach((name, i) => { const l = gl.getAttribLocation(program.p, name); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, i < 2 ? 4 : 2, gl.FLOAT, false, 40, i * 16); } });
    gl.bindVertexArray(null);
    return { vao, buffer, count: data.length / 10 };
  };
  const upload = (m) => ({ face: vaoFor(m.face, P.face), wall: vaoFor(m.wall, P.wall), mirror: vaoFor(m.face, P.mirror) });
  const drop = (m) => { for (const k of Object.keys(m)) { gl.deleteVertexArray(m[k].vao); gl.deleteBuffer(m[k].buffer); } };
  const draw = (program, part, values) => { kit.set(program, values); gl.bindVertexArray(part.vao); gl.drawArrays(gl.TRIANGLES, 0, part.count); gl.bindVertexArray(null); };
  const loose = { vao: gl.createVertexArray(), buffer: gl.createBuffer(), data: new Float32Array(4 * 6 * 160) };
  gl.bindVertexArray(loose.vao); gl.bindBuffer(gl.ARRAY_BUFFER, loose.buffer); gl.bufferData(gl.ARRAY_BUFFER, loose.data.byteLength, gl.DYNAMIC_DRAW);
  { const l = gl.getAttribLocation(P.flat.p, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 16, 0); }
  gl.bindVertexArray(null);
  const quads = (list, values) => {
    let n = 0;
    for (const [a, b, c, d] of list) { if (n + 6 > 960) break; for (const p of [a, b, c, b, d, c]) { loose.data.set(p, n * 4); loose.data[n * 4 + 3] = 1; n++; } }
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, loose.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, loose.data.subarray(0, n * 4));
    kit.set(P.flat, values); gl.bindVertexArray(loose.vao); gl.drawArrays(gl.TRIANGLES, 0, n); gl.bindVertexArray(null);
  };
  const lay = (list) => {
    const data = new Float32Array(list.length * 24);
    let n = 0;
    for (const [a, b, c, d] of list) for (const p of [a, b, c, b, d, c]) { data.set(p, n * 4); data[n * 4 + 3] = 1; n++; }
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(), l = gl.getAttribLocation(P.flat.p, 'a');
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null);
    return { flat: { vao, buffer, count: n } };
  };
  const fit = (s, grade) => {
    const full = Math.min(2, Math.max(1, Math.min(Math.sqrt(4.4e6 / (s.width * s.height)), Math.max(s.ratio, 1.75)))), ratio = Math.max(1, full * [1, 0.72, 0.54][grade]);
    return kit.size({ width: s.width, height: s.height, ratio });
  };
  return { kit, gl, P, upload, drop, draw, quads, lay, fit };
}

function view({ C, yaw = 0, pitch = 0, roll = 0, f, px, py, w, h }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const F0 = [sy, 0, cy], R0 = [cy, 0, -sy], F = [F0[0] * cp, sp, F0[2] * cp], U0 = [-F0[0] * sp, cp, -F0[2] * sp];
  const R = R0.map((v, i) => cr * v + sr * U0[i]), U = U0.map((v, i) => cr * v - sr * R0[i]);
  const near = 0.004, rows = [F.map((v, i) => (2 * px / w - 1) * v + 2 * f / w * R[i]), F.map((v, i) => (1 - 2 * py / h) * v + 2 * f / h * U[i]), F, F];
  const shift = [0, 0, -2 * near, 0], m = new Float32Array(16);
  rows.forEach((r, i) => { for (let j = 0; j < 3; j++) m[j * 4 + i] = r[j]; m[12 + i] = -(r[0] * C[0] + r[1] * C[1] + r[2] * C[2]) + shift[i]; });
  const dx = R.map((v) => v / f), dy = U.map((v) => -v / f), d0 = F.map((v, i) => v - px * dx[i] - py * dy[i]);
  const project = (p) => { const q = p.map((v, i) => v - C[i]), z = q[0] * F[0] + q[1] * F[1] + q[2] * F[2]; return [px + f * (q[0] * R[0] + q[1] * R[1] + q[2] * R[2]) / z, py - f * (q[0] * U[0] + q[1] * U[1] + q[2] * U[2]) / z, z]; };
  return { m, d0, dx, dy, F, R, U, C, f, px, py, w, h, project };
}

const aim = (v, sx, sy, z) => { const d = v.d0.map((a, i) => a + v.dx[i] * sx + v.dy[i] * sy), k = (z - v.C[2]) / d[2]; return v.C.map((c, i) => c + d[i] * k); };

function solve(lens, pins) {
  const { F, R, U } = view({ C: [0, 0, 0], ...lens }), A = [], b = [];
  for (const [P, axis, value] of pins) {
    const row = axis === 'x' ? F.map((v, i) => (value - lens.px) * v - lens.f * R[i]) : F.map((v, i) => (lens.py - value) * v - lens.f * U[i]);
    A.push(row); b.push(row[0] * P[0] + row[1] * P[1] + row[2] * P[2]);
  }
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  return [0, 1, 2].map((k) => det(A.map((r, i) => r.map((v, j) => (j === k ? b[i] : v)))) / D);
}
