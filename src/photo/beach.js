// A beach from straight above, and its surf: the sheet of water runs up the sand, stands for a moment and
// slides back. It is the photograph itself that is stretched; the sand is smooth, so that doesn't show.
export const BEACH = { ratio: 3992 / 2992 };

export const SHADER = `#version 300 es
precision highp float;
uniform sampler2D photo, shore, mist;
uniform vec2 view;
uniform vec4 place;
uniform float time, night, end;          // end: 1 at the foot of a page, where the sand comes first and the sea last
uniform vec3 ground;
out vec4 colour;

const float REACH = .045;             // how far up the sand a wave runs, as a share of the picture

// 0 to 1 to 0: up quickly, back slowly. Neighbouring stretches of the shore are a little out of step.
float run(float x) {
  float step = texture(mist, vec2(x * .55, .37)).r, now = fract(time / 8.5 - step * .55);
  return smoothstep(0., .34, now) * (1. - smoothstep(.40, 1., now));
}

void main() {
  vec2 at = (vec2(gl_FragCoord.x, view.y - gl_FragCoord.y) - place.xy) / place.zw;
  if (end > .5) at.y = 1. - at.y;
  float x = at.x * place.z / place.w, up = run(x), hold = mix(.3, 1., smoothstep(0., .5, at.y)) * (1. - smoothstep(.72, .9, at.y));
  vec2 drift = vec2(texture(mist, vec2(x * 1.3 + time * .011, at.y * 1.7)).r, texture(mist, vec2(x * 1.6, at.y * 1.4 - time * .013)).g) - .5;
  vec2 from = at + vec2(drift.x * .012, drift.y * .009) * hold - vec2(0., (up - .35) * REACH) * hold;
  colour.rgb = texture(photo, from).rgb;
  // Sand the last wave has just left is darker for a while.
  float water = texture(shore, from).r, reached = texture(shore, at - vec2(0., .65 * REACH) * hold).r;
  colour.rgb *= 1. - .07 * clamp(reached - water, 0., 1.) * (1. - up);
  // By night the same beach under the moon; down the page the sand becomes the page.
  float grey = dot(colour.rgb, vec3(.25, .6, .15));
  colour.rgb = mix(colour.rgb, mix(vec3(grey), colour.rgb, .7) * vec3(.20, .29, .40) + .22 * smoothstep(.62, .95, grey) * vec3(.55, .72, .9) * water, night);
  float down = gl_FragCoord.y / view.y, cover = 1.;
  if (end > .5) {
    colour.rgb = mix(colour.rgb, mix(vec3(.020, .150, .205), vec3(.012, .045, .080), night), 1. - smoothstep(.02, .44, at.y));  // out to sea
    cover = 1. - smoothstep(.70, .99, at.y);                                                                                       // out of the page
  } else colour.rgb = mix(colour.rgb, ground, 1. - smoothstep(0., .3, down));
  colour = vec4(colour.rgb + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.) * cover;
}`;
