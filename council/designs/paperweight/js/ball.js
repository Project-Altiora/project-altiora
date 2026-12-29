const makeBall = async (canvas) => {
  const kit = createGL(canvas, { antialias: true, depth: true }), gl = kit.gl;
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const smoothen = (t) => { gl.bindTexture(gl.TEXTURE_2D, t.texture || t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
  const picture = async (name, options = {}) => { const i = new Image(); i.src = 'tex/' + name; await i.decode(); return kit.texture(i, { flip: false, ...options }); };
  const bytes = async (name) => (await fetch('tex/' + name)).arrayBuffer();
  const plain = (...c) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(c)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; };
  const BLUR = PW.head + `in vec2 uv; out vec4 o; uniform sampler2D src; uniform float mode, sig;
void main(){ vec2 s = vec2(textureSize(src,0)); vec4 a = vec4(0.); float w = 0.;
 for(int j=-3;j<=3;j++) for(int i=-3;i<=3;i++){ float k = exp(-float(i*i+j*j)/(2.*sig*sig)); vec4 c = texelFetch(src, ivec2(clamp(gl_FragCoord.xy + vec2(i,j), vec2(0.), s-1.)), 0); if(mode > .5) c = vec4(.35 + 1.1*(c.r + c.g/255.), 0., 0., 1.); a += c*k; w += k; }
 o = a/w; }`;
  const PACK = PW.head + `in vec2 uv; out vec4 o; uniform sampler2D src;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), n = textureSize(src,0)/2; o = vec4(texelFetch(src,p,0).r, texelFetch(src,p+ivec2(n.x,0),0).r, texelFetch(src,p+ivec2(0,n.y),0).r, texelFetch(src,p+n,0).r); }`;
  const WAVES = PW.head + `in vec2 uv; out vec4 o;
void main(){ vec2 g = vec2(0.); float h = 0.;
 for(int i=0;i<72;i++){ float k = float(i); float a = fract(sin(k*12.9898+4.1)*43758.5453)*6.2831853, b = fract(sin(k*78.233+1.7)*24634.6345), m = floor(mix(3., 46., pow((k+.5)/72., 1.5))), dir = (b-.5)*2.2 + .25; vec2 q = floor(vec2(sin(dir), cos(dir))*m + .5); if(q==vec2(0.)) q = vec2(0.,1.); float w = length(q), amp = pow(w, -1.42), ph = dot(q, uv)*6.2831853 + a; h += amp*(sin(ph) + .25*cos(2.*ph)); g += amp*(cos(ph) - .5*sin(2.*ph))*q; }
 o = vec4(g*.5/16. + .5, h*.18+.5, 1.); }`;
  const [ground, coralI, septa, cloud, rimB] = await Promise.all([picture('ground.webp', { wrap: gl.REPEAT }), picture('coral.webp', { mip: false }), picture('septa.webp'), picture('cloud.webp', { mip: false }), bytes('rim.bin')]);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) { gl.bindTexture(gl.TEXTURE_2D, ground.texture); gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  gl.bindTexture(gl.TEXTURE_2D, cloud.texture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  const blur = kit.program(BLUR), bake = (program, size, values, options) => { const t = kit.target(...size, options); kit.set(program, values); kit.fill(t); return smoothen(t); };
  const coral = bake(blur, [coralI.width, coralI.height], { src: coralI, mode: 0, sig: 1.25 }, { half: true });
  const waves = bake(kit.program(WAVES), [512, 512], {}, { wrap: gl.REPEAT });
  const maps = { ground, coral, septa, cloud, waves, rock: plain(255, 0, 0, 255), rockn: plain(128, 128, 200, 60), land: plain(0, 0, 0, 255) };

  const rim = new Uint16Array(rimB), NA = 190, NB = 100, NJ = 440, TB = Math.PI - Math.asin(.36), rings = NA + NB + 2, points = new Float32Array(rings * (NJ + 1) * 4);
  for (let i = 0, k = 0; i < rings; i++) for (let j = 0; j <= NJ; j++) {
    const a = (j % NJ) / NJ * rim.length, r0 = rim[Math.floor(a) % rim.length], r1 = rim[(Math.floor(a) + 1) % rim.length], edge = (r0 + (r1 - r0) * (a % 1)) / 65535 * Math.PI, raw = i <= NA;
    points[k++] = raw ? edge * Math.pow(i / NA, .95) : edge + (TB - edge) * (i - NA - 1) / NB; points[k++] = j / NJ * Math.PI * 2; points[k++] = raw ? 0 : 1; points[k++] = edge;
  }
  const weave = (step) => {
    const at = []; for (let i = 0; i <= NA; i += step) at.push(i); for (let i = 0; i <= NB; i += step) at.push(NA + 1 + i);
    const out = new Uint32Array((at.length - 1) * NJ / step * 6); let k = 0;
    for (let i = 0; i < at.length - 1; i++) for (let j = 0; j < NJ; j += step) { const a = at[i] * (NJ + 1) + j, b = a + step, c = at[i + 1] * (NJ + 1) + j, d = c + step; out.set([a, b, c, b, d, c], k); k += 6; }
    return out;
  };
  const buffer = (kind, values) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, values, gl.STATIC_DRAW); return b; };
  const mesh = (values, index, layout, stride) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); values.bind(); layout.forEach(([at, n, offset]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, offset); }); buffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null); return { vao, n: index.length }; };
  const pointB = buffer(gl.ARRAY_BUFFER, points), shape = { bind: () => gl.bindBuffer(gl.ARRAY_BUFFER, pointB) };
  const fine = mesh(shape, weave(1), [[0, 2, 0], [1, 2, 8]], 16), rough = mesh(shape, weave(2), [[0, 2, 0], [1, 2, 8]], 16);
  fine.even = .4; rough.even = 1.5;
  const LN = 150, grid = new Float32Array((LN + 1) * (LN + 1) * 2), cells = new Uint32Array(LN * LN * 6);
  for (let j = 0, k = 0; j <= LN; j++) for (let i = 0; i <= LN; i++) { grid[k++] = i / LN * 2 - 1; grid[k++] = j / LN * 2 - 1; }
  for (let j = 0, k = 0; j < LN; j++) for (let i = 0; i < LN; i++) { const a = j * (LN + 1) + i; cells.set([a, a + 1, a + LN + 1, a + 1, a + LN + 2, a + LN + 1], k); k += 6; }
  const gridB = buffer(gl.ARRAY_BUFFER, grid), net = mesh({ bind: () => gl.bindBuffer(gl.ARRAY_BUFFER, gridB) }, cells, [[0, 2, 0]], 0);

  const caustic = maps.caustic = kit.target(1024, 1024, { half: true }), DS = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) > 1700 ? 2048 : 1024, depth = gl.createTexture(), depthF = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, DS, DS, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, depthF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const P = { room: kit.program(PW.roomF, PW.quad), glass: kit.program(PW.glassF, PW.quad), photon: kit.program(PW.photonF, PW.photonV), A: kit.program(PW.coralF, PW.matterV('A')) };
  let towns = 0, townA = null, mirror = null, later = false;
  const rest = async () => {
    const [rockI, rocknI, land, cityB] = await Promise.all([picture('rock.png', { mip: false }), picture('rockn.webp', { mip: false }), picture('land.webp'), bytes('cities.bin')]);
    maps.rock = bake(blur, [rockI.width, rockI.height], { src: rockI, mode: 1, sig: .55 }, { half: true });
    maps.rockn = bake(kit.program(PACK), [rocknI.width / 2, rocknI.height / 2], { src: rocknI });
    maps.land = land;
    P.B = kit.program(PW.stoneF, PW.matterV('B')); P.C = kit.program(PW.planetF, PW.matterV('C')); P.dB = kit.program(PW.depthF, PW.matterV('B', true)); P.dC = kit.program(PW.depthF, PW.matterV('C', true)); P.city = kit.program(PW.cityF, PW.cityV);
    const c = new Uint16Array(cityB), f = Float32Array.from(c, (v) => v / 65535); towns = f.length / 3;
    townA = gl.createVertexArray(); gl.bindVertexArray(townA); buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buffer(gl.ARRAY_BUFFER, f); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
    later = true;
  };
  const set = (p, v) => { kit.set(p, v); if (p.at.shade) { gl.activeTexture(gl.TEXTURE0 + 12); gl.bindTexture(gl.TEXTURE_2D, depth); gl.uniform1i(p.at.shade.where, 12); gl.activeTexture(gl.TEXTURE0); } };
  const mesher = (p, v, m) => { set(p, { ...v, even: m.even || 0 }); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); };
  const times = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const seen = (L) => {
    const f = [-L[0], .933 - L[1], -L[2]], D = Math.max(1.7, Math.hypot(...f)), z = f.map((v) => v / Math.hypot(...f)), up = Math.abs(z[1]) > .97 ? [1, 0, 0] : [0, 1, 0], c = [z[1] * up[2] - z[2] * up[1], z[2] * up[0] - z[0] * up[2], z[0] * up[1] - z[1] * up[0]], n = Math.hypot(...c), X = c.map((v) => v / n), Y = [X[1] * z[2] - X[2] * z[1], X[2] * z[0] - X[0] * z[2], X[0] * z[1] - X[1] * z[0]], dot = (a) => a.reduce((s, v, i) => s + v * L[i], 0);
    const s = Math.sqrt(D * D - 1.9) / 1.38, a = D - 1.38, b = D + 14;
    return times(new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, -(b + a) / (b - a), -1, 0, 0, -2 * b * a / (b - a), 0]), new Float32Array([X[0], Y[0], -z[0], 0, X[1], Y[1], -z[1], 0, X[2], Y[2], -z[2], 0, -dot(X), -dot(Y), dot(z), 1]));
  };
  const H = 2.28, D = 9, EDGE = 9, WALL = 13;
  const reflectTarget = (w, h) => { if (mirror && mirror.width === w && mirror.height === h) return mirror; if (mirror) { gl.deleteTexture(mirror.texture); gl.deleteFramebuffer(mirror.frame); gl.deleteRenderbuffer(mirror.deep); } mirror = kit.target(w, h, { half: true }); mirror.deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.deep); return mirror; };
  return {
    gl, kit, rest, get whole() { return later; },
    view(s) {
      const w = s.width, h = s.height, wide = w / h > 1.05, brow = wide && h < 480 ? 64 : 88, k = Math.sqrt(D * D + (H - .933) ** 2 - 1) * ((H - .933) / D - H / (D + EDGE));
      const R = wide ? Math.min(h * .345, w * .22, (h * .5 - brow - 2) / (1.39 - k)) : Math.min(w * .40, h * .205), side = document.dir === 'rtl' ? -1 : 1, cx = wide ? w * (.5 + .202 * side) : w / 2, cy = wide ? h * .5 + k * R : h - Math.max(h * .085, 52) - R * .933;
      return { wide, side, brow, R, cx, cy, line: cy - k * R };
    },
    draw(s, f, hand = {}) {
      const x = later ? s.x : Math.min(s.x, 1), size = kit.size(s), [w, h] = size, r = s.ratio, R = f.R * r, fo = R * Math.sqrt(D * D + (H - .933) ** 2 - 1), cy = h - f.cy * r, d = {};
      for (const k in DAY) if (k !== 'wide' && k !== 'tall') d[k] = DAY[k](x);
      const lamp = (f.wide ? DAY.wide : DAY.tall)(x), lean = hand.lean || [0, 0], reach = 1 - smooth(x, 2, 2.5), a = (d.turn + (hand.turn || 0)) * Math.PI / 180;
      lamp[0] = lamp[0] * f.side + lean[0] * .5 * reach; lamp[1] += lean[1] * -.22 * reach * smooth(x, .1, 1);
      const v = {
        ...maps, ...d, size, cam: [H, D], room: [EDGE, WALL], turn: [Math.cos(a), Math.sin(a)], place: [f.cx * r, cy + fo * (H - .933) / D, R, fo], eye: [0, H, D], lamp, soft: .10, expo: 1,
        core: [0, .933 - .55 * (1 - smooth(x, 2.4, 2.8)), 0], corec: [1, .80, .55].map((c) => c * 5.4 * d.glow), seac: [.11, .39, .90], globe: globeOf(69, -23.4, DAY.turn(3)), cityc: [1, .66, .30], tablec: [.60, .585, .57], wallc: [.78, .775, .77],
        ior: 1.52, calm: 1, choppy: 1.7, cloudy: 1, abso: [2.2, .62, .42], deepa: [.006, .060, .075], deepb: [.001, .009, .020], poke: hand.poke || [0, 1, 0, 0], quiet: hand.quiet || [-9e3, -9e3, -9e3, -9e3], brow: (f.brow + 4) * r, amp: d.amp * (1 + (hand.breath || 0)), lampon: x < 2.7 ? 1 : 0, solid: x > 1 ? 2 : x > .97 ? 1 : 0, flip: 1, grain: [1, 1], onball: 0,
      };
      const force = v.force * (lamp[0] ** 2 + (lamp[1] - .933) ** 2 + lamp[2] ** 2); v.lampc = v.tint.map((c) => c * force);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      if (v.wetlight > .002 && x < 1) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, caustic.frame); gl.viewport(0, 0, 1024, 1024); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (const [ior, mask] of [[1.505, [1, 0, 0]], [1.52, [0, 1, 0]], [1.542, [0, 0, 1]]]) mesher(P.photon, { ...v, ior, mask, px: [1024, 1024] }, net);
        gl.disable(gl.BLEND);
      }
      const kind = x <= 1 ? 'A' : x <= 2 ? 'B' : 'C';
      if (v.shaded > 0 && x > 1) {
        v.sunm = seen(lamp); gl.bindFramebuffer(gl.FRAMEBUFFER, depthF); gl.viewport(0, 0, DS, DS); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
        mesher(P['d' + kind], v, rough); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST);
      }
      const object = (v, target, m) => {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (x < .995 && v.skin > 0) { set(P.glass, v); kit.fill(target); }
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); mesher(P[kind], v, m); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      };
      const mw = Math.ceil(w / 3), mh = Math.ceil(h / 3), m = reflectTarget(mw, mh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.frame); gl.viewport(0, 0, mw, mh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      object({ ...v, flip: -1, eye: [0, -H, D], grain: [w / mw, h / mh] }, m, rough); smoothen(m); v.mirror = m;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);
      set(P.room, v); kit.fill();
      if (v.lit > 0 && later) this.town(v, 0);
      object(v, null, R > 400 ? fine : rough);
      if (v.lit > 0 && later) this.town(v, 1);
    },
    town(v, onball) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); set(P.city, { ...v, onball }); gl.bindVertexArray(townA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, towns); gl.bindVertexArray(null); gl.disable(gl.BLEND); },
  };
};
