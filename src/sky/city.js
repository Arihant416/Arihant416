// Lower Manhattan at dusk, and what moves in it: the lamps, the water, the light on the mast. The
// photograph has its sky cut away; the sky behind it is this site's own. How the files were made:
// tools/photo/README.md.

// Where things are in it, as shares of its width and height: the tower, the water's edge, the mast's tip.
// A phone gets a tall piece of it. Both have the tower to the right, so that a name can stand beside it.
export const CITY = { ratio: 5900 / 2160, axis: 3900 / 5900, shore: 0.9585, tip: 0.0088 };
export const TALL = { ...CITY, ratio: 1800 / 2160, axis: 1290 / 1800 };

export const SHADER = `#version 300 es
precision highp float;
uniform sampler2D photo, lamps, mist;
uniform vec2 view;
uniform vec4 box;                   // the part of the canvas it is drawn on
uniform vec4 place;                 // the photograph: left, top, width, height
uniform vec4 mark;                  // the pointer, and how far its light reaches
uniform float time, lit, late, fade, night, wide, blur;     // night: with the lights off; late: how far into the night; blur: how far out of focus, in px
uniform vec2 mast;
uniform vec3 high, low;             // the sky over it, for the water
in vec2 at;
out vec4 colour;
const float SHORE = ${CITY.shore};

float dice(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// Is this lamp on? They come on one by one, the low floors first, and now and then one goes off for a while.
float on(vec3 lamp, vec2 at) {
  if (lamp.g < .01) return 1.;
  float a = dice(lamp.g * 3.1 + floor(at.x * 15.)), b = dice(lamp.g * 7.7 + floor(at.y * 7.) * .37);
  float turn = .06 + .56 * a + .34 * (1. - at.y), up = smoothstep(turn, turn + .035, lit * 1.08);
  float every = mix(16., 44., b), now = fract(time / every + a * 9.), quick = .35 / every;
  float off = step(.5, lamp.b) * step(.9, dice(lamp.g * 13.7 + a)) * smoothstep(0., quick, now) * (1. - smoothstep(.22, .22 + quick, now));
  return up * (1. - off * .92);
}

// The city at one point. lamps.r is how dark a window gets with its lamp off; g names the lamp, and halfway
// between two names there is no lamp, so g and b are read from the nearest texel.
vec4 city(vec2 at, float blur) {
  vec4 c = blur > 0. ? textureLod(photo, at, blur) : texture(photo, at);
  ivec2 most = textureSize(lamps, 0) - 1;
  vec3 lamp = vec3(textureLod(lamps, at, 0.).r, texelFetch(lamps, clamp(ivec2(at * vec2(most + 1)), ivec2(0), most), 0).gb);
  float up = on(lamp, at), lamplight = up * (1. - lamp.r);
  c.rgb *= mix(lamp.r, 1., up);
  c.rgb *= mix(mix(.34, 1., smoothstep(0., 1., lit)) * mix(1., .42, late), 1., lamplight);
  c.rgb = mix(c.rgb, c.rgb * mix(.66, 1.14, lamplight), night);
  float warm = smoothstep(.03, .3, c.r - c.b), grey = dot(c.rgb, vec3(.3, .59, .11));
  c.rgb = mix(c.rgb, grey * vec3(1.2, .99, .6), warm * mix(.35, .7, lamplight));
  vec2 far = (at * place.zw + place.xy - mark.xy) / max(mark.z, 1.);
  c.rgb *= 1. + lamplight * exp(-dot(far, far)) * mark.w * .55;
  return c;
}

// The city upside down, drawn out and broken up by the waves.
vec3 water(vec2 at, float down) {
  float deep = smoothstep(0., .2, down), x = (at.x - mast.x) * place.z / place.w * .4;
  float soft = smoothstep(0., 9., blur);
  float slow = (texture(mist, vec2(x * 1.5 + time * .012, down * 34. - time * .13)).r - .5) * (1. - soft);
  float fast = (texture(mist, vec2(x * 3.1 - time * .018, down * 71. + time * .17)).g - .5) * (1. - soft);
  vec3 sum = vec3(0.), sky = mix(low, high, .35);
  for (int i = 0; i < 4; i++) {
    float spread = (float(i) / 3. - .5) * .1 * (.3 + deep);
    vec4 c = city(vec2(at.x + (slow * .01 + fast * .006) * (.35 + deep) * wide, SHORE - .02 - (at.y - SHORE) * 2.9 - spread * (1. + 3. * soft) - fast * .05), 2.6 + soft * 2.6);
    sum += c.rgb + sky * (1. - c.a) * .62;
  }
  float chop = smoothstep(-.32, .38, slow * .6 + fast * .75);
  return mix(vec3(.045, .11, .17), vec3(.02, .055, .095), max(night, late)) + sum * .25 * mix(.16, .92, chop) * mix(.86, .44, deep);
}

// The city out of focus: what a lens makes of it, from fourteen places round each point.
vec4 soft(vec2 at) {
  vec4 sum = vec4(0.);
  float far = max(0., log2(blur * float(textureSize(photo, 0).y) / place.w / 2.5));
  for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 14.) * blur; sum += textureLod(photo, at + vec2(cos(a), sin(a)) * r / place.zw, far); }
  sum /= 14.;
  return vec4(sum.rgb * mix(mix(.62, .5, night), .46, late), sum.a);
}

void main() {
  vec2 p = (at * box.zw + box.xy - place.xy) / place.zw;
  float line = (1. + blur) / place.w, below = smoothstep(SHORE - line, SHORE + line, p.y), down = (p.y - SHORE) * place.w / view.y;
  float gone = smoothstep(.3, 2.4, blur);
  colour = gone >= 1. || p.y < 0. || p.x < 0. || p.x > 1. ? vec4(0.) : city(p, 0.);
  if (gone > 0.) colour = mix(colour, soft(p), gone);
  if (below > 0.) colour = mix(colour, vec4(water(p, down), 1.), below);
  // Colour without cover only adds light: the city's glow in the air round it, and the light on the mast.
  vec3 glow = textureLod(photo, vec2(p.x, clamp(p.y, 0., SHORE)), 6.5).rgb * smoothstep(.15, 1., lit);
  colour.rgb += glow * vec3(1.1, .93, .7) * mix(.1, .17, night) * (1. - colour.a);
  float far = length((p - mast) * place.zw / place.w) * 1000.;
  colour.rgb += vec3(1., .18, .22) * pow(.5 + .5 * sin(time * 1.9), 5.) * smoothstep(.75, .9, lit) * (1. - gone) * (exp(-far * far / 6.) * 1.1 + exp(-far / 9.) * .4);
  colour *= fade;
}`;

// Soft noise that repeats, in two channels: what the water moves by.
export function mist(N = 256) {
  const noise = new Uint8Array(N * N * 4).fill(255);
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
  return new ImageData(new Uint8ClampedArray(noise.buffer), N, N);
}
