// What the pictures are drawn with. Everything is measured in pixels of the canvas, from its top left corner.
const HEAD = `#version 300 es
precision highp float;
uniform vec2 view;
uniform float time;
`;
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;
// The picture keeps quiet behind words: \`words\` are the blocks of text on the screen (left, top, right, bottom),
// and \`heed\` how much each of them needs it: large letters can stand more of the picture than small ones.
// (A tall screen shows up to 19 of them at once.)
export const WORDS = 20;
const HUSH = `
uniform vec4 words[${WORDS}];
uniform float heed[${WORDS}], unit;
float hush(vec2 p, vec2 reach) {
  float loud = 1.;                      // (multiplied, and not the most of them: that would leave a crease between two)
  for (int i = 0; i < ${WORDS}; i++) {
    vec4 b = words[i]; if (b.z <= b.x) break;
    float off = length(max(max(b.xy - p, p - b.zw), 0.) / (reach * unit));
    loud *= 1. - min(.96, heed[i] * exp(-off * off * 2.6));
  }
  return 1. - loud;
}
`;
const place = 'gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.);';

// A rectangle, or the whole canvas: \`box\` is left, top, width, height.
export const BOX = `${HEAD}
uniform vec4 box;
out vec2 at;
void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 p = box.xy + at * box.zw; ${place} }`;

// --- the sky: dusk over the city, night, and first light -------------------------------------------------------------
export const SKY = `${HEAD}
uniform vec3 top, middle, low, foot;    // dusk, from the top of the screen down
uniform float night, dawn, line;        // line: where the sea will begin
in vec2 at;
out vec4 colour;
${NOISE}${HUSH}
void main() {
  vec2 p = at * view; float v = at.y / .885;
  vec3 dusk = mix(mix(mix(top, middle, smoothstep(0., .40, v)), low, smoothstep(.30, .72, v)), foot, smoothstep(.62, 1., v));
  // wet air that holds the light of the streets, and the city in it
  float wide = at.x * view.x / view.y, band = at.y + (noise(vec2(wide * .9, 3.)) - .5) * .12;
  vec3 c = mix(vec3(.018, .070, .108), vec3(.046, .185, .240), smoothstep(.0, .50, band));
  c = mix(c, vec3(.016, .056, .090), smoothstep(.56, .82, band));
  c += vec3(.150, .070, .022) * exp(-pow((band - .54) / .15, 2.)) * (.35 + .9 * noise(vec2(wide * 1.3 + 7., at.y * 1.6)));
  c *= .80 + .40 * noise(vec2(wide * 1.7 + time * .02, at.y * 2.3));
  // first light, low over the water
  float up = clamp((line - p.y) / line, 0., 1.), under = max(0., p.y - line) / view.y;
  vec3 light = mix(mix(vec3(.94, .52, .39), vec3(.62, .36, .56), smoothstep(0., .30, up)), vec3(.17, .20, .44), smoothstep(.22, .85, up));
  light = mix(light, vec3(.16, .16, .32), smoothstep(0., .36, under));
  c = mix(c, light * mix(1., .72, up), dawn * mix(.92, .74, smoothstep(.1, .9, up)));
  c *= 1. - mix(.46, .62, dawn) * hush(p, vec2(380., 300.));
  // (its fourth number is for the glass: how quiet the drops have to be here)
  colour = vec4(mix(dusk, c, night) + (hash(p + fract(time) * 61.) - .5) * 1.8 / 255., night > 0. ? hush(p, vec2(90., 64.)) : 0.);
}`;
// What is far out of focus is drawn small, and enlarged with this.
export const LARGER = `${HEAD}
uniform sampler2D small;
in vec2 at;
out vec4 colour;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { colour = vec4(texture(small, vec2(at.x, 1. - at.y)).rgb + (hash(at * view + fract(time) * 61.) - .5) * 1.8 / 255., 1.); }`;

// --- rain on the glass ---------------------------------------------------------------------------------------------------
// The drops are drawn into a picture of their own: which way the water leans (red, green), a number of its own (blue),
// and how much of it there is (alpha). It has no outline yet: where two soft edges meet, two drops become one.
export const DROP = `${HEAD}
in vec4 drop;                           // where it is, its radius, how long it is drawn out
in vec2 kind;                           // a number of its own, and which way it leans
uniform float scale;
out vec2 at;
flat out vec3 self;
void main() {
  float s = drop.w, tail = 1. + 2.3 * s;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = vec2(mix(-1.6, 1.6, q.x), mix(-1.6 * tail, 1.6, q.y)); self = vec3(kind, s);
  vec2 p = (drop.xy + at * drop.z) * scale;
  ${place}
}`;
export const DROPSHAPE = `#version 300 es
precision highp float;
in vec2 at;
flat in vec3 self;
out vec4 colour;
void main() {
  float s = self.z, tail = 1. + 2.3 * s, up = max(0., -at.y) / tail, thin = mix(1., mix(1., .34, smoothstep(.04, .62, up)), min(1., s * 1.8));
  vec2 n = vec2((at.x - self.y * .34 * at.y * (1. - .6 * min(1., s))) / thin, at.y < 0. ? -up : at.y);
  float a = atan(n.y, n.x), R = length(n);
  if (at.y < 0.) n.y *= mix(1., .42, min(1., s));               // what it draws after it is thin, and shows the lights
  R *= 1. + (.085 * sin(a * 2. + self.x * 40.) + .055 * sin(a * 3. + self.x * 90.)) * (1. - .7 * min(1., s));
  float body = smoothstep(1.56, .44, R);
  colour = vec4(clamp(n * .5 + .5, 0., 1.), self.x, 1.) * body;
}`;
// Where a drop ran, the small beads are gone for a while.
export const STROKE = `${HEAD}
in vec4 way;                            // from, to
in float wide;
uniform float scale;
out vec2 at;
void main() {
  vec2 a = way.xy * scale, b = way.zw * scale, along = b - a; float w = wide * scale, l = length(along);
  vec2 dir = l > .001 ? along / l : vec2(0., 1.), side = vec2(-dir.y, dir.x), q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = vec2(q.x * 2. - 1., 0.);
  vec2 p = mix(a - dir * w * .5, b + dir * w * .5, q.y) + side * at.x * w;
  ${place}
}`;
export const STROKEMARK = `#version 300 es
precision highp float;
in vec2 at;
out vec4 colour;
void main() { float v = smoothstep(1., .72, abs(at.x)); colour = vec4(v); }`;
export const PLAIN = `#version 300 es
precision highp float;
uniform float value;
out vec4 colour;
void main() { colour = vec4(value); }`;

// The window: beads, drops, and the way they went. Each drop is a small lens, and shows the street upside down: the
// dark road at its top, the lights in a band across it, and the bright wet air in a crescent at its foot.
export const GLASS = `${HEAD}
uniform sampler2D drops, beads, wiped, outside, behind;   // drawn here, so their first line is the lowest
uniform float rain, dawn, grain, unit;  // grain: how many times the picture of the beads goes into a px of the page
uniform float room;                     // how wide the picture of what was wiped is
in vec2 at;
out vec4 colour;
${NOISE}
vec3 out_(vec2 where, float blur) { return textureLod(outside, vec2(where.x, 1. - where.y), blur).rgb; }
vec3 through(vec2 n, float blur) {
  float R = min(1., length(n)), bend = R * R * .55 + .45;          // the nearer the edge, the further round it looks
  vec3 seen = out_(clamp(vec2(at.x - n.x * .42 * bend, .47 - n.y * .50 * bend), .01, .99), blur);
  // (in the dark every light in it sparkles; in the first light it is no brighter than the sky)
  vec3 air = out_(vec2(at.x, .45), 6.), c = seen * mix(seen * 3.2 + .55, min(seen * 1.6 + .30, vec3(1.)), dawn);
  c *= smoothstep(1.02, .72, R * smoothstep(.3, -.5, n.y));
  float foot = smoothstep(.30, .86, n.y) * smoothstep(1.02, .84, R);
  c += mix(vec3(.24, .29, .30) + air * 1.7, air * .95, dawn) * foot;
  return mix(vec3(dot(c, vec3(.3, .59, .11))), c, mix(.62, .9, dawn));
}
void main() {
  vec2 p = at * view, up = vec2(at.x, 1. - at.y);
  float dry = mix(1.04, .5, rain);      // as the rain comes the drops grow out of nothing, and as it goes they shrink
  vec4 d = texture(drops, up), b = texture(beads, vec2(p.x, -p.y) * grain / unit);
  float gone = texture(wiped, up).r, hid = 1. - .86 * texture(behind, up).a;
  float w = clamp(fwidth(d.a), .004, .2), body = smoothstep(dry - w, dry + w, d.a);
  float own = b.b / max(b.a, .001), back = smoothstep(own * .8 + .1, own * .8 + .2, (1. - gone) * mix(.25, 1., rain));
  float wb = clamp(fwidth(b.a), .01, .3), bead = smoothstep(dry - wb, dry + wb, b.a * back) * (1. - body);
  float cover = max(body * .94, bead * .8) * hid * smoothstep(0., .45, rain), haze = .06 * (1. - gone) * rain * hid;
  // wet air on the glass, and the film a drop leaves behind it: clear, with a lip of light on one side
  vec3 mist = out_(vec2(at.x, .5), 6.);
  colour = vec4((mist * 1.3 + vec3(.05, .065, .08)) * haze, haze);
  if (gone > .003) {
    float dx = 1. / room, slope = (texture(wiped, up + vec2(dx, 0.)).r - texture(wiped, up - vec2(dx, 0.)).r) * (.35 + .9 * noise(p / unit * vec2(.02, .07)));
    colour.rgb += ((vec3(.09, .10, .105) + mist * .7) * max(0., slope) - vec3(.05) * max(0., -slope)) * rain * hid;
  }
  if (cover > .003) {
    vec2 n = body > 0. ? (d.rg / max(d.a, .001) - .5) * 2. : (b.rg / max(b.a, .001) - .5) * 2.;
    n /= 1. - (dry - .5) * .8;          // a drop that has shrunk is a whole lens still
    colour = colour * (1. - cover) + vec4(through(n, body > 0. ? 1.2 : 2.6) * cover, cover);
  }
}`;

// --- the sea at first light, and in the morning ----------------------------------------------------------------------------------
export const SEA = `${HEAD}
uniform sampler2D picture;
uniform vec4 spot;
uniform float weight, clear, day, off, line, paper, flare;   // clear: how sharp it is; off: the lights are off, and it stays night
uniform vec3 sun, haze;                          // where it is and how strong; the page's own colour
in vec2 at;
out vec4 colour;
${NOISE}${HUSH}
// The eye is still on the glass at first, and then finds the sea behind it.
vec3 seen(vec2 uv) {
  float soft = 1. - clear; if (soft < .004) return texture(picture, uv).rgb;
  vec3 sum = vec3(0.);
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 12.) * soft * soft; sum += textureLod(picture, uv + vec2(cos(a), 1.5 * sin(a)) * r * .05, 6. * soft).rgb; }
  return sum / 12.;
}
void main() {
  vec2 p = at * view, uv = (p - spot.xy) / spot.zw; float down = (p.y - line) / view.y;
  float swell = 0.;
  if (down > 0.) {
    float far = 1. / (down * 5. + .06), x = (p.x - .5 * view.x) / view.y;
    swell = noise(vec2(x * far * .9 + time * .05, far * 6. + time * .30)) * .6 + noise(vec2(x * far * 2.6 - time * .07, far * 15. - time * .42)) * .4 - .5;
    uv.y += swell * .007 * smoothstep(0., .04, down);
  } else uv += (vec2(noise(uv * vec2(3., 6.) + time * .015), noise(uv * vec2(3., 6.) + 40. - time * .013)) - .5) * .012 * smoothstep(0., .12, -down);
  vec3 c = seen(uv); float grey = dot(c, vec3(.3, .59, .11));
  // before the sun is up the same place is violet, with embers along the horizon
  float ember = exp(-abs(down) * 4.6), side = exp(-pow((p.x - sun.x) / view.x * 1.5, 2.));
  vec3 first = pow(c, vec3(1.7, 2.1, 1.5)) * mix(vec3(.20, .20, .47), vec3(1.02, .56, .44), ember * (.35 + .65 * side)) + vec3(.02, .02, .06);
  float path = exp(-pow((p.x - sun.x) / (view.y * (.10 + max(down, 0.) * .5)), 2.));
  float glow = exp(-length((p - vec2(sun.x, line)) * vec2(.62, 1.)) / view.y * 3.2);
  first += vec3(1., .56, .30) * sun.z * (glow * .42 + (down > 0. ? path * smoothstep(-.05, .4, swell) * .55 * exp(-down * 3.) : 0.));
  c = mix(first, c + vec3(.05, .03, .01) * sun.z * glow, day);
  vec3 still = pow(grey, 1.6) * mix(vec3(.05, .10, .17), vec3(.12, .15, .22), side) + vec3(.012, .035, .06);
  c = mix(c, still, off);
  // its light falls off all round, and a little more behind words
  float early = 1. - smoothstep(0., .2, paper), away = length((p - vec2(sun.x, line)) / view * vec2(1.2, 1.25));
  c *= 1. - early * (1. - mix(1., .54, smoothstep(.14, .66, away)) * (1. - .38 * hush(p, vec2(420., 340.))));
  c = mix(c, haze, paper);
  c = mix(c, vec3(1., .90, .78), flare * .92 * exp(-length((p - vec2(sun.x, line)) * vec2(.55, 1.)) / view.y * 1.7));
  colour = vec4(c + (hash(p + fract(time) * 61.) - .5) * 1.6 / 255., 1.) * weight;
}`;

// --- a sun of 1,000 dots, one for each request ----------------------------------------------------------------------------------------
export const DOT = `${HEAD}
in vec3 where;                          // where it is in the disc, and its place from the top
uniform vec3 disc;                      // the middle of the disc and its radius
uniform float line, granted, sent, weight, unit, size;
out vec4 tint;
void main() {
  vec2 p = disc.xy + where.xy * disc.z;
  float young = exp(-max(0., granted - where.z) * .045);
  bool over = where.z < granted, back = where.z >= 500. && where.z < sent;
  float knock = back ? exp(-(sent - where.z) * .05) : 0.;
  vec3 gold = mix(vec3(1., .80, .46), vec3(1., .95, .80), young);
  tint = over ? vec4(gold, 1.) : vec4(mix(vec3(.80, .66, .78), vec3(1., .62, .55), knock), back ? .40 + knock * .6 : .16);
  if (!over) p.x += sin(time * 1.3 + where.y * 34.) * max(p.y - line, 0.) * .022;
  tint.a *= weight;
  gl_PointSize = size * unit * (1. + young * (over ? .5 : 0.) + knock * .4) * 2.;
  ${place}
}`;
export const DOTLIGHT = `#version 300 es
precision highp float;
in vec4 tint;
out vec4 colour;
void main() {
  float r = length(gl_PointCoord * 2. - 1.), body = smoothstep(.56, .46, r), halo = exp(-r * r * 5.) * .22 * smoothstep(1., .7, r);
  colour = vec4(tint.rgb * tint.a * (body + halo), body * tint.a);
}`;
