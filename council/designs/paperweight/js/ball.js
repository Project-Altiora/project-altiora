const makeBall = async (canvas) => {
  const kit = createGL(canvas, { antialias: true, depth: true }), gl = kit.gl;
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const mip = (t) => { gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const data = async (url, options = {}) => { const i = new Image(); i.src = url; await i.decode(); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); return kit.texture(i, { mip: false, flip: false, ...options }); };
  const WAVES = PW.head + `in vec2 uv; out vec4 o;
  void main(){ vec2 g = vec2(0.); float h = 0.;
    for(int i=0;i<72;i++){ float k = float(i); float a = fract(sin(k*12.9898+4.1)*43758.5453)*6.2831853, b = fract(sin(k*78.233+1.7)*24634.6345), m = floor(mix(3., 46., pow((k+.5)/72., 1.5))), dir = (b-.5)*2.2 + .25; vec2 q = floor(vec2(sin(dir), cos(dir))*m + .5); if(q==vec2(0.)) q = vec2(0.,1.); float w = length(q), amp = pow(w, -1.42), ph = dot(q, uv)*6.2831853 + a; float s = sin(ph); h += amp*(s + .25*cos(2.*ph)); g += amp*(cos(ph) - .5*sin(2.*ph))*q; }
    o = vec4(g*.5/16. + .5, h*.18+.5, 1.); }`;
  const waves = kit.target(512, 512, { wrap: gl.REPEAT }), wavesP = kit.program(WAVES);
  kit.set(wavesP, {}); kit.fill(waves); mip(waves);
  const ground = await data('tex/ground.webp', { wrap: gl.REPEAT, mip: true });
  if (sharp) { gl.bindTexture(gl.TEXTURE_2D, ground.texture); gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  const P = { room: kit.program(PW.roomF, PW.quad), glass: kit.program(PW.glassF, PW.quad), photon: kit.program(PW.photonF, PW.photonV) };
  const lattice = (n) => { const v = new Float32Array((n + 1) * (n + 1) * 2), x = new Uint32Array(n * n * 6); for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++) { v[k++] = i / n * 2 - 1; v[k++] = j / n * 2 - 1; } for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; x.set([a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1], k); k += 6; } return [v, x]; };
  const vao = ([v, x]) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, x, gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: x.length }; };
  const light = vao(lattice(170)), caustic = kit.target(1024, 1024, { half: true });
  const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? (Array.isArray(d) ? q.get(k).split(',').map(Number) : +q.get(k)) : d;
  const field = num('field', [0, 2.6, 4.2, 4.2]);
  return {
    gl, kit,
    draw(s, f) {
      const size = kit.size(s), [w, h] = size, r = s.ratio, H = num('H', 2.28), D = num('d', 9), R = f.R * r, fo = R * Math.sqrt(D * D + (H - .933) ** 2 - 1), cx = f.cx * r, cy = h - f.cy * r;
      const I = num('I', 2.8), a = num('turn', 0) * Math.PI / 180;
      const v = {
        size, place: [cx, cy + fo * (H - .933) / D, R, fo], cam: [H, D], lamp: num('lamp', [0, .36, -3]), lampc: num('lc', [1, .48, .19]).map((v) => v * I), lampr: num('r', .12), hard: 1, amb: num('amb', [.045, .066, .118]), ambw: num('ambw', [.055, .076, .122]), room: num('room', [9, 13]), expo: num('expo', 1), turn: [Math.cos(a), Math.sin(a)], night: 0, seac: [.05, .3, 1], soft: num('soft', .12), sun: num('sun', 16), choppy: num('choppy', 1.7),
        waves, ground, caustic, field, level: num('level', -.068), ior: num('ior', 1.52), calm: num('calm', 1), clearing: 1, abso: num('abso', [2.2, .62, .42]), deepa: num('deepa', [.006, .060, .075]), deepb: num('deepb', [.001, .009, .020]), wetlight: num('wet', 1), disk: [0, 0, 0, 0], diskc: [1, 1, 1], ballc: num('ballc', [.02, .06, .08, .8]), deep: .999,
      };
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(light.a); gl.bindFramebuffer(gl.FRAMEBUFFER, caustic.frame); gl.viewport(0, 0, 1024, 1024); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (const [ior, mask] of [[1.505, [1, 0, 0]], [1.52, [0, 1, 0]], [1.542, [0, 0, 1]]]) { kit.set(P.photon, { ...v, ior, mask, px: [1024, 1024] }); gl.drawElements(gl.TRIANGLES, light.n, gl.UNSIGNED_INT, 0); }
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      kit.set(P.room, v); kit.fill();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      kit.set(P.glass, v); kit.fill();
      gl.disable(gl.BLEND);
    },
  };
};
