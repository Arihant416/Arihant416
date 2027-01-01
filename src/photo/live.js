// A photograph that moves: one triangle over the whole canvas and one shader (WebGL 2, no library).
// `open` resolves to { draw(uniforms), close() }, or to null where it can't run.
const VERTEX = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`;

// Soft noise that repeats, in two channels: what the water and the air move by.
const N = 256;
let noise = null;
function mist() {
  if (noise) return noise;
  noise = new Uint8Array(N * N * 4).fill(255);
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(N * N);
    for (let octave = 0, cells = 4 - channel, size = 1; octave < 5; octave++, cells *= 2, size *= 0.52) {
      const grid = new Float32Array(cells * cells).map(next);
      for (let y = 0; y < N; y++) {
        const v = (y / N) * cells, j = v | 0, b = ease(v - j), top = j * cells, low = ((j + 1) % cells) * cells;
        for (let x = 0; x < N; x++) {
          const u = (x / N) * cells, i = u | 0, k = (i + 1) % cells, a = ease(u - i);
          sum[y * N + x] += size * ((grid[top + i] * (1 - a) + grid[top + k] * a) * (1 - b) + (grid[low + i] * (1 - a) + grid[low + k] * a) * b);
        }
      }
    }
    const [least, most] = sum.reduce(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [Infinity, -Infinity]);
    sum.forEach((v, i) => { noise[i * 4 + channel] = (255 * (v - least)) / (most - least); });
  }
  return noise;
}

// A picture of the page itself, once it is there. One that is broken already has nothing more to say.
export const loaded = (img) => new Promise((done, fail) => {
  if (img.naturalWidth && img.complete) { done(); return; }
  if (img.complete) { fail(new Error('no photograph')); return; }
  img.addEventListener('load', done, { once: true }); img.addEventListener('error', fail, { once: true });
});

const load = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`could not load ${src}`));
  image.src = src;
});

// `pictures`: { uniform: url | image element }. The first is the photograph; it gets smaller copies of
// itself (mipmaps), which also serve as its blur.
export async function open(canvas, shader, pictures) {
  const images = await Promise.all(Object.values(pictures).map((from) => (typeof from === 'string' ? load(from) : from)));
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const build = (type, source) => {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    return part;
  };
  const program = gl.createProgram();
  gl.attachShader(program, build(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, build(gl.FRAGMENT_SHADER, shader));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) console.error(gl.getAttachedShaders(program).map((part) => gl.getShaderInfoLog(part)).join('\n'));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'at'), 2, gl.FLOAT, false, 0, 0);

  const texture = (unit, name, repeat, small, fill) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    fill();
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (small) gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  };
  Object.keys(pictures).forEach((name, i) => texture(i, name, false, i === 0, () => {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[i]);
  }));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  texture(images.length, 'mist', true, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, mist()));

  const places = {};
  return {
    draw(uniforms) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const [name, value] of Object.entries(uniforms)) {
        const place = (places[name] ??= gl.getUniformLocation(program, name));
        if (typeof value === 'number') gl.uniform1f(place, value); else gl[`uniform${value.length}fv`](place, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // Once the canvas has left the page (not while React only checks its effects), hand the memory back.
    close() { setTimeout(() => { if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext(); }, 0); },
  };
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
