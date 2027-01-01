// The little WebGL 2 the sky needs, without a library.
export function start(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const build = (type, source) => {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    return part;
  };
  gl.enable(gl.BLEND);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  // A program that is ready to draw. `set` takes numbers and arrays by the names in the shader.
  const program = (vertex, fragment) => {
    const it = gl.createProgram(), places = {};
    gl.attachShader(it, build(gl.VERTEX_SHADER, vertex));
    gl.attachShader(it, build(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(it);
    if (!gl.getProgramParameter(it, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(it).map((part) => gl.getShaderInfoLog(part)).join('\n'));
    return {
      use(uniforms) {
        gl.useProgram(it);
        for (const [name, value] of Object.entries(uniforms)) {
          const place = (places[name] ??= gl.getUniformLocation(it, name));
          if (typeof value === 'number') gl.uniform1f(place, value);
          else if (value.unit !== undefined) gl.uniform1i(place, value.unit);
          else if (value.boxes) gl.uniform4fv(place, value.boxes);
          else if (value.list) gl.uniform1fv(place, value.list);
          else gl[`uniform${value.length}fv`](place, value);
        }
      },
      at: (name) => gl.getAttribLocation(it, name),
    };
  };

  // A picture on its own texture unit, for as long as the page lives.
  let units = 0;
  const texture = (image, { small = false, repeat = false } = {}) => {
    const unit = units++;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (small) gl.generateMipmap(gl.TEXTURE_2D);
    return { unit };
  };

  // Numbers for each point: `parts` is [attribute, how many numbers], in the order they lie in `data`.
  const points = (program_, parts) => {
    const list = gl.createVertexArray(), buffer = gl.createBuffer(), stride = parts.reduce((sum, [, n]) => sum + n, 0) * 4;
    gl.bindVertexArray(list);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let offset = 0;
    for (const [name, n] of parts) {
      const place = program_.at(name);
      if (place >= 0) { gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, n, gl.FLOAT, false, stride, offset); }
      offset += n * 4;
    }
    gl.bindVertexArray(null);
    let count = 0;
    return {
      fill(data) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); count = (data.length * 4) / stride; },
      draw() { gl.bindVertexArray(list); gl.drawArrays(gl.POINTS, 0, count); gl.bindVertexArray(null); },
    };
  };

  // Many of one thing: a rectangle each (corners from gl_VertexID), with its own numbers. `parts` as above.
  const many = (program_, parts) => {
    const list = gl.createVertexArray(), buffer = gl.createBuffer(), stride = parts.reduce((sum, [, n]) => sum + n, 0) * 4;
    gl.bindVertexArray(list);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let offset = 0;
    for (const [name, n] of parts) {
      const place = program_.at(name);
      if (place >= 0) { gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, n, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(place, 1); }
      offset += n * 4;
    }
    gl.bindVertexArray(null);
    let count = 0;
    return {
      fill(data) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); count = (data.length * 4) / stride; },
      draw() { if (!count) return; gl.bindVertexArray(list); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); },
    };
  };

  // A picture that is drawn here and then drawn with.
  const target = ({ small = false, repeat = false } = {}) => {
    const unit = units++, image = gl.createTexture(), frame = gl.createFramebuffer(), it = { unit, w: 0, h: 0 };
    const hold = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, image); };
    it.size = (w, h) => {
      if (w === it.w && h === it.h) return false;
      Object.assign(it, { w, h }); hold();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return true;
    };
    it.on = (empty = true) => { gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, it.w, it.h); if (empty) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
    it.off = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (small) { hold(); gl.generateMipmap(gl.TEXTURE_2D); } };
    return it;
  };

  return {
    gl, program, texture, points, many, target,
    over() { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); },
    add() { gl.blendFunc(gl.ONE, gl.ONE); },
    most() { gl.blendEquation(gl.MAX); },
    less() { gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); },
    plain() { gl.blendEquation(gl.FUNC_ADD); },
    solid() { gl.blendFunc(gl.ONE, gl.ZERO); },
    quad() { gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }, // corners come from gl_VertexID
    // Once the canvas has left the page (not while React only checks its effects), hand the memory back.
    close() { setTimeout(() => { if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext(); }, 0); },
  };
}

export const picture = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`could not load ${src}`));
  image.src = src;
});
