const QUAD = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
function createGL(canvas, options = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', ...options });
  if (!gl) return null;
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aside = gl.getExtension('KHR_parallel_shader_compile');
  const api = {
    gl,
    program(fragment, vertex = QUAD) {
      const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, source.trim());
        gl.compileShader(s);
        gl.attachShader(p, s);
        return s;
      });
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      const made = {
        p, done: null,
        get ready() { return !!made.done || !aside || gl.getProgramParameter(p, aside.COMPLETION_STATUS_KHR); },
        finish() {
          if (made.done) return made.done;
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p), ...parts.map((s) => gl.getShaderInfoLog(s))].join('\n'));
          const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = { where: gl.getUniformLocation(p, u.name), type: u.type, many: u.size > 1 }; }
          return made.done = at;
        },
      };
      return made;
    },
    set(program, values) {
      const at = program.finish();
      gl.useProgram(program.p);
      let unit = 0;
      for (const [name, u] of Object.entries(at)) {
        const value = values[name];
        if (value === undefined) continue;
        if (u.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.texture || value); gl.uniform1i(u.where, unit++); }
        else if (u.type === gl.FLOAT) u.many ? gl.uniform1fv(u.where, value) : gl.uniform1f(u.where, value);
        else if (u.type === gl.INT || u.type === gl.BOOL) gl.uniform1i(u.where, value);
        else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.where, value);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.where, value);
        else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.where, value);
        else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.where, false, value);
        else if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.where, false, value);
      }
    },
    fill(target = null) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.frame : null);
      gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    texture(source, { wrap = gl.CLAMP_TO_EDGE, mip = true, flip = true } = {}) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return { texture, width: source.width, height: source.height };
    },
    async load(url, options) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return api.texture(image, options);
    },
    target(width, height, { half = false, wrap = gl.CLAMP_TO_EDGE } = {}) {
      if (half) gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      const texture = gl.createTexture(), frame = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame, width, height };
    },
    size(state) {
      const w = Math.round(state.width * state.ratio), h = Math.round(state.height * state.ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return [w, h];
    },
  };
  return api;
}
