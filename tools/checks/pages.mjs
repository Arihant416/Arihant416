// The pages of both routes (src/pages.js, src/pagesBeyond.js): anchors that old links use, scenes
// and transitions that exist, and words that can be read on every paper with the lights on and off.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME, lighting } from '../../src/pages.js';
import * as tints from '../../src/tints.js';
import { BEYOND } from '../../src/pagesBeyond.js';
import { S } from '../../src/stage/scenes.js';
import { scenes } from '../../src/stage/beyond.js';
import { WIPES, covers } from '../../src/stage/wipes.js';
import { plan } from '../../src/stage/moves.js';
import { M, ST } from '../../src/stage/cast.js';
import { pieceId, roleId } from '../../src/components/pieces.js';
import { workExperience } from '../../src/data/experience.js';

const css = readFileSync('src/blocks.css', 'utf8'), { BARK, CHALK, COCOA, LAVENDER, LILAC, LIME, VIOLET } = tints;
const director = readFileSync('src/stage/director.js', 'utf8');
const turnShare = Number(director.match(/const TURN = ([\d.]+)/)[1]);
assert.ok(css.includes(`height: ${200 + Math.round(turnShare * 100)}svh; margin-bottom: -${100 + Math.round(turnShare * 100)}svh`), 'the page heights in blocks.css follow TURN in director.js');

// --- colour ---------------------------------------------------------------------------------------
const hex = (s) => { assert.match(s, /^#[0-9a-f]{6}$/i, `"${s}" is a #rrggbb colour`); return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// the paper's light is mixed in oklab, as color-mix(in oklab, ...) does in the browser
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const gam = (v) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055));
const lab = (c) => {
  const [r, g, b] = c.map(lin), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const rgb = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(gam);
};
const soak = (a, b, t) => rgb(mix(lab(a), lab(b), t));
let weakest = [99, ''], pairs = 0;
const read = (what, ink, paper, least = 4.5) => { const r = ratio(ink, paper); pairs += 1; if (r < weakest[0]) weakest = [r, what]; assert.ok(r >= least, `${what}: ${r.toFixed(2)}:1, under ${least}`); };
for (const [route, pages] of [['home', HOME], ['beyond', BEYOND]]) {
  for (const p of pages) {
    for (const [when, [bg, fg, tone = fg]] of [['day', p.day], ['night', p.night]]) {
      // the paper is lighter where the light falls and deeper in the corners (blocks.css)
      const paper = hex(bg), ink = hex(fg), sun = lighting(p, when), lit = soak(paper, hex(sun.glow), sun.lit), corner = soak(paper, hex(sun.shade), sun.deep);
      for (const [where, ground] of [['paper', paper], ['light', lit], ['corner', corner]]) {
        read(`${route} ${p.id}, ${when}, ${where}: words`, ink, ground);
        read(`${route} ${p.id}, ${when}, ${where}: small print`, mix(ink, paper, 0.14), ground);
        read(`${route} ${p.id}, ${when}, ${where}: heading`, hex(tone), ground);
      }
      read(`${route} ${p.id}, ${when}: button`, paper, ink);
    }
  }
}
// words on the blocks, and the icons on the small ones in the footer: at rest and turned over, day and night
S.keys.colors.forEach((c, i) => read(`key ${i + 1}`, hex(S.keys.inks[i]), hex(c)));
read('a crate', hex(CHALK), hex(COCOA));
for (const [face, mark] of [[CHALK, COCOA], [LAVENDER, BARK], [VIOLET, LILAC], [LIME, BARK]]) read(`an icon on ${face}`, hex(mark), hex(face));
// what the quota gate answers with
const quota = HOME.find((p) => p.id === 'quota');
for (const [, tone, colour] of css.matchAll(/\.quota-said\[data-tone='(\w+)'\] \{ color: ([^;]+);/g)) for (const [bg] of [quota.day, quota.night]) read(`quota: ${tone}`, hex(colour.startsWith('#') ? colour : tints[colour.match(/--(\w+)/)[1].toUpperCase()]), hex(bg));

// Four colours, each with a soft and a deep step, all in src/tints.js: no scene has one of its own.
for (const file of ['scenes', 'beyond', 'director']) assert.ok(!/#[0-9a-f]{6}/i.test(readFileSync(`src/stage/${file}.js`, 'utf8')), `src/stage/${file}.js takes its colours from src/tints.js`);
for (const [, name, value] of css.match(/:root \{[\s\S]*?\n\}/)[0].matchAll(/--(\w+): (#[0-9a-f]{6})/g)) assert.equal(value.toUpperCase(), tints[name.toUpperCase()], `--${name} in blocks.css is the tint of that name`);
assert.ok(new Set([...HOME, ...BEYOND].map((p) => p.day[0])).size <= 5, 'the pages share four papers, and the deep brown of the dark ones');

// --- anchors, scenes, transitions ------------------------------------------------------------------
const anchors = HOME.flatMap((p) => [p.id, ...(p.also ?? [])]);
assert.equal(new Set(anchors).size, anchors.length, 'every anchor lands in one place');
const wanted = ['top', 'experience', 'projects', 'skills', 'recommendations', 'contact', ...workExperience.flatMap((e) => e.roles.flatMap((r) => [roleId(r.title), ...(r.aliases ?? []), ...(r.built ?? []).map((b) => pieceId(b.name))]))];
for (const id of wanted) assert.ok(anchors.includes(id), `#${id} still lands on a page`);
for (const id of ['top', 'watchlist', 'off-screen']) assert.ok(BEYOND.some((p) => p.id === id), `/beyond-work#${id} still lands on a page`);
const still = new Float32Array(M * ST);
for (const p of [...HOME, ...BEYOND]) {
  for (const id of [p.scene, p.then].filter(Boolean)) assert.ok({ ...S, ...scenes }[id], `${p.id}: its scene ${id} exists`);
  assert.ok(WIPES[p.wipe], `${p.id}: its paper knows how to come in`);
  for (const way of [p.way, 'tumble']) assert.equal(new Set(plan(still, still, way).to).size, M, `${p.id}: every block has its own place to go`);
}
// a wipe and the test for what it has covered agree: nothing at 0, everything at 1, never backwards
for (const kind of Object.keys(WIPES)) {
  for (const [x, y] of [[80, 36], [1120, 36], [1420, 450], [700, 800], [20, 860]]) {
    let was = false;
    for (let p = 0; p <= 1.0001; p += 0.02) { const now = covers(kind, p, 1440, 900, [900, 500], x, y); assert.ok(now || !was, `${kind}: a point stays covered`); was = now; }
    assert.ok(!covers(kind, 0, 1440, 900, [900, 500], x, y) && covers(kind, 1, 1440, 900, [900, 500], x, y), `${kind}: from nothing to all of it`);
  }
  assert.match(WIPES[kind](0.5, 1440, 900, [900, 500]), /^(inset|polygon|circle)\(/, `${kind}: a clip-path`);
}

console.log(`page checks: ok (${HOME.length + BEYOND.length} pages, ${pairs} colour pairs, weakest ${weakest[0].toFixed(2)}:1 at ${weakest[1]})`);
