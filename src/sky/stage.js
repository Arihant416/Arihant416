// Draws one moment of the night on a canvas. Which moment, and where everything stands in it, comes from
// Sky.jsx, night.js and rain.js; nothing in here decides.
import { CITY, SHADER, TALL, mist } from './city.js';
import { picture, start } from './gl.js';
import { sunDots, under } from './night.js';
import * as glsl from './shaders.js';

const BEADS = 1024; // the size of the picture of the small beads

// `photo` is the city, already loaded; `files` are the addresses of the rest.
export async function open(canvas, { photo, tall, files }) {
  const kit = start(canvas);
  if (!kit) return null;
  const { gl } = kit, shape = tall ? TALL : CITY;
  const city = kit.program(glsl.BOX, SHADER), sky = kit.program(glsl.BOX, glsl.SKY);
  const drop = kit.program(glsl.DROP, glsl.DROPSHAPE), stroke = kit.program(glsl.STROKE, glsl.STROKEMARK), plain = kit.program(glsl.BOX, glsl.PLAIN), glass = kit.program(glsl.BOX, glsl.GLASS), larger = kit.program(glsl.BOX, glsl.LARGER);
  const lamps = await picture(files.lamps);
  const cityPictures = { photo: kit.texture(photo, { small: true }), lamps: kit.texture(lamps), mist: kit.texture(mist(), { small: true, repeat: true }) };
  const water = kit.many(drop, [['drop', 4], ['kind', 2]]), ways = kit.many(stroke, [['way', 4], ['wide', 1]]);
  const drops = kit.target(), wiped = kit.target(), outside = kit.target({ small: true }), behind = kit.target(), beads = kit.target({ small: true, repeat: true });

  // The small beads are the same all the time: they are drawn once.
  beads.size(BEADS, BEADS); beads.on(); gl.enable(gl.BLEND); kit.over();
  water.fill(beadsOf(BEADS)); drop.use({ view: [BEADS, BEADS], scale: 1 }); water.draw(); beads.off();

  // What the first screen can do without comes a little later.
  let more = null, view = [0, 0], unit = 1, dried = 0;
  const ready = picture(files.sea).then((sea) => {
    const dot = kit.program(glsl.DOT, glsl.DOTLIGHT), sun = sunDots();
    more = { dot, sun, sea: kit.program(glsl.BOX, glsl.SEA), picture: kit.texture(sea, { small: true }), sunPoints: kit.points(dot, [['where', 3]]) };
    more.sunPoints.fill(sun.data);
  });

  return {
    ready,
    shape,
    size(w, h, density) {
      canvas.width = Math.round(w * density); canvas.height = Math.round(h * density);
      view = [canvas.width, canvas.height]; unit = density;
      const fine = Math.max(1, Math.min(1.5, density * 0.7));
      drops.size(Math.round(w * fine), Math.round(h * fine)); behind.size(Math.round(w * 0.5), Math.round(h * 0.5)); wiped.size(Math.round(w * 0.5), Math.round(h * 0.5)); outside.size(Math.round(Math.min(512, 512 * w / h)), Math.round(Math.min(512, 512 * h / w)));
    },
    draw(s) {
      // the sky and the city, on a canvas of any size; `sharp` for what the drops show of it
      const quiet = (unit_, of = 1) => ({ 'words[0]': { boxes: new Float32Array(s.words.flatMap(({ box }) => box.map((v) => v * unit_))) }, 'heed[0]': { list: new Float32Array(s.words.map(({ heed }) => heed * of)) }, unit: unit_ });
      const place = (unit_) => [s.city.x, s.city.y, s.city.w, s.city.h].map((v) => v * unit_);
      const ground = (view_, unit_, sharp) => {
        const px = (v) => v * unit_, all = (list) => list.map(px), [W, H] = view_, base = { view: view_, time: s.time }, where = place(unit_);
        kit.solid();
        sky.use({ ...base, ...quiet(unit_, sharp ? 0 : 1), box: [0, 0, W, H], top: s.dusk[0], middle: s.dusk[1], low: s.dusk[2], foot: s.dusk[3], night: s.night, dawn: s.dawn, line: px(s.line) });
        kit.quad();
        if (s.city.y < s.H && s.city.fade > 0.003) {
          const from = Math.max(0, where[1] - (sharp ? 0 : px(s.city.blur)));
          kit.over(); gl.colorMask(true, true, true, false);
          city.use({ ...base, ...cityPictures, box: [0, from, W, H - from], place: where, mark: [...all(s.mark.slice(0, 3)), s.mark[3]], lit: s.city.lit, late: s.city.late, blur: sharp ? 0 : px(s.city.blur), fade: s.city.fade, night: s.off, wide: CITY.ratio / shape.ratio, mast: [shape.axis, shape.tip], high: s.dusk[0], low: s.dusk[2] });
          kit.quad(); gl.colorMask(true, true, true, true);
        }
      };

      const sea = s.sea, wet = s.rain.amount > 0.003;
      if (wet) {
        // where drops ran, and how it closes again
        dried += s.rain.dt * (255 / s.rain.closes);
        wiped.on(false); kit.plain();
        if (dried >= 1) { kit.less(); plain.use({ box: [0, 0, 1, 1], view: [1, 1], value: Math.min(255, Math.floor(dried)) / 255 }); kit.quad(); dried %= 1; kit.plain(); }
        if (s.rain.strokes.length) { kit.most(); ways.fill(new Float32Array(s.rain.strokes.flat())); stroke.use({ view: [wiped.w, wiped.h], scale: wiped.w / s.W }); ways.draw(); kit.plain(); }
        drops.on(); kit.over();
        water.fill(new Float32Array(s.rain.drops.flatMap((d) => [d.x, d.y, d.r, d.s, d.seed, d.lean])));
        drop.use({ view: [drops.w, drops.h], scale: drops.w / s.W }); water.draw();
        outside.on(); ground([outside.w, outside.h], outside.w / s.W, true); outside.off();
      }

      const px = (v) => v * unit, all = (list) => list.map(px), [W, H] = view, base = { view, time: s.time }, screen = [0, 0, W, H], night = sea.weight < 1 || !more;
      const far = night && (wet || s.city.blur > 5);
      if (far) { behind.on(); ground([behind.w, behind.h], behind.w / s.W, false); behind.off(); }
      gl.viewport(0, 0, W, H);
      if (night) {
        if (s.city.blur > 5 || s.city.fade <= 0.003) { kit.solid(); larger.use({ ...base, box: screen, small: behind }); kit.quad(); } else ground(view, unit, false);
      }
      if (wet && sea.weight < 1) { kit.over(); glass.use({ ...base, box: screen, drops, beads, wiped, outside, behind, rain: s.rain.amount, dawn: s.dawn, grain: s.rain.grain / BEADS, room: wiped.w, unit }); kit.quad(); }

      if (more && sea.weight > 0) {
        kit.over();
        more.sea.use({ ...base, ...quiet(unit), box: screen, picture: more.picture, spot: all(sea.spot), weight: sea.weight, clear: sea.clear, day: sea.day, off: sea.off, line: px(sea.line), paper: sea.paper, sun: [px(s.sun.x), px(sea.line), s.sun.glow], flare: s.sun.flare, haze: s.haze });
        kit.quad();
        if (s.sun.weight > 0.003) {
          const r = px(s.sun.r), over = px(sea.line);
          kit.over();
          more.dot.use({ ...base, disc: [px(s.sun.x), over + under(more.sun.dots, s.sun.rise) * r, r], line: over, granted: s.sun.granted, sent: s.sun.sent, weight: s.sun.weight, unit, size: s.sun.size });
          more.sunPoints.draw();
        }
      }
    },
    close: kit.close,
  };
}

// Thousands of small beads, on a picture that repeats.
function beadsOf(size) {
  let seed = 5;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [];
  for (let i = 0; i < 3400; i++) {
    const x = next() * size, y = next() * size, r = 0.9 + 4.2 * next() ** 3.0, self = [r, 0.32 * next() ** 2, next(), (next() - 0.5) * 1.6];
    for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) if (x + dx > -9 && x + dx < size + 9 && y + dy > -9 && y + dy < size + 9) list.push(x + dx, y + dy, ...self);
  }
  return new Float32Array(list);
}
